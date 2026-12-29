"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { LyricLine } from "@/types/music";
import { motion, AnimatePresence } from "framer-motion";
import { usePlayer, usePlaybackTime } from "@/context/PlayerContext";
import { cn } from "@/lib/utils";

interface ConstellationLyricsProps {
  lyrics: LyricLine[];
  currentTime: number;
  isZenMode?: boolean;
  onToggleZen?: () => void;
}

interface StarNode {
  id: string;
  word: string;
  time: number;
  x: number; // viewBox x
  y: number; // viewBox y
  lineIndex: number;
  wordIndex: number;
}

interface StarEdge {
  a: number; // index into words
  b: number; // index into words, always b > a
  kind: "chain" | "branch";
  startTime: number; // when the line starts drawing
  endTime: number; // when the line finishes drawing
}

interface ConstellationGroup {
  id: string;
  words: StarNode[];
  edges: StarEdge[];
  startTime: number;
  centerY: number;
}

interface ActivePosition {
  group: number;
  word: number;
}

const VIEW_W = 1000;
const VIEW_H = 560;
const STAR_APPEAR_SECONDS = 0.3; // how fast a star grows in once sung
const BRANCH_DRAW_SECONDS = 0.45; // how fast a cross-link draws
const STAR_PATH_4PT = "M 0,-15 Q 0,0 15,0 Q 0,0 0,15 Q 0,0 -15,0 Q 0,0 0,-15 Z";

type LyricChunk = { line: LyricLine; originalIndex: number };

// ---------- helpers ----------

function hashString(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 33) ^ str.charCodeAt(i);
  }
  return Math.abs(hash);
}

