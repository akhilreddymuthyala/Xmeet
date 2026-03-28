import { useEffect, useState, useCallback } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { useRoomStore } from '@/stores/roomStore';
import { useSocket } from '@/hooks/useSocket';
import { useWebRTC } from '@/hooks/useWebRTC';
import { useKeyboard } from '@/hooks/useKeyboard';
import { VideoGrid } from './VideoGrid';
import { ControlBar } from './ControlBar';
import { Sidebar } from './Sidebar';
import { ChatPanel } from './ChatPanel';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';

export function MeetingRoom() {
  const { code } = useParams<{ code: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const displayName = searchParams.get('name') || 'Anonymous';

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [showSidebar, setShowSidebar] = useState(true);

  const {
    roomCode,
    setRoomCode,
    setParticipantId,
    setLocalParticipant,
    localStream,
    isHost,
    connectionStatus,
    reset,
  } = useRoomStore();

  const { connect, disconnect, joinRoom, on } = useSocket();
  const { initLocalMedia, setIsInitialized } = useWebRTC();

  // Initialize meeting
  useEffect(() => {
    const initMeeting = async () => {
      if (!code) {
        setError('Invalid room code');
        return;
      }

      try {
        setIsLoading(true);
        setRoomCode(code);

        // Initialize local media
        await initLocalMedia(true, true);

        // Connect socket
        const socket = connect();

        // Wait for connection
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(() => {
            reject(new Error('Cannot connect to server. Please check if the backend is running.'));
          }, 10000);

          socket?.on('connect', () => {
            clearTimeout(timeout);
            resolve();
          });

          socket?.on('connect_error', (err) => {
            clearTimeout(timeout);
            reject(new Error('Failed to connect to server. Please ensure the backend server is running on port 3001.'));
          });
        });

        // Join room
        joinRoom(code, displayName);

        // Wait for room-joined event
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(() => {
            reject(new Error('Failed to join room within timeout. The room may be full, locked, or the server encountered an error.'));
          }, 10000);

          const unsubscribe = on('room-joined', (data) => {
            clearTimeout(timeout);
            console.log('Successfully joined room:', data);
            setParticipantId(data.participantId);
            setLocalParticipant({
              id: data.participantId,
              name: displayName,
              isHost: data.isHost,
              isMuted: false,
              hasVideo: true,
              screenSharing: false,
              raisedHand: false,
              volume: 0,
              isSpeaking: false,
              joinedAt: Date.now(),
            });
            resolve();
          });

          return () => unsubscribe();
        });

        setIsInitialized(true);
        setIsLoading(false);
      } catch (err) {
        console.error('Error initializing meeting:', err);
        setError('Failed to join meeting. Please try again.');
        setIsLoading(false);
      }
    };

    initMeeting();

    return () => {
      reset();
      disconnect();
    };
  }, [code, displayName, connect, disconnect, joinRoom, initLocalMedia, setRoomCode, setParticipantId, setLocalParticipant, setIsInitialized, on, reset]);

  // Handle errors from socket
  useEffect(() => {
    const unsubscribe = on('error', ({ message }) => {
      console.error('Socket error event:', message);
      setError(message);
    });
    return unsubscribe;
  }, [on]);

  // Handle connection status changes
  useEffect(() => {
    if (connectionStatus === 'error') {
      setError('Connection lost. Please refresh the page or check your internet connection.');
    }
  }, [connectionStatus]);

  // Keyboard shortcuts
  useKeyboard({
    m: () => {
      // Toggle mute - handled in ControlBar
    },
    c: () => {
      // Toggle camera - handled in ControlBar
    },
    s: () => {
      // Toggle screen share - handled in ControlBar
    },
    k: () => {
      // Toggle chat - handled in ControlBar
    },
    h: () => {
      // Toggle hand raise - handled in ControlBar
    },
  }, !isLoading);

  const handleToggleSidebar = useCallback(() => {
    setShowSidebar((prev) => !prev);
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="h-12 w-12 animate-spin text-blue-500 mx-auto" />
          <p className="text-slate-400">Joining meeting...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-center space-y-4 max-w-md px-4">
          <div className="text-red-500 text-xl">⚠️</div>
          <h2 className="text-xl font-semibold">Error</h2>
          <p className="text-slate-400">{error}</p>
          <Button onClick={() => navigate('/')} className="bg-blue-600 hover:bg-blue-700">
            Go Back
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-slate-950 flex flex-col overflow-hidden">
      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Video Area */}
        <div className="flex-1 flex flex-col">
          {/* Status Bar */}
          <div className="h-12 bg-slate-900/80 backdrop-blur-sm border-b border-slate-800 flex items-center justify-between px-4">
            <div className="flex items-center gap-4">
              <span className="text-sm font-medium text-slate-300">
                Room: <span className="text-white font-mono">{code}</span>
              </span>
              {isHost && (
                <span className="text-xs bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded">
                  Host
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <div
                className={`w-2 h-2 rounded-full ${
                  connectionStatus === 'connected'
                    ? 'bg-green-500'
                    : connectionStatus === 'connecting'
                    ? 'bg-yellow-500'
                    : 'bg-red-500'
                }`}
              />
              <span className="text-xs text-slate-400 capitalize">{connectionStatus}</span>
            </div>
          </div>

          {/* Video Grid */}
          <div className="flex-1 p-4 overflow-auto">
            <VideoGrid />
          </div>
        </div>

        {/* Sidebar */}
        {showSidebar && (
          <div className="w-80 border-l border-slate-800 bg-slate-900/50 flex flex-col">
            <Sidebar />
          </div>
        )}

        {/* Chat Panel */}
        <ChatPanel />
      </div>

      {/* Control Bar */}
      <ControlBar onToggleSidebar={handleToggleSidebar} showSidebar={showSidebar} />
    </div>
  );
}
