---
name: Token encryption
description: AES-256-GCM encryption for YouTube OAuth tokens stored in the DB
---

`encryptToken` and `decryptToken` are exported from `artifacts/api-server/src/controllers/auth.controller.ts`.

Format: `<iv_hex>:<authTag_hex>:<ciphertext_hex>` (colon-separated)

Key derivation: SHA-256 hash of `process.env.SESSION_SECRET`

**Why:** YouTube access_token and refresh_token must never be stored in plaintext. AES-256-GCM provides authenticated encryption — it detects tampering via the auth tag.

**How to apply:** Always call `decryptToken` before using a stored token. If decryption fails (wrong key, corrupted value), fall back to refreshing via the refresh token. If that also fails, return null and require re-authentication.
