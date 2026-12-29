"use client";

import { usePlayer, usePlaybackTime } from "@/context/PlayerContext";
import { motion, AnimatePresence, Reorder } from "framer-motion";
import { LiveLyrics } from "./LiveLyrics";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { VolumeSlider } from "./VolumeSlider";
import { GlowProgressBar } from "./GlowProgressBar";
import { PlayPauseButton } from "./PlayPauseButton";
import { ArtistEasterEggLayer } from "./ArtistEasterEggLayer";
import {
  matchArtistEasterEgg,
  recordEasterEggDiscovery,
  TOTAL_EASTER_EGGS,
} from "@/lib/artistEasterEggs";
import { TearAnimation } from "./QueueItem";
import { Song } from "@/types/music";
import { MOCK_SONGS } from "@/lib/mockData";
import { GooeyTooltip } from "@/components/ui/GooeyTooltip";
import { AsciiReveal } from "ascii-reveal";

export function ExpandedPlayer() {
  const { progress, currentTime, duration } = usePlaybackTime();
  const { 
    currentSong, 
    isPlaying, 
    togglePlay, 
    toggleExpanded, 
    isExpanded, 
    seek,
    volume,
    setVolume,
    isShuffle,
    toggleShuffle,
    isRepeat,
    toggleRepeat,
    playNext,
    playPrevious,
    likedSongs,
    toggleLike,
    isLyricsVisible,
    toggleLyrics,
    isQueueVisible,
    toggleQueue,
    isQueueLanding,
    userQueue,
    contextQueue,
    history,
    reorderUserQueue,
    removeFromUserQueue,
    playSong,
    isAlbumVisible,
    toggleAlbum,
    setViewingAlbumName,
    setViewingArtist,
    currentAlbumSongs,
    currentAlbumLoading,
    localSongs,
    searchResults,
    playlists,
    openStoryModal
  } = usePlayer();

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    seek(Math.max(0, Math.min(1, percent)));
  };

  const handleVolume = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    setVolume(Math.max(0, Math.min(1, percent)));
  };

  const [tears, setTears] = useState<Array<{ id: string; rect: DOMRect; song: Song }>>([]);
  const [isZenMode, setIsZenMode] = useState(false);
  const [isBottomHovered, setIsBottomHovered] = useState(false);
  const [discoveredCount, setDiscoveredCount] = useState(1);
  const [isMobile, setIsMobile] = useState(false);
  const [coverTilt, setCoverTilt] = useState({ rx: 0, ry: 0 });

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    setIsMobile(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const activeEasterEgg = currentSong ? matchArtistEasterEgg(currentSong.artist) : null;

  useEffect(() => {
    if (activeEasterEgg) {
      setDiscoveredCount(recordEasterEggDiscovery(activeEasterEgg.id));
    }
  }, [activeEasterEgg]);

  // Auto-hide bottom player in Zen mode; reveal when mouse enters the bottom portion of screen
  useEffect(() => {
    if (!isZenMode) {
      setIsBottomHovered(false);
      return;
    }

    const handleMouseMove = (e: MouseEvent) => {
      const distFromBottom = window.innerHeight - e.clientY;
      if (distFromBottom <= 140) {
        setIsBottomHovered(true);
      } else if (distFromBottom > 190) {
        setIsBottomHovered(false);
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
    };
  }, [isZenMode]);

  const snipSong = (song: Song, ref: HTMLElement | null) => {
    if (!ref) { removeFromUserQueue(song.id); return; }
    const rect = ref.getBoundingClientRect();
    const id = `${song.id}-${Date.now()}`;
    setTears(prev => [...prev, { id, rect, song }]);
    removeFromUserQueue(song.id);
    setTimeout(() => setTears(prev => prev.filter(t => t.id !== id)), 900);
  };

  const formatTime = (timeInSeconds: number) => {
    const m = Math.floor(timeInSeconds / 60);
    const s = Math.floor(timeInSeconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handleShare = () => {
    if (currentSong) {
      openStoryModal(currentSong);
    }
  };

  const handleMoreOptions = () => {
    alert("More options module coming soon!");
  };

  if (!currentSong) return null;

  const displayCurrentTime = isNaN(currentTime) ? 0 : currentTime;
  const displayDuration = isNaN(duration) || duration === 0 ? 0 : duration;

  // Aggregate all unique songs across all known sources
  const allAvailableSongs = [
    ...MOCK_SONGS, 
    ...localSongs,
    ...likedSongs, 
    ...playlists.flatMap(p => p.songs),
    ...searchResults,
    ...userQueue, 
    ...contextQueue, 
    ...history,
    ...(currentSong ? [currentSong] : [])
  ];
  
  // Unique songs by ID, filter out any undefined elements
  const uniqueSongs = Array.from(new Map(allAvailableSongs.filter(Boolean).map(s => [s.id, s])).values());

  // currentAlbumSongs is retrieved from PlayerContext

  // Group unique songs to form suggested albums
  const albumsMap = new Map<string, { name: string; artist: string; coverArt: string; albumId?: string; songs: Song[] }>();
  uniqueSongs.forEach(s => {
    if (!s || !s.album || s.album === "Unknown Album" || s.album === "Local Folder" || s.album === "Local Device") return;
    const albumKey = s.album.toLowerCase();
    if (!albumsMap.has(albumKey)) {
      albumsMap.set(albumKey, {
        name: s.album,
        artist: s.artist,
        coverArt: s.albumArt,
        albumId: s.albumId,
        songs: []
      });
    }
    albumsMap.get(albumKey)!.songs.push(s);
  });
  
  const allAlbums = Array.from(albumsMap.values());
  const similarAlbums = allAlbums.filter(a => a && a.name.toLowerCase() !== currentSong.album.toLowerCase());

  return (
    <AnimatePresence>
      {isExpanded && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: "easeOut" }}
          className="fixed inset-0 z-50 flex flex-col overflow-y-auto origin-bottom text-white no-scrollbar"
        >
          {/* Apple Music Liquid Ambient Background (Hardware Accelerated) */}
          <div className="fixed inset-0 z-0 bg-[#050507] overflow-hidden pointer-events-none">
            {/* Vibrant base bloom of artwork */}
            <div 
              className="absolute inset-0 bg-cover bg-center transition-all duration-1000 opacity-40 scale-110 blur-2xl md:blur-[50px] saturate-150 md:saturate-200 md:mix-blend-screen transform-gpu"
              style={{ backgroundImage: `url(${currentSong.albumArt})` }}
            />
            {/* Ambient Fluid Mesh Orbs (Analytical radial gradients, zero blur overhead) */}
            <div 
              className="absolute -top-[15%] -left-[10%] w-[85vw] h-[85vh] rounded-full opacity-80 animate-ambient-1 transform-gpu"
              style={{ 
                background: 'radial-gradient(circle closest-side at 40% 40%, var(--theme-glow-1, rgba(255, 255, 255, 0.09)) 0%, var(--theme-glow-1, rgba(255, 255, 255, 0.05)) 45%, var(--theme-glow-1, rgba(255, 255, 255, 0.015)) 75%, transparent 100%)',
              }}
            />
            <div 
              className="absolute -bottom-[15%] -right-[10%] w-[80vw] h-[80vh] rounded-full opacity-75 animate-ambient-2 transform-gpu"
              style={{ 
                background: 'radial-gradient(circle closest-side at 60% 60%, var(--theme-glow-2, rgba(161, 161, 170, 0.07)) 0%, var(--theme-glow-2, rgba(161, 161, 170, 0.04)) 45%, var(--theme-glow-2, rgba(161, 161, 170, 0.01)) 75%, transparent 100%)',
              }}
            />
            <div 
              className="absolute top-[25%] left-[20%] w-[70vw] h-[70vh] rounded-full opacity-70 animate-ambient-3 transform-gpu"
              style={{ 
                background: 'radial-gradient(circle closest-side at 50% 50%, var(--theme-glow-3, rgba(228, 228, 231, 0.06)) 0%, var(--theme-glow-3, rgba(228, 228, 231, 0.03)) 45%, var(--theme-glow-3, rgba(228, 228, 231, 0.01)) 75%, transparent 100%)',
              }}
            />
            {/* Subtle Vignette for crisp lyrics & typography */}
            <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/60" />
          </div>

          {/* Secret Artist Easter Egg Layer */}
          <ArtistEasterEggLayer egg={activeEasterEgg} isPlaying={isPlaying} />

          {/* Header */}
          <div className="relative z-10 flex items-center justify-between px-6 md:px-10 pt-8 pb-4">
            <div className="flex items-center gap-4">
              <button 
                onClick={toggleExpanded}
                className="w-10 h-10 rounded-full bg-black/20 hover:bg-black/40 flex items-center justify-center transition-colors shadow-lg backdrop-blur-md"
              >
                <span className="material-symbols-outlined text-white">expand_more</span>
              </button>
              <div className="flex flex-col">
                <span className="text-[10px] uppercase font-bold tracking-widest text-white/50">Now Playing</span>
                <span className="text-sm font-semibold">{currentSong.title}</span>
              </div>
            </div>
            
            {activeEasterEgg && (
              <motion.div
                initial={{ opacity: 0, y: -8, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/50 border backdrop-blur-md shadow-lg"
                style={{
                  borderColor: `${activeEasterEgg.accentColor}55`,
                  boxShadow: `0 0 20px ${activeEasterEgg.accentColor}26`,
                }}
              >
                <span
                  className="size-2 rounded-full animate-pulse"
                  style={{
                    backgroundColor: activeEasterEgg.accentColor,
                    boxShadow: `0 0 8px ${activeEasterEgg.accentColor}`,
                  }}
                />
                <span className="text-[10px] font-extrabold tracking-widest uppercase text-white/90">
                  {activeEasterEgg.label}
                </span>
                <span className="text-[10px] font-bold text-white/45 border-l border-white/15 pl-2">
                  {discoveredCount}/{TOTAL_EASTER_EGGS} Found
                </span>
              </motion.div>
            )}

            <div className="flex items-center gap-3">
              <button onClick={handleShare} className="w-10 h-10 rounded-full bg-black/20 hover:bg-black/40 flex items-center justify-center transition-colors shadow-lg backdrop-blur-md">
                <span className="material-symbols-outlined text-sm">share</span>
              </button>
              <button onClick={handleMoreOptions} className="w-10 h-10 rounded-full bg-black/20 hover:bg-black/40 flex items-center justify-center transition-colors shadow-lg backdrop-blur-md">
                <span className="material-symbols-outlined text-sm">more_horiz</span>
              </button>
            </div>
          </div>

          {/* Main Content (Split Screen) */}
          <div className="relative z-10 flex-1 flex flex-col lg:flex-row items-center justify-center px-6 lg:px-10 gap-8 lg:gap-16 min-h-0 w-full max-w-[100rem] mx-auto pb-48 md:pb-40">
            {/* Left: Album Cover with Dynamic Vinyl & Ambient Halo */}
            <div className={cn(
              "w-full lg:w-[45%] flex items-center justify-center lg:justify-end shrink-0 transition-all duration-500",
              isLyricsVisible ? (isZenMode ? "hidden" : "hidden lg:flex") : "flex"
            )}>
              <div className="relative w-[70%] sm:w-[60%] lg:w-[85%] aspect-square flex items-center justify-center">
                {/* Ambient Theme Halo behind cover art (closest-side: zero blur cost, zero clipping) */}
                <motion.div
                  aria-hidden="true"
                  className="absolute -inset-12 md:-inset-16 pointer-events-none"
                  animate={{
                    scale: isPlaying ? [1, 1.06, 1] : 0.96,
                    opacity: isPlaying ? [0.75, 0.95, 0.75] : 0.45,
                  }}
                  transition={{
                    duration: 4.5,
                    repeat: isPlaying ? Infinity : 0,
                    ease: "easeInOut",
                  }}
                  style={{
                    background:
                      "radial-gradient(closest-side, var(--theme-glow-1, rgba(255, 255, 255, 0.14)) 0%, var(--theme-glow-2, rgba(228, 228, 231, 0.06)) 46%, transparent 100%)",
                  }}
                />

                {/* Peeking Spinning Vinyl Disc (slides out gently while playing) */}
                <div
                  aria-hidden="true"
                  className={cn(
                    "hidden sm:flex items-center justify-center absolute inset-[4%] rounded-full pointer-events-none transition-transform duration-700 ease-out",
                    isPlaying ? "translate-x-[18%] md:translate-x-[22%]" : "translate-x-[4%]"
                  )}
                >
                  <div
                    className="w-full h-full rounded-full flex items-center justify-center shadow-[0_20px_50px_rgba(0,0,0,0.85)] border border-white/10"
                    style={{
                      animation: "spin 9s linear infinite",
                      animationPlayState: isPlaying ? "running" : "paused",
                      background:
                        "conic-gradient(from 45deg, rgba(255,255,255,0.08) 0deg, transparent 50deg, rgba(255,255,255,0.05) 140deg, transparent 210deg, rgba(255,255,255,0.08) 290deg, transparent 360deg), repeating-radial-gradient(circle at center, #0c0c10 0px, #0c0c10 3px, #16161d 4px, #0a0a0e 5px)",
                    }}
                  >
                    {/* Center vinyl label */}
                    <div className="w-[34%] h-[34%] rounded-full overflow-hidden border-2 border-white/20 shadow-inner relative">
                      <img
                        src={currentSong.albumArt}
                        alt=""
                        className="w-full h-full object-cover opacity-90"
                      />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-3.5 h-3.5 rounded-full bg-[#07070a] border border-white/30" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Album Cover Sleeve with 3D Interactive Tilt & Specular Glass Rim */}
                <motion.div
                  layoutId={!isMobile || !isLyricsVisible ? "player-artwork-morph" : undefined}
                  onClick={togglePlay}
                  onMouseMove={(e) => {
                    if (isMobile) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const px = (e.clientX - rect.left) / rect.width - 0.5;
                    const py = (e.clientY - rect.top) / rect.height - 0.5;
                    setCoverTilt({ rx: -py * 10, ry: px * 10 });
                  }}
                  onMouseLeave={() => setCoverTilt({ rx: 0, ry: 0 })}
                  animate={{
                    rotateX: coverTilt.rx,
                    rotateY: coverTilt.ry,
                  }}
                  whileTap={{ scale: 0.96 }}
                  className="relative z-10 w-full h-full rounded-[1.5rem] lg:rounded-[2rem] overflow-hidden ring-1 ring-white/15 cursor-pointer"
                  transition={{ type: "spring", stiffness: 320, damping: 30, mass: 0.85 }}
                  style={{
                    transformPerspective: 900,
                    boxShadow: "0 30px 60px -15px rgba(0, 0, 0, 0.78)",
                  }}
                >
                  <img
                    src={currentSong.albumArt || "/neutral-cover.svg"}
                    alt={currentSong.title}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.dataset.proxied && currentSong.albumArt?.startsWith("http")) {
                        img.dataset.proxied = "1";
                        img.src = `/api/proxy-image?url=${encodeURIComponent(currentSong.albumArt)}`;
                      } else if (!img.src.endsWith("/neutral-cover.svg")) {
                        img.src = "/neutral-cover.svg";
                      }
                    }}
                    className="w-full h-full object-cover"
                  />
                  {/* Subtle glass sleeve sheen */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        "linear-gradient(135deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.02) 32%, transparent 55%)",
                    }}
                  />
                </motion.div>
              </div>
            </div>

            {/* Right: Lyrics Only */}
            <div className={cn(
              "relative w-full flex flex-col justify-center transition-all duration-500 overflow-hidden rounded-[2rem]",
              isZenMode && isLyricsVisible ? "lg:w-full max-w-[1100px]" : "lg:w-[55%] max-w-[800px]",
              isLyricsVisible ? "h-[50vh] lg:h-[80vh] flex" : "hidden lg:flex h-0 lg:h-[80vh] overflow-hidden"
            )}>
              {/* Dimmed Album Cover Background on Mobile when lyrics are active */}
              {isLyricsVisible && (
                <div className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none md:hidden">
                  <img 
                    src={currentSong.albumArt} 
                    alt="" 
                    className="w-[75%] aspect-square rounded-[2rem] object-cover opacity-15 blur-[2px]" 
                  />
                </div>
              )}
              <div className="relative z-10 w-full h-full flex flex-col justify-center">
                <LiveLyrics
                  key={currentSong.id}
                  lyrics={currentSong.lyrics}
                  currentTime={currentTime}
                  isZenMode={isZenMode}
                  onToggleZen={() => setIsZenMode(prev => !prev)}
                />
              </div>
            </div>
          </div>

          {/* Left: Up Next Bouncy Sidebar */}
          <AnimatePresence>
            {isQueueVisible && (
              <motion.div
                 initial={{ x: '-100%', borderTopRightRadius: '100%', borderBottomRightRadius: '100%' }}
                 animate={{ x: 0, borderTopRightRadius: '0%', borderBottomRightRadius: '0%' }}
                 exit={{ x: '-100%', borderTopRightRadius: '100%', borderBottomRightRadius: '100%' }}
                 transition={{ type: 'spring', bounce: 0.35, duration: 0.6 }}
                 className="absolute left-0 top-0 bottom-0 w-80 bg-black/40 backdrop-blur-xl z-[70] p-6 pt-24 overflow-y-auto no-scrollbar shadow-[20px_0_40px_-10px_rgba(0,0,0,0.5)] border-r border-white/5 flex flex-col"
              >
                <div className="flex items-center justify-between mb-8">
                  <h3 className="text-xl font-bold text-white">Up Next</h3>
                  <button onClick={toggleQueue} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors">
                    <span className="material-symbols-outlined text-sm">close</span>
                  </button>
                </div>

                {userQueue.length === 0 && contextQueue.length === 0 ? (
                  <div className="text-white/40 text-center mt-10">Your queue is empty.</div>
                ) : (
                  <div className="flex flex-col gap-6 mask-image-bottom-fade flex-1 pb-40">
                    {/* User Queue (Reorderable) */}
                    {userQueue.length > 0 && (
                      <div className="flex flex-col gap-2">
                        <span className="text-[10px] uppercase font-bold tracking-widest text-accent mb-2">Queued</span>
                        <Reorder.Group axis="y" values={userQueue} onReorder={reorderUserQueue} className="flex flex-col gap-2">
                          {userQueue.map((s) => {
                            let itemRef: HTMLDivElement | null = null;
                            return (
                              <Reorder.Item key={s.id} value={s}>
                                <div
                                  ref={el => { itemRef = el; }}
                                  className="group/qitem p-2 bg-white/5 hover:bg-white/10 cursor-grab active:cursor-grabbing rounded-xl flex items-center gap-3 transition-colors border border-white/5"
                                >
                                  <span className="material-symbols-outlined text-white/20 text-sm cursor-grab active:cursor-grabbing flex-shrink-0">drag_indicator</span>
                                  <img src={s.albumArt} alt={s.title} className="w-10 h-10 rounded-md object-cover flex-shrink-0" />
                                  <div className="flex flex-col flex-1 min-w-0">
                                    <span className="font-bold text-white truncate text-sm">{s.title}</span>
                                    <span className="text-xs text-white/50 truncate font-medium">{s.artist}</span>
                                  </div>
                                  <button
                                    onPointerDown={e => e.stopPropagation()}
                                    onClick={e => { e.stopPropagation(); snipSong(s, itemRef); }}
                                    className="opacity-0 group-hover/qitem:opacity-100 transition-all text-white/40 hover:text-red-400 hover:rotate-12 active:scale-90 flex-shrink-0"
                                    title="Snip from queue"
                                  >
                                    <span className="material-symbols-outlined text-lg">content_cut</span>
                                  </button>
                                </div>
                              </Reorder.Item>
                            );
                          })}
                        </Reorder.Group>
                      </div>
                    )}
                    {/* TearAnimations outside conditional — survives last-song removal */}
                    {tears.map(t => <TearAnimation key={t.id} rect={t.rect} song={t.song} />)}
                    {/* Context Queue (Static) */}
                    {contextQueue.length > 0 && (
                      <div className="flex flex-col gap-2">
                        <span className="text-[10px] uppercase font-bold tracking-widest text-white/40 mb-2 mt-4 flex items-center gap-2">
                          Coming up <span className="h-px bg-white/10 flex-1"></span>
                        </span>
                        {contextQueue.map((s, i) => (
                          <div key={`cq-${s.id}-${i}`} onClick={() => playSong(s, contextQueue)} className="p-2 bg-white/5 hover:bg-white/10 cursor-pointer rounded-xl flex items-center gap-3 opacity-60 hover:opacity-100 transition-all">
                            <span className="tabular-nums text-xs font-bold text-white/30 w-4 text-center">{i + 1}</span>
                            <img src={s.albumArt} alt={s.title} className="w-10 h-10 rounded-md object-cover flex-shrink-0" />
                            <div className="flex flex-col flex-1 min-w-0">
                              <span className="font-bold text-white truncate text-sm">{s.title}</span>
                              <span className="text-xs text-white/50 truncate font-medium">{s.artist}</span>
                            </div>
                            <button className="material-symbols-outlined text-white/0 hover:text-white transition-colors text-lg absolute right-4">play_arrow</button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Right: Album Details & Suggested Albums Panel */}
          <AnimatePresence>
            {isAlbumVisible && (
              <motion.div
                 initial={{ x: '100%', borderTopLeftRadius: '100%', borderBottomLeftRadius: '100%' }}
                 animate={{ x: 0, borderTopLeftRadius: '0%', borderBottomLeftRadius: '0%' }}
                 exit={{ x: '100%', borderTopLeftRadius: '100%', borderBottomLeftRadius: '100%' }}
                 transition={{ type: 'spring', bounce: 0.35, duration: 0.6 }}
                 className="absolute right-0 top-0 bottom-0 w-80 bg-black/40 backdrop-blur-xl z-[70] p-6 pt-24 overflow-y-auto no-scrollbar shadow-[-20px_0_40px_-10px_rgba(0,0,0,0.5)] border-l border-white/5 flex flex-col"
              >
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-bold text-white">Album Info</h3>
                  <button onClick={toggleAlbum} className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors">
                    <span className="material-symbols-outlined text-sm">close</span>
                  </button>
                </div>

                {/* Current Album Square Tile */}
                <div 
                  onClick={() => {
                    setViewingAlbumName(currentSong.album, currentSong.albumId);
                    if (isAlbumVisible) toggleAlbum();
                    if (isExpanded) toggleExpanded();
                  }}
                  className="relative w-full aspect-square rounded-[1.8rem] overflow-hidden border border-white/10 cursor-pointer group shadow-2xl mb-6 flex-shrink-0"
                >
                  <img 
                    src={currentSong.albumArt} 
                    alt={currentSong.album} 
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" 
                  />
                  {/* Glass overlay with album name only */}
                  <div className="absolute inset-x-3 bottom-3 bg-black/40 backdrop-blur-md border border-white/10 p-3 rounded-2xl flex flex-col justify-center text-left transition-all group-hover:bg-black/60">
                    <h4 className="font-bold text-white text-sm truncate leading-snug group-hover:text-accent transition-colors">
                      {currentSong.album}
                    </h4>
                  </div>
                </div>

                {/* Current Album Songs list */}
                <div className="flex flex-col gap-2 mb-8">
                  <span className="text-[10px] uppercase font-bold tracking-widest text-accent mb-2">Album Tracks</span>
                  <div className="flex flex-col gap-1">
                    {currentAlbumLoading ? (
                      <div className="flex flex-col items-center justify-center py-6 gap-2">
                        <span className="material-symbols-outlined text-lg text-accent animate-spin">sync</span>
                        <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Loading tracks...</span>
                      </div>
                    ) : currentAlbumSongs.length === 0 ? (
                      <div className="text-slate-500 text-xs py-2 italic text-center">No tracks found</div>
                    ) : (
                      currentAlbumSongs.map((s, i) => (
                        <div 
                          key={`curalbum-${s.id}-${i}`} 
                          onClick={() => playSong(s, currentAlbumSongs)}
                          className={cn(
                            "p-2 rounded-xl flex items-center gap-3 cursor-pointer transition-all border border-transparent",
                            s.id === currentSong.id 
                              ? "bg-accent/15 border-accent/20 text-accent font-bold" 
                              : "bg-white/5 hover:bg-white/10 opacity-70 hover:opacity-100"
                          )}
                        >
                          <span className="tabular-nums text-xs w-4 text-center">{i + 1}</span>
                          <div className="flex-1 min-w-0">
                            <p className="truncate text-xs">{s.title}</p>
                          </div>
                          {s.id === currentSong.id && isPlaying && (
                            <span className="material-symbols-outlined text-xs animate-spin">sync</span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Suggested Albums list */}
                {similarAlbums.length > 0 && (
                  <div className="flex flex-col gap-3">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-white/40 mb-1 flex items-center gap-2">
                      Suggested Albums <span className="h-px bg-white/10 flex-1"></span>
                    </span>
                    <div className="flex flex-col gap-2.5 pb-20">
                      {similarAlbums.map((album, i) => (
                        <div 
                          key={`sim-album-${album.name}-${i}`} 
                          onClick={() => {
                            setViewingAlbumName(album.name, album.albumId);
                            if (isAlbumVisible) toggleAlbum();
                            if (isExpanded) toggleExpanded();
                          }}
                          className="p-2 bg-white/5 hover:bg-white/10 cursor-pointer rounded-xl flex items-center gap-3 transition-all border border-white/5 hover:border-white/10 group"
                        >
                          <img 
                            src={album.coverArt} 
                            alt={album.name} 
                            className="w-10 h-10 rounded-md object-cover flex-shrink-0" 
                          />
                          <div className="flex flex-col flex-1 min-w-0">
                            <span className="font-bold text-white truncate text-xs group-hover:text-accent transition-colors">{album.name}</span>
                            <span className="text-[10px] text-white/50 truncate">{album.artist} • {album.songs.length} Tracks</span>
                          </div>
                          <span className="material-symbols-outlined text-white/30 group-hover:text-white transition-colors text-base">arrow_forward</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bottom Screen Hover Trigger Zone for Zen Immersion */}
          {isZenMode && (
            <div
              onMouseEnter={() => setIsBottomHovered(true)}
              onTouchStart={() => setIsBottomHovered((prev) => !prev)}
              className="fixed bottom-0 inset-x-0 h-20 z-[59] pointer-events-auto"
            />
          )}

          {/* Bottom Player Bar Container (Centered via Flexbox, Zero Transform Conflict) */}
          <div className="fixed bottom-8 inset-x-0 z-[60] flex justify-center pointer-events-none px-4">
            <motion.div
              initial={false}
              animate={{
                y: isZenMode && !isBottomHovered ? 140 : 0,
                opacity: isZenMode && !isBottomHovered ? 0 : 1,
              }}
              transition={{
                type: "spring",
                stiffness: 220,
                damping: 26,
                mass: 0.8,
              }}
              onMouseEnter={() => isZenMode && setIsBottomHovered(true)}
              className={cn(
                "w-[95%] max-w-7xl flex flex-col",
                isZenMode && !isBottomHovered ? "pointer-events-none" : "pointer-events-auto"
              )}
            >
              <div className="glass-panel bg-black/65 md:bg-black/40 backdrop-blur-md md:backdrop-blur-2xl border border-white/10 rounded-3xl p-4 md:p-6 shadow-2xl flex flex-col gap-3 md:gap-4">
              
              {/* Desktop Controls (hidden on mobile) */}
              <div className="hidden md:flex flex-col gap-4 w-full">
                {/* Progress Bar Container */}
                <div className="flex items-center gap-4 w-full">
                  <span className="text-xs font-semibold tabular-nums text-white/50">{formatTime(displayCurrentTime)}</span>
                  <GlowProgressBar progress={progress} onSeek={seek} />
                  <span className="text-xs font-semibold tabular-nums text-white/50">{formatTime(displayDuration)}</span>
                </div>

                {/* Controls Section */}
                <div className="flex items-center justify-between w-full">
                  
                  {/* Left: Song Info */}
                  <div className="flex items-center gap-4 w-1/4 min-w-0">
                    <AsciiReveal
                      key={`expanded-title-${currentSong.id}`}
                      preset="decode"
                      duration="fast"
                      speed={0.7}
                      className="flex flex-col min-w-0"
                    >
                      <GooeyTooltip text={currentSong.title} className="text-base font-bold text-white block truncate" />
                      <span
                        onClick={() => {
                          setViewingArtist(currentSong.artist, currentSong.artistId);
                          toggleExpanded();
                        }}
                        className="text-sm text-white/50 font-medium hover:text-accent hover:underline cursor-pointer truncate transition-colors block mt-0.5"
                      >
                        {currentSong.artist}
                      </span>
                    </AsciiReveal>
                    <button 
                      onClick={(e) => { e.stopPropagation(); toggleLike(currentSong); }}
                      className={cn("hover:scale-110 active:scale-95 transition-all ml-2", likedSongs.some(s => s.id === currentSong.id) ? "text-accent" : "text-white")}
                    >
                      <span className={cn("material-symbols-outlined text-2xl", likedSongs.some(s => s.id === currentSong.id) ? "fill-[1]" : "")}>favorite</span>
                    </button>
                  </div>

                  {/* Center: Play Controls */}
                  <div className="flex items-center gap-8 justify-center flex-1">
                    <button onClick={toggleShuffle} className={`${isShuffle ? 'text-accent' : 'text-white/50 hover:text-white'} transition-colors`}>
                      <span className="material-symbols-outlined text-xl">shuffle</span>
                    </button>
                    <button onClick={playPrevious} className="text-white hover:scale-110 transition-transform">
                      <span className="material-symbols-outlined text-3xl">skip_previous</span>
                    </button>
                    <PlayPauseButton
                      isPlaying={isPlaying}
                      onToggle={togglePlay}
                      className="size-12 hover:scale-105 active:scale-95 transition-transform"
                      iconClassName="text-3xl"
                    />
                    <button onClick={playNext} className="text-white hover:scale-110 transition-transform">
                      <span className="material-symbols-outlined text-3xl">skip_next</span>
                    </button>
                    <button onClick={toggleRepeat} className={`${isRepeat ? 'text-accent' : 'text-white/50 hover:text-white'} transition-colors`}>
                      <span className="material-symbols-outlined text-xl">{isRepeat ? 'repeat_one' : 'repeat'}</span>
                    </button>
                  </div>

                  {/* Right: Tools & Volume */}
                  <div className="flex items-center justify-end gap-5 w-1/4">
                    <motion.button 
                      id="expanded-queue-btn" 
                      onClick={toggleQueue} 
                      className={cn("relative transition-colors p-1.5 rounded-lg", isQueueVisible ? "text-accent" : "text-white/50 hover:text-white")}
                      animate={isQueueLanding ? { scale: [1, 1.3, 0.9, 1] } : { scale: 1 }}
                      transition={{ duration: 0.5 }}
                    >
                      <span className="material-symbols-outlined text-xl relative z-10">queue_music</span>
                      <AnimatePresence>
                        {isQueueLanding && (
                          <motion.div 
                            key="queue-expanded-landing-pulse"
                            className="absolute inset-0 bg-accent/20 rounded-lg z-0"
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: [0, 1, 0], scale: [0.8, 1.4, 1.1] }}
                            transition={{ duration: 0.6 }}
                          />
                        )}
                      </AnimatePresence>
                    </motion.button>
                    <button onClick={toggleLyrics} className={cn("transition-colors p-1.5", isLyricsVisible ? "text-accent" : "text-white/50 hover:text-white")} title="Toggle lyrics">
                      <span className="material-symbols-outlined text-xl">lyrics</span>
                    </button>
                    <button onClick={toggleAlbum} className={`transition-colors ${isAlbumVisible ? "text-accent" : "text-white/50 hover:text-white"}`} title="Album info & suggestions">
                      <span className="material-symbols-outlined text-xl">album</span>
                    </button>
                    <VolumeSlider volume={volume} setVolume={setVolume} className="w-auto ml-2" />
                  </div>
                </div>
              </div>

              {/* Mobile Controls (visible only on mobile) */}
              <div className="flex md:hidden flex-col gap-2.5 w-full">
                {/* Title & Artist & Favorite */}
                <div className="flex items-center justify-between">
                  <div className="flex flex-col min-w-0">
                    <span className="text-lg font-bold text-white truncate">{currentSong.title}</span>
                    <span 
                      onClick={() => {
                        setViewingArtist(currentSong.artist, currentSong.artistId);
                        toggleExpanded();
                      }}
                      className="text-xs text-white/55 font-semibold hover:text-accent truncate transition-colors cursor-pointer mt-0.5"
                    >
                      {currentSong.artist}
                    </span>
                  </div>
                  <button 
                    onClick={(e) => { e.stopPropagation(); toggleLike(currentSong); }}
                    className={cn("hover:scale-110 active:scale-95 transition-all p-1 flex items-center justify-center", likedSongs.some(s => s.id === currentSong.id) ? "text-accent" : "text-white")}
                  >
                    <span className={cn("material-symbols-outlined text-2xl", likedSongs.some(s => s.id === currentSong.id) ? "fill-[1]" : "")}>favorite</span>
                  </button>
                </div>

                {/* Progress Bar */}
                <div className="flex flex-col gap-1 w-full mt-1">
                  <GlowProgressBar progress={progress} onSeek={seek} />
                  <div className="flex justify-between text-[10px] text-white/50 font-bold tabular-nums">
                    <span>{formatTime(displayCurrentTime)}</span>
                    <span>{formatTime(displayDuration)}</span>
                  </div>
                </div>

                {/* Playback Controls Row */}
                <div className="flex items-center justify-between px-2 mt-1">
                  <button onClick={toggleShuffle} className={`${isShuffle ? 'text-accent' : 'text-white/50'} transition-colors`}>
                    <span className="material-symbols-outlined text-xl">shuffle</span>
                  </button>
                  <button onClick={playPrevious} className="text-white">
                    <span className="material-symbols-outlined text-2xl">skip_previous</span>
                  </button>
                  <PlayPauseButton
                    isPlaying={isPlaying}
                    onToggle={togglePlay}
                    className="size-11 md:size-12 active:scale-95 transition-transform"
                    iconClassName="text-2xl"
                  />
                  <button onClick={playNext} className="text-white">
                    <span className="material-symbols-outlined text-2xl">skip_next</span>
                  </button>
                  <button onClick={toggleRepeat} className={`${isRepeat ? 'text-accent' : 'text-white/50'} transition-colors`}>
                    <span className="material-symbols-outlined text-xl">{isRepeat ? 'repeat_one' : 'repeat'}</span>
                  </button>
                </div>

                {/* Tools Row */}
                <div className="flex items-center justify-between px-1 mt-1 text-white/50 border-t border-white/5 pt-2">
                  <button onClick={toggleQueue} className={cn("transition-colors p-1", isQueueVisible ? "text-accent" : "hover:text-white")}>
                    <span className="material-symbols-outlined text-xl">queue_music</span>
                  </button>
                  <button onClick={toggleLyrics} className={cn("transition-colors p-1", isLyricsVisible ? "text-accent" : "hover:text-white")}>
                    <span className="material-symbols-outlined text-xl">lyrics</span>
                  </button>
                  <button onClick={toggleAlbum} className={cn("transition-colors p-1", isAlbumVisible ? "text-accent" : "hover:text-white")}>
                    <span className="material-symbols-outlined text-xl">album</span>
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        </motion.div>
      )}
    </AnimatePresence>
  );
}
