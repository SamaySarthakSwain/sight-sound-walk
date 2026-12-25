import { useEffect, useRef, FC } from "react";
import { cn } from "@/lib/utils";
import { Mic, MicOff, Sparkles, Loader2, AlertCircle, Cpu, AudioLines } from "lucide-react";

export type AssistantVisualState =
  | "idle"
  | "listening"
  | "thinking"
  | "executing"
  | "speaking"
  | "error";

interface JarvisVisualizerProps {
  state: AssistantVisualState;
  audioLevel?: number; // 0..1 real mic RMS level from Web Audio AnalyserNode
  statusText?: string;
  activeAgent?: string | null;
  onClick?: () => void;
  size?: "sm" | "lg";
  className?: string;
}

const STATE_CONFIG: Record<
  AssistantVisualState,
  {
    primary: string;
    secondary: string;
    glow: string;
    ringClass: string;
    label: string;
    badgeClass: string;
  }
> = {
  idle: {
    primary: "#f97316",
    secondary: "#00b496",
    glow: "rgba(249, 115, 22, 0.25)",
    ringClass: "border-primary/30",
    label: "Tap to Talk",
    badgeClass: "bg-muted/70 text-muted-foreground border-border/60",
  },
  listening: {
    primary: "#10b981",
    secondary: "#34d399",
    glow: "rgba(16, 185, 129, 0.35)",
    ringClass: "border-emerald-500/50",
    label: "Listening...",
    badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
  },
  thinking: {
    primary: "#8b5cf6",
    secondary: "#a78bfa",
    glow: "rgba(139, 92, 246, 0.35)",
    ringClass: "border-violet-500/50",
    label: "Thinking...",
    badgeClass: "bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/30",
  },
  executing: {
    primary: "#0ea5e9",
    secondary: "#00b496",
    glow: "rgba(14, 165, 233, 0.38)",
    ringClass: "border-sky-500/50",
    label: "Running Agent...",
    badgeClass: "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30",
  },
  speaking: {
    primary: "#f97316",
    secondary: "#fb923c",
    glow: "rgba(249, 115, 22, 0.45)",
    ringClass: "border-primary/60",
    label: "Speaking",
    badgeClass: "bg-primary/15 text-primary border-primary/35",
  },
  error: {
    primary: "#ef4444",
    secondary: "#f87171",
    glow: "rgba(239, 68, 68, 0.35)",
    ringClass: "border-red-500/50",
    label: "Retry",
    badgeClass: "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30",
  },
};

