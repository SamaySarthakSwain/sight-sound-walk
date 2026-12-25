import React, { useState, useRef, useEffect } from "react";
import { useLocation } from "react-router-dom";
import {
  Send,
  Trash2,
  Sparkles,
  Globe,
  CloudSun,
  MessageSquare,
  Mic,
  MicOff,
  Brain,
  SlidersHorizontal,
  ShieldAlert,
  Navigation,
  Wallet,
  Building2,
  UtensilsCrossed,
  Calendar,
  BookOpen,
  Compass,
  X,
} from "lucide-react";
import NavigationBar from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useTravelChat } from "@/hooks/useTravelChat";
import {
  SupportedLanguage,
  languageLabels,
  QUICK_PROMPTS_BY_LANG,
} from "@/lib/assistant/languages";
import ChatMessage from "@/components/ChatMessage";
import VoiceGuide from "@/components/VoiceGuide";
import WeatherReport from "@/components/WeatherReport";
import { JarvisVisualizer, type AssistantVisualState } from "@/components/assistant/JarvisVisualizer";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { motion, AnimatePresence } from "framer-motion";

const AGENT_CAPABILITIES = [
  { id: "plan", label: "Trip Planner", icon: Calendar, prompt: "Plan a 3-day trip to Puri under ₹5,000" },
  { id: "research", label: "Destinations", icon: Compass, prompt: "Top heritage attractions in Bhubaneswar" },
  { id: "hotels", label: "Hotels", icon: Building2, prompt: "Best hotels in Puri" },
  { id: "food", label: "Restaurants", icon: UtensilsCrossed, prompt: "Find the best restaurants near Bhubaneswar" },
  { id: "nav", label: "Navigation", icon: Navigation, prompt: "Take me to Konark Sun Temple" },
  { id: "budget", label: "Budget", icon: Wallet, prompt: "Estimate a 3-day trip budget under ₹5,000" },
  { id: "culture", label: "Culture", icon: BookOpen, prompt: "Famous cultural quotes & heritage of Odisha" },
  { id: "sos", label: "Emergency", icon: ShieldAlert, prompt: "Emergency help & official helpline numbers" },
];

