"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

interface PlayPauseButtonProps {
  isPlaying: boolean;
  onToggle: (e: React.MouseEvent<HTMLButtonElement>) => void;
  className?: string;
  iconClassName?: string;
  ariaLabel?: string;
}

export function PlayPauseButton({
  isPlaying,
  onToggle,
  className,
  iconClassName = "text-3xl",
  ariaLabel,
}: PlayPauseButtonProps) {
  const [burstKey, setBurstKey] = useState(0);
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    setBurstKey((k) => k + 1);
  }, [isPlaying]);

  return (
    <button
      onClick={onToggle}
      aria-label={ariaLabel || (isPlaying ? "Pause" : "Play")}
      className={cn(
        "relative rounded-full flex items-center justify-center bg-white text-black shadow-xl select-none",
        className
      )}
    >
      {/* Subtle ambient glow behind the button while playing */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-0 rounded-full pointer-events-none transition-opacity duration-500",
          isPlaying ? "opacity-60" : "opacity-0"
        )}
        style={{
          boxShadow: "0 0 20px 3px color-mix(in srgb, var(--theme-accent, #8b5cf6) 55%, transparent)",
        }}
      />

      {/* Expanding glow burst ring on play/pause toggle */}
      <AnimatePresence>
        {burstKey > 0 && (
          <motion.span
            key={burstKey}
            aria-hidden="true"
            initial={{ scale: 0.9, opacity: 0.85 }}
            animate={{ scale: 1.95, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 rounded-full pointer-events-none"
            style={{
              border: "2px solid var(--theme-accent, #8b5cf6)",
              boxShadow: "0 0 16px var(--theme-accent, #8b5cf6)",
            }}
          />
        )}
      </AnimatePresence>

      {/* Morphed Play / Pause icon */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={isPlaying ? "pause" : "play"}
          initial={{ scale: 0.55, rotate: isPlaying ? -45 : 45, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          exit={{ scale: 0.55, rotate: isPlaying ? 45 : -45, opacity: 0 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          className={cn("material-symbols-outlined fill-[1] relative z-10", iconClassName)}
        >
          {isPlaying ? "pause" : "play_arrow"}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
