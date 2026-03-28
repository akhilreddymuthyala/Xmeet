import { useMemo } from 'react';
import { useRoomStore } from '@/stores/roomStore';
import { VideoTile } from './VideoTile';

export function VideoGrid() {
  const { participants, localParticipant, localStream, remoteStreams } = useRoomStore();

  // Calculate grid layout based on participant count
  const gridClass = useMemo(() => {
    const totalParticipants = Object.keys(participants).length + 1; // +1 for local

    if (totalParticipants === 1) {
      return 'grid-cols-1';
    } else if (totalParticipants === 2) {
      return 'grid-cols-1 md:grid-cols-2';
    } else if (totalParticipants <= 4) {
      return 'grid-cols-2';
    } else {
      return 'grid-cols-2 md:grid-cols-3';
    }
  }, [participants]);

  const tileSize = useMemo(() => {
    const totalParticipants = Object.keys(participants).length + 1;

    if (totalParticipants === 1) {
      return 'h-full max-h-[calc(100vh-200px)]';
    } else if (totalParticipants === 2) {
      return 'h-[calc(50vh-100px)] md:h-[calc(100vh-200px)]';
    } else {
      return 'h-[calc(50vh-100px)]';
    }
  }, [participants]);

  return (
    <div className={`grid ${gridClass} gap-4 h-full`}>
      {/* Local video */}
      {localParticipant && (
        <VideoTile
          participant={localParticipant}
          stream={localStream}
          isLocal={true}
          className={tileSize}
        />
      )}

      {/* Remote videos */}
      {Object.values(participants).map((participant) => (
        <VideoTile
          key={participant.id}
          participant={participant}
          stream={remoteStreams[participant.id] || null}
          isLocal={false}
          className={tileSize}
        />
      ))}
    </div>
  );
}
