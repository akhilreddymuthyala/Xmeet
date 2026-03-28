import { WebRTCConfig } from '@/types';

export const STUN_SERVERS: RTCIceServer[] = [
  { urls: import.meta.env.VITE_STUN_SERVER || 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
];

export const TURN_SERVERS: RTCIceServer[] = [];

if (import.meta.env.VITE_TURN_URL) {
  TURN_SERVERS.push({
    urls: import.meta.env.VITE_TURN_URL,
    username: import.meta.env.VITE_TURN_USERNAME || '',
    credential: import.meta.env.VITE_TURN_PASSWORD || '',
  });
}

export const WEBRTC_CONFIG: WebRTCConfig = {
  iceServers: [...STUN_SERVERS, ...TURN_SERVERS],
  iceTransportPolicy: 'all',
  bundlePolicy: 'max-bundle',
  rtcpMuxPolicy: 'require',
};

export const MEDIA_CONSTRAINTS = {
  video: {
    width: { min: 640, ideal: 1280, max: 1920 },
    height: { min: 480, ideal: 720, max: 1080 },
    frameRate: { min: 15, ideal: 30, max: 60 },
  },
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    sampleRate: 48000,
    channelCount: 2,
  },
};

export const SCREEN_SHARE_CONSTRAINTS = {
  video: {
    cursor: 'always',
    displaySurface: 'monitor',
  },
  audio: false,
};

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export const REACTIONS = ['👏', '❤️', '😂', '👍', '🎉', '🤔', '👎', '🔥'];

export const KEYBOARD_SHORTCUTS = {
  mute: 'm',
  camera: 'c',
  screenShare: 's',
  chat: 'k',
  handRaise: 'h',
  fullscreen: 'f',
};
