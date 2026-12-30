import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookmarkCheck,
  BookmarkPlus,
  Camera,
  Check,
  Copy,
  FileText,
  Loader2,
  Mic,
  MicOff,
  ShieldAlert,
  Sparkles,
  Square,
  Upload,
  Volume2,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { callLifewiseAI, fileToBase64, isAIConfigured } from '../services/aiService';
import { speakInLanguage } from '../services/speechService';
import { ConfigNoticeBanner } from '../components/ConfigNoticeBanner';

/* ---------------- 1. SMART CAMERA ---------------- */
export const SmartCameraTool: React.FC = () => {
  const { language, addLibraryItem, t } = useApp();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageData, setImageData] = useState<{ base64: string; mimeType: string } | null>(null);
  const [prompt, setPrompt] = useState('Explain what is in this image, read any visible text, and highlight key details.');
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  useEffect(() => () => stopCamera(), []);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera API is not available in this browser context. Please upload an image instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCameraError('Camera permission denied or no camera found. You can still upload a photo below.');
    }
  };

  const captureFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    setPreviewUrl(dataUrl);
    setImageData({ base64: dataUrl.split(',')[1] || '', mimeType: 'image/jpeg' });
    setSaved(false);
    stopCamera();
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (JPG, PNG, WebP).');
      return;
    }
    setError(null);
    const converted = await fileToBase64(file);
    setPreviewUrl(converted.dataUrl);
    setImageData({ base64: converted.base64, mimeType: converted.mimeType });
    setSaved(false);
  };

  const analyzeImage = async () => {
    if (!imageData) return;
    setLoading(true);
    setError(null);
    setResult(null);
    const res = await callLifewiseAI({
      task: 'scan',
      prompt,
      language,
      imageBase64: imageData.base64,
      imageMimeType: imageData.mimeType,
    });
    setLoading(false);
    if (res.ok && res.text) setResult(res.text);
    else setError(res.error || 'Could not analyze image.');
  };

  return (
    <div className="space-y-5">
      {!isAIConfigured && (
        <ConfigNoticeBanner
          title="Camera & Upload Ready · AI Vision Endpoint Pending"
          message="You can capture live camera photos or upload images right now. Connect VITE_AI_ENDPOINT to enable multimodal AI explanation and OCR."
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-4">
          <div className="relative rounded-2xl overflow-hidden bg-black/40 border border-emerald-300/25 aspect-[4/3] flex items-center justify-center">
            {cameraActive ? (
              <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
            ) : previewUrl ? (
              <img src={previewUrl} alt="Captured preview" className="w-full h-full object-contain" />
            ) : (
              <div className="text-center p-6 text-white/55 space-y-2">
                <Camera className="w-10 h-10 mx-auto text-emerald-300/70" />
                <p className="text-sm">Start camera or upload a photo of a sign, label, or bill.</p>
              </div>
            )}
            {(cameraActive || previewUrl) && (
              <div className="pointer-events-none absolute inset-4 border-2 border-emerald-400/50 rounded-xl">
                <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-cyan-300 to-transparent animate-lw-scan" />
              </div>
            )}
          </div>
          <canvas ref={canvasRef} className="hidden" />

          <div className="flex flex-wrap gap-2.5">
            {!cameraActive ? (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 bg-emerald-400 text-[#05241e] font-bold text-sm cursor-pointer hover:bg-emerald-300 transition"
              >
                <Camera className="w-4 h-4" />
                <span>Open Camera</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={captureFrame}
                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 bg-emerald-400 text-[#05241e] font-bold text-sm cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Capture Frame</span>
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 bg-white/10 text-white font-semibold text-sm cursor-pointer"
                >
                  <Square className="w-4 h-4" />
                  <span>Stop</span>
                </button>
              </>
            )}

            <label className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 bg-white/10 hover:bg-white/18 border border-white/15 text-white font-semibold text-sm cursor-pointer transition">
              <Upload className="w-4 h-4" />
              <span>Upload Photo</span>
              <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
            </label>
          </div>
          {cameraError && <p className="text-xs text-amber-200">{cameraError}</p>}
        </div>

        <div className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-white/65">What should AI look for?</span>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full rounded-xl bg-white/8 border border-white/15 p-3 text-sm text-white focus:border-emerald-300/60 focus:outline-none"
            />
          </label>

          <button
            type="button"
            disabled={!imageData || loading}
            onClick={analyzeImage}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 px-4 bg-gradient-to-r from-emerald-400 to-cyan-400 text-[#05241e] font-bold text-sm cursor-pointer disabled:opacity-40 transition"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{loading ? 'Analyzing image...' : 'Analyze with AI Vision'}</span>
          </button>

          {error && (
            <div className="rounded-xl bg-amber-500/12 border border-amber-300/35 p-3.5 text-xs text-amber-100 leading-relaxed">
              {error}
            </div>
          )}

          {result && (
            <div className="rounded-2xl bg-white/8 border border-emerald-300/30 p-4 space-y-3">
              <p className="text-sm text-white/90 whitespace-pre-wrap leading-relaxed">{result}</p>
              <button
                type="button"
                onClick={() => {
                  addLibraryItem({
                    contentType: 'scan',
                    title: `Smart Scan — ${new Date().toLocaleDateString()}`,
                    summary: result.slice(0, 140),
                    body: result,
                    tags: ['scan', 'vision'],
                  });
                  setSaved(true);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 hover:text-emerald-200 cursor-pointer"
              >
                {saved ? <BookmarkCheck className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
                <span>{saved ? t('common.savedLibrary') : t('common.saveLibrary')}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ---------------- 2. AI TRANSLATOR ---------------- */
const LANG_OPTIONS = [
  { code: 'en', label: 'English', speech: 'en-US' },
  { code: 'te', label: 'Telugu (తెలుగు)', speech: 'te-IN' },
  { code: 'hi', label: 'Hindi (हिन्दी)', speech: 'hi-IN' },
  { code: 'ta', label: 'Tamil (தமிழ்)', speech: 'ta-IN' },
  { code: 'kn', label: 'Kannada (ಕನ್ನಡ)', speech: 'kn-IN' },
  { code: 'es', label: 'Spanish', speech: 'es-ES' },
  { code: 'fr', label: 'French', speech: 'fr-FR' },
  { code: 'de', label: 'German', speech: 'de-DE' },
  { code: 'ja', label: 'Japanese', speech: 'ja-JP' },
];

export const TranslatorTool: React.FC = () => {
  const { routeContext, clearRouteContext, language, t } = useApp();
  const [sourceLang, setSourceLang] = useState('en');
  const [targetLang, setTargetLang] = useState(language === 'en' ? 'te' : 'en');
  const [sourceText, setSourceText] = useState('');
  const [imageFile, setImageFile] = useState<{ base64: string; mimeType: string; url: string } | null>(null);
  const [output, setOutput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const recRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => () => {
    try { recRef.current?.stop(); } catch { /* ignore */ }
  }, []);

  const handledTransRouteTsRef = useRef<number | null>(null);

  useEffect(() => {
    if (
      routeContext?.toolId === 'translator' &&
      routeContext.initialText &&
      handledTransRouteTsRef.current !== routeContext.timestamp
    ) {
      handledTransRouteTsRef.current = routeContext.timestamp;
      const text = routeContext.initialText;
      const shouldSubmit = Boolean(routeContext.autoSubmit);
      const nextTarget = routeContext.targetLang || targetLang;
      setSourceText(text);
      if (routeContext.targetLang) setTargetLang(routeContext.targetLang);
      clearRouteContext();
      if (shouldSubmit && text.trim()) {
        setLoading(true);
        setError(null);
        const srcName = LANG_OPTIONS.find((l) => l.code === sourceLang)?.label || sourceLang;
        const tgtName = LANG_OPTIONS.find((l) => l.code === nextTarget)?.label || nextTarget;
        callLifewiseAI({
          task: 'translate',
          prompt: `Translate the following text from ${srcName} to ${tgtName}. Only provide a clear, natural translation:\n\n${text}`,
        }).then((res) => {
          setLoading(false);
          if (res.ok && res.text) setOutput(res.text);
          else setError(res.error || 'Translation request failed.');
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeContext, clearRouteContext]);

  const handleImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const conv = await fileToBase64(file);
    setImageFile({ base64: conv.base64, mimeType: conv.mimeType, url: conv.dataUrl });
  };

  const runTranslate = async (overrideText?: string) => {
    const textToTranslate = (overrideText ?? sourceText).trim();
    if (!textToTranslate && !imageFile) return;
    setLoading(true);
    setError(null);
    const srcName = LANG_OPTIONS.find((l) => l.code === sourceLang)?.label || sourceLang;
    const tgtName = LANG_OPTIONS.find((l) => l.code === targetLang)?.label || targetLang;

    const res = await callLifewiseAI({
      task: 'translate',
      prompt: imageFile
        ? `Extract text from this image and translate it from ${srcName} to ${tgtName}. Return the extracted text and translation clearly.`
        : `Translate the following text from ${srcName} to ${tgtName}. Only provide a clear, natural translation:\n\n${textToTranslate}`,
      imageBase64: imageFile?.base64,
      imageMimeType: imageFile?.mimeType,
    });
    setLoading(false);
    if (res.ok && res.text) setOutput(res.text);
    else setError(res.error || 'Translation request failed.');
  };

  const stopMic = () => {
    try { recRef.current?.stop(); } catch { /* ignore */ }
    recRef.current = null;
    setListening(false);
  };

  const toggleMic = () => {
    if (listening) {
      stopMic();
      return;
    }
    setMicError(null);
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        start: () => void;
        stop: () => void;
        onresult: ((ev: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
        onerror: ((ev: { error?: string }) => void) | null;
        onend: (() => void) | null;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        start: () => void;
        stop: () => void;
        onresult: ((ev: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
        onerror: ((ev: { error?: string }) => void) | null;
        onend: (() => void) | null;
      };
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setMicError('Speech recognition is not supported in this browser. Try Chrome or Edge.');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = LANG_OPTIONS.find((l) => l.code === sourceLang)?.speech || 'en-IN';
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      let capturedFinal = '';
      rec.onresult = (event) => {
        let interim = '';
        for (let i = 0; i < event.results.length; i++) {
          const t = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) capturedFinal += ` ${t}`;
          else interim += t;
        }
        const display = `${capturedFinal} ${interim}`.trim();
        if (display) setSourceText(display);
      };
      rec.onerror = (ev) => {
        if (ev.error === 'not-allowed' || ev.error === 'permission-denied') {
          setMicError('Microphone permission denied. Please allow mic access in your browser.');
        } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
          setMicError(`Microphone error: ${ev.error}`);
        }
        setListening(false);
        recRef.current = null;
      };
      rec.onend = () => {
        setListening(false);
        recRef.current = null;
        const clean = capturedFinal.trim();
        if (clean) {
          setSourceText(clean);
          runTranslate(clean);
        }
      };
      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setMicError('Could not start the microphone. Please check permissions.');
      setListening(false);
    }
  };

  const speak = (text: string, code: string) => {
    if (!text.trim()) return;
    setMicError(null);
    const res = speakInLanguage(text, code, { autoDetectScript: false });
    if (!res.spoken && res.warning) {
      setMicError(res.warning);
    }
  };

  return (
    <div className="space-y-5">
      {!isAIConfigured && (
        <ConfigNoticeBanner
          title="Translator UI & Speech Ready · AI Endpoint Pending"
          message="Connect VITE_AI_ENDPOINT in .env to run real AI text and image translation. Text-to-speech playback works directly in your browser."
        />
      )}

      <div className="flex flex-wrap items-center gap-3">
        <select
          value={sourceLang}
          onChange={(e) => setSourceLang(e.target.value)}
          aria-label="Source language"
          className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2 text-sm text-white focus:outline-none"
        >
          {LANG_OPTIONS.map((l) => (
            <option key={l.code} value={l.code} className="bg-slate-900">
              {l.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            setSourceLang(targetLang);
            setTargetLang(sourceLang);
          }}
          aria-label="Swap languages"
          className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-emerald-300 cursor-pointer transition"
        >
          <ArrowLeftRight className="w-4 h-4" />
        </button>
        <select
          value={targetLang}
          onChange={(e) => setTargetLang(e.target.value)}
          aria-label="Target language"
          className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2 text-sm text-white focus:outline-none"
        >
          {LANG_OPTIONS.map((l) => (
            <option key={l.code} value={l.code} className="bg-slate-900">
              {l.label}
            </option>
          ))}
        </select>

        <label className="ml-auto inline-flex items-center gap-2 rounded-xl px-3.5 py-2 bg-white/10 hover:bg-white/18 border border-white/15 text-xs font-semibold text-white cursor-pointer">
          <Upload className="w-3.5 h-3.5" />
          <span>Image Translation</span>
          <input type="file" accept="image/*" onChange={handleImage} className="hidden" />
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white/6 border border-white/15 p-4 space-y-2.5">
          {imageFile && (
            <div className="relative">
              <img src={imageFile.url} alt="Uploaded for translation" className="rounded-xl max-h-32 object-cover" />
              <button
                type="button"
                onClick={() => setImageFile(null)}
                className="absolute top-1.5 right-1.5 rounded-full bg-black/70 px-2 py-0.5 text-[11px] text-white cursor-pointer"
              >
                Remove
              </button>
            </div>
          )}
          <textarea
            rows={5}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="Type, paste, or tap the microphone to speak..."
            className="w-full bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none resize-none"
          />
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={toggleMic}
              aria-label={listening ? 'Stop voice recording' : 'Speak text to translate'}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border transition cursor-pointer ${
                listening
                  ? 'bg-rose-500 text-white border-rose-400 animate-pulse'
                  : 'bg-white/10 hover:bg-white/18 text-emerald-200 border-white/15'
              }`}
            >
              {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>{listening ? 'Stop Recording' : 'Speak'}</span>
            </button>

            <button
              type="button"
              onClick={() => speak(sourceText, sourceLang)}
              className="inline-flex items-center gap-1.5 text-xs text-white/70 hover:text-white cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{t('common.listen')}</span>
            </button>
          </div>
          {micError && (
            <p className="text-[11px] text-rose-200 bg-rose-500/15 border border-rose-400/30 rounded-lg px-2.5 py-1.5">
              {micError}
            </p>
          )}
        </div>

        <div className="rounded-2xl bg-emerald-500/8 border border-emerald-300/25 p-4 flex flex-col justify-between gap-3">
          <div className="text-sm text-white/90 whitespace-pre-wrap min-h-[120px]">
            {output || <span className="text-white/40">Translation output will appear here...</span>}
          </div>
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={!output}
              onClick={() => speak(output, targetLang)}
              className="inline-flex items-center gap-1.5 text-xs text-emerald-200 disabled:opacity-35 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{t('common.listen')}</span>
            </button>
            <button
              type="button"
              disabled={!output}
              onClick={() => {
                navigator.clipboard?.writeText(output);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="inline-flex items-center gap-1.5 text-xs text-emerald-200 disabled:opacity-35 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? t('common.copied') : t('common.copy')}</span>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-amber-500/12 border border-amber-300/35 p-3 text-xs text-amber-100">
          {error}
        </div>
      )}

      <button
        type="button"
        disabled={loading || (!sourceText.trim() && !imageFile)}
        onClick={() => runTranslate()}
        className="inline-flex items-center gap-2 rounded-xl px-6 py-3 bg-gradient-to-r from-emerald-400 to-cyan-400 text-[#05241e] font-bold text-sm cursor-pointer disabled:opacity-40"
      >
        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
        <span>Translate Now</span>
      </button>
    </div>
  );
};

/* ---------------- 3. DOCUMENT AI ---------------- */
export const DocumentAITool: React.FC = () => {
  const { language, addLibraryItem, t } = useApp();
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileType, setFileType] = useState<string>('');
  const [extractedText, setExtractedText] = useState('');
  const [imageData, setImageData] = useState<{ base64: string; mimeType: string } | null>(null);
  const [question, setQuestion] = useState('Summarize the key points, dates, amounts due, and action items.');
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError('File exceeds 10 MB limit. Please choose a smaller document.');
      return;
    }
    setError(null);
    setAnswer('');
    setSaved(false);
    setFileName(file.name);
    setFileType(file.type);

    if (file.type.startsWith('image/')) {
      const conv = await fileToBase64(file);
      setImageData({ base64: conv.base64, mimeType: conv.mimeType });
      setExtractedText('');
    } else if (file.type.startsWith('text/') || /\.(txt|md|csv|json)$/i.test(file.name)) {
      const text = await file.text();
      setExtractedText(text.slice(0, 15000));
      setImageData(null);
    } else if (file.type === 'application/pdf') {
      const conv = await fileToBase64(file);
      setImageData({ base64: conv.base64, mimeType: 'application/pdf' });
      setExtractedText('');
    } else {
      setError('Supported formats: PDF, JPG, PNG, WebP, TXT, MD, CSV.');
    }
  };

  const askDocument = async () => {
    if (!fileName && !extractedText.trim()) return;
    setLoading(true);
    setError(null);
    const res = await callLifewiseAI({
      task: 'document',
      prompt: question,
      language,
      context: extractedText || undefined,
      imageBase64: imageData?.base64,
      imageMimeType: imageData?.mimeType,
    });
    setLoading(false);
    if (res.ok && res.text) setAnswer(res.text);
    else setError(res.error || 'Document analysis failed.');
  };

  return (
    <div className="space-y-5">
      {!isAIConfigured && (
        <ConfigNoticeBanner
          title="Document Reader Ready · AI Summary Endpoint Pending"
          message="Text files (.txt, .md, .csv) are parsed locally in-browser right now. Connect VITE_AI_ENDPOINT for AI PDF/image summarization and Q&A."
        />
      )}

      <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-emerald-300/35 bg-white/4 hover:bg-white/8 p-7 text-center cursor-pointer transition">
        <FileText className="w-9 h-9 text-emerald-300 mb-2" />
        <span className="text-sm font-semibold text-white">
          {fileName ? `Loaded: ${fileName}` : 'Upload PDF, Image Bill, or Text Document'}
        </span>
        <span className="text-xs text-white/55 mt-1">Max 10 MB · PDF, JPG, PNG, WebP, TXT, MD</span>
        <input type="file" accept=".pdf,.txt,.md,.csv,.json,image/*" onChange={handleFile} className="hidden" />
      </label>

      {extractedText && (
        <div className="rounded-xl bg-black/30 border border-white/10 p-3.5 max-h-40 overflow-y-auto text-xs text-white/75 font-mono whitespace-pre-wrap">
          {extractedText.slice(0, 1200)}
          {extractedText.length > 1200 ? '\n… (truncated preview)' : ''}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question about this document..."
          className="flex-1 rounded-xl bg-white/8 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:border-emerald-300/60 focus:outline-none"
        />
        <button
          type="button"
          disabled={loading || (!fileName && !extractedText.trim())}
          onClick={askDocument}
          className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 bg-gradient-to-r from-emerald-400 to-cyan-400 text-[#05241e] font-bold text-sm cursor-pointer disabled:opacity-40"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          <span>Analyze</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-amber-500/12 border border-amber-300/35 p-3 text-xs text-amber-100">{error}</div>
      )}

      {answer && (
        <div className="rounded-2xl bg-white/8 border border-emerald-300/30 p-4 space-y-3">
          <p className="text-sm text-white/90 whitespace-pre-wrap leading-relaxed">{answer}</p>
        </div>
      )}

      {(fileName || answer) && (
        <button
          type="button"
          onClick={() => {
            addLibraryItem({
              contentType: 'document',
              title: fileName || 'Saved Document',
              summary: (answer || extractedText).slice(0, 160),
              body: answer || extractedText,
              tags: ['document', fileType.includes('pdf') ? 'pdf' : 'file'],
              fileName: fileName || undefined,
            });
            setSaved(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2 bg-white/10 hover:bg-white/16 text-xs font-semibold text-emerald-200 cursor-pointer"
        >
          {saved ? <BookmarkCheck className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
          <span>{saved ? t('common.savedLibrary') : t('common.saveLibrary')}</span>
        </button>
      )}
    </div>
  );
};

/* ---------------- 4. SCAM CHECK ---------------- */
interface ScamReport {
  score: number;
  level: 'Low Heuristic Indicators' | 'Moderate Caution' | 'High Scam Risk Indicators';
  flags: string[];
  advice: string[];
}

function runHeuristicScamCheck(raw: string): ScamReport {
  const text = raw.toLowerCase();
  const flags: string[] = [];
  let score = 0;

  const checks: Array<{ regex: RegExp; weight: number; label: string }> = [
    { regex: /\b(urgent|immediately|act now|within 24|final warning|suspended|blocked|deactivate)\b/i, weight: 22, label: 'Urgency or account-suspension threat language detected.' },
    { regex: /\b(otp|one[- ]time password|cvv|pin|password|kyc|aadhaar|pan card)\b/i, weight: 25, label: 'Requests or references sensitive credentials (OTP, KYC, PIN, CVV).' },
    { regex: /\b(upi|bank account|refund|lottery|prize|winner|reward|cashback|claim now|click here)\b/i, weight: 18, label: 'Financial lure, prize claim, or payment redirection wording.' },
    { regex: /(bit\.ly|tinyurl|t\.co|rb\.gy|shorturl|is\.gd|cutt\.ly)/i, weight: 20, label: 'Contains a shortened link that hides the real destination domain.' },
    { regex: /https?:\/\/\d{1,3}(\.\d{1,3}){3}/i, weight: 30, label: 'Contains a raw IP address URL instead of a verified organization domain.' },
    { regex: /\.(xyz|top|click|loan|buzz|tk|ml|ga|cf|gq|zip|info)\b/i, weight: 20, label: 'Mentions a high-risk top-level domain commonly abused in phishing.' },
    { regex: /http:\/\//i, weight: 14, label: 'Uses unencrypted http:// link instead of https://.' },
  ];

  for (const c of checks) {
    if (c.regex.test(raw)) {
      flags.push(c.label);
      score += c.weight;
    }
  }
  if (/[A-Z]{6,}/.test(raw) && raw.includes('!')) {
    flags.push('Heavy uppercase emphasis combined with exclamation marks.');
    score += 8;
  }

  const clamped = Math.min(100, score);
  const level =
    clamped >= 45
      ? 'High Scam Risk Indicators'
      : clamped >= 20
      ? 'Moderate Caution'
      : 'Low Heuristic Indicators';

  const advice = [
    'Never share OTPs, PINs, CVVs, or passwords over SMS, WhatsApp, or phone calls.',
    'Open your bank or service app directly rather than tapping links inside messages.',
    'Verify sender phone numbers and official domain spellings carefully before acting.',
  ];
  if (text.includes('http') || text.includes('www.')) {
    advice.push('Hover or long-press links to inspect the real domain without opening them.');
  }

  return { score: clamped, level, flags, advice };
}

export const ScamCheckTool: React.FC = () => {
  const { routeContext, clearRouteContext, language, addLibraryItem, t } = useApp();
  const [input, setInput] = useState('');
  const [report, setReport] = useState<ScamReport | null>(null);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (routeContext?.toolId === 'scam-check' && routeContext.initialText) {
      setInput(routeContext.initialText);
      setReport(runHeuristicScamCheck(routeContext.initialText));
      clearRouteContext();
    }
  }, [routeContext, clearRouteContext]);

  const handleAnalyze = () => {
    if (!input.trim()) return;
    setSaved(false);
    setAiNote(null);
    setAiError(null);
    setReport(runHeuristicScamCheck(input));
  };

  const handleDeepAI = async () => {
    if (!input.trim()) return;
    setLoading(true);
    setAiError(null);
    const res = await callLifewiseAI({
      task: 'scam-check',
      prompt: `Analyze this SMS or link for potential phishing/scam patterns. List red flags and safe next steps. Explicitly state that automated analysis cannot guarantee 100% safety:\n\n${input}`,
      language,
    });
    setLoading(false);
    if (res.ok && res.text) setAiNote(res.text);
    else setAiError(res.error || 'AI deep analysis unavailable.');
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-amber-300/35 bg-amber-500/10 p-3.5 text-xs text-amber-100 flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
        <span>
          <strong>Important Safety Notice:</strong> Automated heuristic or AI checks cannot guarantee that a message or website is safe. Always verify independently through official apps or phone numbers.
        </span>
      </div>

      <textarea
        rows={4}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Paste a suspicious SMS, WhatsApp forward, email snippet, or URL to inspect..."
        className="w-full rounded-2xl bg-white/8 border border-white/15 p-4 text-sm text-white placeholder:text-white/40 focus:border-emerald-300/60 focus:outline-none"
      />

      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={handleAnalyze}
          disabled={!input.trim()}
          className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 bg-gradient-to-r from-emerald-400 to-cyan-400 text-[#05241e] font-bold text-sm cursor-pointer disabled:opacity-40"
        >
          <ShieldAlert className="w-4 h-4" />
          <span>Run Heuristic Scan</span>
        </button>

        <button
          type="button"
          onClick={handleDeepAI}
          disabled={!input.trim() || loading}
          className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 bg-white/10 hover:bg-white/18 border border-white/15 text-white font-semibold text-sm cursor-pointer disabled:opacity-40"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          <span>Deep AI Check</span>
        </button>

        <button
          type="button"
          onClick={() =>
            setInput('URGENT: Your bank KYC is suspended! Click http://bit.ly/verify-kyc-now within 24 hours and share OTP to avoid account block.')
          }
          className="text-xs text-emerald-200/80 hover:text-emerald-100 underline px-2 cursor-pointer"
        >
          Try sample SMS
        </button>
      </div>

      {report && (
        <div className="rounded-2xl bg-white/8 border border-white/15 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-white/60">Heuristic Indicator Score</p>
              <h3
                className={`text-xl font-extrabold mt-0.5 ${
                  report.score >= 45
                    ? 'text-rose-300'
                    : report.score >= 20
                    ? 'text-amber-300'
                    : 'text-emerald-300'
                }`}
              >
                {report.level} ({report.score}/100)
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                addLibraryItem({
                  contentType: 'scam-check',
                  title: `Scam Check (${report.level})`,
                  summary: input.slice(0, 140),
                  body: `Score: ${report.score}/100\nFlags:\n- ${report.flags.join('\n- ') || 'None triggered by local heuristics'}`,
                  tags: ['scam-check', 'safety'],
                });
                setSaved(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 bg-white/10 text-xs font-semibold text-white cursor-pointer"
            >
              {saved ? <BookmarkCheck className="w-3.5 h-3.5 text-emerald-300" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
              <span>{saved ? t('common.savedLibrary') : t('common.saveLibrary')}</span>
            </button>
          </div>

          <div className="w-full h-3 rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                report.score >= 45 ? 'bg-rose-400' : report.score >= 20 ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
              style={{ width: `${Math.max(8, report.score)}%` }}
            />
          </div>

          {report.flags.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-white/65">Detected Risk Cues</p>
              <ul className="space-y-1 text-sm text-rose-100/90">
                {report.flags.map((f) => (
                  <li key={f}>• {f}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-emerald-100/85">
              No common phishing patterns matched our local rules. Remember: this does not guarantee the message is safe — stay cautious!
            </p>
          )}

          <div className="border-t border-white/10 pt-3 space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-white/65">Safety Recommendations</p>
            {report.advice.map((a) => (
              <p key={a} className="text-xs text-white/75">• {a}</p>
            ))}
          </div>
        </div>
      )}

      {aiError && (
        <div className="rounded-xl bg-amber-500/12 border border-amber-300/35 p-3 text-xs text-amber-100">{aiError}</div>
      )}

      {aiNote && (
        <div className="rounded-2xl bg-emerald-500/10 border border-emerald-300/30 p-4 text-sm text-white/90 whitespace-pre-wrap">
          {aiNote}
        </div>
      )}
    </div>
  );
};
