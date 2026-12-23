import { LyricLine, LyricWord } from "@/types/music";

export type CodeTokenKind = "method" | "keyword" | "accent" | "operator";

export interface CodeToken {
  text: string;
  kind: CodeTokenKind;
  /** Word index in the source line (-1 for structural syntax tokens) */
  wordIndex: number;
  startTime: number;
  endTime: number;
}

export interface CodeLine {
  id: string;
  lineIndex: number;
  time: number;
  endTime: number;
  indent: number; // number of leading spaces
  tokens: CodeToken[];
  rawText: string;
}

const PRONOUN_AND_EMOTION_KEYWORDS = new Set([
  "you",
  "me",
  "us",
  "we",
  "i",
  "he",
  "she",
  "they",
  "your",
  "my",
  "our",
  "heart",
  "love",
  "soul",
  "mind",
  "eyes",
  "night",
  "dream",
  "dreams",
  "time",
  "world",
  "light",
  "dark",
  "fire",
  "home",
  "life",
  "pain",
  "tears",
  "touch",
  "kiss",
  "ghost",
  "stars",
  "sky",
  "alone",
  "forever",
  "never",
  "always",
]);

const ACCENT_KEYWORDS = new Set([
  "love",
  "heart",
  "hurt",
  "die",
  "bleed",
  "burn",
  "cry",
  "lost",
  "broken",
  "falling",
  "fall",
  "fade",
  "drug",
  "drugs",
  "shadow",
  "fire",
  "blood",
  "dead",
  "stay",
  "gone",
]);

const TRANSITION_WORDS = new Set([
  "that",
  "when",
  "if",
  "because",
  "cause",
  "while",
  "until",
  "before",
  "after",
  "since",
  "where",
]);

function normalizeWord(raw: string): string {
  // Lowercase and strip surrounding punctuation while keeping apostrophes/hyphens inside words
  const cleaned = raw
    .toLowerCase()
    .replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, "")
    .replace(/[^a-z0-9']/g, "");
  return cleaned;
}

function resolveWordTimings(line: LyricLine, nextLineTime: number): LyricWord[] {
  const lineSpan = Math.max(0.8, nextLineTime - line.time);

  if (line.words && line.words.length > 0) {
    return line.words.map((w, idx, arr) => {
      const nextW = arr[idx + 1];
      const dur =
        typeof w.duration === "number" && w.duration > 0
          ? w.duration
          : nextW
          ? Math.max(0.12, nextW.time - w.time)
          : Math.max(0.2, Math.min(0.65, line.time + lineSpan - w.time));
      return {
        text: w.text,
        time: w.time,
        duration: dur,
      };
    });
  }

  // Smooth character-weighted interpolation across the line duration when only LRC line timestamps exist
  const rawWords = line.text.split(/\s+/).filter(Boolean);
  if (rawWords.length === 0) return [];

  const activeWindow = Math.min(lineSpan * 0.9, Math.max(1.0, rawWords.length * 0.45));
  const totalChars = rawWords.reduce((sum, w) => sum + Math.max(2, w.length), 0);

  let cursor = line.time;
  return rawWords.map((word) => {
    const weight = Math.max(2, word.length) / totalChars;
    const dur = Math.max(0.1, activeWindow * weight);
    const item: LyricWord = {
      text: word,
      time: cursor,
      duration: dur,
    };
    cursor += dur;
    return item;
  });
}

/**
 * Deterministically transforms synced lyric lines into JS/TS-style
 * syntax tokens with per-token timing for live character-by-character typing.
 */
export function formatLyricsToCode(lyrics: LyricLine[]): CodeLine[] {
  if (!lyrics || lyrics.length === 0) return [];

  let openParens = 0;

  return lyrics.map((line, lineIndex) => {
    const nextLine = lyrics[lineIndex + 1];
    const endTime = nextLine ? Math.max(line.time + 0.5, nextLine.time) : line.time + 4.5;
    const words = resolveWordTimings(line, endTime);

    const indent = (lineIndex % 3) * 2; // subtle 0 / 2 / 4 space editorial rhythm
    const tokens: CodeToken[] = [];

    let localParens = 0;
    let lastEndTime = line.time;

    const pushToken = (
      text: string,
      kind: CodeTokenKind,
      wordIndex: number,
      startTime: number,
      tokenEndTime: number
    ) => {
      if (!text) return;
      tokens.push({
        text,
        kind,
        wordIndex,
        startTime,
        endTime: Math.max(startTime + 0.04, tokenEndTime),
      });
      lastEndTime = Math.max(lastEndTime, tokenEndTime);
    };

    if (words.length === 0) {
      pushToken("// ...", "operator", -1, line.time, line.time + 0.4);
    } else {
      words.forEach((w, wIdx) => {
        const clean = normalizeWord(w.text) || w.text.toLowerCase();
        const wStart = w.time;
        const wDur = Math.max(0.08, w.duration ?? 0.3);
        const wEnd = wStart + wDur;

        const prevClean =
          wIdx > 0 ? normalizeWord(words[wIdx - 1].text) : "";
        const isTransition = TRANSITION_WORDS.has(clean);
        const isKey = PRONOUN_AND_EMOTION_KEYWORDS.has(clean);
        const isAccent = ACCENT_KEYWORDS.has(clean);

        if (wIdx > 0) {
          if (TRANSITION_WORDS.has(prevClean)) {
            // transition => next...
            pushToken(" => ", "operator", -1, wStart - 0.03, wStart);
          } else if (isTransition && localParens === 0) {
            // word.when(
            pushToken(".", "operator", -1, wStart - 0.02, wStart);
          } else if (isKey && localParens === 0 && wIdx >= 2) {
            // chain.func(arg
            pushToken("(", "operator", -1, wStart - 0.02, wStart);
            localParens++;
          } else if (localParens > 0 && wIdx === words.length - 1 && !isKey) {
            // close inner arg and chain final method: ).end()
            pushToken(").", "operator", -1, wStart - 0.02, wStart);
            localParens--;
          } else {
            pushToken(".", "operator", -1, wStart - 0.02, wStart);
          }
        }

        // Handle transition word as `func(that => ...)` or `.when(...)`
        if (isTransition && wIdx > 0 && localParens === 0 && wIdx < words.length - 1) {
          pushToken(clean, "method", wIdx, wStart, wEnd);
          pushToken("(", "operator", -1, wEnd, wEnd + 0.02);
          localParens++;
          return;
        }

        const kind: CodeTokenKind = isAccent
          ? "accent"
          : isKey
          ? "keyword"
          : "method";

        pushToken(clean, kind, wIdx, wStart, wEnd);

        // Open a natural call frame mid-line for longer phrases
        if (
          wIdx === 1 &&
          words.length >= 4 &&
          localParens === 0 &&
          !isTransition &&
          !isKey
        ) {
          pushToken("(", "operator", -1, wEnd, wEnd + 0.02);
          localParens++;
        }
      });

      // Close any open parentheses naturally with ); or ));
      const closingCount = Math.max(1, localParens);
      const closeStr =
        (localParens === 0 ? "()" : ")".repeat(closingCount)) + ";";
      const closeStart = lastEndTime;
      pushToken(closeStr, "operator", -1, closeStart, closeStart + 0.08);
    }

    openParens = Math.max(0, openParens);

    const rawText =
      " ".repeat(indent) + tokens.map((t) => t.text).join("");

    return {
      id: `code-${lineIndex}-${Math.round(line.time * 100)}`,
      lineIndex,
      time: line.time,
      endTime,
      indent,
      tokens,
      rawText,
    };
  });
}
