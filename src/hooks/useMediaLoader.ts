import { useCallback, useEffect, useRef, useState } from 'react';
import { BackgroundSource } from '../engine/renderer';

export type MediaKind = 'none' | 'image' | 'video';

export interface MediaState {
  kind: MediaKind;
  fileName: string;
  source: BackgroundSource;
  duration: number;
  currentTime: number;
  isPlaying: boolean;
  isLoading: boolean;
  error: string | null;
  frameVersion: number;
  loadFile: (file: File) => void;
  clearMedia: () => void;
  seekTo: (timeSec: number) => void;
  stepFrame: (frames: number) => void;
  togglePlay: () => void;
}

const FRAME_STEP_SEC = 1 / 30;

export function useMediaLoader(): MediaState {
  const [kind, setKind] = useState<MediaKind>('none');
  const [fileName, setFileName] = useState('');
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [frameVersion, setFrameVersion] = useState(0);

  const objectUrlRef = useRef<string | null>(null);
  const sourceRef = useRef<BackgroundSource>(null);
  const rafRef = useRef<number | null>(null);

  const cleanupCurrent = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (sourceRef.current instanceof HTMLVideoElement) {
      sourceRef.current.pause();
      sourceRef.current.removeAttribute('src');
      sourceRef.current.load();
    }
    sourceRef.current = null;
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    return () => cleanupCurrent();
  }, [cleanupCurrent]);

  const clearMedia = useCallback(() => {
    cleanupCurrent();
    setKind('none');
    setFileName('');
    setDuration(0);
    setCurrentTime(0);
    setError(null);
    setFrameVersion((v) => v + 1);
  }, [cleanupCurrent]);

  const loadFile = useCallback(
    (file: File) => {
      cleanupCurrent();
      setError(null);
      setIsLoading(true);
      setFileName(file.name);

      const url = URL.createObjectURL(file);
      objectUrlRef.current = url;

      if (file.type.startsWith('video/')) {
        const video = document.createElement('video');
        video.playsInline = true;
        video.muted = true;
        video.preload = 'auto';
        video.crossOrigin = 'anonymous';
        video.src = url;

        const bump = () => setFrameVersion((v) => v + 1);

        video.addEventListener('loadedmetadata', () => {
          setDuration(Number.isFinite(video.duration) ? video.duration : 0);
          // Seek slightly past 0 so iOS Safari decodes the first frame
          try {
            video.currentTime = Math.min(0.05, video.duration || 0);
          } catch {
            // ignore
          }
        });

        video.addEventListener('loadeddata', () => {
          sourceRef.current = video;
          setKind('video');
          setIsLoading(false);
          setCurrentTime(video.currentTime);
          bump();
        });

        video.addEventListener('seeked', () => {
          setCurrentTime(video.currentTime);
          bump();
        });

        video.addEventListener('ended', () => {
          setIsPlaying(false);
          if (rafRef.current !== null) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
          }
        });

        video.addEventListener('error', () => {
          setIsLoading(false);
          setError('영상을 불러올 수 없습니다. (MP4/MOV 권장)');
        });

        video.load();
        return;
      }

      if (file.type.startsWith('image/')) {
        const img = new Image();
        img.onload = () => {
          sourceRef.current = img;
          setKind('image');
          setDuration(0);
          setCurrentTime(0);
          setIsLoading(false);
          setFrameVersion((v) => v + 1);
        };
        img.onerror = () => {
          setIsLoading(false);
          setError('이미지를 불러올 수 없습니다.');
        };
        img.src = url;
        return;
      }

      setIsLoading(false);
      setError('이미지 또는 동영상 파일만 지원합니다.');
    },
    [cleanupCurrent]
  );

  const seekTo = useCallback((timeSec: number) => {
    const src = sourceRef.current;
    if (!(src instanceof HTMLVideoElement)) return;
    const clamped = Math.max(0, Math.min(src.duration || 0, timeSec));
    src.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  const stepFrame = useCallback(
    (frames: number) => {
      const src = sourceRef.current;
      if (!(src instanceof HTMLVideoElement)) return;
      if (!src.paused) {
        src.pause();
        setIsPlaying(false);
      }
      seekTo(src.currentTime + frames * FRAME_STEP_SEC);
    },
    [seekTo]
  );

  const togglePlay = useCallback(() => {
    const src = sourceRef.current;
    if (!(src instanceof HTMLVideoElement)) return;

    if (src.paused) {
      src
        .play()
        .then(() => {
          setIsPlaying(true);
          const tick = () => {
            if (!src.paused && !src.ended) {
              setCurrentTime(src.currentTime);
              setFrameVersion((v) => v + 1);
              rafRef.current = requestAnimationFrame(tick);
            }
          };
          rafRef.current = requestAnimationFrame(tick);
        })
        .catch(() => {
          setError('자동 재생이 차단되었습니다. 슬라이더로 프레임을 선택해주세요.');
        });
    } else {
      src.pause();
      setIsPlaying(false);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    }
  }, []);

  return {
    kind,
    fileName,
    source: sourceRef.current,
    duration,
    currentTime,
    isPlaying,
    isLoading,
    error,
    frameVersion,
    loadFile,
    clearMedia,
    seekTo,
    stepFrame,
    togglePlay,
  };
}
