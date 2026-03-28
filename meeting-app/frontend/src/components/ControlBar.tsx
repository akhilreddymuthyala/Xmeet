import { useState, useCallback, useEffect, useRef } from 'react';
import { useRoomStore } from '@/stores/roomStore';
import { useSocket } from '@/hooks/useSocket';
import { useWebRTC } from '@/hooks/useWebRTC';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Monitor,
  MonitorOff,
  MessageSquare,
  Hand,
  Users,
  PhoneOff,
  MoreVertical,
  Lock,
  Unlock,
  LogOut,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { getScreenShare } from '@/utils/media';

interface ControlBarProps {
  onToggleSidebar: () => void;
  showSidebar: boolean;
}

export function ControlBar({ onToggleSidebar, showSidebar }: ControlBarProps) {
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [showEndDialog, setShowEndDialog] = useState(false);

  const {
    localParticipant,
    isHost,
    isRoomLocked,
    isChatOpen,
    toggleChat,
    localStream,
    setScreenStream,
    screenStream,
    isScreenSharing,
    setIsScreenSharing,
    reset,
    updateParticipant,
  } = useRoomStore();

  // Derive states from localParticipant when available
  const isMuted = localParticipant?.isMuted ?? false;
  const isCameraOff = !(localParticipant?.hasVideo ?? true);

  const { emit } = useSocket();
  const { toggleAudio, toggleVideo, replaceTrackInAllPeers } = useWebRTC();
  const screenTrackRef = useRef<MediaStreamTrack | null>(null);

  // Toggle mute
  const handleToggleMute = useCallback(() => {
    const newMuted = !isMuted;
    toggleAudio(!newMuted);
    emit('toggle-mute', { muted: newMuted });
    // Update local participant state for UI consistency
    if (localParticipant) {
      updateParticipant(localParticipant.id, { isMuted: newMuted });
    }
  }, [isMuted, toggleAudio, emit, localParticipant, updateParticipant]);

  // Toggle camera
  const handleToggleCamera = useCallback(() => {
    const newCameraOff = !isCameraOff;
    toggleVideo(!newCameraOff);
    emit('toggle-camera', { hasVideo: !newCameraOff });
    // Update local participant state for UI consistency
    if (localParticipant) {
      updateParticipant(localParticipant.id, { hasVideo: !newCameraOff });
    }
  }, [isCameraOff, toggleVideo, emit, localParticipant, updateParticipant]);

  // Toggle screen share
  const handleToggleScreenShare = useCallback(async () => {
    if (isScreenSharing) {
      // Stop screen sharing
      if (screenTrackRef.current) {
        screenTrackRef.current.stop();
        screenTrackRef.current = null;
      }
      if (screenStream) {
        screenStream.getTracks().forEach((track) => track.stop());
        setScreenStream(null);
      }
      setIsScreenSharing(false);
      emit('stop-sharing');

      // Restore camera track
      if (localStream) {
        const cameraTrack = localStream.getVideoTracks()[0];
        if (cameraTrack) {
          replaceTrackInAllPeers(null, cameraTrack);
        }
      }
    } else {
      // Start screen sharing
      try {
        const stream = await getScreenShare();
        const screenTrack = stream.getVideoTracks()[0];
        screenTrackRef.current = screenTrack;

        // Replace camera track with screen track in all peers
        replaceTrackInAllPeers(localStream?.getVideoTracks()[0] || null, screenTrack);

        setScreenStream(stream);
        setIsScreenSharing(true);
        emit('start-sharing');

        // Handle browser's stop sharing button
        screenTrack.onended = () => {
          handleToggleScreenShare();
        };
      } catch (error) {
        console.error('Error starting screen share:', error);
      }
    }
  }, [isScreenSharing, localStream, screenStream, setScreenStream, setIsScreenSharing, emit, replaceTrackInAllPeers]);

  // Toggle hand raise
  const handleToggleHandRaise = useCallback(() => {
    const newRaised = !isHandRaised;
    setIsHandRaised(newRaised);
    emit('toggle-hand-raise', { raised: newRaised });
  }, [isHandRaised, emit]);

  // Toggle chat
  const handleToggleChat = useCallback(() => {
    toggleChat();
  }, [toggleChat]);

  // Lock/Unlock room
  const handleToggleLock = useCallback(() => {
    emit('lock-room', { locked: !isRoomLocked });
  }, [isRoomLocked, emit]);

  // End call
  const handleEndCall = useCallback(() => {
    if (isHost) {
      setShowEndDialog(true);
    } else {
      reset();
      window.location.href = '/';
    }
  }, [isHost, reset]);

  // End meeting for all (host only)
  const handleEndMeeting = useCallback(() => {
    emit('end-meeting');
    reset();
    window.location.href = '/';
  }, [emit, reset]);

  // Leave meeting
  const handleLeaveMeeting = useCallback(() => {
    reset();
    window.location.href = '/';
  }, [reset]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      switch (e.key.toLowerCase()) {
        case 'm':
          handleToggleMute();
          break;
        case 'c':
          handleToggleCamera();
          break;
        case 's':
          handleToggleScreenShare();
          break;
        case 'k':
          handleToggleChat();
          break;
        case 'h':
          handleToggleHandRaise();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleToggleMute, handleToggleCamera, handleToggleScreenShare, handleToggleChat, handleToggleHandRaise]);

  if (!localParticipant) return null;

  return (
    <TooltipProvider>
      <div className="h-20 bg-slate-900 border-t border-slate-800 flex items-center justify-between px-4 md:px-8">
        {/* Left: Meeting Info */}
        <div className="flex items-center gap-4">
          <span className="text-sm text-slate-400 hidden md:inline">
            Press <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-xs">M</kbd> for mute,{' '}
            <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-xs">C</kbd> for camera
          </span>
        </div>

        {/* Center: Main Controls */}
        <div className="flex items-center gap-2 md:gap-3">
          {/* Mute */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={isMuted ? 'destructive' : 'secondary'}
                size="icon"
                onClick={handleToggleMute}
                className={cn(
                  'w-12 h-12 rounded-full',
                  !isMuted && 'bg-slate-700 hover:bg-slate-600'
                )}
              >
                {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{isMuted ? 'Unmute' : 'Mute'} (M)</p>
            </TooltipContent>
          </Tooltip>

          {/* Camera */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={isCameraOff ? 'destructive' : 'secondary'}
                size="icon"
                onClick={handleToggleCamera}
                className={cn(
                  'w-12 h-12 rounded-full',
                  !isCameraOff && 'bg-slate-700 hover:bg-slate-600'
                )}
              >
                {isCameraOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{isCameraOff ? 'Turn on camera' : 'Turn off camera'} (C)</p>
            </TooltipContent>
          </Tooltip>

          {/* Screen Share */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={isScreenSharing ? 'default' : 'secondary'}
                size="icon"
                onClick={handleToggleScreenShare}
                className={cn(
                  'w-12 h-12 rounded-full',
                  !isScreenSharing && 'bg-slate-700 hover:bg-slate-600',
                  isScreenSharing && 'bg-green-600 hover:bg-green-700'
                )}
              >
                {isScreenSharing ? <Monitor className="h-5 w-5" /> : <MonitorOff className="h-5 w-5" />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{isScreenSharing ? 'Stop sharing' : 'Share screen'} (S)</p>
            </TooltipContent>
          </Tooltip>

          {/* Hand Raise */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={isHandRaised ? 'default' : 'secondary'}
                size="icon"
                onClick={handleToggleHandRaise}
                className={cn(
                  'w-12 h-12 rounded-full',
                  !isHandRaised && 'bg-slate-700 hover:bg-slate-600',
                  isHandRaised && 'bg-yellow-600 hover:bg-yellow-700'
                )}
              >
                {isHandRaised ? <Hand className="h-5 w-5" /> : <Hand className="h-5 w-5 opacity-50" />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{isHandRaised ? 'Lower hand' : 'Raise hand'} (H)</p>
            </TooltipContent>
          </Tooltip>

          {/* More Options */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="secondary"
                size="icon"
                className="w-12 h-12 rounded-full bg-slate-700 hover:bg-slate-600"
              >
                <MoreVertical className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" className="bg-slate-800 border-slate-700">
              {isHost && (
                <>
                  <DropdownMenuItem onClick={handleToggleLock} className="text-slate-200 focus:bg-slate-700">
                    {isRoomLocked ? <Unlock className="mr-2 h-4 w-4" /> : <Lock className="mr-2 h-4 w-4" />}
                    {isRoomLocked ? 'Unlock room' : 'Lock room'}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="bg-slate-700" />
                </>
              )}
              <DropdownMenuItem onClick={handleLeaveMeeting} className="text-slate-200 focus:bg-slate-700">
                <LogOut className="mr-2 h-4 w-4" />
                Leave meeting
              </DropdownMenuItem>
              {isHost && (
                <DropdownMenuItem
                  onClick={handleEndMeeting}
                  className="text-red-400 focus:bg-slate-700 focus:text-red-400"
                >
                  <PhoneOff className="mr-2 h-4 w-4" />
                  End meeting for all
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* End Call */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="destructive"
                size="icon"
                onClick={handleEndCall}
                className="w-12 h-12 rounded-full bg-red-600 hover:bg-red-700"
              >
                <PhoneOff className="h-5 w-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{isHost ? 'End meeting' : 'Leave meeting'}</p>
            </TooltipContent>
          </Tooltip>
        </div>

        {/* Right: Secondary Controls */}
        <div className="flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="secondary"
                size="icon"
                onClick={handleToggleChat}
                className={cn(
                  'w-10 h-10 rounded-full',
                  isChatOpen ? 'bg-blue-600 hover:bg-blue-700' : 'bg-slate-700 hover:bg-slate-600'
                )}
              >
                <MessageSquare className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Toggle chat (K)</p>
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="secondary"
                size="icon"
                onClick={onToggleSidebar}
                className={cn(
                  'w-10 h-10 rounded-full',
                  showSidebar ? 'bg-blue-600 hover:bg-blue-700' : 'bg-slate-700 hover:bg-slate-600'
                )}
              >
                <Users className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Toggle participants</p>
            </TooltipContent>
          </Tooltip>
        </div>
      </div>

      {/* End Meeting Dialog */}
      {showEndDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-slate-800 rounded-lg p-6 max-w-sm w-full mx-4">
            <h3 className="text-lg font-semibold mb-4">End Meeting?</h3>
            <p className="text-slate-400 mb-6">
              As the host, you can end the meeting for everyone or just leave.
            </p>
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setShowEndDialog(false)} className="flex-1">
                Cancel
              </Button>
              <Button variant="secondary" onClick={handleLeaveMeeting} className="flex-1">
                Leave
              </Button>
              <Button variant="destructive" onClick={handleEndMeeting} className="flex-1">
                End All
              </Button>
            </div>
          </div>
        </div>
      )}
    </TooltipProvider>
  );
}
