import { FC } from "react";
import { Link } from "react-router-dom";
import {
  MapPin,
  Star,
  Calendar,
  Wallet,
  Building2,
  UtensilsCrossed,
  Navigation,
  PhoneCall,
  ShieldAlert,
  ExternalLink,
  Car,
  Compass,
  CheckCircle2,
  Cpu,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface AgentBadge {
  id: string;
  name: string;
  status: "running" | "done" | "error";
  summary: string;
}

export interface ToolResult {
  type: "itinerary" | "budget" | "hotels" | "restaurants" | "navigation" | "emergency" | "destinations";
  title: string;
  data: any;
}

interface AgentToolCardsProps {
  agents?: AgentBadge[];
  tools?: ToolResult[];
}

export const AgentToolCards: FC<AgentToolCardsProps> = ({ agents = [], tools = [] }) => {
  if (!agents.length && !tools.length) return null;

  return (
    <div className="space-y-3 mt-2.5">
      {/* Executed multi-agent trace pills (inspired by openclaw control UI) */}
      {agents.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {agents.map((ag) => (
            <span
              key={ag.id}
              title={ag.summary}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono bg-primary/10 text-primary border border-primary/20"
            >
              {ag.status === "done" ? (
                <CheckCircle2 className="w-2.5 h-2.5 text-emerald-500" />
              ) : (
                <Cpu className="w-2.5 h-2.5 animate-pulse" />
              )}
              <span>{ag.name.replace(" Agent", "")}</span>
            </span>
          ))}
        </div>
      )}

      {/* Structured Tool Output Cards */}
      {tools.map((tool, idx) => {
        if (tool.type === "itinerary" && tool.data?.days) {
          return (
            <div
              key={idx}
              className="rounded-2xl border border-primary/25 bg-card/80 backdrop-blur-md p-3.5 space-y-2.5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-primary" />
                  <h4 className="text-xs font-bold text-foreground">{tool.title}</h4>
                </div>
                {tool.data.budgetTotal && (
                  <Badge variant="secondary" className="text-[10px] font-mono">
                    ₹{Number(tool.data.budgetTotal).toLocaleString("en-IN")}
                  </Badge>
                )}
              </div>
              <div className="space-y-2">
                {tool.data.days.map((d: any) => (
                  <div
                    key={d.day}
                    className="rounded-xl bg-muted/40 border border-border/40 p-2.5"
                  >
                    <p className="text-xs font-semibold text-primary mb-1">{d.title}</p>
                    <ul className="space-y-1 text-[11px] text-muted-foreground">
                      {(d.activities || []).map((act: string, ai: number) => (
                        <li key={ai} className="flex items-start gap-1.5">
                          <span className="w-1 h-1 rounded-full bg-primary mt-1.5 shrink-0" />
                          <span>{act}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          );
        }

        if (tool.type === "budget" && tool.data?.breakdown) {
          return (
            <div
              key={idx}
              className="rounded-2xl border border-emerald-500/25 bg-card/80 backdrop-blur-md p-3.5 space-y-2.5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-emerald-500" />
                  <h4 className="text-xs font-bold text-foreground">{tool.title}</h4>
                </div>
                <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
                  ~₹{Number(tool.data.per_day).toLocaleString("en-IN")}/day
                </span>
              </div>
              <div className="space-y-1.5">
                {tool.data.breakdown.map((item: any) => (
                  <div key={item.label} className="space-y-0.5">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-muted-foreground">{item.label}</span>
                      <span className="font-semibold text-foreground font-mono">
                        ₹{Number(item.amount).toLocaleString("en-IN")} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-primary"
                        style={{ width: `${item.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        }

        if (tool.type === "hotels" && Array.isArray(tool.data)) {
          return (
            <div
              key={idx}
              className="rounded-2xl border border-border/60 bg-card/80 backdrop-blur-md p-3.5 space-y-2 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-primary" />
                  <h4 className="text-xs font-bold text-foreground">{tool.title}</h4>
                </div>
                <Link to="/hotels" className="text-[10px] text-primary hover:underline font-medium">
                  View all →
                </Link>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {tool.data.map((h: any, hi: number) => (
                  <div
                    key={hi}
                    className="rounded-xl border border-border/40 bg-muted/30 p-2.5 flex flex-col justify-between gap-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-foreground leading-tight">{h.name}</p>
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-500 shrink-0">
                        <Star className="w-3 h-3 fill-amber-500" />
                        {Number(h.rating || 4).toFixed(1)}
                      </span>
                    </div>
                    <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                      <MapPin className="w-2.5 h-2.5" /> {h.location}
                    </p>
                    <p className="text-[11px] font-mono text-primary font-semibold">
                      {typeof h.price_per_night === "number"
                        ? `₹${h.price_per_night.toLocaleString("en-IN")}/night`
                        : h.price_per_night}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        }

        if (tool.type === "restaurants" && Array.isArray(tool.data)) {
          return (
            <div
              key={idx}
              className="rounded-2xl border border-border/60 bg-card/80 backdrop-blur-md p-3.5 space-y-2 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UtensilsCrossed className="w-4 h-4 text-orange-500" />
                  <h4 className="text-xs font-bold text-foreground">{tool.title}</h4>
                </div>
                <Link to="/food" className="text-[10px] text-primary hover:underline font-medium">
                  Explore food →
                </Link>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {tool.data.map((r: any, ri: number) => (
                  <div
                    key={ri}
                    className="rounded-xl border border-border/40 bg-muted/30 p-2.5 space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-foreground leading-tight">{r.name}</p>
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-500 shrink-0">
                        <Star className="w-3 h-3 fill-amber-500" />
                        {Number(r.rating || 4.3).toFixed(1)}
                      </span>
                    </div>
                    <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                      <MapPin className="w-2.5 h-2.5" /> {r.location}
                    </p>
                    <p className="text-[10px] text-foreground/80 line-clamp-2">{r.famous_for}</p>
                  </div>
                ))}
              </div>
            </div>
          );
        }

        if (tool.type === "navigation" && tool.data?.destination) {
          const nav = tool.data;
          return (
            <div
              key={idx}
              className="rounded-2xl border border-sky-500/30 bg-sky-500/5 backdrop-blur-md p-3.5 space-y-2.5 shadow-sm"
            >
              <div className="flex items-center gap-2">
                <Navigation className="w-4 h-4 text-sky-500" />
                <div>
                  <h4 className="text-xs font-bold text-foreground">{nav.destination}</h4>
                  <p className="text-[10px] text-muted-foreground">
                    From {nav.origin_label} · {nav.location}
                  </p>
                </div>
              </div>
              {nav.distance_km && (
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-background/70 border border-border/50 p-2">
                    <p className="text-[10px] text-muted-foreground">Distance</p>
                    <p className="text-xs font-bold font-mono text-foreground">{nav.distance_km} km</p>
                  </div>
                  <div className="rounded-xl bg-background/70 border border-border/50 p-2">
                    <p className="text-[10px] text-muted-foreground">Drive Time</p>
                    <p className="text-xs font-bold font-mono text-foreground">~{nav.estimated_mins}m</p>
                  </div>
                  <div className="rounded-xl bg-background/70 border border-border/50 p-2">
                    <p className="text-[10px] text-muted-foreground">Est. Cab</p>
                    <p className="text-xs font-bold font-mono text-primary">₹{nav.estimated_cab_inr}</p>
                  </div>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {nav.maps_url && (
                  <Button asChild size="sm" className="h-8 text-xs rounded-xl gap-1.5">
                    <a href={nav.maps_url} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="w-3 h-3" /> Open Directions
                    </a>
                  </Button>
                )}
                <Button asChild size="sm" variant="outline" className="h-8 text-xs rounded-xl gap-1.5">
                  <Link to={nav.explore_path || "/explore"}>
                    <Compass className="w-3 h-3" /> Explore Map
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline" className="h-8 text-xs rounded-xl gap-1.5">
                  <Link to={nav.cabs_path || "/cabs"}>
                    <Car className="w-3 h-3" /> Compare Cabs
                  </Link>
                </Button>
              </div>
            </div>
          );
        }

        if (tool.type === "emergency" && tool.data?.numbers) {
          return (
            <div
              key={idx}
              className="rounded-2xl border border-red-500/40 bg-red-500/10 backdrop-blur-md p-3.5 space-y-2.5 shadow-sm"
            >
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-red-500" />
                <h4 className="text-xs font-bold text-foreground">{tool.title}</h4>
              </div>
              <p className="text-[10px] text-muted-foreground">{tool.data.note}</p>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {tool.data.numbers.map((item: any) => (
                  <a
                    key={item.number}
                    href={`tel:${item.number}`}
                    className="flex items-center justify-between gap-2 rounded-xl bg-background/85 border border-red-500/25 hover:border-red-500/60 px-3 py-2 transition-colors"
                  >
                    <div>
                      <p className="text-[11px] font-semibold text-foreground">{item.service}</p>
                      <p className="text-[10px] text-muted-foreground">{item.desc}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold font-mono text-red-600 dark:text-red-400 shrink-0">
                      <PhoneCall className="w-3 h-3" />
                      {item.number}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          );
        }

        if (tool.type === "destinations" && Array.isArray(tool.data)) {
          return (
            <div
              key={idx}
              className="rounded-2xl border border-border/60 bg-card/80 backdrop-blur-md p-3 space-y-2"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-primary" /> {tool.title}
                </h4>
                <Link to="/explore" className="text-[10px] text-primary hover:underline">
                  Open Explore →
                </Link>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tool.data.map((d: any, di: number) => (
                  <span
                    key={di}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] bg-muted/60 border border-border/50 text-foreground"
                  >
                    <MapPin className="w-2.5 h-2.5 text-primary" />
                    {d.name}
                  </span>
                ))}
              </div>
            </div>
          );
        }

        return null;
      })}
    </div>
  );
};

export default AgentToolCards;
