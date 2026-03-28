import { create } from 'zustand';
import { Participant, ChatMessage } from '@/types';

interface RoomState {
  // Room info
  roomCode: string | null;
  participantId: string | null;
  isHost: boolean;
  isRoomLocked: boolean;
  connectionStatus: 'connecting' | 'connected' | 'disconnected' | 'error';

  // Participants
  participants: Record<string, Participant>;
  localParticipant: Participant | null;
  raisedHands: Participant[];

  // Media
  localStream: MediaStream | null;
  screenStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  isScreenSharing: boolean;

  // Chat
  chatMessages: ChatMessage[];
  isChatOpen: boolean;

  // Actions
  setRoomCode: (code: string | null) => void;
  setParticipantId: (id: string | null) => void;
  setIsHost: (isHost: boolean) => void;
  setRoomLocked: (locked: boolean) => void;
  setConnectionStatus: (status: 'connecting' | 'connected' | 'disconnected' | 'error') => void;

  // Participant actions
  setLocalParticipant: (participant: Participant | null) => void;
  addParticipant: (participant: Participant) => void;
  updateParticipant: (id: string, updates: Partial<Participant>) => void;
  removeParticipant: (id: string) => void;
  setParticipants: (participants: Participant[]) => void;
  updateRaisedHands: () => void;

  // Media actions
  setLocalStream: (stream: MediaStream | null) => void;
  setScreenStream: (stream: MediaStream | null) => void;
  addRemoteStream: (participantId: string, stream: MediaStream) => void;
  removeRemoteStream: (participantId: string) => void;
  setIsScreenSharing: (sharing: boolean) => void;

  // Chat actions
  addChatMessage: (message: ChatMessage) => void;
  deleteChatMessage: (id: string) => void;
  setChatOpen: (open: boolean) => void;
  toggleChat: () => void;

  // Reset
  reset: () => void;
}

const initialState = {
  roomCode: null,
  participantId: null,
  isHost: false,
  isRoomLocked: false,
  connectionStatus: 'connecting' as const,
  participants: {},
  localParticipant: null,
  raisedHands: [],
  localStream: null,
  screenStream: null,
  remoteStreams: {},
  isScreenSharing: false,
  chatMessages: [],
  isChatOpen: false,
};

export const useRoomStore = create<RoomState>((set, get) => ({
  ...initialState,

  setRoomCode: (code) => set({ roomCode: code }),
  setParticipantId: (id) => set({ participantId: id }),
  setIsHost: (isHost) => set({ isHost }),
  setRoomLocked: (locked) => set({ isRoomLocked: locked }),
  setConnectionStatus: (status) => set({ connectionStatus: status }),

  setLocalParticipant: (participant) => set({ localParticipant: participant }),

  addParticipant: (participant) =>
    set((state) => ({
      participants: { ...state.participants, [participant.id]: participant },
    })),

  updateParticipant: (id, updates) =>
    set((state) => ({
      participants: {
        ...state.participants,
        [id]: { ...state.participants[id], ...updates },
      },
    })),

  removeParticipant: (id) =>
    set((state) => {
      const { [id]: _, ...rest } = state.participants;
      const { [id]: __, ...remoteStreams } = state.remoteStreams;
      return { participants: rest, remoteStreams };
    }),

  setParticipants: (participants) =>
    set({
      participants: participants.reduce(
        (acc, p) => ({ ...acc, [p.id]: p }),
        {}
      ),
    }),

  updateRaisedHands: () =>
    set((state) => ({
      raisedHands: Object.values(state.participants).filter((p) => p.raisedHand),
    })),

  setLocalStream: (stream) => set({ localStream: stream }),
  setScreenStream: (stream) => set({ screenStream: stream }),

  addRemoteStream: (participantId, stream) =>
    set((state) => ({
      remoteStreams: { ...state.remoteStreams, [participantId]: stream },
    })),

  removeRemoteStream: (participantId) =>
    set((state) => {
      const { [participantId]: _, ...rest } = state.remoteStreams;
      return { remoteStreams: rest };
    }),

  setIsScreenSharing: (sharing) => set({ isScreenSharing: sharing }),

  addChatMessage: (message) =>
    set((state) => ({
      chatMessages: [...state.chatMessages, message],
    })),

  deleteChatMessage: (id) =>
    set((state) => ({
      chatMessages: state.chatMessages.filter((m) => m.id !== id),
    })),

  setChatOpen: (open) => set({ isChatOpen: open }),
  toggleChat: () => set((state) => ({ isChatOpen: !state.isChatOpen })),

  reset: () => {
    const state = get();
    // Stop all media streams
    if (state.localStream) {
      state.localStream.getTracks().forEach((track) => track.stop());
    }
    if (state.screenStream) {
      state.screenStream.getTracks().forEach((track) => track.stop());
    }
    Object.values(state.remoteStreams).forEach((stream) => {
      stream.getTracks().forEach((track) => track.stop());
    });
    set(initialState);
  },
}));
