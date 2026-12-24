"use client";

import React, { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

interface TruncatedTitleProps {
  text: string;
  className?: string;
}

export function TruncatedTitle({ text, className }: TruncatedTitleProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

  const handleMouseEnter = () => {
    const el = ref.current;
    if (!el) return;
    if (el.scrollWidth > el.clientWidth + 1) {
      const rect = el.getBoundingClientRect();
      const clampedX = Math.max(16, Math.min(window.innerWidth - 280, rect.left));
      setTooltipPos({ x: clampedX, y: rect.top - 8 });
    }
  };

  const handleMouseLeave = () => {
    setTooltipPos(null);
  };

  return (
    <>
      <h3
        ref={ref}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={cn("truncate", className)}
      >
        {text}
      </h3>
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {tooltipPos && (
              <motion.div
                initial={{ opacity: 0, y: 4, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.96 }}
                transition={{ duration: 0.14, ease: "easeOut" }}
                style={{
                  position: "fixed",
                  left: tooltipPos.x,
                  top: tooltipPos.y,
                  transform: "translateY(-100%)",
                }}
                className="z-[9999] pointer-events-none max-w-xs px-3 py-1.5 rounded-xl bg-black/90 backdrop-blur-xl border border-white/15 text-white text-xs font-semibold shadow-[0_10px_30px_rgba(0,0,0,0.7)]"
              >
                {text}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
