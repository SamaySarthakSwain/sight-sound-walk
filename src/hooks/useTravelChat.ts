import { useState, useCallback, useRef, useEffect } from "react";
import { getApiUrl } from "@/lib/apiConfig";
import {
  SupportedLanguage,
  languageLabels,
  speechLangCodes,
  detectLanguage,
} from "@/lib/assistant/languages";
import type { AgentBadge, ToolResult } from "@/components/assistant/AgentToolCards";

export type { SupportedLanguage };
export { languageLabels };

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  language?: SupportedLanguage;
  agents?: AgentBadge[];
  tools?: ToolResult[];
  interrupted?: boolean;
  timestamp?: number;
}

export interface AssistantMemoryPrefs {
  memoryEnabled: boolean;
  autoDetectLanguage: boolean;
  homeCity: string;
  travelStyle: "budget" | "balanced" | "luxury";
  preferredLanguage: SupportedLanguage;
}

const STORAGE_KEYS = {
  prefs: "jarvis_assistant_prefs_v1",
  messages: "jarvis_assistant_history_v1",
};

const DEFAULT_PREFS: AssistantMemoryPrefs = {
  memoryEnabled: true,
  autoDetectLanguage: true,
  homeCity: "Bhubaneswar",
  travelStyle: "balanced",
  preferredLanguage: "en",
};

const getJarvisUrl = () => getApiUrl("/api/ai/jarvis-agent");
const getLegacyChatUrl = () => getApiUrl("/api/ai/travel-assistant");

const loadPrefs = (): AssistantMemoryPrefs => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.prefs);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
};

const loadMessages = (memoryEnabled: boolean): ChatMessage[] => {
  if (!memoryEnabled) return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.messages);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-30) : [];
  } catch {
    return [];
  }
};

// Local client fallback for zero-downtime offline resilience
export const getLocalFallbackReply = (query: string, language: SupportedLanguage = "en"): string => {
  const low = query.toLowerCase();
  if (/(emergency|sos|police|ambulance|helpline)/.test(low)) {
    return "For immediate help, call verified official helplines: 112 (All-in-One Emergency), 108 (Ambulance), 100 (Police), or 1363 (24×7 Tourist Helpline).";
  }
  if (/(quote|saying|ukti|ଗୋପବନ୍ଧୁ|ଉକ୍ତି)/.test(low)) {
    if (language === "or") {
      return "ଓଡ଼ିଶାର ପ୍ରସିଦ୍ଧ ଉକ୍ତି: \"ମିଶୁ ମୋର ଦେହ ଏ ଦେଶ ମାଟିରେ, ଦେଶବାସୀ ଚାଲିଯାଆନ୍ତୁ ପିଠିରେ।\" — ଉତ୍କଳମଣି ଗୋପବନ୍ଧୁ ଦାସ।";
    }
    return "Famous Quote of Odisha: \"Misu mora deha e desha matire, deshabasi chalijantu pithire...\" — Utkalmani Gopabandhu Das.";
  }
  return language === "or"
    ? "ଓଡ଼ିଶା ଏକ୍ସପ୍ଲୋରରକୁ ସ୍ୱାଗତ! ମନ୍ଦିର, ଖାଦ୍ୟ, ହୋଟେଲ, ଯାତ୍ରା ଯୋଜନା କିମ୍ବା ନେଭିଗେସନ ବିଷୟରେ ପଚାରନ୍ତୁ।"
    : language === "hi"
      ? "ओडिशा एक्सप्लोरर में आपका स्वागत है! मंदिर, भोजन, होटल, यात्रा योजना या नेविगेशन के बारे में पूछें।"
      : "I'm your Odisha Explorer JARVIS companion. Ask me to plan a trip under a budget, find restaurants or hotels, navigate to a temple, or call official emergency help.";
};

