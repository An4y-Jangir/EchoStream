"use client";

import React, { useRef } from "react";

interface GlowWrapperProps {
  children: React.ReactNode;
  className?: string;
  glowSize?: number;
  glowOpacity?: number;
}

export const GlowWrapper: React.FC<GlowWrapperProps> = ({
  children,
  className = "",
  glowSize = 400,
  glowOpacity = 0.2,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);

  const handleMouseEnter = () => {
    if (containerRef.current) {
      rectRef.current = containerRef.current.getBoundingClientRect();
    }
    if (glowRef.current) glowRef.current.style.opacity = "1";
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!glowRef.current) return;
    const rect = rectRef.current || containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    glowRef.current.style.transform = `translate3d(${x - glowSize / 2}px, ${y - glowSize / 2}px, 0)`;
  };

  const handleMouseLeave = () => {
    rectRef.current = null;
    if (glowRef.current) glowRef.current.style.opacity = "0";
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`relative overflow-hidden transition-transform duration-300 ease-out hover:-translate-y-1 ${className}`}
    >
      <div
        ref={glowRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 z-50 opacity-0 transition-opacity duration-300 will-change-transform"
        style={{
          width: glowSize,
          height: glowSize,
          background: `radial-gradient(closest-side, rgba(255, 255, 255, ${glowOpacity}), transparent 80%)`,
        }}
      />
      {children}
    </div>
  );
};
