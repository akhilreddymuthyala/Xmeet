import { useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { SocketEvents } from '@/types';
import { API_URL } from '@/utils/constants';
import { useRoomStore } from '@/stores/roomStore';

export function useSocket() {
  const socketRef = useRef<Socket<SocketEvents> | null>(null);
  const {
    setConnectionStatus,
    setRoomLocked,
    addParticipant,
    removeParticipant,
    updateParticipant,
    addChatMessage,
    deleteChatMessage,
    updateRaisedHands,
    setIsHost,
    roomCode,
  } = useRoomStore();

  const connect = useCallback((token?: string) => {
    if (socketRef.current?.connected) {
      return socketRef.current;
    }

    const socket = io(API_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    }) as Socket<SocketEvents>;

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('Socket connected:', socket.id);
      setConnectionStatus('connected');
    });

    socket.on('disconnect', () => {
      console.log('Socket disconnected');
      setConnectionStatus('disconnected');
    });

    socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
      setConnectionStatus('error');
    });

    // Room events
    socket.on('room-joined', (data) => {
      console.log('Room joined:', data);
      setConnectionStatus('connected');
      setIsHost(data.isHost);
      setRoomLocked(data.locked);
      
      // Add existing participants
      data.participants.forEach((p) => addParticipant(p));
    });

    socket.on('participant-joined', (participant) => {
      console.log('Participant joined:', participant);
      addParticipant(participant);
    });

    socket.on('participant-left', ({ participantId, name }) => {
      console.log('Participant left:', name);
      removeParticipant(participantId);
      updateRaisedHands();
    });

    socket.on('participant-muted', ({ participantId, muted }) => {
      updateParticipant(participantId, { isMuted: muted });
    });

    socket.on('participant-camera-toggled', ({ participantId, hasVideo }) => {
      updateParticipant(participantId, { hasVideo });
    });

    socket.on('participant-speaking', ({ participantId, isSpeaking }) => {
      updateParticipant(participantId, { isSpeaking });
    });

    socket.on('participant-started-sharing', ({ participantId }) => {
      updateParticipant(participantId, { screenSharing: true });
    });

    socket.on('participant-stopped-sharing', ({ participantId }) => {
      updateParticipant(participantId, { screenSharing: false });
    });

    socket.on('participant-audio-activity', ({ participantId, volume }) => {
      updateParticipant(participantId, { volume });
    });

    socket.on('participant-updated', ({ participantId, isHost }) => {
      updateParticipant(participantId, { isHost });
    });

    socket.on('host-assigned', () => {
      setIsHost(true);
    });

    socket.on('hand-raised', ({ participantId, raised }) => {
      updateParticipant(participantId, { raisedHand: raised });
      updateRaisedHands();
    });

    socket.on('hand-raised-update', (raisedHands) => {
      // Handled by individual updates
    });

    socket.on('room-locked', () => {
      setRoomLocked(true);
    });

    socket.on('room-unlocked', () => {
      setRoomLocked(false);
    });

    socket.on('meeting-ended', () => {
      alert('The meeting has ended');
      window.location.href = '/';
    });

    socket.on('removed-from-room', () => {
      alert('You have been removed from the meeting');
      window.location.href = '/';
    });

    socket.on('unmute-requested', ({ fromName }) => {
      alert(`${fromName} is asking you to unmute`);
    });

    socket.on('mute-all-requested', () => {
      // Handled by component
    });

    // Chat events
    socket.on('chat-message', (message) => {
      addChatMessage(message);
    });

    socket.on('chat-delete', ({ messageId }) => {
      deleteChatMessage(messageId);
    });

    // Error handling
    socket.on('error', ({ message }) => {
      console.error('Socket error:', message);
      alert(message);
    });

    return socket;
  }, [setConnectionStatus, setRoomLocked, addParticipant, removeParticipant, updateParticipant, addChatMessage, deleteChatMessage, updateRaisedHands, setIsHost]);

  const disconnect = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
  }, []);

  const joinRoom = useCallback((roomCode: string, name: string, token?: string) => {
    const socket = socketRef.current;
    if (!socket) return;

    socket.emit('join', { roomCode, name, token });
  }, []);

  const emit = useCallback(<T extends keyof SocketEvents>(
    event: T,
    ...args: Parameters<SocketEvents[T]>
  ) => {
    const socket = socketRef.current;
    if (!socket) return;

    (socket.emit as any)(event, ...args);
  }, []);

  const on = useCallback(<T extends keyof SocketEvents>(
    event: T,
    callback: SocketEvents[T]
  ) => {
    const socket = socketRef.current;
    if (!socket) return () => {};

    socket.on(event, callback as any);
    return () => {
      socket.off(event, callback as any);
    };
  }, []);

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    socket: socketRef.current,
    connect,
    disconnect,
    joinRoom,
    emit,
    on,
    isConnected: socketRef.current?.connected ?? false,
  };
}
