"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface MosaicTile {
  id: number;
  delay: number;
  isEdgeTint: boolean;
}

export function MosaicSplash() {
  const [phase, setPhase] = useState<"hold" | "dissolve" | "done">("hold");
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    setIsMobile(mq.matches);

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      const t = setTimeout(() => setPhase("done"), 250);
      return () => clearTimeout(t);
    }

    const holdTimer = setTimeout(() => setPhase("dissolve"), 550);
    const doneTimer = setTimeout(() => setPhase("done"), 1550);

    return () => {
      clearTimeout(holdTimer);
      clearTimeout(doneTimer);
    };
  }, []);

  const cols = isMobile ? 5 : 8;
  const rows = isMobile ? 7 : 5;

  const tiles = useMemo<MosaicTile[]>(() => {
    const cx = (cols - 1) / 2;
    const cy = (rows - 1) / 2;
    const maxDist = Math.hypot(cx, cy) || 1;
    const list: MosaicTile[] = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const dist = Math.hypot(c - cx, r - cy) / maxDist;
        // Deterministic pseudo-jitter so the mosaic feels organic without Math.random hydration drift
        const jitter = ((r * 7 + c * 13) % 5) * 0.025;
        list.push({
          id: r * cols + c,
          delay: dist * 0.42 + jitter,
          isEdgeTint: (r + c) % 3 === 0,
        });
      }
    }
    return list;
  }, [cols, rows]);

  if (phase === "done") return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[200] overflow-hidden select-none ${
        phase === "dissolve" ? "pointer-events-none" : "pointer-events-auto"
      }`}
    >
      {/* Mosaic Tile Grid */}
      <div
        className="w-full h-full grid"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
          perspective: "1000px",
        }}
      >
        {tiles.map((tile) => (
          <motion.div
            key={tile.id}
            initial={{ opacity: 1, scale: 1 }}
            animate={
              phase === "dissolve"
                ? {
                    opacity: 0,
                    scale: 0.72,
                    rotateX: 18,
                    borderRadius: "14px",
                  }
                : { opacity: 1, scale: 1 }
            }
            transition={{
              duration: 0.55,
              delay: phase === "dissolve" ? tile.delay : 0,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="w-full h-full border-[0.5px] border-white/[0.04] will-change-transform"
            style={{
              backgroundColor: tile.isEdgeTint ? "#09090d" : "#050507",
            }}
          />
        ))}
      </div>

      {/* Center Brand Emblem */}
      <AnimatePresence>
        {phase === "hold" && (
          <motion.div
            key="mosaic-brand"
            initial={{ opacity: 0, scale: 0.9, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 1.08, filter: "blur(6px)" }}
            transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"
          >
            {/* Soft radial halo behind logo */}
            <div
              className="absolute w-72 h-72 rounded-full opacity-55"
              style={{
                background:
                  "radial-gradient(closest-side, rgba(99, 102, 241, 0.35), rgba(168, 85, 247, 0.14) 55%, transparent 100%)",
              }}
            />

            {/* Equalizer bars */}
            <div className="relative z-10 flex items-end gap-1.5 h-8 mb-3">
              {[18, 28, 22, 32, 20].map((h, i) => (
                <motion.span
                  key={i}
                  initial={{ scaleY: 0.25 }}
                  animate={{ scaleY: [0.35, 1, 0.5, 0.9] }}
                  transition={{
                    duration: 0.65,
                    delay: i * 0.06,
                    ease: "easeInOut",
                  }}
                  className="w-1.5 rounded-full origin-bottom"
                  style={{
                    height: `${h}px`,
                    background:
                      i % 2 === 0
                        ? "#ffffff"
                        : "linear-gradient(to top, #6366f1, #a855f7, #ec4899)",
                  }}
                />
              ))}
            </div>

            {/* EchoStream Wordmark */}
            <h1 className="relative z-10 text-3xl sm:text-4xl font-bold tracking-tight text-white font-space-grotesk">
              Echo
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-500 to-pink-500 font-stomic">
                Stream
              </span>
            </h1>
            <p className="relative z-10 text-[9px] text-slate-400 font-extrabold tracking-[0.38em] uppercase mt-1.5">
              Entering Studio
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
