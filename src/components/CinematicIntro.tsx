import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronRight, Loader2, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

const DESKTOP_VIDEO_SRC = '/assets/intro-video.mp4';
const DESKTOP_POSTER_SRC = '/assets/intro-poster.jpg';

const MOBILE_VIDEO_SRC = '/assets/intro-video-mobile.mp4';
const MOBILE_POSTER_SRC = '/assets/intro-poster-mobile.jpg';

const HAS_MOBILE_VIDEO = typeof __HAS_MOBILE_INTRO__ !== 'undefined' && __HAS_MOBILE_INTRO__;

// Mutually exclusive with desktop preload `(min-width: 768px), (orientation: landscape)` in index.html
const MOBILE_PORTRAIT_MQ = '(max-width: 767px) and (orientation: portrait)';

function detectIsMobilePortrait(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia(MOBILE_PORTRAIT_MQ).matches;
}

function getAssetsForDevice(isMobilePortrait: boolean): { src: string; poster: string } {
  if (isMobilePortrait && HAS_MOBILE_VIDEO) {
    return { src: MOBILE_VIDEO_SRC, poster: MOBILE_POSTER_SRC };
  }
  return { src: DESKTOP_VIDEO_SRC, poster: DESKTOP_POSTER_SRC };
}

/**
 * Dual-Video Responsive, StrictMode-Safe HTML5 Intro Player.
 * - Desktop / Laptop (≥768px or landscape): plays ONLY Video One (`/assets/intro-video.mp4`).
 * - Mobile phones (<768px portrait): plays ONLY Video Two (`/assets/intro-video-mobile.mp4`).
 * - Both use `object-contain` so neither video is stretched, cropped, or distorted.
 * - Never mixes Video One and Video Two on error; provides matching poster + manual controls.
 * - Plays from 0:00 on every fresh load / refresh (never skipped by localStorage/sessionStorage).
 * - Monitors real `currentTime` progress every 500ms: bounded single recovery attempt,
 *   never traps visitors on a black screen, frozen frame, or endless spinner.
 * - Releases the hardware video decoder cleanly when the intro finishes.
 */
