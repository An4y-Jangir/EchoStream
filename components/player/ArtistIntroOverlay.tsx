"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePlayer } from "@/context/PlayerContext";
import {
  ArtistEasterEgg,
  matchArtistEasterEgg,
  recordEasterEggDiscovery,
  TOTAL_EASTER_EGGS,
} from "@/lib/artistEasterEggs";

export function ArtistIntroOverlay() {
  const { currentSong } = usePlayer();
  const [activeEgg, setActiveEgg] = useState<ArtistEasterEgg | null>(null);
  const [foundCount, setFoundCount] = useState(1);
  const lastSongIdRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!currentSong?.id || currentSong.id === lastSongIdRef.current) return;
    lastSongIdRef.current = currentSong.id;

    const egg = matchArtistEasterEgg(currentSong.artist);
    if (!egg) return;

    const count = recordEasterEggDiscovery(egg.id);
    setFoundCount(count);
    setActiveEgg(egg);

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setActiveEgg(null);
    }, 3100);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [currentSong?.id, currentSong?.artist]);

  const words = activeEgg ? activeEgg.tagline.split(" ") : [];

  return (
    <AnimatePresence>
      {activeEgg && (
        <motion.div
          key={`intro-${activeEgg.id}-${currentSong?.id}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: "none" }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => setActiveEgg(null)}
          className="fixed inset-0 z-[120] flex items-center justify-center overflow-hidden bg-black/70 backdrop-blur-md cursor-pointer select-none"
        >
          {/* Fluid Expanding Ripple Waves */}
          <motion.div
            initial={{ scale: 0.3, opacity: 0.7 }}
            animate={{ scale: 2.2, opacity: 0 }}
            transition={{ duration: 2.2, ease: [0.16, 1, 0.3, 1] }}
            className="absolute w-72 h-72 rounded-full pointer-events-none"
            style={{
              border: `2px solid ${activeEgg.accentColor}`,
              boxShadow: `0 0 60px ${activeEgg.accentColor}`,
            }}
          />
          <motion.div
            initial={{ scale: 0.2, opacity: 0.55 }}
            animate={{ scale: 1.75, opacity: 0 }}
            transition={{ duration: 1.8, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="absolute w-72 h-72 rounded-full pointer-events-none"
            style={{
              background: `radial-gradient(closest-side, ${activeEgg.accentColor}44, transparent 100%)`,
            }}
          />

          {/* Tame Impala Fluid Wave Ribbon */}
          {activeEgg.id === "tame-impala" && (
            <motion.svg
              viewBox="0 0 1200 220"
              className="absolute inset-x-0 w-full h-48 opacity-65 pointer-events-none"
              initial={{ opacity: 0, scaleX: 0.75 }}
              animate={{ opacity: [0, 0.75, 0.4], scaleX: [0.75, 1.05, 1.15] }}
              transition={{ duration: 2.8, ease: "easeOut" }}
            >
              {[-30, -15, 0, 15, 30].map((offset, idx) => (
                <motion.path
                  key={idx}
                  d={`M 0 ${110 + offset} Q 300 ${50 + offset * 1.4}, 600 ${110 + offset} T 1200 ${110 + offset}`}
                  fill="none"
                  stroke={idx % 2 === 0 ? "#e879f9" : "#ffffff"}
                  strokeOpacity={idx === 2 ? 0.85 : 0.4}
                  strokeWidth={idx === 2 ? 2.5 : 1.2}
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1.2, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                />
              ))}
            </motion.svg>
          )}

          {/* Center Kinetic Typography */}
          <motion.div
            initial={{ y: 24, scale: 0.92, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: -18, scale: 1.04, opacity: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 22 }}
            className="relative z-10 flex flex-col items-center text-center px-6 max-w-3xl"
          >
            <motion.span
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12 }}
              className="mb-4 px-3.5 py-1 rounded-full text-[10px] font-black uppercase tracking-[0.28em] border bg-black/60 text-white/90"
              style={{
                borderColor: `${activeEgg.accentColor}66`,
                boxShadow: `0 0 24px ${activeEgg.accentColor}40`,
              }}
            >
              ✦ {activeEgg.artistName} • {foundCount}/{TOTAL_EASTER_EGGS} Unlocked
            </motion.span>

            <h2 className="text-4xl sm:text-6xl md:text-7xl font-black tracking-tight text-white flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
              {words.map((word, idx) => (
                <motion.span
                  key={idx}
                  initial={{ opacity: 0, y: 28, filter: "blur(8px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{
                    duration: 0.55,
                    delay: 0.18 + idx * 0.11,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  style={
                    idx === words.length - 1
                      ? {
                          color: activeEgg.accentColor,
                          textShadow: `0 0 28px ${activeEgg.accentColor}88`,
                        }
                      : {
                          textShadow: "0 0 20px rgba(255,255,255,0.35)",
                        }
                  }
                >
                  {word}
                </motion.span>
              ))}
            </h2>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.65 }}
              transition={{ delay: 0.65 }}
              className="mt-4 text-xs sm:text-sm font-medium tracking-widest uppercase text-white/65"
            >
              {activeEgg.subtitle}
            </motion.p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