// Small seeded PRNG so each constellation always has the same shape
function mulberry32(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// 0 before start, 1 after end, linear in between
function progressBetween(t: number, start: number, end: number): number {
  if (end <= start) return t >= start ? 1 : 0;
  return clamp((t - start) / (end - start), 0, 1);
}

// ---------- layout ----------

// Generates a constellation-like scatter: a wandering path where each star
// is placed at a random step from the previous one, turning gently so the
// path never looks like a zig-zag. Then fits the whole shape inside the view.
function layoutStars(count: number, seed: number): { x: number; y: number }[] {
  if (count === 0) return [];

  const rnd = mulberry32(seed);
  const STEP_MIN = 115;
  const STEP_MAX = 185;
  const MIN_SEP = 85;
  const LO_X = 60;
  const HI_X = 940;
  const LO_Y = 60;
  const HI_Y = 500;

  const pts: { x: number; y: number }[] = [{ x: 420 + rnd() * 160, y: 240 + rnd() * 80 }];
  let heading = rnd() * Math.PI * 2;

  for (let i = 1; i < count; i++) {
    const prev = pts[i - 1];
    let placed: { x: number; y: number; angle: number } | null = null;

    for (let attempt = 0; attempt < 80 && !placed; attempt++) {
      // Mostly keep heading with some turn; after many failures, try any direction
      const angle = attempt < 40 ? heading + (rnd() - 0.5) * 2.4 : rnd() * Math.PI * 2;
      const dist = STEP_MIN + rnd() * (STEP_MAX - STEP_MIN);
      const x = prev.x + Math.cos(angle) * dist;
      const y = prev.y + Math.sin(angle) * dist;

      if (x < LO_X || x > HI_X || y < LO_Y || y > HI_Y) continue;
      const clear = pts.every((p) => Math.hypot(p.x - x, p.y - y) >= MIN_SEP);
      if (clear) placed = { x, y, angle };
    }

    if (!placed) {
      // Fallback: step toward the centre so the path never leaves the view
      const angle = Math.atan2(280 - prev.y, 500 - prev.x);
      placed = {
        x: clamp(prev.x + Math.cos(angle) * STEP_MIN, LO_X, HI_X),
        y: clamp(prev.y + Math.sin(angle) * STEP_MIN, LO_Y, HI_Y),
        angle,
      };
    }

    pts.push({ x: placed.x, y: placed.y });
    heading = placed.angle;
  }

  // Fit into a centred target box
  const minX = Math.min(...pts.map((p) => p.x));
  const maxX = Math.max(...pts.map((p) => p.x));
  const minY = Math.min(...pts.map((p) => p.y));
  const maxY = Math.max(...pts.map((p) => p.y));
  const bw = Math.max(1, maxX - minX);
  const bh = Math.max(1, maxY - minY);
  const TW = 760;
  const TH = 380;
  const scale = Math.min(1, TW / bw, TH / bh);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  return pts.map((p) => ({
    x: Math.round(VIEW_W / 2 + (p.x - cx) * scale),
    y: Math.round(VIEW_H / 2 + (p.y - cy) * scale),
  }));
}

// ---------- data ----------

function buildConstellations(lyrics: LyricLine[]): ConstellationGroup[] {
  if (!lyrics || lyrics.length === 0) return [];

  const groups: ConstellationGroup[] = [];

  const commitGroup = (chunk: LyricChunk[]) => {
    if (chunk.length === 0) return;

    const flat: { word: string; time: number; lineIndex: number; wordIndex: number }[] = [];

    chunk.forEach(({ line, originalIndex }) => {
      const nextLine = lyrics[originalIndex + 1];
      const lineDuration = nextLine ? Math.max(1.5, nextLine.time - line.time) : 5;

      const wordsArr =
        line.words && line.words.length > 0
          ? line.words
          : line.text
              .split(/\s+/)
              .filter(Boolean)
              .map((w, wIdx, arr) => {
                const vocalSpan = Math.min(lineDuration * 0.85, arr.length * 0.45);
                const wSpan = vocalSpan / arr.length;
                return { text: w, time: line.time + wIdx * wSpan, duration: wSpan * 0.9 };
              });

      wordsArr.forEach((wObj, wIdx) => {
        flat.push({ word: wObj.text, time: wObj.time, lineIndex: originalIndex, wordIndex: wIdx });
      });
    });

    if (flat.length === 0) return;

    const id = `constellation-${chunk[0].originalIndex}-${chunk[chunk.length - 1].originalIndex}`;
    const N = flat.length;
    const positions = layoutStars(N, hashString(id));

    const nodes: StarNode[] = flat.map((item, i) => ({
      id: `star-${item.lineIndex}-${item.wordIndex}-${i}`,
      word: item.word,
      time: item.time,
      x: positions[i].x,
      y: positions[i].y,
      lineIndex: item.lineIndex,
      wordIndex: item.wordIndex,
    }));

    const edges: StarEdge[] = [];

    // Main path: each line draws from one star to the next as the singer moves on
    for (let i = 0; i < N - 1; i++) {
      edges.push({
        a: i,
        b: i + 1,
        kind: "chain",
        startTime: nodes[i].time,
        endTime: nodes[i + 1].time,
      });
    }

    // Cross-links: some new stars connect back to a nearby earlier star, giving
    // the constellation branches instead of a single path
    const rnd = mulberry32((hashString(id) ^ 0x9e3779b9) >>> 0);
    for (let j = 2; j < N; j++) {
      if (rnd() < 0.45) {
        let best = -1;
        let bestD = Infinity;
        for (let i = 0; i < j - 1; i++) {
          const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        }
        if (best !== -1 && bestD < 240) {
          edges.push({
            a: best,
            b: j,
            kind: "branch",
            startTime: nodes[j].time,
            endTime: nodes[j].time + BRANCH_DRAW_SECONDS,
          });
        }
      }
    }

    const centerY = nodes.reduce((sum, n) => sum + n.y, 0) / nodes.length;
    const lastChunkLine = chunk[chunk.length - 1].originalIndex;

    groups.push({
      id,
      words: nodes,
      edges,
      startTime: nodes[0].time,
      centerY,
    });
  };

  let current: LyricChunk[] = [];
  let currentWordCount = 0;

  lyrics.forEach((line, idx) => {
    const wordsInLine = line.text.split(/\s+/).filter(Boolean).length;
    current.push({ line, originalIndex: idx });
    currentWordCount += wordsInLine;

    if (currentWordCount >= 6 || wordsInLine >= 7 || idx === lyrics.length - 1) {
      commitGroup(current);
      current = [];
      currentWordCount = 0;
    }
  });

  if (current.length > 0) commitGroup(current);

  return groups;
}

// Which cluster and which word is active at time t
function locate(groups: ConstellationGroup[], t: number): ActivePosition {
  if (groups.length === 0) return { group: -1, word: -1 };

  let g = 0;
  for (let i = 1; i < groups.length; i++) {
    if (t >= groups[i].startTime) g = i;
    else break;
  }

  const words = groups[g].words;
  let w = -1;
  for (let i = 0; i < words.length; i++) {
    if (t >= words[i].time) w = i;
    else break;
  }

  return { group: g, word: w };
}

// ---------- component ----------

export function ConstellationLyrics({
  lyrics,
  currentTime,
  isZenMode = false,
  onToggleZen,
}: ConstellationLyricsProps) {
  const { duration } = usePlaybackTime();
  const { seek, isPlaying } = usePlayer();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    setIsMobile(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const constellationGroups = useMemo(() => buildConstellations(lyrics), [lyrics]);

  // Time used for drawing. Interpolated between prop updates while playing.
  const [now, setNow] = useState(currentTime);
  const clockRef = useRef({ base: currentTime, at: 0 });

  useEffect(() => {
    clockRef.current = { base: currentTime, at: performance.now() };
    setNow(currentTime);
  }, [currentTime]);

  useEffect(() => {
    if (!isPlaying) return;

    let frameId = 0;
    const tick = () => {
      const { base, at } = clockRef.current;
      const elapsed = Math.min((performance.now() - at) / 1000, 0.5);
      setNow(base + elapsed);
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [isPlaying]);

  const { group: gIdx, word: activeWordIndex } = useMemo(
    () => locate(constellationGroups, now),
    [constellationGroups, now]
  );

  const activeGroup = constellationGroups[gIdx];

  const handleWordClick = useCallback(
    (time: number) => {
      if (duration && duration > 0) {
        seek(time / duration);
      }
    },
    [duration, seek]
  );

  if (!lyrics || lyrics.length === 0 || !activeGroup) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 py-16">
        <span className="material-symbols-outlined text-4xl text-white/50 mb-2 animate-pulse">auto_awesome</span>
        <p className="text-sm font-medium">Constellation star chart mapping in progress...</p>
      </div>
    );
  }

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
        "relative flex items-center justify-center overflow-hidden select-none bg-[#040407] border-white/15",
        isZenMode
          ? "fixed inset-0 z-50 w-screen h-screen border-0"
          : "w-full h-[65vh] sm:h-[70vh] lg:h-[78vh] border-2",
        "shadow-[0_0_30px_rgba(255,255,255,0.08),inset_0_0_60px_rgba(255,255,255,0.05)]"
      )}
    >
      {onToggleZen && (
        <button
          onClick={onToggleZen}
          className="absolute top-4 left-4 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.1] text-white/70 hover:text-white border border-white/10 backdrop-blur-md transition-all text-xs font-semibold"
          title={isZenMode ? "Exit Fullscreen Immersion" : "Fullscreen Immersion"}
        >
          <span className="material-symbols-outlined text-sm">{isZenMode ? "close_fullscreen" : "fullscreen"}</span>
          <span className="hidden sm:inline text-[11px] font-bold">{isZenMode ? "Normal View" : "Zen Immersion"}</span>
        </button>
      )}

      <div className="relative z-10 w-full h-full p-4 sm:p-8">
        <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="w-full h-full" preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient id="starlight-active-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#e2e8f0" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.55" />
            </linearGradient>

            <linearGradient id="shooting-star-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#e2e8f0" stopOpacity="0" />
              <stop offset="55%" stopColor="#e2e8f0" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.95" />
            </linearGradient>

            <filter id="star-glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            <filter id="flare-intense" x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="6" result="blur1" />
              <feGaussianBlur stdDeviation="14" result="blur2" />
              <feMerge>
                <feMergeNode in="blur2" />
                <feMergeNode in="blur1" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            <filter id="word-glow" x="-30%" y="-50%" width="160%" height="200%">
              <feGaussianBlur stdDeviation="5" result="wblur" />
              <feMerge>
                <feMergeNode in="wblur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Shooting-star streak fired on each phrase transition */}
          <AnimatePresence>
            <motion.g
              key={`meteor-${activeGroup.id}`}
              initial={{ x: -220, y: 70 + (gIdx % 3) * 75, opacity: 0 }}
              animate={{
                x: [ -220, 420, 1080 ],
                y: [ 70 + (gIdx % 3) * 75, 165 + (gIdx % 3) * 75, 270 + (gIdx % 3) * 75 ],
                opacity: [ 0, 1, 0 ],
              }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none"
            >
              <g transform="rotate(10)">
                <line
                  x1={-160}
                  y1={0}
                  x2={0}
                  y2={0}
                  stroke="url(#shooting-star-grad)"
                  strokeWidth={2.4}
                  strokeLinecap="round"
                />
                <circle cx={0} cy={0} r={3.2} fill="#ffffff" />
                <circle cx={0} cy={0} r={9} fill="rgba(255, 255, 255, 0.28)" />
              </g>
            </motion.g>
          </AnimatePresence>

          <AnimatePresence mode="wait">
            <motion.g
              key={activeGroup.id}
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -18, scale: 1.03 }}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* Lines: each one draws from its start star toward its end star */}
              {activeGroup.edges.map((e) => {
                const n1 = activeGroup.words[e.a];
                const n2 = activeGroup.words[e.b];
                if (!n1 || !n2) return null;

                const p = progressBetween(now, e.startTime, e.endTime);
                if (p <= 0) return null;

                const len = Math.hypot(n2.x - n1.x, n2.y - n1.y);
                const drawing = p < 1;

                const stroke = drawing
                  ? "url(#starlight-active-grad)"
                  : e.kind === "chain"
                  ? "rgba(255, 255, 255, 0.45)"
                  : "rgba(255, 255, 255, 0.2)";

                return (
                  <line
                    key={`e-${e.a}-${e.b}`}
                    x1={n1.x}
                    y1={n1.y}
                    x2={n2.x}
                    y2={n2.y}
                    stroke={stroke}
                    strokeWidth={drawing ? 2.2 : e.kind === "chain" ? 1.6 : 1.1}
                    strokeDasharray={`${len} ${len}`}
                    strokeDashoffset={len * (1 - p)}
                  />
                );
              })}

              {/* Stars: only stars the singer has reached are shown */}
              {activeGroup.words.map((node, wIdx) => {
                if (wIdx > activeWordIndex) return null;

                const appear = progressBetween(now, node.time, node.time + STAR_APPEAR_SECONDS);
                const eased = 1 - Math.pow(1 - appear, 3);
                const isActive = wIdx === activeWordIndex;
                const labelY = node.y > activeGroup.centerY ? 46 : -34;

                const sparkleScale = (isActive ? 1.6 : 0.9) * eased;
                const sparkleFill = isActive ? "#ffffff" : "rgba(224, 231, 255, 0.85)";

                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    className="cursor-pointer"
                    onClick={() => handleWordClick(node.time)}
                  >
                    <circle r={36} fill="transparent" />

                    {isActive && appear > 0 && (
                      <g filter={!isMobile ? "url(#flare-intense)" : undefined} className="pointer-events-none animate-pulse" opacity={eased}>
                        <circle r={28} fill="rgba(255, 255, 255, 0.24)" />
                        <circle r={14} fill="rgba(255, 255, 255, 0.48)" />
                        <line x1={-38} y1={0} x2={38} y2={0} stroke="#ffffff" strokeWidth={1.8} opacity={0.9} />
                        <line x1={0} y1={-38} x2={0} y2={38} stroke="#ffffff" strokeWidth={1.8} opacity={0.9} />
                        <line x1={-20} y1={-20} x2={20} y2={20} stroke="#e2e8f0" strokeWidth={1.4} opacity={0.65} />
                        <line x1={20} y1={-20} x2={-20} y2={20} stroke="#e2e8f0" strokeWidth={1.4} opacity={0.65} />
                      </g>
                    )}

                    <path
                      d={STAR_PATH_4PT}
                      fill={sparkleFill}
                      filter={isActive && !isMobile ? "url(#star-glow)" : undefined}
                      style={{
                        transform: `scale(${sparkleScale})`,
                        transition: "transform 250ms ease, fill 250ms ease",
                      }}
                      className="pointer-events-none"
                    />

                    <text
                      x={0}
                      y={labelY}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontFamily="inherit"
                      fontWeight={isActive ? 800 : 600}
                      fontSize={isActive ? 34 : 17}
                      fill={isActive ? "#ffffff" : "rgba(226, 232, 240, 0.85)"}
                      opacity={appear}
                      filter={isActive && !isMobile ? "url(#word-glow)" : undefined}
                      className="pointer-events-none"
                      style={{ transition: "font-size 250ms ease" }}
                    >
                      {node.word}
                    </text>
                  </g>
                );
              })}
            </motion.g>
          </AnimatePresence>
        </svg>
      </div>
    </motion.div>
  );
}