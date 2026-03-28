import { useEffect, useRef, useCallback, useState } from 'react';
import { WEBRTC_CONFIG } from '@/utils/constants';
import { useRoomStore } from '@/stores/roomStore';
import { useSocket } from './useSocket';

interface PeerConnection {
  peer: RTCPeerConnection;
  participantId: string;
}

export function useWebRTC() {
  const peersRef = useRef<Map<string, PeerConnection>>(new Map());
  const [isInitialized, setIsInitialized] = useState(false);
  const {
    localStream,
    setLocalStream,
    addRemoteStream,
    removeRemoteStream,
    participants,
    participantId: localParticipantId,
  } = useRoomStore();
  const { on, emit } = useSocket();

  // Create a new peer connection
  const createPeer = useCallback((targetId: string): RTCPeerConnection => {
    const peer = new RTCPeerConnection(WEBRTC_CONFIG);

    // Add local tracks to peer
    if (localStream) {
      localStream.getTracks().forEach((track) => {
        peer.addTrack(track, localStream);
      });
    }

    // Handle remote tracks
    peer.ontrack = (event) => {
      const [remoteStream] = event.streams;
      if (remoteStream) {
        addRemoteStream(targetId, remoteStream);
      }
    };

    // Handle ICE candidates
    peer.onicecandidate = (event) => {
      if (event.candidate) {
        emit('ice-candidate', {
          targetId,
          candidate: event.candidate,
        });
      }
    };

    // Handle connection state changes
    peer.onconnectionstatechange = () => {
      console.log(`Connection state with ${targetId}:`, peer.connectionState);
    };

    peersRef.current.set(targetId, { peer, participantId: targetId });
    return peer;
  }, [localStream, addRemoteStream, emit]);

  // Create and send offer
  const createOffer = useCallback(async (targetId: string) => {
    const peer = createPeer(targetId);

    try {
      const offer = await peer.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });
      await peer.setLocalDescription(offer);

      emit('offer', { targetId, offer });
    } catch (error) {
      console.error('Error creating offer:', error);
    }
  }, [createPeer, emit]);

  // Handle incoming offer
  const handleOffer = useCallback(async (fromId: string, offer: RTCSessionDescriptionInit) => {
    const peer = createPeer(fromId);

    try {
      await peer.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);

      emit('answer', { targetId: fromId, answer });
    } catch (error) {
      console.error('Error handling offer:', error);
    }
  }, [createPeer, emit]);

  // Handle incoming answer
  const handleAnswer = useCallback(async (fromId: string, answer: RTCSessionDescriptionInit) => {
    const peerData = peersRef.current.get(fromId);
    if (!peerData) return;

    try {
      await peerData.peer.setRemoteDescription(new RTCSessionDescription(answer));
    } catch (error) {
      console.error('Error handling answer:', error);
    }
  }, []);

  // Handle incoming ICE candidate
  const handleIceCandidate = useCallback(async (fromId: string, candidate: RTCIceCandidateInit) => {
    const peerData = peersRef.current.get(fromId);
    if (!peerData) return;

    try {
      await peerData.peer.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (error) {
      console.error('Error adding ICE candidate:', error);
    }
  }, []);

  // Close a peer connection
  const closePeer = useCallback((participantId: string) => {
    const peerData = peersRef.current.get(participantId);
    if (peerData) {
      peerData.peer.getSenders().forEach((sender) => {
        const track = sender.track;
        if (track) {
          track.stop();
        }
      });
      peerData.peer.close();
      peersRef.current.delete(participantId);
      removeRemoteStream(participantId);
    }
  }, [removeRemoteStream]);

  // Close all peer connections
  const closeAllPeers = useCallback(() => {
    peersRef.current.forEach((peerData) => {
      peerData.peer.close();
    });
    peersRef.current.clear();
  }, []);

  // Replace track in all peers (for screen sharing)
  const replaceTrackInAllPeers = useCallback((oldTrack: MediaStreamTrack | null, newTrack: MediaStreamTrack) => {
    peersRef.current.forEach((peerData) => {
      const sender = peerData.peer.getSenders().find((s) => s.track === oldTrack);
      if (sender) {
        sender.replaceTrack(newTrack);
      }
    });
  }, []);

  // Initialize local media
  const initLocalMedia = useCallback(async (video = true, audio = true) => {
    try {
      const constraints: MediaStreamConstraints = {};
      if (video) {
        constraints.video = {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user'
        };
      }
      if (audio) {
        constraints.audio = {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        };
      }
      const stream = await navigator.mediaDevices.getUserMedia(constraints);

      // Validate we got the tracks we requested
      if (video && stream.getVideoTracks().length === 0) {
        throw new Error('No video track received. Please check camera permissions.');
      }
      if (audio && stream.getAudioTracks().length === 0) {
        console.warn('No audio track received. Microphone may be disabled.');
      }

      // Ensure tracks are enabled
      stream.getVideoTracks().forEach(track => {
        track.enabled = true;
        console.log('Video track:', track.label, 'enabled:', track.enabled);
      });
      stream.getAudioTracks().forEach(track => {
        track.enabled = true;
        console.log('Audio track:', track.label, 'enabled:', track.enabled);
      });

      setLocalStream(stream);
      return stream;
    } catch (error) {
      console.error('Error accessing media devices:', error);
      // Provide user-friendly error messages
      if (error.name === 'NotAllowedError') {
        error.message = 'Camera/microphone permission denied. Please allow access and try again.';
      } else if (error.name === 'NotFoundError') {
        error.message = 'No camera or microphone found. Please connect a device and try again.';
      } else if (error.name === 'NotReadableError') {
        error.message = 'Camera or microphone is already in use by another application.';
      } else if (error.name === 'OverconstrainedError') {
        error.message = 'Your camera does not support the requested resolution. Please try with a different camera.';
      }
      throw error;
    }
  }, [setLocalStream]);

  // Toggle video
  const toggleVideo = useCallback((enabled: boolean) => {
    if (localStream) {
      const videoTrack = localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = enabled;
      }
    }
  }, [localStream]);

  // Toggle audio
  const toggleAudio = useCallback((enabled: boolean) => {
    if (localStream) {
      const audioTrack = localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = enabled;
      }
    }
  }, [localStream]);

  // Set up socket listeners for WebRTC signaling
  useEffect(() => {
    if (!isInitialized) return;

    const unsubscribeOffer = on('offer', ({ fromId, offer }) => {
      handleOffer(fromId, offer);
    });

    const unsubscribeAnswer = on('answer', ({ fromId, answer }) => {
      handleAnswer(fromId, answer);
    });

    const unsubscribeIceCandidate = on('ice-candidate', ({ fromId, candidate }) => {
      handleIceCandidate(fromId, candidate);
    });

    return () => {
      unsubscribeOffer();
      unsubscribeAnswer();
      unsubscribeIceCandidate();
    };
  }, [isInitialized, on, handleOffer, handleAnswer, handleIceCandidate]);

  // Create connections when participants join
  useEffect(() => {
    if (!isInitialized || !localParticipantId) return;

    // Create offers to all existing participants
    Object.keys(participants).forEach((participantId) => {
      if (participantId !== localParticipantId && !peersRef.current.has(participantId)) {
        // Only create offer if our ID is "greater" to avoid duplicate connections
        if (localParticipantId > participantId) {
          createOffer(participantId);
        }
      }
    });
  }, [participants, localParticipantId, isInitialized, createOffer]);

  // Clean up when component unmounts
  useEffect(() => {
    return () => {
      closeAllPeers();
      if (localStream) {
        localStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [closeAllPeers, localStream]);

  return {
    initLocalMedia,
    toggleVideo,
    toggleAudio,
    createOffer,
    closePeer,
    closeAllPeers,
    replaceTrackInAllPeers,
    peers: peersRef.current,
    setIsInitialized,
    isInitialized,
  };
}
