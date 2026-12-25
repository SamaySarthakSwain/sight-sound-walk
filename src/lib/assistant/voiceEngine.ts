/**
 * Voice Engine inspired by grigio/sonia-assistant:
 * - Clause-first SentenceSplitter for near-instant streaming speech output
 * - EchoGuard to ignore speaker bleed-back and classic ASR silence hallucinations
 * - Multilingual barge-in / interrupt keyword detection
 */

const SENTENCE_END = /([.!?…।;:\n]+["»)\]]?)(\s+|$)/;
const MARKDOWN_RE = /[*_#`>|~]+/g;
const LINK_RE = /\[(.*?)\]\(.*?\)/g;
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu;

export class SentenceSplitter {
  private buf = "";
  private first = true;

  static clean(text: string): string {
    let t = text.replace(MARKDOWN_RE, "");
    t = t.replace(LINK_RE, "$1");
    t = t.replace(EMOJI_RE, "");
    return t.replace(/\s+/g, " ").trim();
  }

  feed(delta: string): string[] {
    this.buf += delta;
    const out: string[] = [];
    for (;;) {
      const m = SENTENCE_END.exec(this.buf);
      let cut = -1;
      if (m && (m[2] || this.buf.length > m.index + m[0].length)) {
        cut = m.index + m[0].length;
      } else {
        const nl = this.buf.indexOf("\n");
        if (nl >= 0) {
          cut = nl + 1;
        } else if (this.first && this.buf.length > 42 && this.buf.includes(",", 18)) {
          // Speak first clause sooner to minimize perceived voice latency
          cut = this.buf.indexOf(",", 18) + 1;
        } else if (this.buf.length > 220 && this.buf.includes(",", 120)) {
          cut = this.buf.indexOf(",", 120) + 1;
        }
      }
      if (cut < 0) break;
      const piece = SentenceSplitter.clean(this.buf.slice(0, cut));
      this.buf = this.buf.slice(cut);
      if (piece && /\p{L}|\p{N}/u.test(piece)) {
        out.push(piece);
        this.first = false;
      }
    }
    return out;
  }

  flush(): string[] {
    const piece = SentenceSplitter.clean(this.buf);
    this.buf = "";
    this.first = true;
    return piece && /\p{L}|\p{N}/u.test(piece) ? [piece] : [];
  }
}

const STOPWORDS = new Set([
  "a", "an", "the", "and", "or", "but", "if", "of", "to", "in", "on", "at", "for",
  "from", "by", "with", "as", "is", "are", "was", "were", "be", "been", "am", "it",
  "this", "that", "these", "those", "there", "here", "you", "your", "me", "my", "i",
  "we", "our", "they", "their", "so", "just", "very", "can", "will", "not", "no",
]);

const ASR_PHANTOMS = new Set([
  "subscribe",
  "thanks for watching",
  "thank you for watching",
  "like and subscribe",
  "music",
  "applause",
  "you",
]);

const INTERRUPT_WORDS = new Set([
  "stop", "wait", "pause", "quiet", "hush", "hold", "jarvis", "explorer",
  "रुक", "रुको", "ठहरो", "बंद",
  "ରହ", "ବନ୍ଦ", "ଥାମ",
  "থামো", "বন্ধ",
  "ఆగు", "ఆపండి",
  "நில்", "நிறுத்து",
  "arrête", "stopp", "alto", "espera", "止まって", "停一下",
]);

function contentTokens(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter(
    (w) => w.length > 2 && !STOPWORDS.has(w)
  );
}

/**
 * Prevents the assistant's own TTS speaker output from triggering false user turns
 * while still allowing genuine interruptions ("stop", "wait", "jarvis", or new speech).
 */
export class EchoGuard {
  private recentSpoken: Array<{ text: string; tokens: Set<string>; at: number }> = [];
  private lastAudibleAt = 0;
  private readonly tailMs = 1500;
  private readonly windowMs = 20000;

  recordSpoken(sentence: string) {
    const now = Date.now();
    this.lastAudibleAt = now;
    const tokens = new Set(contentTokens(sentence));
    this.recentSpoken.push({ text: sentence.toLowerCase(), tokens, at: now });
    this.recentSpoken = this.recentSpoken.filter((entry) => now - entry.at <= this.windowMs);
  }

  markAudible() {
    this.lastAudibleAt = Date.now();
  }

  isInterruptCommand(transcript: string): boolean {
    const tokens = transcript.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
    return tokens.some((t) => INTERRUPT_WORDS.has(t));
  }

  isLikelyEcho(transcript: string, isCurrentlySpeaking: boolean): boolean {
    const trimmed = transcript.trim().toLowerCase();
    if (!trimmed) return true;
    if (this.isInterruptCommand(trimmed)) return false;

    const withinWindow = isCurrentlySpeaking || Date.now() - this.lastAudibleAt <= this.tailMs;
    if (!withinWindow) return false;

    if (ASR_PHANTOMS.has(trimmed.replace(/[.!?,]/g, ""))) return true;

    const uttTokens = contentTokens(trimmed);
    if (!uttTokens.length) return true;

    const recentSet = new Set<string>();
    for (const entry of this.recentSpoken) {
      entry.tokens.forEach((t) => recentSet.add(t));
    }
    if (!recentSet.size) return false;

    let overlap = 0;
    for (const t of uttTokens) {
      if (recentSet.has(t)) overlap++;
    }
    return overlap / uttTokens.length >= 0.6;
  }

  reset() {
    this.recentSpoken = [];
    this.lastAudibleAt = 0;
  }
}