export const useTravelChat = () => {
  const initialPrefs = loadPrefs();
  const [prefs, setPrefs] = useState<AssistantMemoryPrefs>(initialPrefs);
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadMessages(initialPrefs.memoryEnabled));
  const [isLoading, setIsLoading] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [activeAgent, setActiveAgent] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>("Ready — Ask or speak anytime");
  const [error, setError] = useState<string | null>(null);
  const [language, setLanguageState] = useState<SupportedLanguage>(initialPrefs.preferredLanguage);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Persist consent-gated memory preferences
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify(prefs));
      if (!prefs.memoryEnabled) {
        localStorage.removeItem(STORAGE_KEYS.messages);
      }
    } catch {
      // ignore storage errors
    }
  }, [prefs]);

  // Persist session history only when user consented
  useEffect(() => {
    if (!prefs.memoryEnabled) return;
    try {
      localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(messages.slice(-30)));
    } catch {
      // ignore storage errors
    }
  }, [messages, prefs.memoryEnabled]);

  const setLanguage = useCallback((lang: SupportedLanguage) => {
    setLanguageState(lang);
    setPrefs((prev) => ({ ...prev, preferredLanguage: lang }));
  }, []);

  const updatePrefs = useCallback((patch: Partial<AssistantMemoryPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      if (patch.preferredLanguage) {
        setLanguageState(patch.preferredLanguage);
      }
      return next;
    });
  }, []);

  const getUserLocationIfRelevant = useCallback(async (text: string) => {
    if (!/(near me|nearby|around me|my location|current location)/i.test(text)) return null;
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) return null;
    return new Promise<{ lat: number; lng: number } | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => resolve(null),
        { timeout: 3500, maximumAge: 60000 }
      );
    });
  }, []);

  const sendMessage = useCallback(async (input: string) => {
    const trimmed = input.trim();
    if (!trimmed) return;

    const effectiveLang = prefs.autoDetectLanguage ? detectLanguage(trimmed, language) : language;
    if (prefs.autoDetectLanguage && effectiveLang !== language) {
      setLanguageState(effectiveLang);
    }

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
      language: effectiveLang,
      timestamp: Date.now(),
    };

    const historyPayload = [...messages, userMsg].slice(-12).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);
    setIsExecuting(true);
    setError(null);
    setActiveAgent("Orchestrator");
    setStatusMessage("Understanding your request...");

    const userLocation = await getUserLocationIfRelevant(trimmed);

    try {
      setStatusMessage("Delegating to specialized travel agents...");
      const resp = await fetch(getJarvisUrl(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: historyPayload,
          language: prefs.autoDetectLanguage ? "auto" : effectiveLang,
          preferences: {
            preferredLanguage: effectiveLang,
            homeCity: prefs.homeCity,
            travelStyle: prefs.travelStyle,
          },
          userLocation,
        }),
      });

      if (!resp.ok) {
        if (resp.status === 429) {
          throw new Error("Please wait a moment — too many requests sent quickly.");
        }
        throw new Error(`JARVIS backend returned status ${resp.status}`);
      }

      const data = await resp.json();
      const firstAgent = data.agents?.[0]?.name || null;
      setActiveAgent(firstAgent);
      setStatusMessage("Ready — Ask or speak anytime");

      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: data.reply || getLocalFallbackReply(trimmed, effectiveLang),
        language: (data.language as SupportedLanguage) || effectiveLang,
        agents: data.agents || [],
        tools: data.tools || [],
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (primaryErr) {
      console.warn("JARVIS orchestrator notice, falling back:", primaryErr);
      setStatusMessage("Switching to resilient local guide...");

      // Fallback to existing streaming /api/ai/travel-assistant endpoint
      try {
        const legacyResp = await fetch(getLegacyChatUrl(), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: historyPayload,
            language: effectiveLang,
          }),
        });
        if (!legacyResp.ok || !legacyResp.body) throw new Error("Legacy endpoint unavailable");

        const reader = legacyResp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let assembled = "";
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
              assembled += parsed.choices?.[0]?.delta?.content || "";
            } catch {
              // skip partial chunk
            }
          }
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            content: assembled.trim() || getLocalFallbackReply(trimmed, effectiveLang),
            language: effectiveLang,
            timestamp: Date.now(),
          },
        ]);
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            content: getLocalFallbackReply(trimmed, effectiveLang),
            language: effectiveLang,
            timestamp: Date.now(),
          },
        ]);
        setError(primaryErr instanceof Error ? primaryErr.message : "Offline mode active");
      }
      setStatusMessage("Ready — Ask or speak anytime");
    } finally {
      setIsLoading(false);
      setIsExecuting(false);
      setTimeout(() => setActiveAgent(null), 2500);
    }
  }, [messages, language, prefs, getUserLocationIfRelevant]);

  const rewindTo = useCallback((index: number) => {
    setMessages((prev) => prev.slice(0, index + 1));
  }, []);

  const clearChat = useCallback(() => {
    setMessages([]);
    setError(null);
    setActiveAgent(null);
    setStatusMessage("Ready — Ask or speak anytime");
    try {
      localStorage.removeItem(STORAGE_KEYS.messages);
    } catch {
      // ignore
    }
  }, []);

  const clearAllMemory = useCallback(() => {
    setMessages([]);
    setPrefs(DEFAULT_PREFS);
    setLanguageState("en");
    setError(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.messages);
      localStorage.removeItem(STORAGE_KEYS.prefs);
    } catch {
      // ignore
    }
  }, []);

  // Built-in speech recognition for Chat input bar (supports all 15 languages)
  const startSpeechInput = useCallback((onResult: (text: string) => void) => {
    try {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) return false;

      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = speechLangCodes[language] || "en-IN";

      recognition.onstart = () => {
        setIsListening(true);
        setStatusMessage("Listening to you...");
      };
      recognition.onresult = (event: any) => {
        let transcript = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript) onResult(transcript);
      };
      recognition.onerror = () => {
        setIsListening(false);
        setStatusMessage("Ready — Ask or speak anytime");
      };
      recognition.onend = () => {
        setIsListening(false);
        setStatusMessage("Ready — Ask or speak anytime");
      };

      recognitionRef.current = recognition;
      recognition.start();
      return true;
    } catch {
      setIsListening(false);
      return false;
    }
  }, [language]);

  const stopSpeechInput = useCallback(() => {
    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }
    setIsListening(false);
    setStatusMessage("Ready — Ask or speak anytime");
  }, []);

  return {
    messages,
    isLoading,
    isExecuting,
    activeAgent,
    statusMessage,
    error,
    sendMessage,
    rewindTo,
    clearChat,
    clearAllMemory,
    language,
    setLanguage,
    prefs,
    updatePrefs,
    isListening,
    startSpeechInput,
    stopSpeechInput,
  };
};
