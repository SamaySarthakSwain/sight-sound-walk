import { useState, useCallback, useRef, useEffect, FC } from "react";
import { getApiUrl } from "@/lib/apiConfig";
import {
  Camera,
  CameraOff,
  X,
  Sparkles,
  Upload,
  RefreshCw,
  Send,
  MessageSquare,
  Globe,
  Hand,
  Mic,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  SupportedLanguage,
  languageLabels,
  speechLangCodes,
  detectLanguage,
  selectBestVoice,
} from "@/lib/assistant/languages";
import { SentenceSplitter, EchoGuard } from "@/lib/assistant/voiceEngine";
import { JarvisVisualizer, type AssistantVisualState } from "@/components/assistant/JarvisVisualizer";
import { AgentToolCards, type AgentBadge, type ToolResult } from "@/components/assistant/AgentToolCards";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLocation, useNavigate } from "react-router-dom";

interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}
interface SpeechRecognitionResultList {
  length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}
interface SpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
}
interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}
interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: Event & { error: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

declare global {
  interface Window {
    SpeechRecognition: new () => SpeechRecognition;
    webkitSpeechRecognition: new () => SpeechRecognition;
  }
}

interface VoiceGuideProps {
  language?: SupportedLanguage;
  onLanguageChange?: (lang: SupportedLanguage) => void;
  autoDetect?: boolean;
}

const VoiceGuide: FC<VoiceGuideProps> = ({
  language: externalLanguage,
  onLanguageChange,
  autoDetect = true,
}) => {
  const [internalLanguage, setInternalLanguage] = useState<SupportedLanguage>("en");
  const language = externalLanguage ?? internalLanguage;
  const setLanguage = onLanguageChange ?? setInternalLanguage;

  const [visualState, setVisualState] = useState<AssistantVisualState>("idle");
  const [statusText, setStatusText] = useState("Ready — Tap the core to speak");
  const [activeAgent, setActiveAgent] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [isConversationActive, setIsConversationActive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [partialTranscript, setPartialTranscript] = useState("");
  const [finalUserText, setFinalUserText] = useState("");
  const [replyText, setReplyText] = useState("");
  const [executedAgents, setExecutedAgents] = useState<AgentBadge[]>([]);
  const [executedTools, setExecutedTools] = useState<ToolResult[]>([]);
  const [wasInterrupted, setWasInterrupted] = useState(false);
  const [history, setHistory] = useState<Array<{ role: "user" | "assistant"; content: string }>>([]);
  const [textInput, setTextInput] = useState("");
  const [showTextInput, setShowTextInput] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterRafRef = useRef<number>(0);

  const shouldLoopRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const isProcessingRef = useRef(false);
  const isMutedRef = useRef(false);
  const speechQueueRef = useRef<string[]>([]);
  const echoGuardRef = useRef(new EchoGuard());
  const splitterRef = useRef(new SentenceSplitter());
  const abortFetchRef = useRef<AbortController | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);

  const { toast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const isSpeechSupported =
    typeof window !== "undefined" &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    isMutedRef.current = isMuted;
    if (isMuted && typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      speechQueueRef.current = [];
      isSpeakingRef.current = false;
    }
  }, [isMuted]);

  // Preload browser speech voices
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const load = () => {
      voicesRef.current = window.speechSynthesis.getVoices();
    };
    load();
    window.speechSynthesis.onvoiceschanged = load;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  // Stop Web Audio mic RMS meter
  const stopMicMeter = useCallback(() => {
    if (meterRafRef.current) cancelAnimationFrame(meterRafRef.current);
    meterRafRef.current = 0;
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  // Start real-time Web Audio AnalyserNode mic level meter for waveform reactivity
  const startMicMeter = useCallback(async () => {
    if (micStreamRef.current || typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      micStreamRef.current = stream;
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        setAudioLevel(Math.min(1, rms * 4.5));
        meterRafRef.current = requestAnimationFrame(tick);
      };
      meterRafRef.current = requestAnimationFrame(tick);
    } catch {
      // SpeechRecognition may still work without separate meter
    }
  }, []);

  const resumeListeningSoon = useCallback((delayMs = 300) => {
    if (!shouldLoopRef.current) {
      setVisualState("idle");
      setStatusText("Ready — Tap the core to speak");
      return;
    }
    setTimeout(() => {
      if (shouldLoopRef.current && !isSpeakingRef.current && !isProcessingRef.current) {
        startRecognition();
      }
    }, delayMs);
  }, []);

  const playNextChunk = useCallback(
    (langCode: SupportedLanguage) => {
      if (isMutedRef.current || !speechQueueRef.current.length) {
        isSpeakingRef.current = false;
        if (!isProcessingRef.current) {
          resumeListeningSoon(380);
        }
        return;
      }

      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        speechQueueRef.current = [];
        isSpeakingRef.current = false;
        resumeListeningSoon(250);
        return;
      }

      const sentence = speechQueueRef.current.shift()!;
      isSpeakingRef.current = true;
      setVisualState("speaking");
      setStatusText("Speaking... (tap Interrupt or say 'Stop')");
      echoGuardRef.current.recordSpoken(sentence);

      try {
        const utt = new SpeechSynthesisUtterance(sentence);
        const bestVoice = selectBestVoice(voicesRef.current, langCode);
        if (bestVoice) {
          utt.voice = bestVoice;
          utt.lang = bestVoice.lang;
        } else {
          utt.lang = speechLangCodes[langCode] || "en-IN";
        }
        utt.rate = 1.04;
        utt.pitch = 1.0;

        utt.onend = () => {
          echoGuardRef.current.markAudible();
          playNextChunk(langCode);
        };
        utt.onerror = () => {
          playNextChunk(langCode);
        };
        window.speechSynthesis.speak(utt);
      } catch {
        playNextChunk(langCode);
      }
    },
    [resumeListeningSoon]
  );

  // Instant barge-in / interrupt while JARVIS is speaking
  const interruptSpeech = useCallback(
    (markCut = true) => {
      abortFetchRef.current?.abort();
      abortFetchRef.current = null;
      speechQueueRef.current = [];
      isSpeakingRef.current = false;
      isProcessingRef.current = false;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (markCut) setWasInterrupted(true);
      if (shouldLoopRef.current) {
        setVisualState("listening");
        setStatusText("Listening to you...");
        resumeListeningSoon(180);
      } else {
        setVisualState("idle");
        setStatusText("Interrupted — tap to speak again");
      }
    },
    [resumeListeningSoon]
  );

  const speakFullReply = useCallback(
    (text: string, langCode: SupportedLanguage) => {
      splitterRef.current = new SentenceSplitter();
      const chunks = [
        ...splitterRef.current.feed(text),
        ...splitterRef.current.flush(),
      ];
      if (!chunks.length) {
        resumeListeningSoon(300);
        return;
      }
      speechQueueRef.current = chunks;
      if (!isSpeakingRef.current) {
        playNextChunk(langCode);
      }
    },
    [playNextChunk, resumeListeningSoon]
  );

  // Main JARVIS Voice -> Multi-Agent Tool Call -> Instant Clause Speech
  const processVoiceQuery = useCallback(
    async (userMessage: string, image: string | null = null) => {
      const cleaned = userMessage.trim();
      if (!cleaned && !image) return;

      const targetLang = autoDetect ? detectLanguage(cleaned, language) : language;
      if (autoDetect && targetLang !== language) setLanguage(targetLang);

      setFinalUserText(cleaned || "Identify this monument photo");
      setPartialTranscript("");
      setReplyText("");
      setWasInterrupted(false);
      setExecutedAgents([]);
      setExecutedTools([]);
      setVisualState("thinking");
      setStatusText("Understanding your request...");
      setActiveAgent("Orchestrator");
      isProcessingRef.current = true;

      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      speechQueueRef.current = [];
      isSpeakingRef.current = false;

      abortFetchRef.current?.abort();
      const controller = new AbortController();
      abortFetchRef.current = controller;

      try {
        // If an image is attached, route through multimodal streaming voice-guide endpoint
        if (image) {
          setVisualState("executing");
          setStatusText("Analyzing monument architecture...");
          setActiveAgent("Vision Recognition Agent");
          const resp = await fetch(getApiUrl("/api/ai/voice-guide"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              message: cleaned,
              image,
              language: targetLang,
              conversationHistory: history.slice(-6),
            }),
          });
          if (!resp.ok || !resp.body) throw new Error("Vision request failed");

          const reader = resp.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          let assembled = "";
          splitterRef.current = new SentenceSplitter();

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";
            for (const line of lines) {
              if (!line.startsWith("data: ")) continue;
              const raw = line.slice(6).trim();
              if (raw === "[DONE]") break;
              try {
                const parsed = JSON.parse(raw);
                const delta = parsed.choices?.[0]?.delta?.content || "";
                if (delta) {
                  assembled += delta;
                  setReplyText(assembled);
                  const ready = splitterRef.current.feed(delta);
                  if (ready.length) {
                    speechQueueRef.current.push(...ready);
                    if (!isSpeakingRef.current) playNextChunk(targetLang);
                  }
                }
              } catch {
                // ignore partial JSON
              }
            }
          }
          const tail = splitterRef.current.flush();
          if (tail.length) {
            speechQueueRef.current.push(...tail);
            if (!isSpeakingRef.current) playNextChunk(targetLang);
          }
          setHistory((prev) => [
            ...prev.slice(-8),
            { role: "user", content: cleaned || "Photo query" },
            { role: "assistant", content: assembled },
          ]);
          setCapturedImage(null);
          return;
        }

        // Standard voice query -> JARVIS multi-agent orchestrator with real tool execution
        setVisualState("executing");
        setStatusText("Researching & executing travel agents...");
        const resp = await fetch(getApiUrl("/api/ai/jarvis-agent"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            messages: [...history.slice(-8), { role: "user", content: cleaned }],
            language: autoDetect ? "auto" : targetLang,
            preferences: { preferredLanguage: targetLang },
          }),
        });
        if (!resp.ok) throw new Error("JARVIS agent unavailable");

        const data = await resp.json();
        const usedLang = (data.language as SupportedLanguage) || targetLang;
        if (autoDetect && usedLang !== language) setLanguage(usedLang);

        setReplyText(data.reply || "");
        setExecutedAgents(data.agents || []);
        setExecutedTools(data.tools || []);
        setActiveAgent(data.agents?.[0]?.name || null);
        setHistory((prev) => [
          ...prev.slice(-8),
          { role: "user", content: cleaned },
          { role: "assistant", content: data.reply || "" },
        ]);
        isProcessingRef.current = false;
        speakFullReply(data.reply || "", usedLang);
      } catch (err: any) {
        if (err?.name === "AbortError") return;
        setVisualState("error");
        setStatusText("Couldn't reach AI engine — try again");
        toast({
          variant: "destructive",
          title: "Voice Guide Notice",
          description: "Could not complete request. Check your connection and retry.",
        });
        setTimeout(() => {
          if (shouldLoopRef.current) resumeListeningSoon(600);
          else setVisualState("idle");
        }, 1200);
      } finally {
        isProcessingRef.current = false;
      }
    },
    [autoDetect, history, language, playNextChunk, resumeListeningSoon, setLanguage, speakFullReply, toast]
  );

  // Start Web Speech Recognition safely with echo guard + continuous loop
  const startRecognition = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setShowTextInput(true);
      setVisualState("idle");
      setStatusText("Speech recognition unavailable — use text below");
      shouldLoopRef.current = false;
      setIsConversationActive(false);
      return;
    }

    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }

    try {
      const rec = new SR();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = speechLangCodes[language] || "en-IN";
      recognitionRef.current = rec;

      rec.onstart = () => {
        if (!isSpeakingRef.current && !isProcessingRef.current) {
          setVisualState("listening");
          setStatusText("Listening to you...");
        }
      };

      rec.onresult = (event: SpeechRecognitionEvent) => {
        let finalStr = "";
        let interimStr = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const r = event.results[i];
          if (r.isFinal) finalStr += r[0].transcript;
          else interimStr += r[0].transcript;
        }
        const live = (finalStr || interimStr).trim();
        if (!live) return;

        // Sonia-inspired barge-in check while speaking
        if (isSpeakingRef.current) {
          if (echoGuardRef.current.isInterruptCommand(live)) {
            interruptSpeech(true);
            return;
          }
          if (echoGuardRef.current.isLikelyEcho(live, true)) return;
        }

        setPartialTranscript(live);
        if (finalStr.trim() && !echoGuardRef.current.isLikelyEcho(finalStr, isSpeakingRef.current)) {
          processVoiceQuery(finalStr.trim(), capturedImage);
        }
      };

      rec.onerror = (ev) => {
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          shouldLoopRef.current = false;
          setIsConversationActive(false);
          stopMicMeter();
          setShowTextInput(true);
          setVisualState("error");
          setStatusText("Microphone permission blocked — type below");
          toast({
            variant: "destructive",
            title: "Microphone Access Required",
            description: "Please allow microphone permissions or type your question below.",
          });
          return;
        }
        if (shouldLoopRef.current && ev.error !== "aborted" && !isSpeakingRef.current && !isProcessingRef.current) {
          resumeListeningSoon(700);
        }
      };

      rec.onend = () => {
        if (shouldLoopRef.current && !isSpeakingRef.current && !isProcessingRef.current) {
          resumeListeningSoon(350);
        }
      };

      rec.start();
    } catch {
      setVisualState("error");
      setStatusText("Mic initialization failed — tap to retry");
    }
  }, [capturedImage, interruptSpeech, language, processVoiceQuery, resumeListeningSoon, stopMicMeter, toast]);

  const startConversation = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.resume();
    }
    shouldLoopRef.current = true;
    setIsConversationActive(true);
    setVisualState("listening");
    setStatusText("Listening to you...");
    startMicMeter();
    startRecognition();
  }, [startMicMeter, startRecognition]);

  const stopConversation = useCallback(() => {
    shouldLoopRef.current = false;
    setIsConversationActive(false);
    abortFetchRef.current?.abort();
    speechQueueRef.current = [];
    isSpeakingRef.current = false;
    isProcessingRef.current = false;
    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    stopMicMeter();
    setPartialTranscript("");
    setActiveAgent(null);
    setVisualState("idle");
    setStatusText("Ready — Tap the core to speak");
  }, [stopMicMeter]);

  // Proactive monument nudge from geofencing
  useEffect(() => {
    if (location.state?.proactiveMonument) {
      const m = location.state.proactiveMonument;
      processVoiceQuery(`Tell me about ${m.title}`, null);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state?.proactiveMonument]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      stopConversation();
      stopCamera();
    };
  }, []);

  // Camera handling
  const startCamera = async () => {
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      streamRef.current = stream;
      setCameraActive(true);
    } catch {
      toast({
        variant: "destructive",
        title: "Camera Unavailable",
        description: "You can click 'Upload Photo' to identify any monument.",
      });
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
  };

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraActive]);

  const captureImage = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const v = videoRef.current;
    const c = canvasRef.current;
    const w = v.videoWidth || v.clientWidth || 640;
    const h = v.videoHeight || v.clientHeight || 480;
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, w, h);
    const dataUrl = c.toDataURL("image/jpeg", 0.85);
    if (dataUrl && dataUrl.length > 500) {
      setCapturedImage(dataUrl);
      stopCamera();
      processVoiceQuery("Identify this monument, its location, and historical highlights.", dataUrl);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      if (dataUrl && dataUrl.length > 500) {
        setCapturedImage(dataUrl);
        processVoiceQuery(`Identify this monument. Filename hint: ${file.name}`, dataUrl);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleCoreClick = () => {
    if (visualState === "speaking") {
      interruptSpeech(true);
    } else if (isConversationActive) {
      stopConversation();
    } else {
      startConversation();
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    const q = textInput.trim();
    setTextInput("");
    processVoiceQuery(q, capturedImage);
  };

  return (
    <div className="max-w-3xl mx-auto">
      <Card className="rounded-3xl border border-border/60 bg-card/75 backdrop-blur-xl shadow-2xl overflow-hidden">
        <CardHeader className="pb-2 pt-5 px-4 sm:px-6">
          {/* Top Voice Controls Strip */}
          <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-muted/60 border border-border/50">
              <Globe className="w-3.5 h-3.5 text-primary" />
              <Select value={language} onValueChange={(val) => setLanguage(val as SupportedLanguage)}>
                <SelectTrigger className="w-[155px] h-7 text-xs border-0 bg-transparent shadow-none focus:ring-0 px-1 font-medium">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {Object.entries(languageLabels).map(([code, label]) => (
                    <SelectItem key={code} value={code} className="text-xs">
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-1.5">
              {visualState === "speaking" && (
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => interruptSpeech(true)}
                  className="h-8 text-xs rounded-full gap-1.5 px-3"
                >
                  <Hand className="w-3.5 h-3.5" />
                  Interrupt
                </Button>
              )}
              <Button
                type="button"
                size="icon"
                variant="outline"
                onClick={() => setIsMuted((m) => !m)}
                title={isMuted ? "Unmute AI Voice" : "Mute AI Voice"}
                className="h-8 w-8 rounded-full"
              >
                {isMuted ? <VolumeX className="w-3.5 h-3.5 text-muted-foreground" /> : <Volume2 className="w-3.5 h-3.5 text-primary" />}
              </Button>
            </div>
          </div>

          {/* JARVIS Core Visualizer */}
          <JarvisVisualizer
            state={visualState}
            audioLevel={audioLevel}
            statusText={statusText}
            activeAgent={activeAgent}
            onClick={handleCoreClick}
            size="lg"
            className="py-2"
          />

          {/* Live Partial Transcript Line (inspired by sonia-assistant) */}
          {partialTranscript && (
            <div className="mt-1 px-4 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-center gap-2 mx-auto max-w-md italic">
              <Mic className="w-3 h-3 animate-pulse shrink-0" />
              <span className="truncate">"{partialTranscript}"</span>
            </div>
          )}
        </CardHeader>

        <CardContent className="space-y-4 px-4 sm:px-6 pb-6">
          {/* Last User Utterance */}
          {finalUserText && (
            <div className="rounded-2xl bg-muted/40 border border-border/50 px-4 py-2.5">
              <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-0.5">You said</p>
              <p className="text-sm text-foreground font-medium">"{finalUserText}"</p>
            </div>
          )}

          {/* JARVIS Reply + Executed Agent Cards */}
          {(replyText || executedTools.length > 0) && (
            <div className="rounded-2xl bg-primary/5 border border-primary/20 px-4 py-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                  <p className="text-[10px] font-mono uppercase tracking-wider text-primary font-bold">
                    JARVIS Response {wasInterrupted ? "· Interrupted" : ""}
                  </p>
                </div>
              </div>
              {replyText && <p className="text-sm text-foreground/95 leading-relaxed">{replyText}</p>}
              <AgentToolCards agents={executedAgents} tools={executedTools} />
            </div>
          )}

          {/* Text fallback input */}
          {(showTextInput || !isSpeechSupported) && (
            <form onSubmit={handleManualSubmit} className="flex gap-2">
              <Input
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Type in any of 15 languages (e.g., Plan 3 days in Puri under ₹5,000)..."
                className="h-10 text-xs sm:text-sm rounded-2xl bg-background/80"
              />
              <Button type="submit" size="sm" disabled={!textInput.trim()} className="h-10 px-4 rounded-2xl gap-1.5">
                <Send className="w-3.5 h-3.5" />
                Ask
              </Button>
            </form>
          )}

          {/* Camera Preview / Captured Landmark */}
          {capturedImage && (
            <div className="relative rounded-2xl overflow-hidden border border-primary/30 bg-black/60">
              <img src={capturedImage} alt="Captured Landmark" className="w-full h-44 object-cover" />
              <div className="absolute top-2 right-2 flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-7 text-xs gap-1 rounded-full bg-black/75 text-white border border-white/15"
                  onClick={() => processVoiceQuery("Re-identify this monument in detail.", capturedImage)}
                >
                  <RefreshCw className="w-3 h-3" />
                  Re-scan
                </Button>
                <Button size="icon" variant="destructive" className="h-7 w-7 rounded-full" onClick={() => setCapturedImage(null)}>
                  <X className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          )}

          {cameraActive && (
            <div className="relative rounded-2xl overflow-hidden bg-black border border-primary/40">
              <video ref={videoRef} autoPlay playsInline muted className="w-full h-48 object-cover" />
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-2">
                <Button onClick={captureImage} size="sm" className="rounded-full h-8 text-xs gap-1.5 px-4">
                  <Camera className="w-3.5 h-3.5" /> Capture & Identify
                </Button>
                <Button onClick={stopCamera} size="sm" variant="outline" className="rounded-full h-8 text-xs bg-background/85">
                  <CameraOff className="w-3.5 h-3.5 mr-1" /> Cancel
                </Button>
              </div>
            </div>
          )}

          {!cameraActive && !capturedImage && (
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={startCamera} variant="outline" size="sm" className="rounded-xl h-10 gap-2 border-primary/30 bg-primary/5 hover:bg-primary/10">
                <Camera className="w-4 h-4 text-primary" />
                Scan Monument
              </Button>
              <Button onClick={() => fileInputRef.current?.click()} variant="outline" size="sm" className="rounded-xl h-10 gap-2">
                <Upload className="w-4 h-4 text-primary" />
                Upload Photo
              </Button>
              <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
            </div>
          )}

          <canvas ref={canvasRef} className="hidden" />

          <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1 px-1">
            <span>Full-duplex · Echo Guard active · Say "Stop" to interrupt</span>
            <button
              type="button"
              onClick={() => setShowTextInput((s) => !s)}
              className="text-primary hover:underline flex items-center gap-1 font-medium"
            >
              <MessageSquare className="w-3 h-3" />
              {showTextInput ? "Hide text" : "Type instead"}
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default VoiceGuide;
