import { useRef, useEffect, useState } from 'react';
import { MicOff, VideoOff, Monitor, Hand } from 'lucide-react';
import { Participant } from '@/types';
import { getInitials } from '@/utils/helpers';
import { cn } from '@/lib/utils';

interface VideoTileProps {
  participant: Participant;
  stream: MediaStream | null;
  isLocal: boolean;
  className?: string;
}

export function VideoTile({ participant, stream, isLocal, className }: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isVideoReady, setIsVideoReady] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
      // Wait for metadata to load before marking as ready and playing
      const video = videoRef.current;
      const handleLoadedMetadata = () => {
        setIsVideoReady(true);
        video.play().catch(err => {
          console.warn('Video autoplay failed:', err);
        });
      };
      const handleError = (e: Event) => {
        console.error('Video element error:', e);
        setHasError(true);
        setIsVideoReady(false);
      };
      video.addEventListener('loadedmetadata', handleLoadedMetadata);
      video.addEventListener('error', handleError);
      return () => {
        video.removeEventListener('loadedmetadata', handleLoadedMetadata);
        video.removeEventListener('error', handleError);
      };
    } else {
      setIsVideoReady(false);
    }
  }, [stream]);

  // Check if stream has video tracks
  const hasVideoTrack = stream ? stream.getVideoTracks().length > 0 : false;
  const shouldShowVideo = participant.hasVideo && hasVideoTrack && isVideoReady && !hasError;

  const showAvatar = !shouldShowVideo;

  return (
    <div
      className={cn(
        'video-tile relative rounded-xl overflow-hidden bg-slate-800',
        participant.isSpeaking && 'speaking ring-2 ring-green-500',
        className
      )}
    >
      {/* Video Element */}
      {shouldShowVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className="w-full h-full object-cover"
        />
      ) : (
        /* Avatar Placeholder */
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-700 to-slate-800">
          <div className="flex flex-col items-center gap-3">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-3xl font-bold text-white">
              {getInitials(participant.name)}
            </div>
            <span className="text-slate-400">{participant.name}</span>
          </div>
        </div>
      )}

      {/* Name Badge */}
      <div className="absolute bottom-3 left-3 flex items-center gap-2">
        <span className="px-2 py-1 rounded-md bg-black/60 text-white text-sm font-medium backdrop-blur-sm">
          {participant.name} {isLocal && '(You)'}
        </span>
        {participant.isHost && (
          <span className="px-2 py-1 rounded-md bg-blue-500/80 text-white text-xs font-medium">
            Host
          </span>
        )}
      </div>

      {/* Status Icons */}
      <div className="absolute top-3 right-3 flex flex-col gap-2">
        {participant.isMuted && (
          <div className="w-8 h-8 rounded-full bg-red-500/80 flex items-center justify-center">
            <MicOff className="w-4 h-4 text-white" />
          </div>
        )}
        {!participant.hasVideo && (
          <div className="w-8 h-8 rounded-full bg-slate-600/80 flex items-center justify-center">
            <VideoOff className="w-4 h-4 text-white" />
          </div>
        )}
        {participant.screenSharing && (
          <div className="w-8 h-8 rounded-full bg-green-500/80 flex items-center justify-center">
            <Monitor className="w-4 h-4 text-white" />
          </div>
        )}
        {participant.raisedHand && (
          <div className="w-8 h-8 rounded-full bg-yellow-500/80 flex items-center justify-center">
            <Hand className="w-4 h-4 text-white" />
          </div>
        )}
      </div>

      {/* Speaking Indicator */}
      {participant.isSpeaking && (
        <div className="absolute bottom-3 right-3">
          <div className="flex items-end gap-0.5 h-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="w-1 bg-green-400 rounded-full animate-pulse"
                style={{
                  height: `${Math.random() * 100}%`,
                  animationDelay: `${i * 0.1}s`,
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
