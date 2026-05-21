import { Audio } from 'expo-av';
import { useCallback, useRef, useState } from 'react';
import { ChatRepositoryImpl } from '../../data/repositories/ChatRepositoryImpl';
import { TranscribeAudioUseCase } from '../../domain/usecases/TranscribeAudioUseCase';

const transcribeAudioUseCase = new TranscribeAudioUseCase(new ChatRepositoryImpl());

export const useVoiceDictation = () => {
  const [isStarting, setIsStarting] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSupported, setIsSupported] = useState(true);
  const recordingRef = useRef<Audio.Recording | null>(null);

  const start = useCallback(async () => {
    setError(null);

    try {
      if (recordingRef.current || isTranscribing || isStarting) {
        return;
      }

      setIsStarting(true);
      const permissions = await Audio.requestPermissionsAsync();

      if (!permissions.granted) {
        setError('Se requieren permisos de micrófono para dictar mensajes.');
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );

      recordingRef.current = recording;
      setIsListening(true);
    } catch {
      setIsSupported(false);
      setError('No se pudo iniciar la grabación de voz.');
    } finally {
      setIsStarting(false);
    }
  }, [isStarting, isTranscribing]);

  const stop = useCallback(async () => {
    const recording = recordingRef.current;

    if (!recording) {
      return '';
    }

    setError(null);
    setIsListening(false);
    setIsTranscribing(true);

    try {
      await recording.stopAndUnloadAsync();
      const audioUri = recording.getURI();
      recordingRef.current = null;

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
      });

      if (!audioUri) {
        throw new Error('No se pudo obtener el archivo de audio grabado.');
      }

      const transcript = await transcribeAudioUseCase.execute(audioUri);
      return transcript;
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo transcribir el audio.');
      return '';
    } finally {
      setIsTranscribing(false);
    }
  }, []);

  return {
    isStarting,
    isListening,
    isTranscribing,
    error,
    isSupported,
    start,
    stop,
  };
};
