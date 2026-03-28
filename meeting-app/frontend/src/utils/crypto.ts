// End-to-end encryption for chat messages using AES-256-GCM

const ENCODER = new TextEncoder();
const DECODER = new TextDecoder();

// Derive encryption key from room code and secret
// In production, use proper key exchange via WebRTC data channel
export async function deriveKey(roomCode: string): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    ENCODER.encode(roomCode.padEnd(32, '0').slice(0, 32)),
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt']
  );
  return keyMaterial;
}

// Encrypt a message
export async function encryptMessage(
  text: string,
  key: CryptoKey
): Promise<{ iv: number[]; data: number[] }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    ENCODER.encode(text)
  );
  return {
    iv: Array.from(iv),
    data: Array.from(new Uint8Array(encrypted)),
  };
}

// Decrypt a message
export async function decryptMessage(
  encryptedObj: { iv: number[]; data: number[] },
  key: CryptoKey
): Promise<string> {
  try {
    const iv = new Uint8Array(encryptedObj.iv);
    const data = new Uint8Array(encryptedObj.data);
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      data
    );
    return DECODER.decode(decrypted);
  } catch (error) {
    console.error('Failed to decrypt message:', error);
    return '[Encrypted message]';
  }
}

// Check if crypto API is available
export function isCryptoAvailable(): boolean {
  return typeof crypto !== 'undefined' && 
         typeof crypto.subtle !== 'undefined' &&
         typeof crypto.getRandomValues !== 'undefined';
}

// Simple XOR encryption fallback (not secure, for demo only)
export function simpleEncrypt(text: string, key: string): string {
  let result = '';
  for (let i = 0; i < text.length; i++) {
    result += String.fromCharCode(
      text.charCodeAt(i) ^ key.charCodeAt(i % key.length)
    );
  }
  return btoa(result);
}

export function simpleDecrypt(encrypted: string, key: string): string {
  try {
    const text = atob(encrypted);
    let result = '';
    for (let i = 0; i < text.length; i++) {
      result += String.fromCharCode(
        text.charCodeAt(i) ^ key.charCodeAt(i % key.length)
      );
    }
    return result;
  } catch {
    return '[Encrypted message]';
  }
}
