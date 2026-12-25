import { useState, FC } from "react";
import { Sparkles, User, Volume2, VolumeX, Copy, Check, RotateCcw, Scissors } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useAppTTS } from "@/hooks/useAppTTS";
import type { SupportedLanguage } from "@/lib/assistant/languages";
import { AgentToolCards, type AgentBadge, type ToolResult } from "@/components/assistant/AgentToolCards";

interface ChatMessageProps {
  role: "user" | "assistant";
  content: string;
  language?: SupportedLanguage;
  agents?: AgentBadge[];
  tools?: ToolResult[];
  interrupted?: boolean;
  onRewind?: () => void;
}

const renderBoldText = (text: string) => {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
};

const formatMessageContent = (text: string) => {
  if (!text) return null;

  return text.split("\n").map((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={idx} className="h-1.5" />;

    if (trimmed.startsWith("- ") || trimmed.startsWith("* ") || trimmed.startsWith("• ")) {
      return (
        <div key={idx} className="flex items-start gap-2 my-1 pl-1">
          <span className="w-1.5 h-1.5 rounded-full bg-primary mt-2 flex-shrink-0" />
          <span className="leading-relaxed">{renderBoldText(trimmed.slice(2))}</span>
        </div>
      );
    }

    const numberedMatch = trimmed.match(/^(\d+)\.\s+(.*)/);
    if (numberedMatch) {
      return (
        <div key={idx} className="flex items-start gap-2 my-1 pl-1">
          <span className="text-[11px] font-bold text-primary px-1.5 py-0.5 rounded bg-primary/10 flex-shrink-0">
            {numberedMatch[1]}
          </span>
          <span className="leading-relaxed">{renderBoldText(numberedMatch[2])}</span>
        </div>
      );
    }

    if (trimmed.startsWith("### ")) {
      return (
        <h4 key={idx} className="font-bold text-sm text-foreground mt-2.5 mb-1">
          {renderBoldText(trimmed.slice(4))}
        </h4>
      );
    }
    if (trimmed.startsWith("## ")) {
      return (
        <h3 key={idx} className="font-bold text-base text-primary mt-2.5 mb-1">
          {renderBoldText(trimmed.slice(3))}
        </h3>
      );
    }

    return (
      <p key={idx} className="leading-relaxed my-0.5">
        {renderBoldText(trimmed)}
      </p>
    );
  });
};

const ChatMessage: FC<ChatMessageProps> = ({
  role,
  content,
  language = "en",
  agents,
  tools,
  interrupted,
  onRewind,
}) => {
  const isUser = role === "user";
  const { speak, stop, isSpeaking } = useAppTTS();
  const [copied, setCopied] = useState(false);

  const handleSpeak = () => {
    if (isSpeaking) stop();
    else speak(content, language);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className={cn("group flex gap-3 px-2 sm:px-4 py-2 transition-colors", isUser ? "justify-end" : "justify-start")}>
      {!isUser && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-primary to-teal-500 flex items-center justify-center shadow-md mt-0.5 ring-2 ring-primary/15">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
      )}

      <div className={cn("flex flex-col gap-1 min-w-0", isUser ? "max-w-[85%] sm:max-w-[72%]" : "max-w-[92%] sm:max-w-[84%]")}>
        <div
          className={cn(
            "relative rounded-2xl px-4 py-3 shadow-sm border transition-all",
            isUser
              ? "bg-primary text-primary-foreground rounded-br-sm border-primary/20"
              : "bg-card/85 text-foreground rounded-bl-sm border-border/50 backdrop-blur-md"
          )}
        >
          {isUser ? (
            <p className="text-sm whitespace-pre-wrap leading-relaxed">{content}</p>
          ) : (
            <div className="text-sm space-y-0.5 font-sans leading-relaxed">
              {formatMessageContent(content)}
              {interrupted && (
                <span className="inline-flex items-center gap-1 ml-1 mt-1 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[10px] font-medium">
                  <Scissors className="w-2.5 h-2.5" /> Interrupted
                </span>
              )}
            </div>
          )}

          {/* Rewind button (inspired by sonia-assistant) */}
          {onRewind && (
            <button
              type="button"
              onClick={onRewind}
              title="Rewind conversation to this turn"
              className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity absolute -top-2.5 left-2 w-6 h-6 rounded-full bg-card border border-border shadow flex items-center justify-center text-muted-foreground hover:text-amber-500 hover:border-amber-500/50"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Multi-agent execution pills & interactive tool result cards */}
        {!isUser && (agents?.length || tools?.length) ? (
          <AgentToolCards agents={agents} tools={tools} />
        ) : null}

        {!isUser && content && (
          <div className="flex items-center gap-1 self-start pt-0.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSpeak}
              className={cn(
                "h-7 px-2.5 text-xs gap-1.5 rounded-lg border border-transparent hover:border-border/50",
                isSpeaking ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {isSpeaking ? (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-primary animate-pulse" />
                  <span>Stop</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Listen</span>
                </>
              )}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCopy}
              className="h-7 px-2 text-xs gap-1 rounded-lg text-muted-foreground hover:text-foreground"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-[11px] text-emerald-500">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span className="text-[11px]">Copy</span>
                </>
              )}
            </Button>
          </div>
        )}
      </div>

      {isUser && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-secondary flex items-center justify-center shadow-sm mt-0.5">
          <User className="w-4 h-4 text-secondary-foreground" />
        </div>
      )}
    </div>
  );
};

export default ChatMessage;