export const JarvisVisualizer: FC<JarvisVisualizerProps> = ({
  state,
  audioLevel = 0,
  statusText,
  activeAgent,
  onClick,
  size = "lg",
  className,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const levelRef = useRef(audioLevel);
  const stateRef = useRef(state);

  useEffect(() => {
    levelRef.current = audioLevel;
  }, [audioLevel]);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const dim = size === "lg" ? 236 : 96;
  const cfg = STATE_CONFIG[state];

  // Dynamic 60fps circular audio waveform canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = dim * dpr;
    canvas.height = dim * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    let phase = 0;
    const bars = size === "lg" ? 64 : 32;
    const cx = dim / 2;
    const cy = dim / 2;
    const baseRadius = size === "lg" ? 72 : 30;

    const render = () => {
      const st = stateRef.current;
      const lvl = Math.max(0, Math.min(1, levelRef.current));
      const c = STATE_CONFIG[st];
      phase += st === "speaking" ? 0.14 : st === "listening" ? 0.08 : st === "thinking" || st === "executing" ? 0.1 : 0.03;

      ctx.clearRect(0, 0, dim, dim);

      // Ambient core glow
      const glowRadius = baseRadius * (st === "speaking" ? 1.55 : st === "listening" ? 1.45 + lvl * 0.25 : 1.3);
      const grad = ctx.createRadialGradient(cx, cy, baseRadius * 0.4, cx, cy, glowRadius);
      grad.addColorStop(0, c.glow);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      // Dynamic radial waveform bars
      for (let i = 0; i < bars; i++) {
        const angle = (i / bars) * Math.PI * 2 - Math.PI / 2;
        let amp = 0;
        if (st === "idle") {
          amp = (Math.sin(angle * 3 + phase) * 0.5 + 0.5) * (size === "lg" ? 5 : 2);
        } else if (st === "listening") {
          const wave = Math.sin(angle * 6 + phase * 1.5) * 0.5 + 0.5;
          amp = (size === "lg" ? 6 : 3) + wave * (size === "lg" ? 10 : 4) + lvl * (size === "lg" ? 28 : 10) * (0.6 + 0.4 * Math.sin(angle * 4 - phase));
        } else if (st === "speaking") {
          const env = Math.abs(Math.sin(angle * 5 + phase)) * 0.65 + Math.abs(Math.sin(angle * 9 - phase * 1.6)) * 0.35;
          amp = (size === "lg" ? 7 : 3) + env * (size === "lg" ? 28 : 11);
        } else if (st === "thinking" || st === "executing") {
          const sweep = Math.pow(Math.max(0, Math.cos(angle - phase * 2)), 4);
          amp = (size === "lg" ? 4 : 2) + sweep * (size === "lg" ? 18 : 7);
        } else if (st === "error") {
          amp = (Math.sin(phase * 4 + i) * 0.5 + 0.5) * (size === "lg" ? 6 : 2);
        }

        const x1 = cx + Math.cos(angle) * baseRadius;
        const y1 = cy + Math.sin(angle) * baseRadius;
        const x2 = cx + Math.cos(angle) * (baseRadius + amp);
        const y2 = cy + Math.sin(angle) * (baseRadius + amp);

        ctx.strokeStyle = i % 2 === 0 ? c.primary : c.secondary;
        ctx.globalAlpha = st === "idle" ? 0.35 : 0.78;
        ctx.lineWidth = size === "lg" ? 2.4 : 1.6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [dim, size]);

  const coreButtonSize = size === "lg" ? "w-28 h-28" : "w-12 h-12";

  return (
    <div className={cn("flex flex-col items-center gap-3 select-none", className)}>
      <div className="relative flex items-center justify-center" style={{ width: dim, height: dim }}>
        {/* Canvas audio-reactive waveform */}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 pointer-events-none"
          style={{ width: dim, height: dim }}
        />

        {/* Counter-rotating precision HUD arc rings */}
        {size === "lg" && (
          <>
            <svg
              viewBox="0 0 220 220"
              className={cn(
                "absolute inset-0 w-full h-full pointer-events-none opacity-60",
                state === "thinking" || state === "executing"
                  ? "animate-[spin_5s_linear_infinite]"
                  : "animate-[spin_18s_linear_infinite]"
              )}
            >
              <circle
                cx="110"
                cy="110"
                r="98"
                fill="none"
                stroke={cfg.primary}
                strokeWidth="1"
                strokeDasharray="24 14 6 14"
                strokeOpacity="0.45"
              />
            </svg>
            <svg
              viewBox="0 0 220 220"
              className="absolute inset-0 w-full h-full pointer-events-none opacity-50 animate-[spin_24s_linear_infinite_reverse]"
            >
              <circle
                cx="110"
                cy="110"
                r="82"
                fill="none"
                stroke={cfg.secondary}
                strokeWidth="1.2"
                strokeDasharray="48 22"
                strokeOpacity="0.4"
              />
            </svg>
          </>
        )}

        {/* Central interactive AI Core */}
        <button
          type="button"
          onClick={onClick}
          aria-label={statusText || cfg.label}
          className={cn(
            "relative z-10 rounded-full flex flex-col items-center justify-center gap-1 text-white transition-all duration-300 shadow-2xl border border-white/25 backdrop-blur-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-95 hover:scale-105 cursor-pointer",
            coreButtonSize
          )}
          style={{
            background: `radial-gradient(circle at 35% 30%, ${cfg.secondary}, ${cfg.primary} 72%)`,
            boxShadow: `0 0 36px ${cfg.glow}, inset 0 1px 2px rgba(255,255,255,0.4)`,
          }}
        >
          {state === "listening" ? (
            <Mic className={cn(size === "lg" ? "w-8 h-8" : "w-5 h-5", "animate-pulse")} />
          ) : state === "thinking" ? (
            <Loader2 className={cn(size === "lg" ? "w-8 h-8" : "w-5 h-5", "animate-spin")} />
          ) : state === "executing" ? (
            <Cpu className={cn(size === "lg" ? "w-8 h-8" : "w-5 h-5", "animate-pulse")} />
          ) : state === "speaking" ? (
            <AudioLines className={cn(size === "lg" ? "w-8 h-8" : "w-5 h-5", "animate-pulse")} />
          ) : state === "error" ? (
            <AlertCircle className={size === "lg" ? "w-8 h-8" : "w-5 h-5"} />
          ) : size === "lg" ? (
            <Sparkles className="w-8 h-8" />
          ) : (
            <MicOff className="w-5 h-5" />
          )}

          {size === "lg" && (
            <span className="text-[10px] font-bold uppercase tracking-widest opacity-95">
              {cfg.label}
            </span>
          )}
        </button>
      </div>

      {/* Live status pill & active agent indicator */}
      {size === "lg" && (statusText || activeAgent) && (
        <div className="flex flex-col items-center gap-1.5 text-center">
          {statusText && (
            <span
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border backdrop-blur-md transition-colors",
                cfg.badgeClass
              )}
            >
              <span
                className={cn(
                  "w-1.5 h-1.5 rounded-full",
                  state === "idle" ? "bg-muted-foreground/60" : "animate-ping"
                )}
                style={{ backgroundColor: state === "idle" ? undefined : cfg.primary }}
              />
              {statusText}
            </span>
          )}
          {activeAgent && (
            <span className="text-[11px] font-mono text-muted-foreground">
              Agent: <strong className="text-foreground">{activeAgent}</strong>
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default JarvisVisualizer;
