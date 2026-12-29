"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { LyricLine } from "@/types/music";
import { motion } from "framer-motion";
import { usePlayer, usePlaybackTime } from "@/context/PlayerContext";
import { cn } from "@/lib/utils";
import { CodeLine, formatLyricsToCode } from "@/utils/lyricToCode";

interface CodeLyricsProps {
  lyrics: LyricLine[];
  currentTime: number;
  isZenMode?: boolean;
  onToggleZen?: () => void;
}

const LINE_HEIGHT_PX = 42;
const CHAR_WIDTH_ESTIMATE = 10.8; // JetBrains Mono ~18px average advance

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}.${tenths}`;
}

export function CodeLyrics({
  lyrics,
  currentTime,
  isZenMode = false,
  onToggleZen,
}: CodeLyricsProps) {
  const { duration } = usePlaybackTime();
  const { seek, isPlaying, currentSong } = usePlayer();
  const codeLines = useMemo(() => formatLyricsToCode(lyrics), [lyrics]);

  const artistBadge = (currentSong?.artist || "echo")
    .split(/[,&]|feat\.?/i)[0]
    .trim()
    .toLowerCase();

  // 60fps interpolated playback clock
  const [now, setNow] = useState(currentTime);
  const clockRef = useRef({ base: currentTime, at: performance.now() });

  // Camera refs for zero-re-render 60fps panning
  const stageRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLSpanElement>(null);
  const camRef = useRef({ x: 0, y: 0, initialized: false });
  const prevLineRef = useRef(-1);
  const cameraStateRef = useRef({ activeLineIndex: -1, codeLines: [] as CodeLine[], now: currentTime });

  useEffect(() => {
    const jumpDelta = Math.abs(currentTime - clockRef.current.base);
    clockRef.current = { base: currentTime, at: performance.now() };
    setNow(currentTime);
    // If user scrubbed far, let camera snap on next frame
    if (jumpDelta > 1.2) {
      camRef.current.initialized = false;
    }
  }, [currentTime]);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = () => {
      const { base, at } = clockRef.current;
      const elapsed = Math.min((performance.now() - at) / 1000, 0.5);
      setNow(base + elapsed);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  // Determine active line index
  const activeLineIndex = useMemo(() => {
    if (codeLines.length === 0) return -1;
    let idx = 0;
    for (let i = 0; i < codeLines.length; i++) {
      if (now >= codeLines[i].time) idx = i;
      else break;
    }
    return idx;
  }, [codeLines, now]);

  // Compute how many characters of a line are typed at time `now`
  const getTypedState = (line: CodeLine, isCurrent: boolean) => {
    if (line.lineIndex < activeLineIndex) {
      return { charCount: line.rawText.length, activeWordIndex: -1 };
    }
    if (!isCurrent) {
      return { charCount: 0, activeWordIndex: -1 };
    }

    let count = line.indent;
    let activeWordIndex = -1;

    for (const token of line.tokens) {
      if (now >= token.endTime) {
        count += token.text.length;
      } else if (now >= token.startTime) {
        const span = Math.max(0.04, token.endTime - token.startTime);
        const frac = Math.max(0, Math.min(1, (now - token.startTime) / span));
        count += Math.ceil(frac * token.text.length);
        if (token.wordIndex >= 0) {
          activeWordIndex = token.wordIndex;
        }
        break;
      } else {
        if (token.wordIndex >= 0 && activeWordIndex === -1) {
          activeWordIndex = token.wordIndex;
        }
        break;
      }
    }

    return {
      charCount: Math.min(line.rawText.length, Math.max(line.indent, count)),
      activeWordIndex,
    };
  };

  // Keep latest values accessible to the single rAF camera loop without re-subscribing
  cameraStateRef.current.activeLineIndex = activeLineIndex;
  cameraStateRef.current.codeLines = codeLines;
  cameraStateRef.current.now = now;

  // Smooth 60fps camera tracking keeping the active typing cursor centered
  useEffect(() => {
    let rafId = 0;
    const updateCamera = () => {
      const stage = stageRef.current;
      const { activeLineIndex: lineIdx, codeLines: lines, now: t } = cameraStateRef.current;
      if (stage && lineIdx >= 0 && lines[lineIdx]) {
        const activeLine = lines[lineIdx];
        let count = activeLine.indent;
        for (const token of activeLine.tokens) {
          if (t >= token.endTime) {
            count += token.text.length;
          } else if (t >= token.startTime) {
            const span = Math.max(0.04, token.endTime - token.startTime);
            const frac = Math.max(0, Math.min(1, (t - token.startTime) / span));
            count += Math.ceil(frac * token.text.length);
            break;
          } else {
            break;
          }
        }
        const charCount = Math.min(activeLine.rawText.length, Math.max(activeLine.indent, count));

        // Estimate target offset so cursor sits near center-left of viewport
        const targetY = -(lineIdx * LINE_HEIGHT_PX);
        const cursorPixelX = charCount * CHAR_WIDTH_ESTIMATE;
        const targetX = -Math.max(0, cursorPixelX - 180);

        if (!camRef.current.initialized || Math.abs(lineIdx - prevLineRef.current) > 2) {
          camRef.current.x = targetX;
          camRef.current.y = targetY;
          camRef.current.initialized = true;
        } else {
          camRef.current.x += (targetX - camRef.current.x) * 0.14;
          camRef.current.y += (targetY - camRef.current.y) * 0.12;
        }
        prevLineRef.current = lineIdx;

        stage.style.transform = `translate3d(${camRef.current.x.toFixed(2)}px, ${camRef.current.y.toFixed(2)}px, 0)`;
      }
      rafId = requestAnimationFrame(updateCamera);
    };
    rafId = requestAnimationFrame(updateCamera);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleLineClick = (time: number) => {
    if (duration && duration > 0) {
      seek(time / duration);
    }
  };

  // Fallback for songs without synced lyrics
  if (!lyrics || lyrics.length === 0 || codeLines.length === 0) {
    return (
      <div
        className={cn(
          "relative w-full h-[65vh] sm:h-[70vh] lg:h-[78vh] flex flex-col items-center justify-center rounded-[2.5rem] bg-[#050507] border-2 border-white/10 overflow-hidden select-none",
          "font-['JetBrains_Mono',ui-monospace,SFMono-Regular,monospace]"
        )}
      >
        <div className="flex items-center gap-2 text-sm text-[#7aa2f7]/80">
          <span className="text-[#525c70]">{"//"}</span>
          <span>awaiting synced_lyrics.lrc ...</span>
          <span className="inline-block w-2 h-5 bg-[#ff2a3c] animate-pulse shadow-[0_0_10px_#ff2a3c]" />
        </div>
      </div>
    );
  }

  // Visible window around active line for locked 60fps
  const windowStart = Math.max(0, activeLineIndex - 5);
  const windowEnd = Math.min(codeLines.length, activeLineIndex + 5);

  return (
    <motion.div
      layout
      initial={false}
      animate={{ borderRadius: isZenMode ? 0 : 40 }}
      transition={{
        layout: { type: "spring", stiffness: 170, damping: 26, mass: 0.9 },
        borderRadius: { duration: 0.5, ease: "easeInOut" },
      }}
      className={cn(
        "relative flex items-center justify-center overflow-hidden select-none bg-[#050507] border-white/10",
        "font-['JetBrains_Mono',ui-monospace,SFMono-Regular,monospace]",
        isZenMode
          ? "fixed inset-0 z-50 w-screen h-screen border-0"
          : "w-full h-[65vh] sm:h-[70vh] lg:h-[78vh] border-2",
        "shadow-[0_0_35px_rgba(255,42,60,0.12),inset_0_0_70px_rgba(0,0,0,0.85)]"
      )}
    >
      {/* Subtle film grain + radial vignette */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-[0.045] mix-blend-overlay"
        style={{
          backgroundImage:
            "repeating-radial-gradient(circle at 0 0, transparent 0, #ffffff 1px, transparent 2px)",
          backgroundSize: "3px 3px",
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, transparent 35%, rgba(5,5,7,0.88) 100%)",
        }}
      />

      {/* Zen Immersion toggle */}
      {onToggleZen && (
        <button
          onClick={onToggleZen}
          className="absolute top-4 left-4 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.1] text-white/70 hover:text-white border border-white/10 backdrop-blur-md transition-all text-xs font-semibold font-sans"
          title={isZenMode ? "Exit Fullscreen Immersion" : "Fullscreen Immersion"}
        >
          <span className="material-symbols-outlined text-sm">
            {isZenMode ? "close_fullscreen" : "fullscreen"}
          </span>
          <span className="hidden sm:inline text-[11px] font-bold">
            {isZenMode ? "Normal View" : "Zen Immersion"}
          </span>
        </button>
      )}

      {/* 3D Tilted Macro-Camera Stage */}
      <div
        className="relative w-full h-full flex items-center justify-center overflow-hidden"
        style={{
          perspective: "900px",
        }}
      >
        <div
          className="relative w-full h-full flex items-center justify-start pl-[18%] sm:pl-[26%]"
          style={{
            transform: "rotateX(6deg) rotateY(-4deg) rotateZ(-2deg)",
            transformStyle: "preserve-3d",
          }}
        >
          {/* Camera-tracked code lines container */}
          <div
            ref={stageRef}
            className="relative will-change-transform"
            style={{
              marginTop: "0px",
            }}
          >
            {codeLines.slice(windowStart, windowEnd).map((line) => {
              const isCurrent = line.lineIndex === activeLineIndex;
              const isFuture = line.lineIndex > activeLineIndex;
              const distAbove = activeLineIndex - line.lineIndex;

              // Depth-of-field blur & fade for older lines above active cursor
              let opacity = 1;
              let blurPx = 0;
              if (isFuture) {
                opacity = 0.14;
                blurPx = 1.5;
              } else if (distAbove === 1) {
                opacity = 0.55;
                blurPx = 1.5;
              } else if (distAbove >= 2) {
                opacity = Math.max(0.18, 0.32 - (distAbove - 2) * 0.07);
                blurPx = 3;
              }

              const { charCount, activeWordIndex } = getTypedState(line, isCurrent);
              let consumed = line.indent;

              return (
                <div
                  key={line.id}
                  onClick={() => handleLineClick(line.time)}
                  className="absolute left-0 whitespace-nowrap cursor-pointer flex items-center text-[15px] sm:text-[18px] tracking-tight"
                  style={{
                    top: `${line.lineIndex * LINE_HEIGHT_PX}px`,
                    height: `${LINE_HEIGHT_PX}px`,
                    opacity,
                    filter: blurPx > 0 ? `blur(${blurPx}px)` : undefined,
                    transition: "opacity 280ms ease, filter 280ms ease",
                  }}
                >
                  {/* Line number gutter */}
                  <span className="inline-block w-8 mr-4 text-right text-[11px] text-[#525c70]/60 select-none">
                    {(line.lineIndex + 1).toString().padStart(2, "0")}
                  </span>

                  {/* Indentation */}
                  {line.indent > 0 && (
                    <span className="whitespace-pre">{" ".repeat(line.indent)}</span>
                  )}

                  {/* Syntax-highlighted tokens clipped progressively as typed */}
                  {line.tokens.map((token, tIdx) => {
                    const tokenStart = consumed;
                    const tokenEnd = tokenStart + token.text.length;
                    consumed = tokenEnd;

                    if (isFuture) {
                      // Show faint ghost preview of upcoming line
                      return (
                        <span key={tIdx} className="text-[#525c70]/50">
                          {token.text}
                        </span>
                      );
                    }

                    const visibleChars = Math.max(
                      0,
                      Math.min(token.text.length, charCount - tokenStart)
                    );
                    if (visibleChars === 0) return null;

                    const visibleSlice = token.text.slice(0, visibleChars);
                    const isTypingWord =
                      isCurrent &&
                      token.wordIndex >= 0 &&
                      token.wordIndex === activeWordIndex;

                    let colorClass = "text-[#7aa2f7]";
                    if (isTypingWord) {
                      colorClass = "text-white";
                    } else if (token.kind === "keyword") {
                      colorClass = "text-[#f59e0b]";
                    } else if (token.kind === "accent") {
                      colorClass = "text-[#ff3b4e]";
                    } else if (token.kind === "operator") {
                      colorClass = "text-[#525c70]";
                    }

                    return (
                      <span
                        key={tIdx}
                        className={colorClass}
                        style={
                          isTypingWord
                            ? { textShadow: "0 0 12px rgba(255,255,255,0.65)" }
                            : token.kind !== "operator"
                            ? { textShadow: "0 0 10px rgba(122,162,247,0.18)" }
                            : undefined
                        }
                      >
                        {visibleSlice}
                      </span>
                    );
                  })}

                  {/* Live Multiplayer Cursor with Artist Pill */}
                  {isCurrent && (
                    <span
                      ref={cursorRef}
                      className="relative inline-flex items-center ml-[1px]"
                    >
                      {/* Artist floating pill badge */}
                      <span
                        className="absolute -top-6 left-0 px-1.5 py-0.5 rounded text-[10px] font-bold leading-none text-white whitespace-nowrap shadow-lg"
                        style={{
                          backgroundColor: "var(--theme-accent, #ff2a3c)",
                          boxShadow: "0 0 12px rgba(255, 42, 60, 0.5)",
                        }}
                      >
                        {artistBadge}
                      </span>
                      {/* Solid vertical block cursor */}
                      <span
                        className="inline-block w-[3px] h-[1.25em] rounded-[1px]"
                        style={{
                          backgroundColor: "var(--theme-accent, #ff2a3c)",
                          boxShadow: "0 0 12px rgba(255, 42, 60, 0.85)",
                        }}
                      />
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Subtle Floating Terminal Status Toast */}
      <div className="absolute bottom-4 right-4 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/60 border border-white/10 backdrop-blur-md text-[11px] text-white/70">
        <span
          className={cn(
            "w-2 h-2 rounded-full",
            isPlaying ? "animate-pulse" : "opacity-40"
          )}
          style={{
            backgroundColor: "var(--theme-accent, #ff2a3c)",
            boxShadow: isPlaying ? "0 0 8px var(--theme-accent, #ff2a3c)" : undefined,
          }}
        />
        <span className="tabular-nums text-white/85 font-semibold">
          {formatClock(now)}
        </span>
        <span className="text-[#525c70]">{"// code-mode"}</span>
      </div>
    </motion.div>
  );
}
