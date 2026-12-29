"use client";

import React, { useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArtistEasterEgg } from "@/lib/artistEasterEggs";

interface ArtistEasterEggLayerProps {
  egg: ArtistEasterEgg | null;
  isPlaying: boolean;
}

// Deterministic wave paths for Tame Impala Currents-style interference lines
function buildCurrentsLines(count: number) {
  const lines: string[] = [];
  for (let i = 0; i < count; i++) {
    const y = 60 + i * 28;
    const distFromCenter = Math.abs(y - 300);
    const bend = Math.max(0, 1 - distFromCenter / 230) * 68;
    const dir = y < 300 ? -1 : 1;
    // Smooth cubic curve bending around the central chrome sphere
    const d = `M 0 ${y} C 320 ${y}, 410 ${y + dir * bend}, 500 ${y + dir * bend} C 590 ${y + dir * bend}, 680 ${y}, 1000 ${y}`;
    lines.push(d);
  }
  return lines;
}

export function ArtistEasterEggLayer({ egg, isPlaying }: ArtistEasterEggLayerProps) {
  const currentsLines = useMemo(() => buildCurrentsLines(18), []);

  const rainDrops = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        left: `${(i * 4.3 + (i % 3) * 1.7) % 98}%`,
        delay: `${(i % 7) * 0.35}s`,
        duration: `${1.8 + (i % 5) * 0.35}s`,
        height: 45 + (i % 4) * 28,
        isCrimson: i % 3 !== 0,
      })),
    []
  );

  return (
    <AnimatePresence>
      {egg && (
        <motion.div
          key={egg.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          aria-hidden="true"
          className="fixed inset-0 z-[2] pointer-events-none overflow-hidden"
          style={{ contain: "strict" }}
        >
          {/* 1. TAME IMPALA: Currents Psychedelic Wave Interference + Chrome Sphere */}
          {egg.id === "tame-impala" && (
            <div className="relative w-full h-full flex items-center justify-center">
              <motion.svg
                viewBox="0 0 1000 600"
                preserveAspectRatio="xMidYMid slice"
                className="w-full h-full opacity-55"
                animate={isPlaying ? { scale: [1, 1.03, 1] } : { scale: 1 }}
                transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              >
                <defs>
                  <linearGradient id="currents-wave-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#a855f7" stopOpacity="0.15" />
                    <stop offset="35%" stopColor="#e879f9" stopOpacity="0.65" />
                    <stop offset="50%" stopColor="#ffffff" stopOpacity="0.9" />
                    <stop offset="65%" stopColor="#f472b6" stopOpacity="0.65" />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity="0.15" />
                  </linearGradient>
                  <radialGradient id="currents-sphere" cx="38%" cy="32%" r="65%">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
                    <stop offset="35%" stopColor="#e2e8f0" stopOpacity="0.65" />
                    <stop offset="70%" stopColor="#a855f7" stopOpacity="0.4" />
                    <stop offset="100%" stopColor="#050507" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {currentsLines.map((d, idx) => (
                  <path
                    key={idx}
                    d={d}
                    fill="none"
                    stroke="url(#currents-wave-grad)"
                    strokeWidth={idx % 3 === 0 ? 2 : 1.1}
                    strokeDasharray="14 6"
                  >
                    {isPlaying && (
                      <animate
                        attributeName="stroke-dashoffset"
                        from="0"
                        to={idx % 2 === 0 ? "-40" : "40"}
                        dur={`${2.6 + (idx % 4) * 0.4}s`}
                        repeatCount="indefinite"
                      />
                    )}
                  </path>
                ))}

                {/* Central Chrome Sphere */}
                <circle cx="500" cy="300" r="82" fill="url(#currents-sphere)" opacity="0.55" />
              </motion.svg>
            </div>
          )}

          {/* 2. DAFT PUNK: Discovery / Tron Perspective Horizon Grid */}
          {egg.id === "daft-punk" && (
            <div className="relative w-full h-full">
              <div
                className="absolute inset-x-0 bottom-0 h-[55vh] opacity-40"
                style={{
                  perspective: "420px",
                  maskImage: "linear-gradient(to top, black 25%, transparent 100%)",
                  WebkitMaskImage: "linear-gradient(to top, black 25%, transparent 100%)",
                }}
              >
                <motion.div
                  animate={isPlaying ? { backgroundPositionY: ["0px", "48px"] } : {}}
                  transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}
                  className="w-full h-full origin-bottom"
                  style={{
                    transform: "rotateX(62deg) scale(1.6)",
                    backgroundImage:
                      "linear-gradient(to right, rgba(251, 191, 36, 0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(34, 211, 238, 0.35) 1px, transparent 1px)",
                    backgroundSize: "48px 48px",
                  }}
                />
              </div>
              {/* Horizon laser line */}
              <div
                className="absolute inset-x-0 bottom-[52vh] h-[2px] opacity-45"
                style={{
                  background: "linear-gradient(90deg, transparent, #22d3ee, #fbbf24, #22d3ee, transparent)",
                  boxShadow: "0 0 18px rgba(251, 191, 36, 0.55)",
                }}
              />
            </div>
          )}

          {/* 3. THE WEEKND: After Hours Neon Crimson & Gold Rain */}
          {egg.id === "the-weeknd" && (
            <div className="relative w-full h-full">
              <style>{`
                @keyframes echo-neon-rain {
                  0% { transform: translateY(-120px); opacity: 0; }
                  15% { opacity: 0.75; }
                  85% { opacity: 0.75; }
                  100% { transform: translateY(105vh); opacity: 0; }
                }
              `}</style>
              {rainDrops.map((drop, idx) => (
                <span
                  key={idx}
                  className="absolute top-0 w-[1.5px] rounded-full"
                  style={{
                    left: drop.left,
                    height: `${drop.height}px`,
                    background: drop.isCrimson
                      ? "linear-gradient(to bottom, transparent, #ff2a3c)"
                      : "linear-gradient(to bottom, transparent, #fbbf24)",
                    boxShadow: drop.isCrimson
                      ? "0 0 10px rgba(255, 42, 60, 0.65)"
                      : "0 0 8px rgba(251, 191, 36, 0.5)",
                    animation: `echo-neon-rain ${drop.duration} linear ${drop.delay} infinite`,
                    animationPlayState: isPlaying ? "running" : "paused",
                  }}
                />
              ))}
            </div>
          )}

          {/* 4. PINK FLOYD: Dark Side Refracting Prism Beam */}
          {egg.id === "pink-floyd" && (
            <svg viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice" className="w-full h-full opacity-50">
              {/* Incoming white beam */}
              <line
                x1="0"
                y1="360"
                x2="455"
                y2="290"
                stroke="#ffffff"
                strokeWidth="4"
                strokeOpacity="0.85"
              />
              {/* Central faint prism triangle */}
              <polygon
                points="500,190 390,390 610,390"
                fill="rgba(255,255,255,0.03)"
                stroke="rgba(255,255,255,0.45)"
                strokeWidth="2"
              />
              {/* Outgoing 6-band refracted spectrum */}
              {[
                { color: "#ef4444", y2: 245 },
                { color: "#f97316", y2: 270 },
                { color: "#eab308", y2: 295 },
                { color: "#22c55e", y2: 320 },
                { color: "#3b82f6", y2: 345 },
                { color: "#a855f7", y2: 370 },
              ].map((band, i) => (
                <line
                  key={i}
                  x1="548"
                  y1={285 + i * 5}
                  x2="1000"
                  y2={band.y2}
                  stroke={band.color}
                  strokeWidth="6"
                  strokeOpacity="0.75"
                />
              ))}
            </svg>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
