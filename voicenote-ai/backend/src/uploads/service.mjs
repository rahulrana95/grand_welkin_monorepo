/**
 * VoiceNote AI — Wave 2 Resumable Multipart Upload Service (TOCTOU-Safe)
 * - InitUpload reserves quota atomically and issues exact-size + SHA-256 signed staging parts.
 * - PutStagingPart validates exact byte length and SHA-256 digest before accepting a chunk.
 * - CompleteUpload verifies all parts + ETags, promotes object to immutable verified/ prefix
 *   (so re-using a staging URL can NEVER overwrite verified audio), reconciles actual duration,
 *   and creates the note + live scratchpad/marks in the tenant's RLS store.
 */

import crypto from 'node:crypto';

const ALLOWED_MIME = new Set([
  'audio/mp4',
  'audio/m4a',
  'audio/mpeg',
  'audio/ogg',
  'audio/opus',
  'audio/wav',
  'audio/webm',
  'video/mp4',
  'video/quicktime',
  'video/webm',
]);

const MAX_TOTAL_BYTES = 1073741824; // 1 GB
const MAX_PART_BYTES = 10 * 1024 * 1024; // 10 MB per part

export class UploadService {
  constructor({ quota, store }) {
    this.quota = quota;
    this.store = store;
    this.sessions = new Map(); // uploadId -> session
    this.stagingBlobs = new Map(); // `${uploadId}:${partNumber}` -> { bytes, sha256, etag }
    this.verifiedObjects = new Map(); // `verified/${userId}/${noteId}` -> { totalBytes, sha256, frozen: true }
  }

  initUpload(userId, req) {
    if (!ALLOWED_MIME.has(req.mime_type)) {
      throw new Error('UPLOAD_UNSUPPORTED_MIME');
    }
    if (!req.total_size_bytes || req.total_size_bytes <= 0 || req.total_size_bytes > MAX_TOTAL_BYTES) {
      throw new Error('UPLOAD_SIZE_OUT_OF_RANGE');
    }
    const partSizes = req.part_sizes_bytes || [];
    const partHashes = req.part_sha256_b64 || [];
    if (partSizes.length === 0 || partSizes.length !== partHashes.length) {
      throw new Error('UPLOAD_PARTS_MISMATCH');
    }
    let sum = 0;
    for (const sz of partSizes) {
      if (sz <= 0 || sz > MAX_PART_BYTES) throw new Error('UPLOAD_PART_SIZE_INVALID');
      sum += sz;
    }
    if (sum !== req.total_size_bytes) {
      throw new Error('UPLOAD_TOTAL_SIZE_MISMATCH');
    }

    const uploadId = crypto.randomUUID();
    const noteId = crypto.randomUUID();
    const reservation = this.quota.reserve(userId, uploadId, Number(req.estimated_duration_seconds || 60));

    const parts = partSizes.map((sz, idx) => ({
      part_number: idx + 1,
      exact_content_length: sz,
      expected_sha256_b64: partHashes[idx],
      upload_url: `/v1/uploads/staging/${uploadId}/parts/${idx + 1}`,
    }));

    const session = {
      uploadId,
      noteId,
      userId,
      sourceType: req.source_type || 'import',
      mimeType: req.mime_type,
      title: req.title || 'Uploaded Recording',
      language: req.language || 'auto',
      estimatedDurationSeconds: Number(req.estimated_duration_seconds || 60),
      reservationId: reservation.id,
      stagingKey: `staging/${userId}/${uploadId}`,
      parts,
      completed: false,
      expiresAt: Date.now() + 15 * 60 * 1000,
    };
    this.sessions.set(uploadId, session);

    return {
      upload_id: uploadId,
      note_id: noteId,
      quota_reservation_id: reservation.id,
      staging_key: session.stagingKey,
      parts: parts.map((p) => ({
        part_number: p.part_number,
        upload_url: p.upload_url,
        exact_content_length: p.exact_content_length,
      })),
      expires_at_ms: session.expiresAt,
    };
  }

  putStagingPart(uploadId, partNumber, rawBuffer) {
    const session = this.sessions.get(uploadId);
    if (!session) throw new Error('UPLOAD_SESSION_NOT_FOUND');
    if (Date.now() > session.expiresAt) throw new Error('UPLOAD_URL_EXPIRED');
    const spec = session.parts.find((p) => p.part_number === Number(partNumber));
    if (!spec) throw new Error('UPLOAD_PART_INVALID');

    const buf = Buffer.isBuffer(rawBuffer) ? rawBuffer : Buffer.from(rawBuffer);
    if (buf.length !== spec.exact_content_length) {
      throw new Error('UPLOAD_EXACT_LENGTH_MISMATCH');
    }
    const actualSha = crypto.createHash('sha256').update(buf).digest('base64');
    if (actualSha !== spec.expected_sha256_b64) {
      throw new Error('UPLOAD_SHA256_MISMATCH');
    }
    const etag = crypto.createHash('md5').update(buf).digest('hex');
    this.stagingBlobs.set(`${uploadId}:${partNumber}`, { bytes: Buffer.from(buf), sha256: actualSha, etag });
    return { part_number: Number(partNumber), etag };
  }

  completeUpload(userId, req) {
    const session = this.sessions.get(req.upload_id);
    if (!session || session.userId !== userId) throw new Error('UPLOAD_SESSION_NOT_FOUND');
    if (session.completed) throw new Error('UPLOAD_ALREADY_COMPLETED');

    const buffers = [];
    for (const spec of session.parts) {
      const staged = this.stagingBlobs.get(`${session.uploadId}:${spec.part_number}`);
      const clientPart = (req.parts || []).find((p) => p.part_number === spec.part_number);
      if (!staged || !clientPart || clientPart.etag !== staged.etag) {
        throw new Error('UPLOAD_PART_ETAG_MISMATCH');
      }
      buffers.push(staged.bytes);
    }

    const combined = Buffer.concat(buffers);
    const verifiedKey = `verified/${userId}/${session.noteId}`;
    const verifiedSha = crypto.createHash('sha256').update(combined).digest('hex');
    // Immutable copy into verified/ — subsequent staging PUTs cannot mutate verified object (TOCTOU fix)
    this.verifiedObjects.set(verifiedKey, {
      bytes: Buffer.from(combined),
      totalBytes: combined.length,
      sha256: verifiedSha,
      frozen: true,
    });
    session.completed = true;
    // Evict staging buffers from RAM immediately after verified promotion
    for (const spec of session.parts) {
      this.stagingBlobs.delete(`${session.uploadId}:${spec.part_number}`);
    }

    const actualDuration =
      req.actual_duration_seconds !== undefined
        ? Number(req.actual_duration_seconds)
        : session.estimatedDurationSeconds;
    this.quota.reconcile(session.reservationId, actualDuration);

    const note = this.store.forTenant(userId).upsertNote({
      id: session.noteId,
      user_id: userId,
      title: req.title || session.title,
      source_type: session.sourceType,
      language: session.language,
      duration_seconds: actualDuration,
      status: 'ready',
      template_id: 'meeting',
      verified_r2_key: verifiedKey,
      scratchpad_blended: Boolean(req.scratchpad_markdown),
      live_marks_count: (req.live_marks || []).length,
    });

    return {
      note_id: note.id,
      status: note.status,
      verified_key: verifiedKey,
      verified_sha256: verifiedSha,
    };
  }
}
