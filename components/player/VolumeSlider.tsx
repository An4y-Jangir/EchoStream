"use client";

import { cn } from "@/lib/utils";
import { WakeSlider } from "./WakeSlider";

interface VolumeSliderProps {
  volume: number;
  setVolume: (v: number) => void;
  className?: string;
}

export function VolumeSlider({ volume, setVolume, className }: VolumeSliderProps) {
  const icon = volume === 0 ? "volume_off" : volume < 0.5 ? "volume_down" : "volume_up";
  const pct = Math.round(volume * 100);

  return (
    <div className={cn("flex items-center gap-2 group/vol", className)}>
      {/* Mute toggle icon */}
      <button
        onClick={() => setVolume(volume === 0 ? 0.8 : 0)}
        className="text-slate-400 hover:text-white transition-colors flex-shrink-0"
        title={volume === 0 ? "Unmute" : "Mute"}
      >
        <span className="material-symbols-outlined text-xl">{icon}</span>
      </button>

      <WakeSlider
        bars={16}
        wake={60}
        value={pct}
        onChange={(v) => setVolume(v / 100)}
        ariaLabel="Volume"
      />
    </div>
  );
}
