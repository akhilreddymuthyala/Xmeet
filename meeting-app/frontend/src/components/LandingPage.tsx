import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Video, Shield, Users, Zap, Copy, Check, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { API_URL } from '@/utils/constants';
import { normalizeRoomCode, copyToClipboard } from '@/utils/helpers';

export function LandingPage() {
  const navigate = useNavigate();
  const [roomCode, setRoomCode] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [newRoomCode, setNewRoomCode] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  // Load display name from localStorage
  useEffect(() => {
    const savedName = localStorage.getItem('displayName');
    if (savedName) {
      setDisplayName(savedName);
    }
  }, []);

  const handleCreateRoom = async () => {
    if (!displayName.trim()) {
      setError('Please enter your name');
      return;
    }

    setIsCreating(true);
    setError('');

    try {
      const response = await fetch(`${API_URL}/api/rooms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) {
        throw new Error('Failed to create room');
      }

      const data = await response.json();
      setNewRoomCode(data.code);
      localStorage.setItem('displayName', displayName);
    } catch (err) {
      setError('Failed to create room. Please try again.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoinRoom = async () => {
    if (!displayName.trim()) {
      setError('Please enter your name');
      return;
    }

    if (!roomCode.trim()) {
      setError('Please enter a room code');
      return;
    }

    setIsJoining(true);
    setError('');

    try {
      const normalizedCode = normalizeRoomCode(roomCode);
      const response = await fetch(`${API_URL}/api/rooms/${normalizedCode}/exists`);
      const data = await response.json();

      if (!data.exists) {
        setError('Meeting not found. Please check the room code.');
        setIsJoining(false);
        return;
      }

      localStorage.setItem('displayName', displayName);
      navigate(`/room/${normalizedCode}?name=${encodeURIComponent(displayName)}`);
    } catch (err) {
      setError('Failed to join room. Please try again.');
      setIsJoining(false);
    }
  };

  const handleEnterRoom = () => {
    if (newRoomCode) {
      navigate(`/room/${newRoomCode}?name=${encodeURIComponent(displayName)}`);
    }
  };

  const handleCopyCode = async () => {
    if (newRoomCode) {
      const success = await copyToClipboard(newRoomCode);
      if (success) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    }
  };

  const handleCopyLink = async () => {
    if (newRoomCode) {
      const link = `${window.location.origin}/room/${newRoomCode}`;
      const success = await copyToClipboard(link);
      if (success) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      {/* Header */}
      <header className="border-b border-slate-800/50 bg-slate-950/50 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-purple-600">
              <Video className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
              PrivacyMeet
            </span>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="container mx-auto px-4 py-12 md:py-20">
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-16 items-center">
          {/* Left: Info */}
          <div className="space-y-8">
            <div className="space-y-4">
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold leading-tight">
                Secure video calls{' '}
                <span className="bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                  without compromise
                </span>
              </h1>
              <p className="text-lg text-slate-400 max-w-lg">
                Privacy-first video conferencing with no accounts required. 
                End-to-end encrypted chat. Your data stays yours.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800/50">
                  <Shield className="h-5 w-5 text-green-400" />
                </div>
                <div>
                  <p className="font-medium">Private</p>
                  <p className="text-sm text-slate-500">No accounts</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800/50">
                  <Users className="h-5 w-5 text-blue-400" />
                </div>
                <div>
                  <p className="font-medium">Group calls</p>
                  <p className="text-sm text-slate-500">Up to 4 people</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800/50">
                  <Zap className="h-5 w-5 text-yellow-400" />
                </div>
                <div>
                  <p className="font-medium">Fast</p>
                  <p className="text-sm text-slate-500">Low latency</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Join/Create Card */}
          <Card className="border-slate-800 bg-slate-900/50 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Join or create a meeting</CardTitle>
              <CardDescription className="text-slate-400">
                No account required. Just enter your name and go.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {error && (
                <div className="rounded-lg bg-red-500/10 border border-red-500/20 p-3 text-sm text-red-400">
                  {error}
                </div>
              )}

              {/* Display Name */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Your name</label>
                <Input
                  placeholder="Enter your name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="bg-slate-800/50 border-slate-700"
                  maxLength={30}
                />
              </div>

              {!newRoomCode ? (
                <>
                  {/* Join Existing */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Room code</label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Enter 6-digit code (e.g., ABC123)"
                        value={roomCode}
                        onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                        className="bg-slate-800/50 border-slate-700 uppercase"
                        maxLength={6}
                      />
                      <Button
                        onClick={handleJoinRoom}
                        disabled={isJoining || !roomCode.trim()}
                        className="bg-blue-600 hover:bg-blue-700"
                      >
                        {isJoining ? (
                          'Joining...'
                        ) : (
                          <>
                            Join
                            <ArrowRight className="ml-2 h-4 w-4" />
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  {/* Divider */}
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-slate-700"></div>
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-slate-900 px-2 text-slate-500">Or</span>
                    </div>
                  </div>

                  {/* Create New */}
                  <Button
                    onClick={handleCreateRoom}
                    disabled={isCreating}
                    variant="outline"
                    className="w-full border-slate-700 hover:bg-slate-800"
                  >
                    <Video className="mr-2 h-4 w-4" />
                    {isCreating ? 'Creating...' : 'New Meeting'}
                  </Button>
                </>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-lg bg-green-500/10 border border-green-500/20 p-4">
                    <p className="text-sm text-green-400 mb-2">Room created successfully!</p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 bg-slate-800 px-3 py-2 rounded text-lg font-mono tracking-wider">
                        {newRoomCode}
                      </code>
                      <Button
                        size="icon"
                        variant="outline"
                        onClick={handleCopyCode}
                        className="border-slate-700"
                      >
                        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      onClick={handleCopyLink}
                      variant="outline"
                      className="flex-1 border-slate-700 hover:bg-slate-800"
                    >
                      <Copy className="mr-2 h-4 w-4" />
                      Copy Link
                    </Button>
                    <Button
                      onClick={handleEnterRoom}
                      className="flex-1 bg-blue-600 hover:bg-blue-700"
                    >
                      Enter Room
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </div>

                  <Button
                    onClick={() => setNewRoomCode(null)}
                    variant="ghost"
                    className="w-full text-slate-400"
                  >
                    Create another room
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/50 mt-auto">
        <div className="container mx-auto px-4 py-6">
          <p className="text-center text-sm text-slate-500">
            PrivacyMeet - Secure, private video conferencing. No data stored.
          </p>
        </div>
      </footer>
    </div>
  );
}
