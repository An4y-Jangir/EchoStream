export const NEUTRAL_COVER_PLACEHOLDER = "/neutral-cover.svg";

const clientCoverCache = new Map<string, string | null>();

/**
 * Converts embedded ID3/metadata picture bytes into a fast Blob object URL.
 */
export function extractEmbeddedCover(picture: { data?: number[] | Uint8Array; format?: string } | undefined): string | null {
  if (!picture?.data || picture.data.length === 0) return null;
  try {
    const bytes = new Uint8Array(picture.data);
    const blob = new Blob([bytes.buffer], { type: picture.format || "image/jpeg" });
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

/**
 * Queries the free cover-art endpoint (iTunes + MusicBrainz / Cover Art Archive).
 * Returns null if no real artwork exists so callers can keep the neutral placeholder.
 */
export async function fetchCoverArtFromApi(meta: {
  title?: string;
  artist?: string;
  album?: string;
}): Promise<string | null> {
  const title = (meta.title || "").trim();
  const artist = (meta.artist || "").trim();
  const album = (meta.album || "").trim();
  if (!title && !album) return null;

  const key = `${title.toLowerCase()}|${artist.toLowerCase()}|${album.toLowerCase()}`;
  if (clientCoverCache.has(key)) {
    return clientCoverCache.get(key) ?? null;
  }

  try {
    const params = new URLSearchParams();
    if (title) params.set("title", title);
    if (artist) params.set("artist", artist);
    if (album) params.set("album", album);

    const res = await fetch(`/api/cover-art?${params.toString()}`, {
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const coverUrl = typeof data?.coverUrl === "string" ? data.coverUrl : null;
    clientCoverCache.set(key, coverUrl);
    return coverUrl;
  } catch {
    return null;
  }
}
