"use client";

import React, { useRef } from "react";
import { cn } from "@/lib/utils";

interface GlowProgressBarProps {
  /** Normalized playback progress from 0 to 1 */
  progress: number;
  /** Seek callback receiving normalized 0..1 position */
  onSeek: (fraction: number) => void;
  /** Visual variant: 'default' for interactive scrubbers, 'mini' for slim top-edge indicator */
  variant?: "default" | "mini";
  className?: string;
}

export function GlowProgressBar({
  progress,
  onSeek,
  variant = "default",
  className,
}: GlowProgressBarProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const pct = clamped * 100;

  const seekFromClientX = (clientX: number) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const next = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onSeek(next);
  };

  if (variant === "mini") {
    return (
      <div className={cn("relative w-full h-[2.5px] bg-white/15 overflow-hidden pointer-events-none", className)}>
        <div
          className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-200 ease-out"
          style={{
            width: `${pct}%`,
            background:
              "linear-gradient(90deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.75) calc(100% - 24px), #ffffff 100%)",
            boxShadow: pct > 0.5 ? "0 0 8px rgba(255, 255, 255, 0.75)" : undefined,
          }}
        />
      </div>
    );
  }

  return (
    <div
      ref={trackRef}
      role="slider"
      aria-label="Playback progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      tabIndex={0}
      onPointerDown={(e) => {
        draggingRef.current = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* ignore synthetic pointer events */
        }
        seekFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        seekFromClientX(e.clientX);
      }}
      onPointerUp={(e) => {
        draggingRef.current = false;
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
      }}
      className={cn(
        "relative flex-1 h-6 flex items-center cursor-pointer group touch-none select-none",
        className
      )}
    >
      {/* Background Rail */}
      <div className="relative w-full h-1.5 group-hover:h-[7px] transition-all duration-150 rounded-full bg-white/15">
        {/* Seamless Comet Glow using closest-side so opacity is guaranteed 0 at every edge */}
        {pct > 0.3 && (
          <div
            className="absolute top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ left: `${pct}%` }}
          >
            {/* Long soft trailing wake extending backward along the bar */}
            <div
              className="absolute top-0 left-0 w-32 h-11 pointer-events-none"
              style={{
                transform: "translate(-82%, -50%)",
                background:
                  "radial-gradient(closest-side, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.16) 45%, rgba(255,255,255,0.03) 78%, transparent 100%)",
              }}
            />
            {/* Tighter bright core concentrated right behind the leading tip */}
            <div
              className="absolute top-0 left-0 w-16 h-5 pointer-events-none"
              style={{
                transform: "translate(-68%, -50%)",
                background:
                  "radial-gradient(closest-side, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0.28) 52%, transparent 100%)",
              }}
            />
          </div>
        )}

        {/* Solid Filled Pill Track (ramps smoothly from muted light grey to pure white at the tip) */}
        <div
          className="absolute inset-y-0 left-0 rounded-full pointer-events-none"
          style={{
            width: `${pct}%`,
            background:
              "linear-gradient(90deg, rgba(255,255,255,0.58) 0%, rgba(255,255,255,0.68) calc(100% - 56px), #ffffff 100%)",
          }}
        />
      </div>
    </div>
  );
}
