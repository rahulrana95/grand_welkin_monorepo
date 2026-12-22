/**
 * VoiceNote AI — Wave 4 & 5 Per-User DEK Envelope Encryption & Crypto-Shredding
 * Ensures GDPR Art. 17 right-to-erasure holds even across 30-90 day PITR/WAL backups:
 * destroying the user's DEK renders all historical ciphertext permanently undecryptable.
 */

import crypto from 'node:crypto';

export class CryptoShredService {
  constructor() {
    this.deks = new Map(); // userId -> Buffer (32-byte AES-256-GCM DEK)
    this.tombstones = new Map(); // sha256(userId) -> { shreddedAt }
  }

  ensureDek(userId) {
    const hash = crypto.createHash('sha256').update(userId).digest('hex');
    if (this.tombstones.has(hash)) {
      throw new Error('DEK_SHREDDED');
    }
    let dek = this.deks.get(userId);
    if (!dek) {
      dek = crypto.randomBytes(32);
      this.deks.set(userId, dek);
    }
    return dek;
  }

  encryptForUser(userId, plaintext) {
    const dek = this.ensureDek(userId);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', dek, iv);
    const enc = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('base64')}.${tag.toString('base64')}.${enc.toString('base64')}`;
  }

  decryptForUser(userId, ciphertext) {
    const dek = this.deks.get(userId);
    if (!dek) throw new Error('DEK_SHREDDED');
    const [ivB64, tagB64, dataB64] = String(ciphertext).split('.');
    const decipher = crypto.createDecipheriv('aes-256-gcm', dek, Buffer.from(ivB64, 'base64'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
    const dec = Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64')), decipher.final()]);
    return dec.toString('utf8');
  }

  shredUser(userId) {
    const dek = this.deks.get(userId);
    if (dek) {
      dek.fill(0); // Zero key material in memory
      this.deks.delete(userId);
    }
    const userHash = crypto.createHash('sha256').update(userId).digest('hex');
    const rec = { user_id_sha256: userHash, shredded_at: new Date().toISOString() };
    this.tombstones.set(userHash, rec);
    return rec;
  }
}
