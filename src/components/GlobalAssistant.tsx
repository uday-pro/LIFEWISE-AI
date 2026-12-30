import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Compass,
  ImagePlus,
  MessageSquareText,
  Mic,
  MicOff,
  Send,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { HUB_MAP, TOOLS } from '../data/hubs';
import { useApp } from '../contexts/AppContext';
import { callLifewiseAI, fileToBase64, isAIConfigured } from '../services/aiService';
import { detectSmartRoute } from '../services/smartRouter';
import { detectTextLanguage, getSpeechLocale, speakInLanguage } from '../services/speechService';
import { generateId } from '../services/storageService';
import type { ChatMessage } from '../types';
import { LifewiseRobot } from './LifewiseRobot';
import { ConfigNoticeBanner } from './ConfigNoticeBanner';

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
};

const SUGGESTED_PROMPTS = [
  'Check if an OTP SMS asking to verify my bank KYC is a scam',
  'Suggest dinner recipes with tomatoes, eggs, and spinach',
  'Plan a 3-day budget trip to Jaipur',
  'Remind me to pay the electricity bill tomorrow',
];

export const GlobalAssistant: React.FC = () => {
  const {
    assistantOpen,
    setAssistantOpen,
    assistantVoiceAutoStart,
    clearVoiceAutoStart,
    activeHub,
    openTool,
    language,
    t,
  } = useApp();

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      content: t('assistant.welcome'),
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [attachedPreview, setAttachedPreview] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const hub = HUB_MAP[activeHub];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const startVoice = () => {
    setVoiceError(null);
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceError('Speech recognition is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = getSpeechLocale(language);
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript || '';
        if (transcript) {
          setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      rec.onerror = (ev) => {
        setVoiceError(ev.error ? `Voice error: ${ev.error}` : 'Could not capture voice input.');
        setListening(false);
      };
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setVoiceError('Unable to start microphone.');
      setListening(false);
    }
  };

  const stopVoice = () => {
    recognitionRef.current?.stop();
    setListening(false);
  };

  useEffect(() => {
    if (assistantOpen && assistantVoiceAutoStart) {
      clearVoiceAutoStart();
      startVoice();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistantOpen, assistantVoiceAutoStart]);

  const speakText = (text: string) => {
    setVoiceError(null);
    const res = speakInLanguage(text, language, { autoDetectScript: true });
    if (!res.spoken && res.warning) {
      setVoiceError(res.warning);
    }
  };

  const handleAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setVoiceError('Please attach an image file (JPG, PNG, or WebP).');
      return;
    }
    setAttachedFile(file);
    const reader = new FileReader();
    reader.onload = () => setAttachedPreview(String(reader.result));
    reader.readAsDataURL(file);
  };

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text && !attachedFile) return;

    const userMsg: ChatMessage = {
      id: generateId('msg'),
      role: 'user',
      content: text || 'Analyze attached image',
      timestamp: new Date().toISOString(),
      imagePreview: attachedPreview || undefined,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    const currentFile = attachedFile;
    setAttachedFile(null);
    setAttachedPreview(null);

    const route = detectSmartRoute(text);
    setLoading(true);

    let imgPayload: { imageBase64?: string; imageMimeType?: string } = {};
    if (currentFile) {
      try {
        const converted = await fileToBase64(currentFile);
        imgPayload = { imageBase64: converted.base64, imageMimeType: converted.mimeType };
      } catch {
        // continue without image
      }
    }

    const effectiveLang = detectTextLanguage(text, language);
    const res = await callLifewiseAI({
      task: 'chat',
      prompt: text || 'Describe what is in this image and how LIFEWISE AI can help.',
      language: effectiveLang,
      context: `Active hub: ${activeHub}. Respond strictly in ${effectiveLang === 'te' ? 'natural Telugu script (తెలుగు)' : effectiveLang === 'hi' ? 'natural Hindi Devanagari script (हिन्दी)' : 'English'}.`,
      ...imgPayload,
    });

    setLoading(false);

    if (res.ok && res.text) {
      setMessages((prev) => [
        ...prev,
        {
          id: generateId('msg'),
          role: 'assistant',
          content: res.text || '',
          timestamp: new Date().toISOString(),
          routeSuggestion: route
            ? { hubId: route.hubId, toolId: route.toolId, reason: route.reason, contextText: text }
            : undefined,
        },
      ]);
    } else {
      setMessages((prev) => [
        ...prev,
        {
          id: generateId('msg'),
          role: 'assistant',
          content: route
            ? `Smart AI Router matched your request to **${route.label}**. ${route.reason}\n\nNote: ${res.error || 'Live AI backend is not configured.'}`
            : res.error || 'AI service could not complete this request.',
          timestamp: new Date().toISOString(),
          isConfigNotice: !res.configured,
          isError: res.configured,
          routeSuggestion: route
            ? { hubId: route.hubId, toolId: route.toolId, reason: route.reason, contextText: text }
            : undefined,
        },
      ]);
    }
  };

  const sendMessageRef = useRef(sendMessage);
  sendMessageRef.current = sendMessage;

  useEffect(() => {
    const onPrompt = (ev: Event) => {
      const prompt = (ev as CustomEvent<string>).detail;
      if (typeof prompt === 'string' && prompt.trim()) {
        setAssistantOpen(true);
        sendMessageRef.current(prompt.trim());
      }
    };
    window.addEventListener('lifewise:assistant-prompt', onPrompt);
    return () => window.removeEventListener('lifewise:assistant-prompt', onPrompt);
  }, [setAssistantOpen]);

  return (
    <>
      {/* Floating Right Button: Message / Chat Assistant (Left side stays Voice Assistant) */}
      <motion.button
        type="button"
        onClick={() => setAssistantOpen(true)}
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.94 }}
        aria-label="Open Message Assistant"
        title="Message Assistant"
        className="fixed bottom-5 right-5 sm:bottom-7 sm:right-7 z-40 group cursor-pointer"
      >
        <span
          className="absolute -inset-2 rounded-full opacity-55 blur-md animate-pulse"
          style={{ background: `radial-gradient(circle, #22d3ee, ${hub.accentHex})` }}
          aria-hidden="true"
        />
        <span className="relative flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-cyan-200/80 bg-gradient-to-br from-teal-400/90 via-cyan-500/85 to-indigo-600/85 shadow-[0_12px_36px_rgba(34,211,238,0.45)]">
          <MessageSquareText className="w-6 h-6 sm:w-7 sm:h-7 text-white drop-shadow" />
        </span>
      </motion.button>

      {/* Slide-over Chat Assistant Drawer */}
      <AnimatePresence>
        {assistantOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setAssistantOpen(false)}
              className="fixed inset-0 bg-black/55 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 280, damping: 28 }}
              role="dialog"
              aria-modal="true"
              aria-label={t('assistant.title')}
              className="relative z-10 w-full max-w-md h-full lw-glass-dark border-l border-white/15 flex flex-col"
            >
              {/* Header */}
              <div className="px-5 py-4 border-b border-white/12 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <LifewiseRobot mood={loading ? 'thinking' : 'waving'} size={44} showThrusters={false} />
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-white truncate">{t('assistant.title')}</h2>
                    <p className="text-xs text-cyan-200/75 truncate">{t('assistant.subtitle')}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setMessages([
                        {
                          id: 'welcome-reset',
                          role: 'assistant',
                          content: t('assistant.welcome'),
                          timestamp: new Date().toISOString(),
                        },
                      ])
                    }
                    title={t('assistant.clear')}
                    aria-label={t('assistant.clear')}
                    className="p-2 rounded-xl text-white/65 hover:text-white hover:bg-white/10 transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setAssistantOpen(false)}
                    aria-label={t('common.close')}
                    className="p-2 rounded-xl text-white/65 hover:text-white hover:bg-white/10 transition cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Config Banner if AI endpoint not set */}
              {!isAIConfigured && (
                <div className="px-4 pt-3">
                  <ConfigNoticeBanner compact title="Smart Routing Active · AI Key Pending" message={t('assistant.configBanner')} />
                </div>
              )}

              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                        msg.role === 'user'
                          ? 'bg-gradient-to-r from-cyan-500 to-teal-500 text-[#052024] font-medium'
                          : msg.isError
                          ? 'bg-rose-500/20 border border-rose-400/35 text-rose-100'
                          : msg.isConfigNotice
                          ? 'bg-white/8 border border-amber-300/30 text-white/90'
                          : 'bg-white/10 border border-white/12 text-white/90'
                      }`}
                    >
                      {msg.imagePreview && (
                        <img
                          src={msg.imagePreview}
                          alt="Attached"
                          className="rounded-xl mb-2 max-h-40 object-cover"
                        />
                      )}
                      <span>{msg.content.replace(/\*\*/g, '')}</span>
                      {msg.role === 'assistant' && (
                        <div className="mt-1.5 flex justify-end">
                          <button
                            type="button"
                            onClick={() => speakText(msg.content.replace(/\*\*/g, ''))}
                            className="inline-flex items-center gap-1 text-[11px] text-cyan-200/80 hover:text-cyan-100 cursor-pointer"
                            aria-label="Read reply aloud"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>{t('common.listen')}</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Smart AI Routing card */}
                    {msg.routeSuggestion && (
                      <button
                        type="button"
                        onClick={() => {
                          setAssistantOpen(false);
                          openTool(msg.routeSuggestion!.toolId, msg.routeSuggestion!.contextText);
                        }}
                        className="mt-2 inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-white border border-cyan-300/45 bg-cyan-500/18 hover:bg-cyan-500/30 transition cursor-pointer"
                      >
                        <Compass className="w-3.5 h-3.5 text-cyan-200" />
                        <span>
                          {t('assistant.jumpTo')}: {t(TOOLS[msg.routeSuggestion.toolId].shortTitleKey)}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}

                {loading && (
                  <div className="flex items-center gap-2 text-xs text-cyan-200/80 px-2">
                    <span className="w-2 h-2 rounded-full bg-cyan-300 animate-bounce" />
                    <span className="w-2 h-2 rounded-full bg-cyan-300 animate-bounce" style={{ animationDelay: '0.15s' }} />
                    <span className="w-2 h-2 rounded-full bg-cyan-300 animate-bounce" style={{ animationDelay: '0.3s' }} />
                    <span className="ml-1">Thinking...</span>
                  </div>
                )}
                <div ref={endRef} />
              </div>

              {/* Suggested Prompts */}
              {messages.length <= 1 && (
                <div className="px-4 pb-2 flex gap-2 overflow-x-auto no-scrollbar">
                  {SUGGESTED_PROMPTS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => sendMessage(p)}
                      className="shrink-0 max-w-[230px] text-left rounded-xl border border-white/15 bg-white/6 hover:bg-white/12 px-3 py-2 text-xs text-white/80 transition cursor-pointer"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}

              {/* Voice / Error Feedback */}
              {(listening || voiceError) && (
                <div className="px-4 pb-2 text-xs">
                  {listening ? (
                    <p className="text-cyan-200 flex items-center gap-2 font-medium">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-400 animate-ping" />
                      {t('assistant.listening')}
                    </p>
                  ) : (
                    <p className="text-amber-200">{voiceError}</p>
                  )}
                </div>
              )}

              {/* Attachment Preview */}
              {attachedPreview && (
                <div className="px-4 pb-2 flex items-center gap-2">
                  <img src={attachedPreview} alt="Preview" className="w-12 h-12 rounded-lg object-cover border border-white/20" />
                  <button
                    type="button"
                    onClick={() => {
                      setAttachedFile(null);
                      setAttachedPreview(null);
                    }}
                    className="text-xs text-rose-200 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )}

              {/* Composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage();
                }}
                className="p-4 border-t border-white/12 flex items-center gap-2"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAttach}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Attach image"
                  className="p-2.5 rounded-xl bg-white/8 hover:bg-white/15 text-white/80 transition cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={listening ? stopVoice : startVoice}
                  aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                  className={`p-2.5 rounded-xl transition cursor-pointer ${
                    listening
                      ? 'bg-rose-500 text-white shadow-[0_0_16px_rgba(244,63,94,0.6)]'
                      : 'bg-white/8 hover:bg-white/15 text-white/80'
                  }`}
                >
                  {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t('assistant.placeholder')}
                  className="flex-1 min-w-0 rounded-xl bg-white/8 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-white/45 focus:border-cyan-300/60 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading || (!input.trim() && !attachedFile)}
                  aria-label={t('assistant.send')}
                  className="p-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-teal-400 text-[#052024] font-bold disabled:opacity-40 cursor-pointer transition"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
