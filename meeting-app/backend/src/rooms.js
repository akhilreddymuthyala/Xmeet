import { createClient } from 'redis';
import { generateRoomCode, generateParticipantId, generateRoomToken } from './auth.js';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const ROOM_TTL = 24 * 60 * 60; // 24 hours in seconds

// Redis client
let redisClient = null;

export async function initRedis() {
  if (!redisClient) {
    redisClient = createClient({
      url: REDIS_URL
    });
    redisClient.on('error', (err) => {
      console.error('Redis Client Error:', err);
    });
    await redisClient.connect();
    console.log('✅ Redis connected');
  }
  return redisClient;
}

export function getRedisClient() {
  return redisClient;
}

// Room class
export class Room {
  constructor(code, hostId) {
    this.code = code;
    this.hostId = hostId;
    this.locked = false;
    this.createdAt = Date.now();
    this.lastActivity = Date.now();
    this.participants = new Map();
  }

  addParticipant(participant) {
    this.participants.set(participant.id, participant);
    this.lastActivity = Date.now();
  }

  removeParticipant(participantId) {
    this.participants.delete(participantId);
    this.lastActivity = Date.now();
    
    // If host leaves, assign new host
    if (this.hostId === participantId && this.participants.size > 0) {
      const newHost = this.participants.values().next().value;
      this.hostId = newHost.id;
      newHost.isHost = true;
      return newHost.id;
    }
    return null;
  }

  getParticipant(participantId) {
    return this.participants.get(participantId);
  }

  getAllParticipants() {
    return Array.from(this.participants.values());
  }

  setLocked(locked) {
    this.locked = locked;
    this.lastActivity = Date.now();
  }

  toJSON() {
    return {
      code: this.code,
      hostId: this.hostId,
      locked: this.locked,
      createdAt: this.createdAt,
      lastActivity: this.lastActivity,
      participants: this.getAllParticipants()
    };
  }

  static fromJSON(data) {
    const room = new Room(data.code, data.hostId);
    room.locked = data.locked;
    room.createdAt = data.createdAt;
    room.lastActivity = data.lastActivity;
    data.participants.forEach(p => {
      room.participants.set(p.id, p);
    });
    return room;
  }
}

// In-memory rooms store (backed by Redis)
const rooms = new Map();

// Load rooms from Redis on startup
export async function loadRoomsFromRedis() {
  try {
    const client = getRedisClient();
    const roomCodes = await client.sMembers('rooms');
    
    for (const code of roomCodes) {
      const roomData = await client.get(`room:${code}`);
      if (roomData) {
        const parsed = JSON.parse(roomData);
        rooms.set(code, Room.fromJSON(parsed));
      }
    }
    console.log(`📦 Loaded ${rooms.size} rooms from Redis`);
  } catch (error) {
    console.error('Error loading rooms from Redis:', error);
  }
}

// Save room to Redis
export async function saveRoomToRedis(room) {
  try {
    const client = getRedisClient();
    await client.set(`room:${room.code}`, JSON.stringify(room.toJSON()), {
      EX: ROOM_TTL
    });
    await client.sAdd('rooms', room.code);
  } catch (error) {
    console.error('Error saving room to Redis:', error);
  }
}

// Delete room from Redis
export async function deleteRoomFromRedis(code) {
  try {
    const client = getRedisClient();
    await client.del(`room:${code}`);
    await client.sRem('rooms', code);
  } catch (error) {
    console.error('Error deleting room from Redis:', error);
  }
}

// Create a new room
export async function createRoom() {
  let code;
  do {
    code = generateRoomCode();
  } while (rooms.has(code));

  const hostId = generateParticipantId();
  const room = new Room(code, hostId);
  rooms.set(code, room);
  await saveRoomToRedis(room);
  
  return { room, hostId };
}

// Get room by code
export function getRoom(code) {
  return rooms.get(code.toUpperCase());
}

// Delete room
export async function deleteRoom(code) {
  rooms.delete(code);
  await deleteRoomFromRedis(code);
}

// Check if room exists
export function roomExists(code) {
  return rooms.has(code.toUpperCase());
}

// Get all rooms (for debugging)
export function getAllRooms() {
  return Array.from(rooms.values()).map(r => r.toJSON());
}

// Create participant object
export function createParticipant(id, name, socketId, isHost = false) {
  return {
    id,
    name,
    socketId,
    token: generateRoomToken(id, id, isHost),
    isHost,
    raisedHand: false,
    isMuted: false,
    hasVideo: true,
    screenSharing: false,
    volume: 0,
    isSpeaking: false,
    joinedAt: Date.now()
  };
}

// Cleanup empty rooms periodically
setInterval(async () => {
  const now = Date.now();
  const ONE_MINUTE = 60 * 1000;
  
  for (const [code, room] of rooms.entries()) {
    if (room.participants.size === 0 && (now - room.lastActivity) > ONE_MINUTE) {
      console.log(`🗑️ Cleaning up empty room: ${code}`);
      await deleteRoom(code);
    }
  }
}, 60 * 1000); // Run every minute
