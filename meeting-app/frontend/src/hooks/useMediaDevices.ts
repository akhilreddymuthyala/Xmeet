import { useState, useEffect, useCallback } from 'react';

interface MediaDevices {
  cameras: MediaDeviceInfo[];
  microphones: MediaDeviceInfo[];
  selectedCamera: string | null;
  selectedMicrophone: string | null;
}

export function useMediaDevices() {
  const [devices, setDevices] = useState<MediaDevices>({
    cameras: [],
    microphones: [],
    selectedCamera: null,
    selectedMicrophone: null,
  });
  const [permissionStatus, setPermissionStatus] = useState<'granted' | 'denied' | 'prompt'>('prompt');

  const enumerateDevices = useCallback(async () => {
    try {
      const deviceList = await navigator.mediaDevices.enumerateDevices();
      
      const cameras = deviceList.filter((d) => d.kind === 'videoinput');
      const microphones = deviceList.filter((d) => d.kind === 'audioinput');

      setDevices((prev) => ({
        cameras,
        microphones,
        selectedCamera: prev.selectedCamera || cameras[0]?.deviceId || null,
        selectedMicrophone: prev.selectedMicrophone || microphones[0]?.deviceId || null,
      }));

      // Check if we have labels (indicates permission granted)
      if (cameras.some((c) => c.label) || microphones.some((m) => m.label)) {
        setPermissionStatus('granted');
      }
    } catch (error) {
      console.error('Error enumerating devices:', error);
    }
  }, []);

  const requestPermissions = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      
      // Stop the stream immediately, we just needed permission
      stream.getTracks().forEach((track) => track.stop());
      
      setPermissionStatus('granted');
      await enumerateDevices();
      return true;
    } catch (error) {
      console.error('Error requesting permissions:', error);
      setPermissionStatus('denied');
      return false;
    }
  }, [enumerateDevices]);

  const selectCamera = useCallback((deviceId: string) => {
    setDevices((prev) => ({ ...prev, selectedCamera: deviceId }));
  }, []);

  const selectMicrophone = useCallback((deviceId: string) => {
    setDevices((prev) => ({ ...prev, selectedMicrophone: deviceId }));
  }, []);

  useEffect(() => {
    enumerateDevices();

    // Listen for device changes
    navigator.mediaDevices.addEventListener('devicechange', enumerateDevices);
    return () => {
      navigator.mediaDevices.removeEventListener('devicechange', enumerateDevices);
    };
  }, [enumerateDevices]);

  return {
    ...devices,
    permissionStatus,
    requestPermissions,
    selectCamera,
    selectMicrophone,
    refreshDevices: enumerateDevices,
  };
}
