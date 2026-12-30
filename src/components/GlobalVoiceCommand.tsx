import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { executeVoiceCommand } from '../services/voiceCommandEngine';
import type { HubId, LanguageCode, ToolId } from '../types';

type SimpleVoiceStatus =
  | 'ready'
  | 'listening'
  | 'processing'
  | 'opening'
  | 'completed'
  | 'error';

type SpeechRecognitionResultEvent = {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
};

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  abort?: () => void;
  onstart: (() => void) | null;
  onspeechend?: (() => void) | null;
  onresult: ((ev: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
};

const SPEECH_LOCALES: Record<LanguageCode, string> = {
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN',
};

const EXAMPLE_COMMANDS = [
  'Prepare biryani',
  'How to prepare veg biryani?',
  'Make chicken curry',
  'Plan a trip to Hyderabad',
  'Show my saved files',
  "Show today's news",
  'Translate hello into Telugu',
];

const STATUS_META: Record<SimpleVoiceStatus, { label: string; color: string; glow: string }> = {
  ready: { label: 'Ready', color: '#94a3b8', glow: 'rgba(148,163,184,0.2)' },
  listening: { label: 'Listening', color: '#38bdf8', glow: 'rgba(56,189,248,0.48)' },
  processing: { label: 'Processing', color: '#a78bfa', glow: 'rgba(167,139,250,0.52)' },
  opening: { label: 'Opening feature', color: '#34d399', glow: 'rgba(52,211,153,0.56)' },
  completed: { label: 'Completed', color: '#2dd4bf', glow: 'rgba(45,212,191,0.52)' },
  error: { label: 'Error', color: '#f87171', glow: 'rgba(248,113,113,0.52)' },
};

function friendlyMicError(code?: string): { message: string; fatal: boolean } {
  switch (code) {
    case 'not-allowed':
    case 'permission-denied':
      return { message: 'Microphone permission denied. Please allow microphone access in your browser.', fatal: true };
    case 'audio-capture':
      return { message: 'No microphone found. Please connect a microphone and try again.', fatal: true };
    case 'service-not-allowed':
      return { message: 'Speech recognition is unavailable in this browser.', fatal: true };
    case 'language-not-supported':
      return { message: 'Selected language is not supported by your browser. Try English.', fatal: true };
    case 'network':
      return { message: 'Internet connection is needed for voice recognition.', fatal: false };
    case 'no-speech':
    case 'aborted':
      return { message: '', fatal: false };
    default:
      return { message: 'Could not hear clearly. Please try again.', fatal: false };
  }
}

function getSpeechCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/**
 * Simple, friendly LIFEWISE AI Voice Assistant.
 * - NO wake word required ("Hey Jarvis" completely removed)
 * - NO developer logs or technical diagnostics in the UI
 * - Clear human-friendly states: Listening, Processing, Opening feature, Completed
 * - Directly executes commands and passes extracted data (dish, destination, translation, task)
 */
export const GlobalVoiceCommand: React.FC = () => {
  const {
    activeHub,
    activeTool,
    setActiveHub,
    openTool,
    closeTool,
    setAssistantOpen,
    language,
    setLanguage,
    triggerRobotCelebrate,
  } = useApp();

  const [panelOpen, setPanelOpen] = useState(false);
  const [status, setStatus] = useState<SimpleVoiceStatus>('ready');
  const [voiceReplies, setVoiceReplies] = useState(true);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [message, setMessage] = useState('Tap the microphone and speak naturally — no wake word needed.');
  const [manualText, setManualText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<{ summary: string; execute: () => void } | null>(null);

  const enabledRef = useRef(false);
  const executingRef = useRef(false);
  const speakingRef = useRef(false);
  const instanceIdRef = useRef(0);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const finalBufRef = useRef('');
  const interimBufRef = useRef('');
  const lastExecRef = useRef<{ text: string; at: number }>({ text: '', at: 0 });
  const lastSpokenRef = useRef('');
  const activeToolRef = useRef<ToolId | null>(activeTool);
  const activeHubRef = useRef<HubId>(activeHub);
  const langRef = useRef<LanguageCode>(language);
  const voiceRepliesRef = useRef(voiceReplies);

  const silenceTimerRef = useRef<number | null>(null);
  const restartTimerRef = useRef<number | null>(null);
  const ttsWatchdogRef = useRef<number | null>(null);
  const startFnRef = useRef<() => void>(() => {});

  useEffect(() => { activeToolRef.current = activeTool; }, [activeTool]);
  useEffect(() => { activeHubRef.current = activeHub; }, [activeHub]);
  useEffect(() => { langRef.current = language; }, [language]);
  useEffect(() => { voiceRepliesRef.current = voiceReplies; }, [voiceReplies]);

  const clearTimers = useCallback(() => {
    if (silenceTimerRef.current !== null) { window.clearTimeout(silenceTimerRef.current); silenceTimerRef.current = null; }
    if (restartTimerRef.current !== null) { window.clearTimeout(restartTimerRef.current); restartTimerRef.current = null; }
    if (ttsWatchdogRef.current !== null) { window.clearTimeout(ttsWatchdogRef.current); ttsWatchdogRef.current = null; }
  }, []);

  const stopRec = useCallback(() => {
    instanceIdRef.current += 1;
    const rec = recRef.current;
    recRef.current = null;
    if (rec) {
      rec.onstart = null;
      rec.onspeechend = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort ? rec.abort() : rec.stop();
      } catch {
        // ignore
      }
    }
  }, []);

  const turnOff = useCallback(
    (finalStatus: SimpleVoiceStatus = 'ready', msg?: string) => {
      enabledRef.current = false;
      executingRef.current = false;
      speakingRef.current = false;
      clearTimers();
      finalBufRef.current = '';
      interimBufRef.current = '';
      setLiveTranscript('');
      stopRec();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      setStatus(finalStatus);
      if (msg) setMessage(msg);
    },
    [clearTimers, stopRec]
  );

  const scheduleRestart = useCallback((delay = 320) => {
    if (!enabledRef.current || speakingRef.current || executingRef.current) return;
    if (restartTimerRef.current !== null) window.clearTimeout(restartTimerRef.current);
    restartTimerRef.current = window.setTimeout(() => {
      restartTimerRef.current = null;
      if (typeof document !== 'undefined' && document.hidden) return;
      if (enabledRef.current && !speakingRef.current && !executingRef.current && !recRef.current) {
        startFnRef.current();
      }
    }, delay);
  }, []);

  const afterReply = useCallback(() => {
    if (ttsWatchdogRef.current !== null) {
      window.clearTimeout(ttsWatchdogRef.current);
      ttsWatchdogRef.current = null;
    }
    speakingRef.current = false;
    executingRef.current = false;
    if (!enabledRef.current) {
      setStatus('ready');
      return;
    }
    setStatus('listening');
    scheduleRestart(280);
  }, [scheduleRestart]);

  const speak = useCallback(
    (text: string) => {
      lastSpokenRef.current = text;
      setMessage(text);

      if (!voiceRepliesRef.current || !('speechSynthesis' in window) || !text.trim()) {
        window.setTimeout(afterReply, 500);
        return;
      }

      speakingRef.current = true;
      stopRec();
      window.speechSynthesis.cancel();

      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = SPEECH_LOCALES[langRef.current];
      utter.rate = 1.02;

      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        afterReply();
      };

      utter.onend = done;
      utter.onerror = done;
      ttsWatchdogRef.current = window.setTimeout(done, Math.min(14000, Math.max(2500, text.length * 80)));

      try {
        window.speechSynthesis.speak(utter);
      } catch {
        done();
      }
    },
    [afterReply, stopRec]
  );

  const runCommand = useCallback(
    (rawText: string) => {
      const text = rawText.trim();
      if (!text || executingRef.current) return;

      if (silenceTimerRef.current !== null) {
        window.clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
      finalBufRef.current = '';
      interimBufRef.current = '';
      setLiveTranscript('');

      executingRef.current = true;
      stopRec();
      setErrorMsg(null);
      setPendingConfirm(null);
      setStatus('processing');

      const result = executeVoiceCommand(
        text,
        {
          openTool,
          closeTool,
          setActiveHub,
          openAssistant: (q?: string) => {
            if (q) window.dispatchEvent(new CustomEvent('lifewise:assistant-prompt', { detail: q }));
            else setAssistantOpen(true);
          },
          getActiveTool: () => activeToolRef.current,
          stopVoiceMode: (msg) => turnOff('ready', msg),
          stopSpeaking: () => {
            if ('speechSynthesis' in window) window.speechSynthesis.cancel();
            afterReply();
          },
          repeatLast: () => speak(lastSpokenRef.current || 'I have not replied yet.'),
          speakSlower: () => speak('Okay, I will speak more clearly.'),
          cancelCurrent: () => setLiveTranscript(''),
          readPage: () => {
            const dialog = document.querySelector('[role="dialog"]:not([aria-label="Voice Assistant"])');
            const target = dialog || document.querySelector('main');
            const content = (target?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 800);
            speak(content || 'There is nothing visible to read right now.');
          },
          scrollPage: (dir) => {
            const amount = dir === 'down' ? 460 : -460;
            const scroller = document.querySelector('[role="dialog"] .overflow-y-auto');
            if (scroller) scroller.scrollBy({ top: amount, behavior: 'smooth' });
            else window.scrollBy({ top: amount, behavior: 'smooth' });
          },
          requestConfirmation: (summary, action) => setPendingConfirm({ summary, execute: action }),
          celebrate: triggerRobotCelebrate,
        },
        {
          // Simple direct mode — NO wake word required!
          bypassWakeWord: true,
          lastExecuted: lastExecRef.current,
          dedupeWindowMs: 2200,
        }
      );

      if (result.status !== 'ignored') {
        lastExecRef.current = { text: result.normalizedTranscript, at: Date.now() };
      }

      if (result.handledSessionControl) {
        if (result.route === 'action:speakSlower' || result.route === 'action:cancelCurrent') {
          speak(result.confirmation);
        } else {
          executingRef.current = false;
        }
        return;
      }

      if (result.status === 'ignored') {
        afterReply();
        return;
      }

      if (result.status === 'error') {
        setErrorMsg("Sorry, I didn't understand that. Try saying \"Prepare biryani\" or \"Plan a trip to Hyderabad\".");
        setStatus('error');
        speak("Sorry, I didn't understand that. Please try again.");
        return;
      }

      if (result.didNavigate) {
        setStatus('opening');
        setPanelOpen(false);
        window.setTimeout(() => {
          setStatus('completed');
          speak(result.confirmation || `Opening ${result.destination}.`);
        }, 160);
        return;
      }

      setStatus('completed');
      speak(result.confirmation || 'Done.');
    },
    [afterReply, closeTool, openTool, setActiveHub, setAssistantOpen, speak, stopRec, triggerRobotCelebrate, turnOff]
  );

  const scheduleFlush = useCallback(
    (delayMs = 800) => {
      if (silenceTimerRef.current !== null) window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = window.setTimeout(() => {
        silenceTimerRef.current = null;
        const combined = `${finalBufRef.current} ${interimBufRef.current}`.trim();
        finalBufRef.current = '';
        interimBufRef.current = '';
        if (combined && !speakingRef.current && !executingRef.current) {
          runCommand(combined);
        }
      }, delayMs);
    },
    [runCommand]
  );

  const startListening = useCallback(() => {
    if (!enabledRef.current || speakingRef.current || executingRef.current) return;

    const SpeechRec = getSpeechCtor();
    if (!SpeechRec) {
      setErrorMsg('Voice input is not supported in this browser. Try Chrome or Edge, or type below.');
      turnOff('error');
      return;
    }

    stopRec();
    const myId = instanceIdRef.current;
    let rec: SpeechRecognitionLike;
    try {
      rec = new SpeechRec();
    } catch {
      setErrorMsg('Could not start voice recognition.');
      turnOff('error');
      return;
    }

    rec.lang = SPEECH_LOCALES[langRef.current];
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      if (myId !== instanceIdRef.current) return;
      setErrorMsg(null);
      setStatus('listening');
      setMessage('Listening... Say what you want to do.');
    };

    rec.onspeechend = () => {
      if (myId !== instanceIdRef.current) return;
      if (finalBufRef.current.trim() || interimBufRef.current.trim()) {
        scheduleFlush(420);
      }
    };

    rec.onresult = (event) => {
      if (myId !== instanceIdRef.current || speakingRef.current || executingRef.current) return;
      let interim = '';
      let finalChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const text = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) finalChunk += ` ${text}`;
        else interim += text;
      }

      if (finalChunk.trim()) {
        finalBufRef.current = `${finalBufRef.current} ${finalChunk}`.trim();
        interimBufRef.current = '';
        setLiveTranscript(finalBufRef.current);
        scheduleFlush(750);
      } else if (interim.trim()) {
        interimBufRef.current = interim.trim();
        setLiveTranscript(`${finalBufRef.current} ${interimBufRef.current}`.trim());
        scheduleFlush(1000);
      }
    };

    rec.onerror = (ev) => {
      if (myId !== instanceIdRef.current) return;
      const info = friendlyMicError(ev.error);
      if (info.fatal) {
        setErrorMsg(info.message);
        turnOff('error', info.message);
      } else if (info.message) {
        setErrorMsg(info.message);
      }
    };

    rec.onend = () => {
      if (myId !== instanceIdRef.current) return;
      recRef.current = null;
      if (executingRef.current || speakingRef.current) return;

      const pending = `${finalBufRef.current} ${interimBufRef.current}`.trim();
      if (pending) {
        runCommand(pending);
        return;
      }

      if (enabledRef.current) {
        scheduleRestart(350);
      }
    };

    recRef.current = rec;
    try {
      rec.start();
    } catch {
      recRef.current = null;
      setErrorMsg('Could not access the microphone. Please check permissions.');
      turnOff('error');
    }
  }, [runCommand, scheduleFlush, scheduleRestart, stopRec, turnOff]);

  useEffect(() => {
    startFnRef.current = startListening;
  }, [startListening]);

  const toggleMic = () => {
    if (enabledRef.current) {
      turnOff('ready', 'Voice assistant stopped. Tap the microphone anytime.');
    } else {
      setErrorMsg(null);
      enabledRef.current = true;
      executingRef.current = false;
      speakingRef.current = false;
      startListening();
    }
  };

  useEffect(() => {
    const onVis = () => {
      if (!document.hidden && enabledRef.current && !speakingRef.current && !executingRef.current && !recRef.current) {
        scheduleRestart(350);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [scheduleRestart]);

  useEffect(() => () => turnOff('ready'), [turnOff]);

  const meta = STATUS_META[status];
  const isListeningOrBusy = status === 'listening' || status === 'processing' || status === 'opening' || status === 'completed';

  return (
    <>
      {/* Simple Floating Voice Button */}
      <div className="fixed bottom-5 left-5 sm:bottom-7 sm:left-7 z-40 flex items-center gap-2.5">
        <motion.button
          type="button"
          onClick={() => setPanelOpen((v) => !v)}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.95 }}
          aria-label="Voice Assistant"
          aria-expanded={panelOpen}
          className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center lw-glass cursor-pointer"
          style={{
            borderColor: meta.color,
            boxShadow: `0 12px 30px rgba(0,0,0,0.45), 0 0 ${isListeningOrBusy ? 24 : 10}px ${meta.glow}`,
          }}
        >
          {status === 'listening' && (
            <motion.span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1.5 rounded-full border"
              style={{ borderColor: meta.color }}
              animate={{ scale: [1, 1.18, 1], opacity: [0.7, 0.15, 0.7] }}
              transition={{ duration: 1.4, repeat: Infinity }}
            />
          )}
          {status === 'error' ? (
            <AlertCircle className="w-6 h-6 text-rose-300" />
          ) : isListeningOrBusy ? (
            <div className="flex items-center gap-[3px] h-6">
              {[0.6, 1, 1.3, 0.9, 0.6].map((w, i) => (
                <motion.span
                  key={i}
                  className="w-[3px] rounded-full"
                  style={{ backgroundColor: meta.color }}
                  animate={{ height: [6, 18 * w, 6] }}
                  transition={{ duration: 0.65 + i * 0.1, repeat: Infinity }}
                />
              ))}
            </div>
          ) : (
            <Mic className="w-6 h-6 text-cyan-100" />
          )}
        </motion.button>

        <AnimatePresence>
          {isListeningOrBusy && (
            <motion.div
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              className="lw-glass rounded-full pl-3 pr-1.5 py-1.5 flex items-center gap-2 text-xs"
            >
              <span className="font-semibold whitespace-nowrap" style={{ color: meta.color }}>
                {meta.label}
              </span>
              <button
                type="button"
                onClick={() => turnOff('ready', 'Voice assistant stopped.')}
                aria-label="Stop listening"
                className="rounded-full bg-rose-500 hover:bg-rose-400 text-white px-2.5 py-1 text-[10px] font-bold uppercase cursor-pointer"
              >
                Stop
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Clean, Simple Voice Panel (No technical logs or wake-word clutter) */}
      <AnimatePresence>
        {panelOpen && (
          <motion.section
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-label="Voice Assistant"
            className="fixed bottom-24 left-4 right-4 sm:right-auto sm:left-7 sm:bottom-28 sm:w-[370px] max-h-[72svh] overflow-y-auto z-[60] lw-glass-dark rounded-3xl p-4 border border-cyan-200/20 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-300" />
                <h3 className="text-sm font-bold text-white">Voice Assistant</h3>
              </div>
              <div className="flex items-center gap-1.5">
                {(['en', 'te', 'hi'] as LanguageCode[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLanguage(code)}
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase cursor-pointer ${
                      language === code ? 'bg-cyan-400 text-[#042029]' : 'bg-white/10 text-white/70'
                    }`}
                  >
                    {code}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setPanelOpen(false)}
                  aria-label="Close voice panel"
                  className="p-1 rounded-lg text-white/60 hover:text-white hover:bg-white/10 cursor-pointer ml-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Clean status & reply bubble */}
            <div className="rounded-2xl bg-white/6 border border-white/10 p-3 text-xs text-white/90 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider" style={{ color: meta.color }}>
                <span>{meta.label}</span>
                <button
                  type="button"
                  onClick={() => {
                    if (voiceReplies && 'speechSynthesis' in window) window.speechSynthesis.cancel();
                    setVoiceReplies((v) => !v);
                  }}
                  className="inline-flex items-center gap-1 text-white/65 hover:text-white cursor-pointer"
                >
                  {voiceReplies ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  <span>{voiceReplies ? 'Voice ON' : 'Muted'}</span>
                </button>
              </div>
              {liveTranscript && <p className="text-cyan-200 italic">“{liveTranscript}…”</p>}
              <p className="leading-relaxed">{message}</p>
            </div>

            {errorMsg && (
              <p className="rounded-xl bg-rose-500/14 border border-rose-400/35 px-3 py-2 text-[11px] text-rose-100">
                {errorMsg}
              </p>
            )}

            {pendingConfirm && (
              <div className="rounded-2xl bg-amber-500/14 border border-amber-300/40 p-3 space-y-2 text-xs text-amber-50">
                <p className="font-semibold">{pendingConfirm.summary}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const fn = pendingConfirm.execute;
                      setPendingConfirm(null);
                      fn();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 bg-emerald-400 text-[#04211b] font-bold cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" /> Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingConfirm(null);
                      afterReply();
                    }}
                    className="rounded-lg px-3 py-1.5 bg-white/12 text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={toggleMic}
              className={`w-full inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold cursor-pointer transition ${
                enabledRef.current || status === 'listening'
                  ? 'bg-rose-500 hover:bg-rose-400 text-white'
                  : 'bg-gradient-to-r from-cyan-400 to-teal-400 text-[#042024]'
              }`}
            >
              {enabledRef.current || status === 'listening' ? (
                <>
                  <MicOff className="w-4 h-4" /> Stop Listening
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4" /> Start Listening
                </>
              )}
            </button>

            {/* Simple natural command suggestions */}
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLE_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => runCommand(cmd)}
                  className="rounded-full bg-white/7 hover:bg-white/15 border border-white/10 px-2.5 py-1 text-[10px] text-white/80 cursor-pointer"
                >
                  {cmd}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!manualText.trim()) return;
                const val = manualText;
                setManualText('');
                runCommand(val);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder='Type e.g. "Prepare biryani"'
                className="flex-1 rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-cyan-300/60"
              />
              <button
                type="submit"
                disabled={!manualText.trim()}
                aria-label="Send command"
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer disabled:opacity-40"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
};
