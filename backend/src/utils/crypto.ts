import crypto from 'crypto';
import logger from './logger.js';

// AES-256-GCM requires a 32-byte key
// In dev, fallback to a dummy key if missing, but throw warning. In prod, throw error.
const keyEnv = process.env['AI_TOKEN_MASTER_KEY'];
let AI_TOKEN_MASTER_KEY: Buffer;

try {
  if (!keyEnv) {
    if (process.env['NODE_ENV'] === 'production') {
      throw new Error('AI_TOKEN_MASTER_KEY must be defined in production!');
    } else {
      logger.warn('[Crypto] AI_TOKEN_MASTER_KEY is missing in dev. Using insecure fallback key.');
      AI_TOKEN_MASTER_KEY = Buffer.from('0123456789abcdef0123456789abcdef'); // 32 bytes fallback
    }
  } else {
    // Determine if environment variable is base64 or hex or plaintext
    if (keyEnv.length === 64) {
      AI_TOKEN_MASTER_KEY = Buffer.from(keyEnv, 'hex');
    } else if (keyEnv.length === 44 && keyEnv.endsWith('=')) {
      AI_TOKEN_MASTER_KEY = Buffer.from(keyEnv, 'base64');
    } else {
      AI_TOKEN_MASTER_KEY = Buffer.from(keyEnv, 'utf-8');
      if (AI_TOKEN_MASTER_KEY.length !== 32) {
        throw new Error(`AI_TOKEN_MASTER_KEY must be exactly 32 bytes. Current length is ${AI_TOKEN_MASTER_KEY.length}.`);
      }
    }
  }
} catch (err: any) {
  logger.fatal(err, '[Crypto] Failed to initialize AI_TOKEN_MASTER_KEY');
  process.exit(1);
}

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;

/**
 * Encrypts a plain-text string using AES-256-GCM.
 * Output format: `iv:authTag:encryptedContent` in Hex representation.
 */
export function encrypt(text: string): string {
  if (!text) return text;
  
  // If we suspect it's already encrypted with our format, skip (defensive)
  if (/^[0-9a-fA-F]{32}:[0-9a-fA-F]{32}:[0-9a-fA-F]+$/.test(text)) {
    return text;
  }

  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, AI_TOKEN_MASTER_KEY, iv);
  
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag();

  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
}

/**
 * Decrypts a previously encrypted `iv:authTag:encrypted` string.
 * Native text that isn't formatted this way returns as-is.
 */
export function decrypt(hash: string): string {
  if (!hash) return hash;

  const parts = hash.split(':');
  // Check if it matches our encrypted structure
  if (parts.length !== 3 || parts[0]?.length !== 32 || parts[1]?.length !== 32) {
    // Probably not encrypted (e.g. legacy plain text token)
    return hash;
  }

  const [ivHex, authTagHex, encryptedHex] = parts;
  if (!ivHex || !authTagHex || !encryptedHex) return hash;

  try {
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const decipher = crypto.createDecipheriv(ALGORITHM, AI_TOKEN_MASTER_KEY, iv);
    decipher.setAuthTag(authTag);
    
    let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (err) {
    logger.error(err, '[Crypto] Failed to decrypt hash. Usually due to changed AI_TOKEN_MASTER_KEY.');
    // Fail safe to return original or throw? 
    // If it fails to decrypt, it will crash downstream calls gracefully rather than giving garbage.
    throw new Error('AI Token decryption failed due to invalid Auth Tag or Key');
  }
}
