export type EasterEggId = "tame-impala" | "daft-punk" | "the-weeknd" | "pink-floyd";

export interface ArtistEasterEgg {
  id: EasterEggId;
  artistName: string;
  label: string;
  subtitle: string;
  tagline: string;
  accentColor: string;
}

export const ARTIST_EASTER_EGGS: ArtistEasterEgg[] = [
  {
    id: "tame-impala",
    artistName: "Tame Impala",
    label: "CURRENTS // WAVE INTERFERENCE",
    subtitle: "Kevin Parker • Solo Studio",
    tagline: "It's just one guy.",
    accentColor: "#e879f9",
  },
  {
    id: "daft-punk",
    artistName: "Daft Punk",
    label: "DISCOVERY // CYBER GRID",
    subtitle: "1997–2021 Transmission",
    tagline: "Human After All.",
    accentColor: "#fbbf24",
  },
  {
    id: "the-weeknd",
    artistName: "The Weeknd",
    label: "AFTER HOURS // NEON RAIN",
    subtitle: "Midnight Velvet Frequency",
    tagline: "Blinded by the lights.",
    accentColor: "#ff2a3c",
  },
  {
    id: "pink-floyd",
    artistName: "Pink Floyd",
    label: "DARK SIDE // PRISM SPECTRUM",
    subtitle: "Refracted Light Beam",
    tagline: "See you on the dark side.",
    accentColor: "#38bdf8",
  },
];

export const TOTAL_EASTER_EGGS = ARTIST_EASTER_EGGS.length;

const STORAGE_KEY = "echo-discovered-easter-eggs";

export function matchArtistEasterEgg(artist?: string): ArtistEasterEgg | null {
  if (!artist) return null;
  const lower = artist.toLowerCase();
  if (lower.includes("tame impala") || lower.includes("kevin parker")) {
    return ARTIST_EASTER_EGGS[0];
  }
  if (lower.includes("daft punk")) {
    return ARTIST_EASTER_EGGS[1];
  }
  if (lower.includes("the weeknd") || lower.includes("abel tesfaye")) {
    return ARTIST_EASTER_EGGS[2];
  }
  if (lower.includes("pink floyd")) {
    return ARTIST_EASTER_EGGS[3];
  }
  return null;
}

export function recordEasterEggDiscovery(id: EasterEggId): number {
  if (typeof window === "undefined") return 1;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const list: EasterEggId[] = raw ? JSON.parse(raw) : [];
    if (!list.includes(id)) {
      list.push(id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    }
    return list.length;
  } catch {
    return 1;
  }
}
