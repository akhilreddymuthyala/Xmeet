import { useState, useRef, useEffect, useCallback } from 'react';
import { useRoomStore } from '@/stores/roomStore';
import { useSocket } from '@/hooks/useSocket';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Send, Lock, Unlock, Smile, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatTime } from '@/utils/helpers';
import { encryptMessage, decryptMessage, deriveKey, isCryptoAvailable } from '@/utils/crypto';

const EMOJIS = ['👍', '❤️', '😂', '🎉', '🤔', '👏', '🔥', '👎'];

export function ChatPanel() {
  const [message, setMessage] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [encryptionEnabled, setEncryptionEnabled] = useState(true);
  const [encryptionKey, setEncryptionKey] = useState<CryptoKey | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const {
    isChatOpen,
    chatMessages,
    participantId: localId,
    roomCode,
  } = useRoomStore();

  const { emit } = useSocket();

  // Initialize encryption key
  useEffect(() => {
    if (roomCode && isCryptoAvailable()) {
      deriveKey(roomCode).then((key) => {
        setEncryptionKey(key);
      });
    }
  }, [roomCode]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chatMessages]);

  // Focus input when chat opens
  useEffect(() => {
    if (isChatOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isChatOpen]);

  const handleSendMessage = useCallback(async () => {
    if (!message.trim()) return;

    let content = message.trim();
    let encrypted = false;

    // Encrypt if enabled
    if (encryptionEnabled && encryptionKey && isCryptoAvailable()) {
      try {
        const encryptedData = await encryptMessage(content, encryptionKey);
        content = JSON.stringify(encryptedData);
        encrypted = true;
      } catch (error) {
        console.error('Encryption failed:', error);
      }
    }

    emit('chat-message', { content, encrypted });
    setMessage('');
    setShowEmojiPicker(false);
  }, [message, encryptionEnabled, encryptionKey, emit]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  }, [handleSendMessage]);

  const handleEmojiClick = useCallback((emoji: string) => {
    setMessage((prev) => prev + emoji);
    inputRef.current?.focus();
  }, []);

  const handleDeleteMessage = useCallback((messageId: string) => {
    emit('chat-delete', { messageId });
  }, [emit]);

  // Decrypt message content
  const getMessageContent = useCallback(async (msg: typeof chatMessages[0]) => {
    if (!msg.encrypted || !encryptionKey) {
      return msg.content;
    }

    try {
      const encryptedData = JSON.parse(msg.content);
      return await decryptMessage(encryptedData, encryptionKey);
    } catch {
      return '[Encrypted message]';
    }
  }, [encryptionKey]);

  // Component to display decrypted message
  function MessageContent({ msg }: { msg: typeof chatMessages[0] }) {
    const [content, setContent] = useState(msg.encrypted ? 'Decrypting...' : msg.content);

    useEffect(() => {
      if (msg.encrypted) {
        getMessageContent(msg).then(setContent);
      }
    }, [msg]);

    return <span>{content}</span>;
  }

  if (!isChatOpen) return null;

  return (
    <div className="w-80 border-l border-slate-800 bg-slate-900/50 flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-slate-200">Chat</h3>
          <p className="text-xs text-slate-500">
            {encryptionEnabled ? (
              <span className="flex items-center gap-1 text-green-400">
                <Lock className="h-3 w-3" />
                End-to-end encrypted
              </span>
            ) : (
              <span className="flex items-center gap-1 text-slate-500">
                <Unlock className="h-3 w-3" />
                Not encrypted
              </span>
            )}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setEncryptionEnabled(!encryptionEnabled)}
          className={cn(
            'h-8 w-8',
            encryptionEnabled ? 'text-green-400' : 'text-slate-500'
          )}
        >
          {encryptionEnabled ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
        </Button>
      </div>

      {/* Messages */}
      <ScrollArea ref={scrollRef} className="flex-1 p-4">
        <div className="space-y-4">
          {chatMessages.length === 0 ? (
            <div className="text-center text-slate-500 py-8">
              <p>No messages yet</p>
              <p className="text-sm">Start the conversation!</p>
            </div>
          ) : (
            chatMessages.map((msg) => {
              const isOwn = msg.participantId === localId;

              return (
                <div
                  key={msg.id}
                  className={cn(
                    'flex flex-col',
                    isOwn ? 'items-end' : 'items-start'
                  )}
                >
                  <div
                    className={cn(
                      'max-w-[85%] rounded-lg px-3 py-2',
                      isOwn
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-700 text-slate-200'
                    )}
                  >
                    {!isOwn && (
                      <p className="text-xs font-medium text-slate-400 mb-1">
                        {msg.name}
                      </p>
                    )}
                    <p className="text-sm break-words">
                      <MessageContent msg={msg} />
                    </p>
                    <div className="flex items-center gap-1 mt-1">
                      <span className="text-[10px] opacity-70">
                        {formatTime(msg.timestamp)}
                      </span>
                      {msg.encrypted && (
                        <Lock className="h-3 w-3 opacity-70" />
                      )}
                    </div>
                  </div>

                  {/* Delete button for own messages */}
                  {isOwn && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeleteMessage(msg.id)}
                      className="h-6 w-6 mt-1 opacity-0 hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="h-3 w-3 text-slate-500" />
                    </Button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </ScrollArea>

      {/* Input Area */}
      <div className="p-4 border-t border-slate-800 space-y-2">
        {/* Emoji Picker */}
        {showEmojiPicker && (
          <div className="flex flex-wrap gap-1 p-2 bg-slate-800 rounded-lg">
            {EMOJIS.map((emoji) => (
              <button
                key={emoji}
                onClick={() => handleEmojiClick(emoji)}
                className="w-8 h-8 flex items-center justify-center hover:bg-slate-700 rounded transition-colors"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            className="h-10 w-10 shrink-0"
          >
            <Smile className="h-5 w-5" />
          </Button>

          <Input
            ref={inputRef}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            className="bg-slate-800 border-slate-700"
          />

          <Button
            onClick={handleSendMessage}
            disabled={!message.trim()}
            size="icon"
            className="h-10 w-10 shrink-0 bg-blue-600 hover:bg-blue-700"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
