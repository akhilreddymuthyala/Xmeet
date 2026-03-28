import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-32-bytes-minimum';

// Generate a random 6-digit alphanumeric room code (uppercase)
export function generateRoomCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// Generate a unique participant ID
export function generateParticipantId() {
  return `user_${uuidv4().replace(/-/g, '').substring(0, 12)}`;
}

// Generate JWT token for room authentication
export function generateRoomToken(roomCode, participantId, isHost) {
  return jwt.sign(
    {
      roomCode,
      participantId,
      isHost,
      iat: Math.floor(Date.now() / 1000)
    },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}

// Verify JWT token
export function verifyRoomToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    return null;
  }
}

// Generate shared encryption key for chat (derived from room code)
export function generateChatEncryptionKey(roomCode) {
  // This is a simplified approach - in production, use proper key exchange
  return `key_${roomCode}_${JWT_SECRET.substring(0, 16)}`;
}
