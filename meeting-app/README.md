# PrivacyMeet - Privacy-First Video Conferencing

A secure, privacy-focused video conferencing application with no accounts required. Built with WebRTC, Socket.IO, React, and Node.js.

## Features

- **No Accounts Required**: Join meetings with just a 6-digit room code
- **End-to-End Encrypted Chat**: Messages are encrypted in the browser before sending
- **High-Quality Video/Audio**: WebRTC peer-to-peer connections with 720p video
- **Screen Sharing**: Share your screen with participants
- **Host Controls**: Lock room, remove participants, end meeting
- **Real-time Chat**: Send encrypted messages with emoji support
- **Raise Hand**: Participants can signal they want to speak
- **Keyboard Shortcuts**: M (mute), C (camera), S (screen share), K (chat), H (hand raise)

## Tech Stack

### Frontend
- React 18 with TypeScript
- Vite for building
- Tailwind CSS for styling
- Socket.IO Client for signaling
- Zustand for state management
- shadcn/ui components

### Backend
- Node.js 18+ with ES modules
- Express 4 for HTTP server
- Socket.IO 4 for real-time signaling
- Redis for room state persistence
- JWT for authentication tokens

### WebRTC
- WebRTC RTCPeerConnection API
- Opus audio codec (48kHz)
- VP8/H.264 video codec
- Google's STUN servers
- Mesh topology for up to 4 participants

## Quick Start

### Prerequisites
- Node.js 18+
- Redis (or use Docker)
- npm or yarn

### Option 1: Using Docker (Recommended)

1. Clone the repository:
```bash
cd meeting-app
```

2. Set environment variables:
```bash
export JWT_SECRET="your-super-secret-jwt-key-change-this-32-bytes-minimum"
```

3. Start all services:
```bash
docker-compose up --build
```

4. Open http://localhost in your browser

### Option 2: Manual Setup

#### Backend

1. Navigate to backend:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Create .env file:
```bash
cp .env.example .env
# Edit .env with your settings
```

4. Start Redis:
```bash
docker run -p 6379:6379 redis:7-alpine
```

5. Start backend:
```bash
npm run dev
```

#### Frontend

1. Navigate to frontend:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Create .env file:
```bash
cp .env.example .env
```

4. Start frontend:
```bash
npm run dev
```

5. Open http://localhost:5173 in your browser

## Usage

1. **Create a Meeting**:
   - Enter your name
   - Click "New Meeting"
   - Share the 6-digit room code or link with others

2. **Join a Meeting**:
   - Enter your name
   - Enter the 6-digit room code
   - Click "Join"

3. **During the Meeting**:
   - Click the microphone button or press `M` to mute/unmute
   - Click the camera button or press `C` to turn camera on/off
   - Click the screen button or press `S` to share your screen
   - Click the chat button or press `K` to open chat
   - Click the hand button or press `H` to raise/lower hand

4. **Host Controls** (if you're the host):
   - Lock/unlock the room to prevent new joins
   - Remove participants
   - End the meeting for everyone

## Environment Variables

### Backend
- `PORT`: Server port (default: 3001)
- `REDIS_URL`: Redis connection URL
- `JWT_SECRET`: Secret key for JWT tokens
- `CORS_ORIGIN`: Allowed CORS origin
- `NODE_ENV`: Environment (development/production)

### Frontend
- `VITE_API_URL`: Backend API URL
- `VITE_STUN_SERVER`: STUN server URL
- `VITE_TURN_URL`: TURN server URL (optional)
- `VITE_TURN_USERNAME`: TURN username (optional)
- `VITE_TURN_PASSWORD`: TURN password (optional)

## Architecture

```
┌─────────────┐      WebSocket      ┌─────────────┐
│   Client    │ ◄─────────────────► │   Server    │
│  (React)    │                     │  (Node.js)  │
└──────┬──────┘                     └──────┬──────┘
       │                                    │
       │ WebRTC P2P                         │ Redis
       │                                    │
┌──────▼──────┐                     ┌──────▼──────┐
│   Client    │ ◄─────────────────► │    Redis    │
│  (React)    │   (Signaling)       │   (State)   │
└─────────────┘                     └─────────────┘
```

## Security

- **No Data Persistence**: Chat messages and room data are not stored permanently
- **End-to-End Encryption**: Chat messages are encrypted with AES-256-GCM
- **JWT Authentication**: Tokens are used for room authentication
- **Room Codes**: Random 6-digit alphanumeric codes (58M combinations)
- **Auto-Expiry**: Rooms expire after 24 hours of inactivity
- **HTTPS Required**: WebRTC requires HTTPS in production

## Production Deployment

### Important Security Steps

1. Change `JWT_SECRET` to a long random string (min 32 characters)
2. Enable HTTPS with Let's Encrypt
3. Set up a TURN server for NAT traversal (e.g., coturn or Twilio)
4. Configure CORS_ORIGIN to your production frontend URL
5. Set NODE_ENV=production
6. Enable Redis AUTH if using managed Redis

### Scaling

For larger groups (>4 people), consider:
- Using an SFU (Selective Forwarding Unit) like mediasoup or Janus
- Deploying multiple backend instances with Socket.IO Redis adapter
- Using a media server for better performance

## License

MIT License - feel free to use this project for personal or commercial purposes.

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
