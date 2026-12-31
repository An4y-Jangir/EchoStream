"use client";

import React, { useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface GlowProgressBarProps {
  /** Normalized playback progress from 0 to 1 */
  progress: number;
  /** Seek callback receiving normalized 0..1 position */
  onSeek: (fraction: number) => void;
  /** Visual variant: 'default' for interactive scrubbers, 'mini' for slim top-edge indicator */
  variant?: "default" | "mini";
  /** Drives wave motion, breathing pulse, and play/pause light intensity */
  isPlaying?: boolean;
  /** Optional RGB triplet for album-art tinting, e.g. "180, 140, 255" (defaults to crisp white) */
  accentColor?: string;
  /** Toggle fluid SVG wave inside the filled pill */
  showWave?: boolean;
  className?: string;
}

export function GlowProgressBar({
  progress,
  onSeek,
  variant = "default",
  isPlaying = true,
  accentColor = "255, 255, 255",
  showWave = true,
  className,
}: GlowProgressBarProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const pct = clamped * 100;

  // Smooth ignition ramp: 0 at 0:00, eases cleanly to 1 by ~6% progress
  const ignition = Math.max(0, Math.min(1, (pct - 0.15) / 5.85));
  // Pause atmosphere: dims light when paused, brightens slightly while scrubbing
  const playMultiplier = isDragging ? 1.15 : isPlaying ? 1 : 0.42;
  const glowOpacity = Math.min(1, ignition * playMultiplier);
  // Wake scales up as the bar grows so it never looks oversized near 0:05
  const wakeScaleX = 0.35 + ignition * 0.65;

  // Smooth linear glide during playback; instant 1:1 response when dragging or resetting to 0
  const smoothTransition = !isDragging && pct > 0.05;

  // Dynamic album-art RGB tokens (set by ThemeProvider) with accentColor fallback
  const primaryRgb = `var(--theme-accent-rgb, ${accentColor})`;
  const secondaryRgb = `var(--theme-accent-2-rgb, ${accentColor})`;

  const seekFromClientX = (clientX: number) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const next = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onSeek(next);
  };

  if (variant === "mini") {
    return (
      <div
        className={cn(
          "relative w-full h-[2.5px] bg-white/15 overflow-hidden pointer-events-none",
          className
        )}
      >
        <div
          className={cn(
            "absolute inset-y-0 left-0 rounded-full",
            smoothTransition && "transition-[width] duration-200 ease-linear"
          )}
          style={{
            width: `${pct}%`,
            background: `linear-gradient(90deg, rgba(${secondaryRgb},0.55) 0%, rgba(${primaryRgb},0.85) calc(100% - 24px), #ffffff 100%)`,
            boxShadow:
              glowOpacity > 0.05
                ? `0 0 8px rgba(${primaryRgb}, ${(0.75 * glowOpacity).toFixed(2)})`
                : undefined,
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
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowUp") {
          e.preventDefault();
          onSeek(Math.min(1, clamped + 0.02));
        } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
          e.preventDefault();
          onSeek(Math.max(0, clamped - 0.02));
        }
      }}
      onPointerDown={(e) => {
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* ignore synthetic pointer events */
        }
        seekFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (!isDragging) return;
        seekFromClientX(e.clientX);
      }}
      onPointerUp={(e) => {
        setIsDragging(false);
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      }}
      onPointerCancel={() => {
        setIsDragging(false);
      }}
      className={cn(
        "relative flex-1 h-6 flex items-center cursor-pointer group touch-none select-none focus:outline-none",
        className
      )}
    >
      {/* Scoped keyframes so no Tailwind/CSS config edits are needed */}
      <style>{`
        @keyframes echo-wave-flow {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        @keyframes echo-glow-breathe {
          0%, 100% { opacity: 0.85; transform: scale(0.96); }
          50% { opacity: 1; transform: scale(1.06); }
        }
      `}</style>

      {/* Background Rail */}
      <div
        className={cn(
          "relative w-full rounded-full bg-white/15 transition-[height] duration-150",
          isDragging ? "h-2" : "h-1.5 group-hover:h-2"
        )}
      >
        {/* Comet Glow Layer: vertically unclipped, smoothly masked at left: 0 so it never bleeds onto 0:00 */}
        <div
          className="absolute -top-7 -bottom-7 left-0 -right-7 pointer-events-none"
          style={{
            maskImage: "linear-gradient(90deg, transparent 0px, black 18px, black 100%)",
            WebkitMaskImage: "linear-gradient(90deg, transparent 0px, black 18px, black 100%)",
            opacity: glowOpacity,
            transition: "opacity 280ms ease-out",
          }}
        >
          <div
            className={cn(
              "absolute top-1/2 -translate-y-1/2 pointer-events-none",
              smoothTransition && "transition-[left] duration-200 ease-linear"
            )}
            style={{ left: `calc(${pct}% - ${pct * 0.28}px)` }}
          >
            {/* Breathing wrapper */}
            <div
              style={{
                animation:
                  isPlaying && !isDragging && glowOpacity > 0.1
                    ? "echo-glow-breathe 2.6s ease-in-out infinite"
                    : "none",
              }}
            >
              {/* Soft trailing wake (scales up smoothly as track progresses) */}
              <div
                className="absolute top-0 left-0 w-32 h-11 pointer-events-none"
                style={{
                  transform: `translate(-82%, -50%) scaleX(${wakeScaleX.toFixed(3)})`,
                  transformOrigin: "82% 50%",
                  background: `radial-gradient(closest-side, rgba(${primaryRgb},0.48) 0%, rgba(${secondaryRgb},0.22) 45%, rgba(${secondaryRgb},0.04) 78%, transparent 100%)`,
                }}
              />
              {/* Tight luminous core right behind the leading tip */}
              <div
                className="absolute top-0 left-0 w-16 h-5 pointer-events-none"
                style={{
                  transform: `translate(-68%, -50%) scaleX(${wakeScaleX.toFixed(3)})`,
                  transformOrigin: "68% 50%",
                  background: `radial-gradient(closest-side, rgba(255,255,255,0.85) 0%, rgba(${primaryRgb},0.38) 52%, transparent 100%)`,
                }}
              />
            </div>
          </div>
        </div>

        {/* Filled Pill Track with Fluid SVG Wave */}
        <div
          className={cn(
            "absolute inset-y-0 left-0 rounded-full overflow-hidden pointer-events-none",
            smoothTransition && "transition-[width] duration-200 ease-linear"
          )}
          style={{
            width: `${pct}%`,
            background: `linear-gradient(90deg, rgba(${secondaryRgb},0.52) 0%, rgba(${primaryRgb},0.82) calc(100% - 48px), #ffffff 100%)`,
            boxShadow:
              glowOpacity > 0.08
                ? `0 0 12px rgba(${primaryRgb}, ${(0.35 * glowOpacity).toFixed(2)})`
                : undefined,
          }}
        >
          {/* Fluid SVG Wave inside the pill */}
          {showWave && pct > 0.5 && (
            <div
              className="absolute inset-0 transition-opacity duration-300"
              style={{ opacity: isPlaying ? 0.55 : 0.12 }}
            >
              <svg
                viewBox="0 0 200 12"
                preserveAspectRatio="none"
                className="w-[200%] h-full"
                style={{
                  animation: isPlaying ? "echo-wave-flow 1.8s linear infinite" : "none",
                }}
              >
                <path
                  d="M 0 6 Q 25 1, 50 6 T 100 6 T 150 6 T 200 6 L 200 12 L 0 12 Z"
                  fill="rgba(255, 255, 255, 0.55)"
                />
              </svg>
            </div>
          )}
        </div>

        {/* Subtle Filament Scrubber Tip (visible on hover/drag, softly lit when active) */}
        {pct > 0.2 && (
          <div
            className={cn(
              "absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full bg-white pointer-events-none transition-[transform,opacity] duration-150",
              smoothTransition && "transition-[left,transform,opacity] duration-200 ease-linear",
              isDragging
                ? "w-3 h-3 opacity-100 scale-110"
                : "w-2.5 h-2.5 opacity-0 group-hover:opacity-100"
            )}
            style={{
              left: `${pct}%`,
              boxShadow: `0 0 12px rgba(${primaryRgb}, 0.95), 0 0 4px #ffffff`,
            }}
          />
        )}
      </div>
    </div>
  );
}
