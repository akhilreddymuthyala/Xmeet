import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import { verifyRoomToken } from './auth.js';
import {
  initRedis,
  loadRoomsFromRedis,
  createRoom,
  getRoom,
  deleteRoom,
  roomExists,
  getAllRooms,
  createParticipant,
  saveRoomToRedis
} from './rooms.js';

dotenv.config();

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    methods: ['GET', 'POST'],
    credentials: true
  }
});

const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());

// Socket to participant mapping
const socketToParticipant = new Map();

// Helper: Find socket by participant ID
function findSocketByParticipantId(participantId) {
  for (const [socketId, data] of socketToParticipant.entries()) {
    if (data.participantId === participantId) {
      return io.sockets.sockets.get(socketId);
    }
  }
  return null;
}

// Helper: Get participant info from socket
function getParticipantInfo(socket) {
  return socketToParticipant.get(socket.id);
}

// REST Endpoints
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    rooms: getAllRooms().length,
    uptime: process.uptime()
  });
});

app.post('/api/rooms', async (req, res) => {
  try {
    const { room, hostId } = await createRoom();
    res.json({
      code: room.code,
      hostId,
      message: 'Room created successfully'
    });
  } catch (error) {
    console.error('Error creating room:', error);
    res.status(500).json({ error: 'Failed to create room' });
  }
});

app.get('/api/rooms/:code/exists', (req, res) => {
  const { code } = req.params;
  const exists = roomExists(code);
  res.json({ exists, code: code.toUpperCase() });
});

app.get('/api/rooms/:code/participants', (req, res) => {
  const { code } = req.params;
  const room = getRoom(code);
  if (!room) {
    return res.status(404).json({ error: 'Room not found' });
  }
  res.json(room.getAllParticipants());
});

// Debug endpoint (remove in production)
app.get('/api/rooms', (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({ error: 'Debug endpoint disabled in production' });
  }
  res.json(getAllRooms());
});

