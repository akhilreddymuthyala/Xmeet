import { useCallback } from 'react';
import { useRoomStore } from '@/stores/roomStore';
import { useSocket } from '@/hooks/useSocket';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Monitor,
  Hand,
  Crown,
  MoreVertical,
  UserX,
  VolumeX,
  MessageSquare,
} from 'lucide-react';
import { getInitials } from '@/utils/helpers';
import { cn } from '@/lib/utils';

export function Sidebar() {
  const {
    participants,
    localParticipant,
    participantId: localId,
    isHost,
    raisedHands,
  } = useRoomStore();

  const { emit } = useSocket();

  const handleRemoveParticipant = useCallback((targetId: string) => {
    if (isHost && targetId !== localId) {
      emit('remove-participant', { targetId });
    }
  }, [isHost, localId, emit]);

  const handleRequestUnmute = useCallback((targetId: string) => {
    emit('request-unmute', { targetId });
  }, [emit]);

  const handleMuteParticipant = useCallback((targetId: string) => {
    // Note: This would require server support for forcing mute
    // For now, we just send a request
    emit('request-unmute', { targetId });
  }, [emit]);

  const allParticipants = [
    ...(localParticipant ? [localParticipant] : []),
    ...Object.values(participants).filter((p) => p.id !== localId),
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-slate-800">
        <h3 className="font-semibold text-slate-200">Participants</h3>
        <p className="text-sm text-slate-500">{allParticipants.length} people</p>
      </div>

      {/* Raised Hands Section */}
      {raisedHands.length > 0 && (
        <div className="p-3 bg-yellow-500/10 border-b border-slate-800">
          <p className="text-xs font-medium text-yellow-400 mb-2 flex items-center gap-1">
            <Hand className="h-3 w-3" />
            Raised Hands ({raisedHands.length})
          </p>
          <div className="flex flex-wrap gap-1">
            {raisedHands.map((p) => (
              <span
                key={p.id}
                className="text-xs px-2 py-1 bg-yellow-500/20 text-yellow-300 rounded"
              >
                {p.name}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Participant List */}
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {allParticipants.map((participant) => {
            const isLocal = participant.id === localId;
            const canManage = isHost && !isLocal;

            return (
              <div
                key={participant.id}
                className={cn(
                  'flex items-center gap-3 p-2 rounded-lg hover:bg-slate-800/50 group',
                  participant.isSpeaking && 'bg-green-500/10'
                )}
              >
                {/* Avatar */}
                <div className="relative">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-sm font-bold text-white">
                    {getInitials(participant.name)}
                  </div>
                  {participant.isSpeaking && (
                    <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 rounded-full border-2 border-slate-900" />
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="font-medium text-sm truncate">
                      {participant.name}
                    </span>
                    {isLocal && (
                      <span className="text-xs text-slate-500">(You)</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-xs text-slate-500">
                    {participant.isHost && (
                      <span className="flex items-center gap-0.5 text-blue-400">
                        <Crown className="h-3 w-3" />
                        Host
                      </span>
                    )}
                  </div>
                </div>

                {/* Status Icons */}
                <div className="flex items-center gap-1">
                  {participant.isMuted ? (
                    <MicOff className="h-4 w-4 text-red-400" />
                  ) : (
                    <Mic className="h-4 w-4 text-slate-600" />
                  )}
                  {!participant.hasVideo && (
                    <VideoOff className="h-4 w-4 text-slate-600" />
                  )}
                  {participant.screenSharing && (
                    <Monitor className="h-4 w-4 text-green-400" />
                  )}
                  {participant.raisedHand && (
                    <Hand className="h-4 w-4 text-yellow-400" />
                  )}
                </div>

                {/* Actions Menu */}
                {canManage && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 opacity-0 group-hover:opacity-100"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="bg-slate-800 border-slate-700">
                      {participant.isMuted ? (
                        <DropdownMenuItem
                          onClick={() => handleRequestUnmute(participant.id)}
                          className="text-slate-200 focus:bg-slate-700"
                        >
                          <Mic className="mr-2 h-4 w-4" />
                          Ask to unmute
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem
                          onClick={() => handleMuteParticipant(participant.id)}
                          className="text-slate-200 focus:bg-slate-700"
                        >
                          <VolumeX className="mr-2 h-4 w-4" />
                          Mute
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem
                        onClick={() => handleRequestUnmute(participant.id)}
                        className="text-slate-200 focus:bg-slate-700"
                      >
                        <MessageSquare className="mr-2 h-4 w-4" />
                        Send message
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => handleRemoveParticipant(participant.id)}
                        className="text-red-400 focus:bg-slate-700 focus:text-red-400"
                      >
                        <UserX className="mr-2 h-4 w-4" />
                        Remove
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}
