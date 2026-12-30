import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronRight, Loader2, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

const INTRO_VIDEO_SRC = '/assets/intro-video.mp4';

/**
 * Permanent, StrictMode-Safe HTML5 Intro Video Player.
 *
 * Root causes eliminated:
 * - Resets `startedRef` safely in effect cleanup so React 19 StrictMode synthetic
 *   remounts never poison `video.play()` state.
 * - Clears buffering spinner on `playing`, `canplay`, `canplaythrough`, AND every
 *   `timeupdate` frame so a brief network/decoder pause can NEVER leave a stuck spinner.
 * - Never calls `video.play()` repeatedly or resets `currentTime` on state updates.
 * - Memoized so unrelated parent renders cannot touch the `<video>` element.
 */
const CinematicIntroInner: React.FC = () => {
  const { setShowIntro, accessibility } = useApp();
  const videoRef = useRef<HTMLVideoElement>(null);
  const finishedRef = useRef(false);
  const stallTimerRef = useRef<number | null>(null);
  const retryCountRef = useRef(0);

  const [muted, setMuted] = useState(true);
  const [showSpinner, setShowSpinner] = useState(false);
  const [needsPlayClick, setNeedsPlayClick] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);

  const clearSpinnerTimer = useCallback(() => {
    if (stallTimerRef.current !== null) {
      window.clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  }, []);

  const finishIntro = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    clearSpinnerTimer();
    setShowIntro(false);
  }, [clearSpinnerTimer, setShowIntro]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    let started = false;

    const attemptStart = () => {
      if (cancelled || started || finishedRef.current) return;
      if (accessibility.reducedMotion) {
        setShowSpinner(false);
        setNeedsPlayClick(true);
        return;
      }
      started = true;
      video.muted = true;
      const p = video.play();
      if (p && typeof p.catch === 'function') {
        p.catch((err) => {
          // Ignore StrictMode abort errors on unmount
          if (cancelled || (err && err.name === 'AbortError')) return;
          started = false;
          setShowSpinner(false);
          setNeedsPlayClick(true);
        });
      }
    };

    const onLoadedMetadata = () => {
      if (cancelled) return;
      setVideoError(null);
      attemptStart();
    };

    const onCanPlay = () => {
      if (cancelled) return;
      clearSpinnerTimer();
      setShowSpinner(false);
      setVideoError(null);
      attemptStart();
    };

    const onPlaying = () => {
      if (cancelled) return;
      clearSpinnerTimer();
      setShowSpinner(false);
      setNeedsPlayClick(false);
      setVideoError(null);
      retryCountRef.current = 0;
    };

    // Every progressing frame immediately clears any transient buffering spinner
    const onTimeUpdate = () => {
      if (cancelled) return;
      clearSpinnerTimer();
      setShowSpinner((prev) => (prev ? false : prev));
    };

    // Debounce spinner by 450ms so micro-buffers never flash a loading circle
    const onWaiting = () => {
      if (cancelled || video.ended || finishedRef.current || video.paused) return;
      clearSpinnerTimer();
      stallTimerRef.current = window.setTimeout(() => {
        if (!cancelled && !video.ended && !video.paused) {
          setShowSpinner(true);
        }
      }, 450);
    };

    const onStalled = () => {
      if (cancelled || video.ended || finishedRef.current || video.paused) return;
      if (retryCountRef.current < 1) {
        retryCountRef.current += 1;
        // Single gentle resume without resetting currentTime
        window.setTimeout(() => {
          if (!cancelled && videoRef.current && !videoRef.current.ended && !finishedRef.current) {
            videoRef.current.play().catch(() => {});
          }
        }, 400);
      }
    };

    const onEnded = () => {
      if (cancelled) return;
      clearSpinnerTimer();
      setShowSpinner(false);
      finishIntro();
    };

    const onError = () => {
      if (cancelled) return;
      clearSpinnerTimer();
      setShowSpinner(false);
      setVideoError('Could not load or decode the intro video.');
    };

    video.addEventListener('loadedmetadata', onLoadedMetadata);
    video.addEventListener('canplay', onCanPlay);
    video.addEventListener('canplaythrough', onCanPlay);
    video.addEventListener('playing', onPlaying);
    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('waiting', onWaiting);
    video.addEventListener('stalled', onStalled);
    video.addEventListener('ended', onEnded);
    video.addEventListener('error', onError);

    // Handle instant cache hit where readyState is already ready before listeners mount
    if (video.readyState >= 2) {
      attemptStart();
    }

    return () => {
      cancelled = true;
      clearSpinnerTimer();
      video.removeEventListener('loadedmetadata', onLoadedMetadata);
      video.removeEventListener('canplay', onCanPlay);
      video.removeEventListener('canplaythrough', onCanPlay);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('waiting', onWaiting);
      video.removeEventListener('stalled', onStalled);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('error', onError);
    };
  }, [accessibility.reducedMotion, clearSpinnerTimer, finishIntro]);

  const toggleSound = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setMuted(nextMuted);
    if (video.paused && !video.ended) {
      video.play().catch(() => {});
    }
  };

  const handleManualPlay = () => {
    const video = videoRef.current;
    if (!video) return;
    setNeedsPlayClick(false);
    setVideoError(null);
    video.play().catch(() => {
      setVideoError('Playback could not start in this browser.');
    });
  };

  const handleReplay = () => {
    const video = videoRef.current;
    if (!video) return;
    setVideoError(null);
    retryCountRef.current = 0;
    video.currentTime = 0;
    video.play().catch(() => setNeedsPlayClick(true));
  };

  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 bg-[#040d14] flex items-center justify-center overflow-hidden"
      aria-label="LIFEWISE AI Opening Video"
    >
      {/* Pure GPU-composited native MP4 playback — zero competing effects */}
      <video
        ref={videoRef}
        src={INTRO_VIDEO_SRC}
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        className="w-full h-full object-contain"
        style={{ backgroundColor: '#040d14', transform: 'translateZ(0)' }}
      />

      {showSpinner && !needsPlayClick && !videoError && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div className="rounded-full bg-black/50 backdrop-blur-md p-3 border border-white/15">
            <Loader2 className="w-6 h-6 text-cyan-200 animate-spin" />
          </div>
        </div>
      )}

      {needsPlayClick && !videoError && (
        <div className="fixed inset-0 flex flex-col items-center justify-center gap-3 bg-black/50">
          <button
            type="button"
            onClick={handleManualPlay}
            className="inline-flex items-center gap-2 rounded-full bg-white/18 hover:bg-white/28 border border-white/40 backdrop-blur-md px-7 py-3 text-sm font-semibold text-white cursor-pointer"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>Play Intro</span>
          </button>
          <button
            type="button"
            onClick={finishIntro}
            className="text-xs text-white/75 hover:text-white underline cursor-pointer"
          >
            Enter LIFEWISE AI
          </button>
        </div>
      )}

      {videoError && (
        <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-black/75 px-6 text-center">
          <p className="text-sm text-rose-100 max-w-sm">{videoError}</p>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/30 px-5 py-2.5 text-xs font-semibold text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Play Again
            </button>
            <button
              type="button"
              onClick={finishIntro}
              className="inline-flex items-center gap-1.5 rounded-full bg-cyan-400 hover:bg-cyan-300 text-[#042029] px-5 py-2.5 text-xs font-bold cursor-pointer"
            >
              <span>Enter LIFEWISE AI</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div className="fixed top-5 right-5 sm:top-7 sm:right-7 z-20 flex items-center gap-2.5">
        <button
          type="button"
          onClick={toggleSound}
          aria-label={muted ? 'Unmute intro video' : 'Mute intro video'}
          className="inline-flex items-center gap-1.5 rounded-full bg-black/50 hover:bg-black/70 border border-white/25 backdrop-blur-md px-3.5 py-2 text-xs font-medium text-white/90 hover:text-white cursor-pointer transition"
        >
          {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{muted ? 'Sound Off' : 'Sound On'}</span>
        </button>

        <button
          type="button"
          onClick={finishIntro}
          className="inline-flex items-center gap-1 rounded-full bg-black/50 hover:bg-black/70 border border-white/25 backdrop-blur-md px-4 py-2 text-xs sm:text-sm font-medium text-white/90 hover:text-white cursor-pointer transition"
        >
          <span>Skip Intro</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </motion.div>
  );
};

export const CinematicIntro = React.memo(CinematicIntroInner);