// Socket.IO Connection Handling
io.on('connection', (socket) => {
  console.log(`🔌 Socket connected: ${socket.id}`);

  // Join room
  socket.on('join', async ({ roomCode, name, token }) => {
    try {
      const upperCode = roomCode.toUpperCase();
      const room = getRoom(upperCode);

      if (!room) {
        socket.emit('error', { message: 'Meeting not found' });
        return;
      }

      if (room.locked) {
        socket.emit('error', { message: 'Room is locked' });
        return;
      }

      // Verify token if provided (for rejoining)
      let isHost = false;
      let participantId;

      if (token) {
        const decoded = verifyRoomToken(token);
        if (decoded && decoded.roomCode === upperCode) {
          participantId = decoded.participantId;
          isHost = decoded.isHost;
        }
      }

      // New participant
      if (!participantId) {
        participantId = room.hostId === null ? undefined : room.hostId;
        if (!participantId) {
          participantId = `user_${Math.random().toString(36).substring(2, 14)}`;
        }
        isHost = room.participants.size === 0;
      }

      const participant = createParticipant(participantId, name, socket.id, isHost);
      room.addParticipant(participant);
      await saveRoomToRedis(room);

      // Store mapping
      socketToParticipant.set(socket.id, {
        participantId: participant.id,
        roomCode: upperCode
      });

      // Join socket room
      socket.join(upperCode);

      // Notify participant
      socket.emit('room-joined', {
        roomCode: upperCode,
        participantId: participant.id,
        participants: room.getAllParticipants().filter(p => p.id !== participant.id),
        isHost: participant.isHost,
        locked: room.locked
      });

      // Notify others
      socket.to(upperCode).emit('participant-joined', participant);

      console.log(`👤 ${name} joined room ${upperCode} (${room.participants.size} participants)`);
    } catch (error) {
      console.error('Error joining room:', error);
      socket.emit('error', { message: 'Failed to join room' });
    }
  });

  // WebRTC Signaling - Offer
  socket.on('offer', ({ targetId, offer }) => {
    const info = getParticipantInfo(socket);
    if (!info) return;

    const targetSocket = findSocketByParticipantId(targetId);
    if (targetSocket) {
      targetSocket.emit('offer', {
        fromId: info.participantId,
        offer
      });
    }
  });

  // WebRTC Signaling - Answer
  socket.on('answer', ({ targetId, answer }) => {
    const info = getParticipantInfo(socket);
    if (!info) return;

    const targetSocket = findSocketByParticipantId(targetId);
    if (targetSocket) {
      targetSocket.emit('answer', {
        fromId: info.participantId,
        answer
      });
    }
  });

  // WebRTC Signaling - ICE Candidate
  socket.on('ice-candidate', ({ targetId, candidate }) => {
    const info = getParticipantInfo(socket);
    if (!info) return;

    const targetSocket = findSocketByParticipantId(targetId);
    if (targetSocket) {
      targetSocket.emit('ice-candidate', {
        fromId: info.participantId,
        candidate
      });
    }
  });

  // Toggle mute
  socket.on('toggle-mute', ({ muted }) => {
    const info = getParticipantInfo(socket);
    if (!info) return;

    const room = getRoom(info.roomCode);
    if (room) {
      const participant = room.getParticipant(info.participantId);
      if (participant) {
        participant.isMuted = muted;
        saveRoomToRedis(room);
      }
    }

    socket.to(info.roomCode).emit('participant-muted', {
      participantId: info.participantId,
      muted
    });
  });

  // Toggle camera
  socket.on('toggle-camera', ({ hasVideo }) => {
    const info = getParticipantInfo(socket);
    if (!info) return;

    const room = getRoom(info.roomCode);
    if (room) {
      const participant = room.getParticipant(info.participantId);
      if (participant) {
        participant.hasVideo = hasVideo;
        saveRoomToRedis(room);
      }
    }

    socket.to(info.roomCode).emit('participant-camera-toggled', {
      participantId: info.participantId,
      hasVideo
    });
  });

  // Screen sharing started
  socket.on('start-sharing', () => {
    const info = getParticipantInfo(socket);
    if (!info) return;

    const room = getRoom(info.roomCode);
    if (room) {
      const participant = room.getParticipant(info.participantId);
      if (participant) {
        participant.screenSharing = true;
        saveRoomToRedis(room);
      }
    }

    socket.to(info.roomCode).emit('participant-started-sharing', {
      participantId: info.participantId
    });
  });

  // Screen sharing stopped
  socket.on('stop-sharing', () => {
    const info = getParticipantInfo(socket);
    if (!info) return;

    const room = getRoom(info.roomCode);
    if (room) {
      const participant = room.getParticipant(info.participantId);
      if (participant) {
        participant.screenSharing = false;
        saveRoomToRedis(room);
      }
    }

    socket.to(info.roomCode).emit('participant-stopped-sharing', {
      participantId: info.participantId
    });
  });

  // Toggle hand raise
  socket.on('toggle-hand-raise', ({ raised }) => {
    const info = getParticipantInfo(socket);
    if (!info) return;

    const room = getRoom(info.roomCode);
    if (room) {
      const participant = room.getParticipant(info.participantId);
      if (participant) {
        participant.raisedHand = raised;
        saveRoomToRedis(room);
      }
    }

    io.to(info.roomCode).emit('hand-raised', {
      participantId: info.participantId,
      raised,
      name: room?.getParticipant(info.participantId)?.name
    });

    // Update raised hands list for host
    const raisedHands = room.getAllParticipants().filter(p => p.raisedHand);
    io.to(info.roomCode).emit('hand-raised-update', raisedHands);
  });

  // Audio activity (for volume indicator)
  socket.on('audio-activity', ({ volume }) => {
    const info = getParticipantInfo(socket);
    if (!info) return;

    const room = getRoom(info.roomCode);
    if (room) {
      const participant = room.getParticipant(info.participantId);
      if (participant) {
        participant.volume = volume;
      }
    }

    socket.to(info.roomCode).emit('participant-audio-activity', {
      participantId: info.participantId,
      volume
    });
  });

  // Speaking indicator
  socket.on('speaking', ({ isSpeaking }) => {
    const info = getParticipantInfo(socket);
    if (!info) return;

    const room = getRoom(info.roomCode);
    if (room) {
      const participant = room.getParticipant(info.participantId);
      if (participant) {
        participant.isSpeaking = isSpeaking;
      }
    }

    socket.to(info.roomCode).emit('participant-speaking', {
      participantId: info.participantId,
      isSpeaking,
      name: room?.getParticipant(info.participantId)?.name
    });
  });

  // Chat message
  socket.on('chat-message', ({ content, encrypted }) => {
    const info = getParticipantInfo(socket);
    if (!info) return;

    const room = getRoom(info.roomCode);
    const participant = room?.getParticipant(info.participantId);

    const message = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      participantId: info.participantId,
      name: participant?.name || 'Unknown',
      content,
      encrypted: encrypted || false,
      timestamp: Date.now()
    };

    io.to(info.roomCode).emit('chat-message', message);
  });

  // Delete chat message
  socket.on('chat-delete', ({ messageId }) => {
    const info = getParticipantInfo(socket);
    if (!info) return;

    io.to(info.roomCode).emit('chat-delete', {
      messageId,
      deletedBy: info.participantId
    });
  });

  // Lock/unlock room (host only)
  socket.on('lock-room', async ({ locked }) => {
    const info = getParticipantInfo(socket);
    if (!info) return;

    const room = getRoom(info.roomCode);
    if (!room) return;

    const participant = room.getParticipant(info.participantId);
    if (!participant?.isHost) {
      socket.emit('error', { message: 'Only host can lock/unlock room' });
      return;
    }

    room.setLocked(locked);
    await saveRoomToRedis(room);

    io.to(info.roomCode).emit(locked ? 'room-locked' : 'room-unlocked');
  });

  // Remove participant (host only)
  socket.on('remove-participant', ({ targetId }) => {
    const info = getParticipantInfo(socket);
    if (!info) return;

    const room = getRoom(info.roomCode);
    if (!room) return;

    const participant = room.getParticipant(info.participantId);
    if (!participant?.isHost) {
      socket.emit('error', { message: 'Only host can remove participants' });
      return;
    }

    const targetSocket = findSocketByParticipantId(targetId);
    if (targetSocket) {
      targetSocket.emit('removed-from-room');
      targetSocket.disconnect();
    }
  });

  // Request unmute
  socket.on('request-unmute', ({ targetId }) => {
    const info = getParticipantInfo(socket);
    if (!info) return;

    const room = getRoom(info.roomCode);
    const fromParticipant = room?.getParticipant(info.participantId);

    const targetSocket = findSocketByParticipantId(targetId);
    if (targetSocket) {
      targetSocket.emit('unmute-requested', {
        fromId: info.participantId,
        fromName: fromParticipant?.name || 'Host'
      });
    }
  });

  // Mute all (host only)
  socket.on('mute-all', () => {
    const info = getParticipantInfo(socket);
    if (!info) return;

    const room = getRoom(info.roomCode);
    if (!room) return;

    const participant = room.getParticipant(info.participantId);
    if (!participant?.isHost) {
      socket.emit('error', { message: 'Only host can mute all' });
      return;
    }

    io.to(info.roomCode).emit('mute-all-requested');
  });

  // End meeting (host only)
  socket.on('end-meeting', async () => {
    const info = getParticipantInfo(socket);
    if (!info) return;

    const room = getRoom(info.roomCode);
    if (!room) return;

    const participant = room.getParticipant(info.participantId);
    if (!participant?.isHost) {
      socket.emit('error', { message: 'Only host can end meeting' });
      return;
    }

    io.to(info.roomCode).emit('meeting-ended');
    
    // Disconnect all participants
    const sockets = await io.in(info.roomCode).fetchSockets();
    sockets.forEach(s => {
      s.disconnect();
    });

    // Delete room
    await deleteRoom(info.roomCode);
    console.log(`🗑️ Meeting ended and room ${info.roomCode} deleted`);
  });

  // Reaction
  socket.on('reaction', ({ reaction }) => {
    const info = getParticipantInfo(socket);
    if (!info) return;

    socket.to(info.roomCode).emit('reaction', {
      fromId: info.participantId,
      reaction
    });
  });

  // Disconnect handling
  socket.on('disconnect', async () => {
    console.log(`🔌 Socket disconnected: ${socket.id}`);

    const info = getParticipantInfo(socket);
    if (!info) return;

    const room = getRoom(info.roomCode);
    if (room) {
      const participant = room.getParticipant(info.participantId);
      const name = participant?.name || 'Unknown';

      const newHostId = room.removeParticipant(info.participantId);
      
      if (room.participants.size === 0) {
        // Room will be cleaned up by interval
        await saveRoomToRedis(room);
      } else {
        await saveRoomToRedis(room);
        
        // Notify others
        socket.to(info.roomCode).emit('participant-left', {
          participantId: info.participantId,
          name
        });

        // Notify if new host assigned
        if (newHostId) {
          const newHostSocket = findSocketByParticipantId(newHostId);
          if (newHostSocket) {
            newHostSocket.emit('host-assigned');
          }
          io.to(info.roomCode).emit('participant-updated', {
            participantId: newHostId,
            isHost: true
          });
        }
      }
    }

    socketToParticipant.delete(socket.id);
  });
});

// Start server
async function startServer() {
  try {
    await initRedis();
    await loadRoomsFromRedis();

    server.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`📊 Health check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});
