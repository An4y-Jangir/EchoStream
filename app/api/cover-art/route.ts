import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// In-memory cache to keep repeated metadata lookups instant
const coverCache = new Map<string, string | null>();
const MAX_CACHE_ENTRIES = 500;

const IGNORED_VALUES = new Set([
  "",
  "unknown",
  "unknown artist",
  "unknown album",
  "local device",
  "local folder",
]);

function cleanMeta(value: string | null): string {
  const trimmed = (value || "").trim();
  return IGNORED_VALUES.has(trimmed.toLowerCase()) ? "" : trimmed;
}

function setCache(key: string, value: string | null) {
  if (coverCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = coverCache.keys().next().value;
    if (firstKey !== undefined) coverCache.delete(firstKey);
  }
  coverCache.set(key, value);
}

async function lookupItunes(query: string): Promise<string | null> {
  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=3`;
    const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) return null;
    const data = await res.json();
    const hit = Array.isArray(data?.results)
      ? data.results.find((r: { artworkUrl100?: string }) => typeof r?.artworkUrl100 === "string")
      : null;
    if (!hit?.artworkUrl100) return null;
    return hit.artworkUrl100.replace("100x100bb", "600x600bb");
  } catch {
    return null;
  }
}

async function lookupMusicBrainzCover(title: string, artist: string, album: string): Promise<string | null> {
  try {
    const parts: string[] = [];
    if (title) parts.push(`recording:"${title}"`);
    if (artist) parts.push(`artist:"${artist}"`);
    if (album) parts.push(`release:"${album}"`);
    if (parts.length === 0) return null;

    const mbUrl = `https://musicbrainz.org/ws/2/recording/?query=${encodeURIComponent(parts.join(" AND "))}&fmt=json&limit=3`;
    const mbRes = await fetch(mbUrl, {
      headers: {
        "User-Agent": "EchoStream/1.0 (https://echostream.app)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(2500),
    });
    if (!mbRes.ok) return null;

    const mbData = await mbRes.json();
    const recordings = Array.isArray(mbData?.recordings) ? mbData.recordings : [];

    for (const rec of recordings) {
      const releases = Array.isArray(rec?.releases) ? rec.releases : [];
      for (const rel of releases.slice(0, 2)) {
        if (!rel?.id) continue;
        const caaUrl = `https://coverartarchive.org/release/${rel.id}/front-500`;
        try {
          const headRes = await fetch(caaUrl, {
            method: "HEAD",
            redirect: "follow",
            signal: AbortSignal.timeout(1800),
          });
          if (headRes.ok) {
            return headRes.url || caaUrl;
          }
        } catch {
          // Try next release
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const title = cleanMeta(searchParams.get("title"));
  const artist = cleanMeta(searchParams.get("artist"));
  const album = cleanMeta(searchParams.get("album"));

  if (!title && !album) {
    return NextResponse.json({ coverUrl: null });
  }

  const cacheKey = `${title.toLowerCase()}|${artist.toLowerCase()}|${album.toLowerCase()}`;
  if (coverCache.has(cacheKey)) {
    return NextResponse.json(
      { coverUrl: coverCache.get(cacheKey) ?? null },
      { headers: { "Cache-Control": "public, max-age=86400" } }
    );
  }

  const searchTerms = [artist, title || album].filter(Boolean).join(" ");

  // 1. Try fast free iTunes Search CDN first
  let coverUrl = await lookupItunes(searchTerms);

  // 2. Fallback to MusicBrainz + Cover Art Archive
  if (!coverUrl) {
    coverUrl = await lookupMusicBrainzCover(title, artist, album);
  }

  setCache(cacheKey, coverUrl);

  return NextResponse.json(
    { coverUrl },
    { headers: { "Cache-Control": "public, max-age=86400" } }
  );
}
