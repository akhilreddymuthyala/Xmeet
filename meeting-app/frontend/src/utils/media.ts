import { MEDIA_CONSTRAINTS, SCREEN_SHARE_CONSTRAINTS } from './constants';

export async function getUserMedia(
  video: boolean = true,
  audio: boolean = true
): Promise<MediaStream> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: video ? MEDIA_CONSTRAINTS.video : false,
      audio: audio ? MEDIA_CONSTRAINTS.audio : false,
    });
    return stream;
  } catch (error) {
    console.error('Error accessing media devices:', error);
    throw error;
  }
}

export async function getScreenShare(): Promise<MediaStream> {
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: SCREEN_SHARE_CONSTRAINTS.video as MediaTrackConstraints,
      audio: SCREEN_SHARE_CONSTRAINTS.audio,
    });
    return stream;
  } catch (error) {
    console.error('Error accessing screen share:', error);
    throw error;
  }
}

export async function enumerateDevices(): Promise<{
  cameras: MediaDeviceInfo[];
  microphones: MediaDeviceInfo[];
}> {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return {
      cameras: devices.filter((d) => d.kind === 'videoinput'),
      microphones: devices.filter((d) => d.kind === 'audioinput'),
    };
  } catch (error) {
    console.error('Error enumerating devices:', error);
    return { cameras: [], microphones: [] };
  }
}

export function stopMediaStream(stream: MediaStream | null): void {
  if (!stream) return;
  stream.getTracks().forEach((track) => {
    track.stop();
  });
}

export function toggleVideoTrack(stream: MediaStream, enabled: boolean): void {
  const videoTrack = stream.getVideoTracks()[0];
  if (videoTrack) {
    videoTrack.enabled = enabled;
  }
}

export function toggleAudioTrack(stream: MediaStream, enabled: boolean): void {
  const audioTrack = stream.getAudioTracks()[0];
  if (audioTrack) {
    audioTrack.enabled = enabled;
  }
}

export function replaceVideoTrack(
  stream: MediaStream,
  newTrack: MediaStreamTrack
): MediaStreamTrack | null {
  const oldTrack = stream.getVideoTracks()[0];
  if (oldTrack) {
    stream.removeTrack(oldTrack);
    stream.addTrack(newTrack);
    return oldTrack;
  }
  return null;
}

export function createAudioAnalyser(stream: MediaStream): AnalyserNode | null {
  try {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const source = audioContext.createMediaStreamSource(stream);
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    return analyser;
  } catch (error) {
    console.error('Error creating audio analyser:', error);
    return null;
  }
}

export function checkMediaPermissions(): Promise<{
  camera: boolean;
  microphone: boolean;
}> {
  return new Promise((resolve) => {
    navigator.mediaDevices
      .getUserMedia({ video: true, audio: true })
      .then((stream) => {
        stopMediaStream(stream);
        resolve({ camera: true, microphone: true });
      })
      .catch((error) => {
        if (error.name === 'NotAllowedError') {
          resolve({ camera: false, microphone: false });
        } else if (error.name === 'NotFoundError') {
          resolve({ camera: false, microphone: false });
        } else {
          resolve({ camera: false, microphone: false });
        }
      });
  });
}