const CinematicIntroInner: React.FC = () => {
  const { setShowIntro, accessibility } = useApp();
  const videoRef = useRef<HTMLVideoElement>(null);
  const finishedRef = useRef(false);
  const lastProgressAtRef = useRef<number>(Date.now());
  const lastVideoTimeRef = useRef<number>(0);
  const startedPlaybackRef = useRef(false);
  const recoveryAttemptsRef = useRef(0);
  const stallDetectedAtRef = useRef<number | null>(null);

  const [isMobilePortrait, setIsMobilePortrait] = useState<boolean>(() => detectIsMobilePortrait());
  const activeAssets = getAssetsForDevice(isMobilePortrait);
  const videoSrc = activeAssets.src;
  const posterSrc = activeAssets.poster;

  const [muted, setMuted] = useState(true);
  const [showSpinner, setShowSpinner] = useState(false);
  const [needsPlayClick, setNeedsPlayClick] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);

  const releaseDecoderAndExit = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const video = videoRef.current;
    if (video) {
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {
        // ignore media release errors
      }
    }
    setShowIntro(false);
  }, [setShowIntro]);

  // Update device video ONLY before playback begins so active playback is never interrupted or double-downloaded
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia(MOBILE_PORTRAIT_MQ);
    const onChange = (e: MediaQueryListEvent) => {
      if (finishedRef.current || startedPlaybackRef.current) return;
      setIsMobilePortrait(e.matches);
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    let startCalled = false;
    startedPlaybackRef.current = false;
    lastProgressAtRef.current = Date.now();
    lastVideoTimeRef.current = 0;
    recoveryAttemptsRef.current = 0;
    stallDetectedAtRef.current = null;

    const attemptStart = () => {
      if (cancelled || startCalled || finishedRef.current) return;
      if (accessibility.reducedMotion) {
        setShowSpinner(false);
        setNeedsPlayClick(true);
        return;
      }
      if (!video.paused && !video.ended) {
        startCalled = true;
        return;
      }
      startCalled = true;
      video.muted = true;
      const p = video.play();
      if (p && typeof p.catch === 'function') {
        p.catch((err) => {
          if (cancelled || (err && err.name === 'AbortError')) return;
          startCalled = false;
          setShowSpinner(false);
          setNeedsPlayClick(true);
        });
      }
    };

    const markProgress = () => {
      lastProgressAtRef.current = Date.now();
      stallDetectedAtRef.current = null;
      setShowSpinner((prev) => (prev ? false : prev));
    };

    const onLoadedMetadata = () => {
      if (cancelled) return;
      setVideoError(null);
      markProgress();
    };

    const onLoadedData = () => {
      if (cancelled) return;
      setVideoError(null);
      markProgress();
      attemptStart();
    };

    const onCanPlay = () => {
      if (cancelled) return;
      setVideoError(null);
      markProgress();
      attemptStart();
    };

    const onPlaying = () => {
      if (cancelled) return;
      startedPlaybackRef.current = true;
      setNeedsPlayClick(false);
      setVideoError(null);
      markProgress();
    };

    const onTimeUpdate = () => {
      if (cancelled) return;
      if (video.currentTime > lastVideoTimeRef.current + 0.02) {
        lastVideoTimeRef.current = video.currentTime;
        startedPlaybackRef.current = true;
        recoveryAttemptsRef.current = 0;
        markProgress();
      }
    };

    const onWaiting = () => {
      if (cancelled || video.ended || finishedRef.current || video.paused) return;
      setShowSpinner(true);
    };

    const onStalled = () => {
      if (cancelled || video.ended || finishedRef.current || video.paused) return;
      setShowSpinner(true);
    };

    const onEnded = () => {
      if (cancelled) return;
      setShowSpinner(false);
      releaseDecoderAndExit();
    };

    const onError = () => {
      if (cancelled || finishedRef.current) return;
      setShowSpinner(false);
      setVideoError('The intro video could not be decoded or loaded.');
    };

    video.addEventListener('loadedmetadata', onLoadedMetadata);
    video.addEventListener('loadeddata', onLoadedData);
    video.addEventListener('canplay', onCanPlay);
    video.addEventListener('canplaythrough', onCanPlay);
    video.addEventListener('playing', onPlaying);
    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('waiting', onWaiting);
    video.addEventListener('stalled', onStalled);
    video.addEventListener('ended', onEnded);
    video.addEventListener('error', onError);

    if (video.readyState >= 2) {
      attemptStart();
    }

    const watchdog = window.setInterval(() => {
      if (cancelled || finishedRef.current || video.ended) return;
      if (accessibility.reducedMotion || (video.paused && !startCalled)) return;

      const now = Date.now();
      const idleMs = now - lastProgressAtRef.current;

      // Initial load timeout — never hang on a blank screen or spinner
      if (!startedPlaybackRef.current) {
        if (idleMs > 6000) {
          setShowSpinner(false);
          setNeedsPlayClick(true);
        } else if (idleMs > 1200) {
          setShowSpinner(true);
        }
        return;
      }

      // Near the end of the video and stalled right before `ended`
      if (
        video.duration > 0 &&
        video.currentTime >= video.duration - 0.25 &&
        idleMs > 1200
      ) {
        releaseDecoderAndExit();
        return;
      }

      // Mid-video freeze (`currentTime` stopped advancing for >2.2s)
      if (!video.paused && idleMs > 2200) {
        if (recoveryAttemptsRef.current < 1) {
          recoveryAttemptsRef.current += 1;
          stallDetectedAtRef.current = now;
          setShowSpinner(true);
          try {
            if (video.duration > 0 && video.currentTime < video.duration - 0.5) {
              video.currentTime = Math.min(video.duration - 0.2, video.currentTime + 0.05);
            }
          } catch {
            // ignore seek restrictions
          }
          if (video.paused) {
            video.play().catch(() => {});
          }
          return;
        }

        if (stallDetectedAtRef.current !== null && now - stallDetectedAtRef.current > 2800) {
          setShowSpinner(false);
          setNeedsPlayClick(true);
        }
      }
    }, 500);

    return () => {
      cancelled = true;
      window.clearInterval(watchdog);
      video.removeEventListener('loadedmetadata', onLoadedMetadata);
      video.removeEventListener('loadeddata', onLoadedData);
      video.removeEventListener('canplay', onCanPlay);
      video.removeEventListener('canplaythrough', onCanPlay);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('waiting', onWaiting);
      video.removeEventListener('stalled', onStalled);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('error', onError);
    };
  }, [accessibility.reducedMotion, releaseDecoderAndExit, videoSrc]);

  const toggleSound = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setMuted(nextMuted);
    if (video.paused && !video.ended) {
      lastProgressAtRef.current = Date.now();
      video.play().catch(() => {});
    }
  };

  const handleManualPlay = () => {
    const video = videoRef.current;
    if (!video) return;
    setNeedsPlayClick(false);
    setVideoError(null);
    setShowSpinner(false);
    recoveryAttemptsRef.current = 0;
    stallDetectedAtRef.current = null;
    lastProgressAtRef.current = Date.now();
    if (video.ended || (video.duration > 0 && video.currentTime >= video.duration - 0.3)) {
      video.currentTime = 0;
      lastVideoTimeRef.current = 0;
    }
    video.play().catch(() => {
      setVideoError('Playback could not start in this browser.');
    });
  };

  const handleReplay = () => {
    const video = videoRef.current;
    if (!video) return;
    setVideoError(null);
    setNeedsPlayClick(false);
    recoveryAttemptsRef.current = 0;
    stallDetectedAtRef.current = null;
    lastProgressAtRef.current = Date.now();
    lastVideoTimeRef.current = 0;
    video.currentTime = 0;
    video.play().catch(() => setNeedsPlayClick(true));
  };

  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 bg-[#040d14] flex items-center justify-center overflow-hidden"
      style={{ height: '100dvh', width: '100vw' }}
      aria-label="LIFEWISE AI Opening Video"
    >
      <video
        key={videoSrc}
        ref={videoRef}
        src={videoSrc}
        poster={posterSrc}
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        className="w-full h-full object-contain"
        style={{ backgroundColor: '#040d14', transform: 'translateZ(0)' }}
      />

      {showSpinner && !needsPlayClick && !videoError && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div className="rounded-full bg-black/55 backdrop-blur-md p-3 border border-white/15">
            <Loader2 className="w-6 h-6 text-cyan-200 animate-spin" />
          </div>
        </div>
      )}

      {needsPlayClick && !videoError && (
        <div className="fixed inset-0 flex flex-col items-center justify-center gap-3 bg-black/45">
          <button
            type="button"
            onClick={handleManualPlay}
            className="inline-flex items-center gap-2 rounded-full bg-white/18 hover:bg-white/28 border border-white/40 backdrop-blur-md px-7 py-3 text-sm font-semibold text-white cursor-pointer transition"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>Play Intro</span>
          </button>
          <button
            type="button"
            onClick={releaseDecoderAndExit}
            className="inline-flex items-center gap-1 rounded-full bg-cyan-400/90 hover:bg-cyan-300 text-[#042029] px-5 py-2 text-xs font-bold cursor-pointer transition"
          >
            <span>Enter LIFEWISE AI</span>
            <ChevronRight className="w-3.5 h-3.5" />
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
              onClick={releaseDecoderAndExit}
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
          onClick={releaseDecoderAndExit}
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