const Assistant = () => {
  const location = useLocation();
  const [input, setInput] = useState("");
  const [showMemoryDrawer, setShowMemoryDrawer] = useState(false);
  const [activeTab, setActiveTab] = useState(location.state?.proactiveMonument ? "voice" : "chat");

  const {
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
  } = useTravelChat();

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!scrollRef.current) return;
    if (messages.length === 0 && !isLoading) {
      scrollRef.current.scrollTo({ top: 0, behavior: "auto" });
    } else {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, isLoading]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [activeTab]);

  useEffect(() => {
    if (error) toast.error(error);
  }, [error]);

  const visualState: AssistantVisualState = isListening
    ? "listening"
    : isExecuting
      ? "executing"
      : isLoading
        ? "thinking"
        : error
          ? "error"
          : "idle";

  const quickPrompts = QUICK_PROMPTS_BY_LANG[language] || QUICK_PROMPTS_BY_LANG.en || [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    sendMessage(input.trim());
    setInput("");
  };

  const handleQuickAction = (prompt: string) => {
    if (isLoading) return;
    setActiveTab("chat");
    sendMessage(prompt);
  };

  const toggleSpeechInput = () => {
    if (isListening) {
      stopSpeechInput();
    } else {
      const ok = startSpeechInput((text) => setInput(text));
      if (!ok) {
        toast.info("Speech recognition is unavailable in this browser. Switch to typing or try Chrome/Edge!");
      }
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col selection:bg-primary/20">
      <NavigationBar />

      <div className="pt-16 sm:pt-20 flex-1 flex flex-col max-w-5xl mx-auto w-full px-3 sm:px-6 pb-5">
        {/* Futuristic JARVIS HUD Header (Light + Dark Compatible) */}
        <div className="rounded-3xl border border-border/60 bg-card/75 backdrop-blur-xl shadow-lg px-4 sm:px-6 py-4 mb-3">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-primary via-orange-500 to-teal-500 flex items-center justify-center shadow-lg shadow-primary/25 ring-2 ring-primary/20 shrink-0">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-lg sm:text-xl font-bold text-foreground tracking-tight">
                    Odisha Explorer
                  </h1>
                  <Badge variant="outline" className="text-[10px] font-mono border-primary/30 text-primary bg-primary/10">
                    JARVIS AI · 8 Agents
                  </Badge>
                </div>
                <p className="text-[11px] text-muted-foreground flex items-center gap-1.5 mt-0.5 font-mono">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      visualState === "idle" ? "bg-emerald-500" : "bg-primary animate-ping"
                    }`}
                  />
                  <span>{activeAgent ? `${activeAgent} active` : statusMessage}</span>
                </p>
              </div>
            </div>

            {/* Right Controls: 15-Language Picker, Memory Drawer, Clear */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted/60 border border-border/50">
                <Globe className="w-3.5 h-3.5 text-primary" />
                <Select value={language} onValueChange={(v) => setLanguage(v as SupportedLanguage)}>
                  <SelectTrigger className="w-[140px] h-7 text-xs border-0 bg-transparent shadow-none focus:ring-0 px-1 font-medium">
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

              <Button
                variant={showMemoryDrawer ? "default" : "outline"}
                size="sm"
                onClick={() => setShowMemoryDrawer((s) => !s)}
                className="h-9 px-3 rounded-full text-xs gap-1.5"
                title="AI Memory & Preferences"
              >
                <Brain className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Memory</span>
              </Button>

              {activeTab === "chat" && messages.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearChat}
                  className="h-9 px-2.5 text-xs text-muted-foreground hover:text-destructive rounded-full"
                >
                  <Trash2 className="w-3.5 h-3.5 sm:mr-1" />
                  <span className="hidden sm:inline">Clear</span>
                </Button>
              )}
            </div>
          </div>

          {/* Consent-Gated Memory & Personalization Drawer */}
          <AnimatePresence>
            {showMemoryDrawer && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-4 pt-4 border-t border-border/60 grid gap-4 sm:grid-cols-4 items-end">
                  <div className="flex items-center justify-between sm:flex-col sm:items-start gap-1.5 rounded-2xl bg-muted/40 border border-border/40 p-3">
                    <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <Brain className="w-3.5 h-3.5 text-primary" /> Session Memory
                    </span>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={prefs.memoryEnabled}
                        onCheckedChange={(checked) => updatePrefs({ memoryEnabled: checked })}
                      />
                      <span className="text-[11px] text-muted-foreground">
                        {prefs.memoryEnabled ? "Saved locally" : "Off"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:flex-col sm:items-start gap-1.5 rounded-2xl bg-muted/40 border border-border/40 p-3">
                    <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-primary" /> Auto-Detect Lang
                    </span>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={prefs.autoDetectLanguage}
                        onCheckedChange={(checked) => updatePrefs({ autoDetectLanguage: checked })}
                      />
                      <span className="text-[11px] text-muted-foreground">
                        {prefs.autoDetectLanguage ? "On (15 langs)" : "Manual"}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-muted/40 border border-border/40 p-3 space-y-1">
                    <label className="text-[11px] font-semibold text-foreground flex items-center gap-1">
                      <SlidersHorizontal className="w-3 h-3 text-primary" /> Default City & Style
                    </label>
                    <div className="flex gap-1.5">
                      <Select value={prefs.homeCity} onValueChange={(v) => updatePrefs({ homeCity: v })}>
                        <SelectTrigger className="h-7 text-xs bg-background/70">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {["Bhubaneswar", "Puri", "Konark", "Cuttack", "Berhampur", "Gopalpur"].map((c) => (
                            <SelectItem key={c} value={c} className="text-xs">
                              {c}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select
                        value={prefs.travelStyle}
                        onValueChange={(v) => updatePrefs({ travelStyle: v as "budget" | "balanced" | "luxury" })}
                      >
                        <SelectTrigger className="h-7 text-xs bg-background/70">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="budget" className="text-xs">Budget</SelectItem>
                          <SelectItem value="balanced" className="text-xs">Balanced</SelectItem>
                          <SelectItem value="luxury" className="text-xs">Luxury</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        clearAllMemory();
                        toast.success("Conversation history and memory cleared.");
                      }}
                      className="h-9 text-xs rounded-xl text-destructive border-destructive/30 hover:bg-destructive/10 gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Wipe Memory
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setShowMemoryDrawer(false)} className="h-9 w-9 rounded-xl">
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Mode Tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-3">
            <TabsList className="grid w-full max-w-md grid-cols-3 h-10 p-1 bg-muted/60 border border-border/50 rounded-2xl">
              <TabsTrigger value="chat" className="gap-1.5 text-xs font-semibold rounded-xl data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm">
                <MessageSquare className="h-3.5 w-3.5" />
                Command Chat
              </TabsTrigger>
              <TabsTrigger value="voice" className="gap-1.5 text-xs font-semibold rounded-xl data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm">
                <Mic className="h-3.5 w-3.5" />
                Voice Core
              </TabsTrigger>
              <TabsTrigger value="weather" className="gap-1.5 text-xs font-semibold rounded-xl data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm">
                <CloudSun className="h-3.5 w-3.5" />
                Weather
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Tab 1: Command Chat with Multi-Agent Execution Cards */}
        {activeTab === "chat" ? (
          <div className="flex-1 min-h-0 flex flex-col bg-card/55 rounded-3xl border border-border/60 shadow-xl overflow-hidden backdrop-blur-xl">
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-2 min-h-[280px] max-h-[calc(100vh-345px)] scroll-smooth"
            >
              {messages.length === 0 ? (
                <div className="py-4 px-2 max-w-2xl mx-auto text-center space-y-5">
                  <JarvisVisualizer
                    state={visualState}
                    statusText={statusMessage}
                    activeAgent={activeAgent}
                    onClick={() => setActiveTab("voice")}
                    size="lg"
                  />

                  <div className="space-y-1">
                    <h2 className="text-lg sm:text-xl font-bold text-foreground">
                      How can I guide your Odisha journey today?
                    </h2>
                    <p className="text-xs text-muted-foreground max-w-lg mx-auto">
                      One intelligent assistant backed by 8 specialized tourism agents — speaks and understands 15 languages, plans budgeted trips, discovers local food & stays, navigates routes, and surfaces verified emergency helplines.
                    </p>
                  </div>

                  {/* 8 Real Specialized Agent Action Tiles */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-left pt-1">
                    {AGENT_CAPABILITIES.map((cap) => {
                      const Icon = cap.icon;
                      return (
                        <button
                          key={cap.id}
                          onClick={() => handleQuickAction(cap.prompt)}
                          className="group p-3 rounded-2xl border border-border/50 bg-background/60 hover:bg-primary/10 hover:border-primary/40 transition-all text-left flex flex-col gap-1.5 shadow-sm"
                        >
                          <Icon className="w-4 h-4 text-primary group-hover:scale-110 transition-transform" />
                          <span className="text-xs font-semibold text-foreground">{cap.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Quick Prompt Starters */}
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    {quickPrompts.slice(0, 4).map((q, i) => (
                      <button
                        key={i}
                        onClick={() => handleQuickAction(q)}
                        className="text-xs px-3 py-1.5 rounded-full bg-muted/60 hover:bg-primary/15 border border-border/50 hover:border-primary/40 text-foreground transition-all"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <AnimatePresence initial={false}>
                    {messages.map((msg, i) => (
                      <motion.div
                        key={msg.id || i}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.18 }}
                      >
                        <ChatMessage
                          role={msg.role}
                          content={msg.content}
                          language={msg.language || language}
                          agents={msg.agents}
                          tools={msg.tools}
                          interrupted={msg.interrupted}
                          onRewind={() => rewindTo(i)}
                        />
                      </motion.div>
                    ))}
                    {isLoading && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex gap-3 px-4 py-3 items-center"
                      >
                        <JarvisVisualizer state={isExecuting ? "executing" : "thinking"} size="sm" />
                        <div className="rounded-2xl bg-muted/70 border border-border/50 px-4 py-2.5 text-xs text-muted-foreground font-mono">
                          {statusMessage}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </div>

            {/* Scrollable quick chips after conversation starts */}
            {messages.length > 0 && (
              <div className="px-4 py-1.5 border-t border-border/40 overflow-x-auto whitespace-nowrap flex gap-2 bg-muted/20 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {quickPrompts.map((q, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleQuickAction(q)}
                    disabled={isLoading}
                    className="text-[11px] px-3 py-1 rounded-full bg-background/85 hover:bg-primary/10 border border-border/50 hover:border-primary/40 text-muted-foreground hover:text-foreground transition-all flex-shrink-0"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {/* Input Bar */}
            <div className="p-3 sm:p-4 border-t border-border/60 bg-background/90 backdrop-blur-md">
              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={toggleSpeechInput}
                  className={`h-10 w-10 rounded-2xl flex-shrink-0 border-border/60 transition-all ${
                    isListening
                      ? "bg-emerald-500/20 text-emerald-500 border-emerald-500/40 animate-pulse"
                      : "hover:bg-primary/10 hover:text-primary"
                  }`}
                  title={isListening ? "Stop listening" : "Speak in any of 15 languages"}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </Button>

                <Input
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={
                    isListening
                      ? "Listening to your voice..."
                      : "Ask JARVIS in any language — plan a trip, find food, navigate, or emergency help..."
                  }
                  disabled={isLoading}
                  className="flex-1 h-10 text-xs sm:text-sm rounded-2xl bg-muted/40 border-border/60 focus-visible:ring-primary"
                />

                <Button
                  type="submit"
                  aria-label="Send message"
                  disabled={!input.trim() || isLoading}
                  className="h-10 px-4 rounded-2xl gap-1.5 shadow-md shadow-primary/20 font-semibold"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Send</span>
                </Button>
              </form>
            </div>
          </div>
        ) : activeTab === "voice" ? (
          <div className="flex-1 py-2 sm:py-4">
            <VoiceGuide
              language={language}
              onLanguageChange={setLanguage}
              autoDetect={prefs.autoDetectLanguage}
            />
          </div>
        ) : (
          <div className="flex-1 py-2 sm:py-4">
            <WeatherReport />
          </div>
        )}
      </div>
    </div>
  );
};

export default Assistant;
