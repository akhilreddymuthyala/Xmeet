export interface Participant {
  id: string;
  name: string;
  isHost: boolean;
  isMuted: boolean;
  hasVideo: boolean;
  screenSharing: boolean;
  raisedHand: boolean;
  volume: number;
  isSpeaking: boolean;
  joinedAt: number;
}

export interface ChatMessage {
  id: string;
  participantId: string;
  name: string;
  content: string;
  encrypted?: boolean;
  timestamp: number;
}

export interface RoomState {
  roomCode: string | null;
  participantId: string | null;
  participants: Record<string, Participant>;
  localParticipant: Participant | null;
  isHost: boolean;
  isRoomLocked: boolean;
  chatMessages: ChatMessage[];
  isChatOpen: boolean;
  raisedHands: Participant[];
  localStream: MediaStream | null;
  screenStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  isScreenSharing: boolean;
  connectionStatus: 'connecting' | 'connected' | 'disconnected' | 'error';
}

export interface PeerConnection {
  peer: RTCPeerConnection;
  participantId: string;
}

export interface WebRTCConfig {
  iceServers: RTCIceServer[];
  iceTransportPolicy: RTCIceTransportPolicy;
  bundlePolicy: RTCBundlePolicy;
  rtcpMuxPolicy: RTCRtcpMuxPolicy;
}

export interface SocketEvents {
  // Client -> Server
  join: (data: { roomCode: string; name: string; token?: string }) => void;
  offer: (data: { targetId: string; offer: RTCSessionDescriptionInit }) => void;
  answer: (data: { targetId: string; answer: RTCSessionDescriptionInit }) => void;
  'ice-candidate': (data: { targetId: string; candidate: RTCIceCandidateInit }) => void;
  'toggle-mute': (data: { muted: boolean }) => void;
  'toggle-camera': (data: { hasVideo: boolean }) => void;
  'start-sharing': () => void;
  'stop-sharing': () => void;
  'toggle-hand-raise': (data: { raised: boolean }) => void;
  'audio-activity': (data: { volume: number }) => void;
  speaking: (data: { isSpeaking: boolean }) => void;
  'chat-message': (data: { content: string; encrypted?: boolean }) => void;
  'chat-delete': (data: { messageId: string }) => void;
  'lock-room': (data: { locked: boolean }) => void;
  'remove-participant': (data: { targetId: string }) => void;
  'end-meeting': () => void;
  'request-unmute': (data: { targetId: string }) => void;
  'mute-all': () => void;
  reaction: (data: { reaction: string }) => void;

  // Server -> Client
  'room-joined': (data: {
    roomCode: string;
    participantId: string;
    participants: Participant[];
    isHost: boolean;
    locked: boolean;
  }) => void;
  'participant-joined': (participant: Participant) => void;
  'participant-left': (data: { participantId: string; name: string }) => void;
  'participant-muted': (data: { participantId: string; muted: boolean }) => void;
  'participant-camera-toggled': (data: { participantId: string; hasVideo: boolean }) => void;
  'participant-speaking': (data: { participantId: string; isSpeaking: boolean; name: string }) => void;
  'participant-started-sharing': (data: { participantId: string }) => void;
  'participant-stopped-sharing': (data: { participantId: string }) => void;
  'participant-audio-activity': (data: { participantId: string; volume: number }) => void;
  'participant-updated': (data: { participantId: string; isHost: boolean }) => void;
  'host-assigned': () => void;
  'hand-raised': (data: { participantId: string; raised: boolean; name: string }) => void;
  'hand-raised-update': (raisedHands: Participant[]) => void;
  'room-locked': () => void;
  'room-unlocked': () => void;
  'meeting-ended': () => void;
  'removed-from-room': () => void;
  'unmute-requested': (data: { fromId: string; fromName: string }) => void;
  'mute-all-requested': () => void;
  offer: (data: { fromId: string; offer: RTCSessionDescriptionInit }) => void;
  answer: (data: { fromId: string; answer: RTCSessionDescriptionInit }) => void;
  'ice-candidate': (data: { fromId: string; candidate: RTCIceCandidateInit }) => void;
  'chat-message': (message: ChatMessage) => void;
  'chat-delete': (data: { messageId: string; deletedBy: string }) => void;
  reaction: (data: { fromId: string; reaction: string }) => void;
  error: (data: { message: string }) => void;
}
