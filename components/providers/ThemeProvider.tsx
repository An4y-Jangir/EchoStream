"use client";

import { useEffect, useRef } from "react";
import { usePlayer } from "@/context/PlayerContext";
import { FastAverageColor } from "fast-average-color";

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h *= 60;
  }
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1/6) return p + (q - p) * 6 * t;
    if (t < 1/2) return q;
    if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  h /= 360;
  return [
    Math.round(hue2rgb(p, q, h + 1/3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1/3) * 255)
  ];
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { currentSong } = usePlayer();
  const facRef = useRef<FastAverageColor | null>(null);

  useEffect(() => {
    if (!facRef.current) {
      facRef.current = new FastAverageColor();
    }
  }, []);

  useEffect(() => {
    const hexToRgb = (hex: string) => {
      const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
      return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
      } : { r: 228, g: 228, b: 231 };
    };

    const applyTheme = async () => {
      const isDynamic = localStorage.getItem("echo-dynamic-theme") !== "false";
      const staticAccent = localStorage.getItem("echo-static-accent") || "#e4e4e7";

      if (!isDynamic) {
        const { r, g, b } = hexToRgb(staticAccent);
        const [h, s, l] = rgbToHsl(r, g, b);
        const [r2, g2, b2] = hslToRgb((h + 45) % 360, Math.min(s * 1.1, 0.9), Math.max(l, 0.45));
        const [r3, g3, b3] = hslToRgb((h + 160) % 360, Math.min(s * 1.1, 0.9), Math.max(l, 0.45));

        document.documentElement.style.setProperty("--theme-accent", `rgb(${r}, ${g}, ${b})`);
        document.documentElement.style.setProperty("--theme-accent-rgb", `${r}, ${g}, ${b}`);
        document.documentElement.style.setProperty("--theme-accent-2-rgb", `${r2}, ${g2}, ${b2}`);
        document.documentElement.style.setProperty("--theme-glow-1", `rgba(${r}, ${g}, ${b}, 0.75)`);
        document.documentElement.style.setProperty("--theme-glow-2", `rgba(${r2}, ${g2}, ${b2}, 0.65)`);
        document.documentElement.style.setProperty("--theme-glow-3", `rgba(${r3}, ${g3}, ${b3}, 0.55)`);
        document.documentElement.style.setProperty("--theme-bg-glow1", `rgba(${r}, ${g}, ${b}, 0.25)`);
        document.documentElement.style.setProperty("--theme-bg-glow2", `rgba(${r2}, ${g2}, ${b2}, 0.2)`);
        return;
      }

      if (!currentSong?.albumArt) {
        document.documentElement.style.setProperty("--theme-accent", "rgb(228, 228, 231)");
        document.documentElement.style.setProperty("--theme-accent-rgb", "228, 228, 231");
        document.documentElement.style.setProperty("--theme-accent-2-rgb", "148, 163, 184");
        document.documentElement.style.setProperty("--theme-glow-1", "rgba(37, 99, 235, 0.48)");
        document.documentElement.style.setProperty("--theme-glow-2", "rgba(14, 165, 233, 0.36)");
        document.documentElement.style.setProperty("--theme-glow-3", "rgba(30, 58, 138, 0.42)");
        document.documentElement.style.setProperty("--theme-bg-glow1", "rgba(37, 99, 235, 0.28)");
        document.documentElement.style.setProperty("--theme-bg-glow2", "rgba(14, 165, 233, 0.22)");
        return;
      }

      try {
        if (!facRef.current) return;

        const img = new Image();
        img.crossOrigin = "Anonymous";
        // Proxy external HTTP(S) artwork so CORS never blocks FastAverageColor
        img.src = currentSong.albumArt.startsWith("http")
          ? `/api/proxy-image?url=${encodeURIComponent(currentSong.albumArt)}`
          : currentSong.albumArt;

        const color = await facRef.current.getColorAsync(img);
        const [rawR, rawG, rawB] = color.value;

        // Apple Music-style color grading: rich saturation, controlled mid-dark luminance
        // so orbs glow deeply without washing out white typography
        const [h, rawS, rawL] = rgbToHsl(rawR, rawG, rawB);
        const s1 = rawS < 0.12 ? 0.25 : Math.min(Math.max(rawS * 1.25, 0.58), 0.92);
        const l1 = Math.min(Math.max(rawL, 0.34), 0.52);
        const [r, g, b] = hslToRgb(h, s1, l1);
        const [r2, g2, b2] = hslToRgb((h + 38) % 360, Math.min(s1 * 1.05, 0.94), Math.min(Math.max(l1 - 0.04, 0.3), 0.48));
        const [r3, g3, b3] = hslToRgb((h + 145) % 360, Math.min(s1 * 0.95, 0.88), Math.min(Math.max(l1 - 0.06, 0.28), 0.46));

        const rgb = `rgb(${r}, ${g}, ${b})`;
        const glow1 = `rgba(${r}, ${g}, ${b}, 0.72)`;
        const glow2 = `rgba(${r2}, ${g2}, ${b2}, 0.62)`;
        const glow3 = `rgba(${r3}, ${g3}, ${b3}, 0.52)`;

        document.documentElement.style.setProperty("--theme-accent", rgb);
        document.documentElement.style.setProperty("--theme-accent-rgb", `${r}, ${g}, ${b}`);
        document.documentElement.style.setProperty("--theme-accent-2-rgb", `${r2}, ${g2}, ${b2}`);
        document.documentElement.style.setProperty("--theme-glow-1", glow1);
        document.documentElement.style.setProperty("--theme-glow-2", glow2);
        document.documentElement.style.setProperty("--theme-glow-3", glow3);
        document.documentElement.style.setProperty("--theme-bg-glow1", glow1);
        document.documentElement.style.setProperty("--theme-bg-glow2", glow2);
      } catch (e) {
        console.warn("Failed to extract color, falling back to default.", e);
        document.documentElement.style.setProperty("--theme-accent", "rgb(228, 228, 231)");
        document.documentElement.style.setProperty("--theme-accent-rgb", "228, 228, 231");
        document.documentElement.style.setProperty("--theme-accent-2-rgb", "148, 163, 184");
        document.documentElement.style.setProperty("--theme-glow-1", "rgba(37, 99, 235, 0.48)");
        document.documentElement.style.setProperty("--theme-glow-2", "rgba(14, 165, 233, 0.36)");
        document.documentElement.style.setProperty("--theme-glow-3", "rgba(30, 58, 138, 0.42)");
        document.documentElement.style.setProperty("--theme-bg-glow1", "rgba(37, 99, 235, 0.28)");
        document.documentElement.style.setProperty("--theme-bg-glow2", "rgba(14, 165, 233, 0.22)");
      }
    };

    window.addEventListener("theme-change", applyTheme);
    applyTheme();

    return () => {
      window.removeEventListener("theme-change", applyTheme);
    };
  }, [currentSong?.albumArt]);

  return <>{children}</>;
}
