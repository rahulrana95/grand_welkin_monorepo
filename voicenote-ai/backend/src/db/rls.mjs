/**
 * VoiceNote AI — PostgreSQL FORCE RLS Tenant Transaction Wrapper
 *
 * Production: executes explicit BEGIN + parameterized set_config('app.current_user_id', $1, true)
 * + SET LOCAL role = 'app_runtime' (NO SUPERUSER, NO BYPASSRLS) on a pg PoolClient.
 *
 * Test / Local Dev: provides InMemoryRlsStore that enforces identical USING + WITH CHECK
 * tenant isolation semantics without requiring an external Postgres daemon.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function withTenantTx(pool, userId, fn) {
  if (!userId || !UUID_RE.test(userId)) {
    throw new Error('RLS_INVALID_TENANT_ID');
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SET LOCAL role = 'app_runtime'");
    await client.query("SELECT set_config('app.current_user_id', $1, true)", [userId]);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export class InMemoryRlsStore {
  constructor() {
    this.notes = new Map();
    this.syncEvents = [];
    this.seqCounter = 0;
  }

  /**
   * Simulates Postgres FORCE ROW LEVEL SECURITY:
   * - Unset or empty currentUserId returns 0 rows and rejects writes.
   * - USING filters reads strictly to row.user_id === currentUserId.
   * - WITH CHECK rejects any insert/update where row.user_id !== currentUserId.
   */
  forTenant(currentUserId) {
    const validUser = currentUserId && UUID_RE.test(currentUserId) ? currentUserId : null;
    return {
      listNotes: () => {
        if (!validUser) return [];
        return [...this.notes.values()].filter((n) => n.user_id === validUser && !n.deleted_at_ms);
      },
      getNote: (noteId) => {
        if (!validUser) return null;
        const row = this.notes.get(noteId);
        return row && row.user_id === validUser ? row : null;
      },
      upsertNote: (note) => {
        if (!validUser) throw new Error('RLS_DENIED: unset app.current_user_id');
        if (note.user_id !== validUser) {
          throw new Error('RLS_WITH_CHECK_VIOLATION: cross-tenant write blocked');
        }
        const existing = this.notes.get(note.id);
        if (existing && existing.user_id !== validUser) {
          throw new Error('RLS_USING_VIOLATION: cross-tenant update blocked');
        }
        const next = { ...note, version: (existing?.version ?? 0) + 1, updated_at_ms: Date.now() };
        this.notes.set(note.id, next);
        const seq = ++this.seqCounter;
        this.syncEvents.push({
          seq,
          user_id: validUser,
          entity_type: 'note',
          entity_id: next.id,
          op: 'upsert',
          payload_json: next,
          created_at_ms: Date.now(),
        });
        return next;
      },
      softDeleteNote: (noteId) => {
        if (!validUser) throw new Error('RLS_DENIED: unset app.current_user_id');
        const existing = this.notes.get(noteId);
        if (!existing || existing.user_id !== validUser) return false;
        existing.deleted_at_ms = Date.now();
        const seq = ++this.seqCounter;
        this.syncEvents.push({
          seq,
          user_id: validUser,
          entity_type: 'note',
          entity_id: noteId,
          op: 'delete',
          payload_json: { id: noteId, deleted_at_ms: existing.deleted_at_ms },
          created_at_ms: Date.now(),
        });
        return true;
      },
      pullDelta: (cursorSeq = 0, limit = 100) => {
        if (!validUser) return { events: [], next_cursor_seq: cursorSeq, has_more: false };
        const filtered = this.syncEvents.filter((e) => e.user_id === validUser && e.seq > cursorSeq);
        const slice = filtered.slice(0, limit);
        const nextCursor = slice.length ? slice[slice.length - 1].seq : cursorSeq;
        return {
          events: slice,
          next_cursor_seq: nextCursor,
          has_more: filtered.length > limit,
          full_resync_required: false,
        };
      },
    };
  }
}
