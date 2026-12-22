import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronDown,
  ChevronUp,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { MUSIC_PLAYLISTS, type MusicTrack } from 'virtual:music-manifest'

type LoopMode = 'playlist' | 'track' | 'off'

export const MusicPlayerWidget: React.FC = () => {
  const folderNames = useMemo(() => {
    const keys = Object.keys(MUSIC_PLAYLISTS)
    return keys.length > 0 ? keys : ['Sanctuary', 'Research', 'Supermax']
  }, [])

  const [selectedFolder, setSelectedFolder] = useState<string>(folderNames[0] ?? 'Sanctuary')
  const [trackIndex, setTrackIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [shuffle, setShuffle] = useState(false)
  const [loopMode, setLoopMode] = useState<LoopMode>('playlist')
  const [volume, setVolume] = useState(0.55)
  const [muted, setMuted] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [playbackError, setPlaybackError] = useState<string | null>(null)

  const audioRef = useRef<HTMLAudioElement | null>(null)

  const tracks: MusicTrack[] = MUSIC_PLAYLISTS[selectedFolder] ?? []
  const safeIndex = tracks.length > 0 ? trackIndex % tracks.length : 0
  const currentTrack: MusicTrack | null = tracks[safeIndex] ?? null

  // Sync volume & mute to <audio>
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.volume = muted ? 0 : volume
  }, [volume, muted])

  // Load track source cleanly when folder/track changes
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    setPlaybackError(null)
    if (!currentTrack) {
      audio.pause()
      audio.removeAttribute('src')
      setIsPlaying(false)
      return
    }
    if (audio.getAttribute('data-url') !== currentTrack.url) {
      audio.src = currentTrack.url
      audio.setAttribute('data-url', currentTrack.url)
      audio.load()
    }
    if (isPlaying) {
      audio.play().catch(() => {
        setIsPlaying(false)
      })
    }
  }, [currentTrack, isPlaying])

  const handleFolderChange = (folder: string) => {
    setSelectedFolder(folder)
    setTrackIndex(0)
    setPlaybackError(null)
    const nextTracks = MUSIC_PLAYLISTS[folder] ?? []
    if (nextTracks.length === 0) {
      setIsPlaying(false)
    }
  }

  const handleTogglePlay = () => {
    const audio = audioRef.current
    if (!audio || !currentTrack) return
    if (isPlaying) {
      audio.pause()
      setIsPlaying(false)
    } else {
      audio
        .play()
        .then(() => {
          setIsPlaying(true)
          setPlaybackError(null)
        })
        .catch(() => {
          setPlaybackError('Click Play to start audio')
          setIsPlaying(false)
        })
    }
  }

  const pickNextIndex = (direction: 1 | -1) => {
    if (tracks.length === 0) return 0
    if (shuffle && tracks.length > 1) {
      let next = safeIndex
      while (next === safeIndex) {
        next = Math.floor(Math.random() * tracks.length)
      }
      return next
    }
    return (safeIndex + direction + tracks.length) % tracks.length
  }

  const handleNext = () => {
    if (tracks.length === 0) return
    setTrackIndex(pickNextIndex(1))
  }

  const handlePrev = () => {
    if (tracks.length === 0) return
    const audio = audioRef.current
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0
      return
    }
    setTrackIndex(pickNextIndex(-1))
  }

  const handleEnded = () => {
    const audio = audioRef.current
    if (!audio || tracks.length === 0) return
    if (loopMode === 'track') {
      audio.currentTime = 0
      audio.play().catch(() => setIsPlaying(false))
      return
    }
    if (loopMode === 'off' && !shuffle && safeIndex >= tracks.length - 1) {
      setIsPlaying(false)
      return
    }
    setTrackIndex(pickNextIndex(1))
  }

  const cycleLoopMode = () => {
    setLoopMode((prev) => (prev === 'playlist' ? 'track' : prev === 'track' ? 'off' : 'playlist'))
  }

  return (
    <div className="iron-panel pointer-events-auto rounded-lg text-[#ece3d2] shadow-2xl">
      <audio
        ref={audioRef}
        onEnded={handleEnded}
        onError={() => {
          setPlaybackError('Unable to decode track')
          setIsPlaying(false)
        }}
      />

      {/* Compact Header Strip */}
      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <Music
            className={`h-3.5 w-3.5 shrink-0 ${
              isPlaying ? 'animate-pulse text-cyan-400' : 'text-amber-400'
            }`}
          />
          <select
            id="music-playlist-select"
            aria-label="Music playlist folder"
            value={selectedFolder}
            onChange={(e) => handleFolderChange(e.target.value)}
            className="rounded border border-[#b68737]/45 bg-[#0d1218] px-1.5 py-0.5 text-[11px] font-semibold text-amber-200 focus:border-amber-400 focus:outline-none"
          >
            {folderNames.map((folder) => {
              const count = (MUSIC_PLAYLISTS[folder] ?? []).length
              return (
                <option key={folder} value={folder}>
                  {folder} ({count})
                </option>
              )
            })}
          </select>

          <span className="truncate text-[11px] text-[#cbbda4]" title={currentTrack?.name ?? 'No tracks in folder'}>
            {currentTrack ? currentTrack.name : 'No tracks in folder'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          title={collapsed ? 'Expand Aether Phonograph' : 'Collapse Aether Phonograph'}
          className="iron-btn flex h-5 w-5 shrink-0 items-center justify-center rounded text-amber-200"
        >
          {collapsed ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
      </div>

      {/* Expandable Transport & Volume Controls */}
      {!collapsed && (
        <div className="border-t border-[#b68737]/30 px-2.5 py-2">
          <div className="flex items-center justify-between gap-2">
            {/* Transport Buttons */}
            <div className="flex items-center gap-1">
              <button
                id="music-prev-btn"
                type="button"
                disabled={tracks.length === 0}
                onClick={handlePrev}
                title="Previous Track"
                className="iron-btn flex h-6 w-6 items-center justify-center rounded text-[#e8dfd0]"
              >
                <SkipBack className="h-3 w-3" />
              </button>

              <button
                id="music-play-btn"
                type="button"
                disabled={tracks.length === 0}
                onClick={handleTogglePlay}
                title={isPlaying ? 'Pause' : 'Play'}
                className="brass-btn flex h-6 w-7 items-center justify-center rounded"
              >
                {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              </button>

              <button
                id="music-next-btn"
                type="button"
                disabled={tracks.length === 0}
                onClick={handleNext}
                title="Next Track"
                className="iron-btn flex h-6 w-6 items-center justify-center rounded text-[#e8dfd0]"
              >
                <SkipForward className="h-3 w-3" />
              </button>

              <button
                id="music-shuffle-btn"
                type="button"
                onClick={() => setShuffle((v) => !v)}
                title={shuffle ? 'Shuffle: ON' : 'Shuffle: OFF'}
                className={`ml-0.5 flex h-6 w-6 items-center justify-center rounded border text-[11px] transition ${
                  shuffle
                    ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200'
                    : 'border-[#b68737]/35 bg-[#121820] text-[#9b8e77] hover:text-amber-200'
                }`}
              >
                <Shuffle className="h-3 w-3" />
              </button>

              <button
                id="music-loop-btn"
                type="button"
                onClick={cycleLoopMode}
                title={`Loop: ${loopMode}`}
                className={`flex h-6 w-6 items-center justify-center rounded border text-[11px] transition ${
                  loopMode !== 'off'
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                    : 'border-[#b68737]/35 bg-[#121820] text-[#9b8e77] hover:text-amber-200'
                }`}
              >
                {loopMode === 'track' ? (
                  <Repeat1 className="h-3 w-3" />
                ) : (
                  <Repeat className="h-3 w-3" />
                )}
              </button>
            </div>

            {/* Volume Control */}
            <div className="flex items-center gap-1.5">
              <button
                id="music-mute-btn"
                type="button"
                onClick={() => setMuted((v) => !v)}
                title={muted ? 'Unmute' : 'Mute'}
                className="text-amber-300/90 hover:text-amber-200"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="h-3.5 w-3.5 text-red-300" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </button>
              <input
                id="music-volume-slider"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const v = Number(e.target.value)
                  setVolume(v)
                  if (v > 0 && muted) setMuted(false)
                }}
                aria-label="Music volume"
                className="h-1.5 w-16 cursor-pointer accent-amber-400"
              />
            </div>
          </div>

          {tracks.length === 0 ? (
            <div className="mt-1.5 text-[10px] text-[#8d816c]">
              Drop <span className="font-mono-gauge text-[#b7aa92]">.mp3/.ogg/.wav/.m4a</span> into{' '}
              <span className="font-mono-gauge text-cyan-300/90">
                public/music/{selectedFolder}/
              </span>
            </div>
          ) : playbackError ? (
            <div className="mt-1 text-[10px] text-amber-300">{playbackError}</div>
          ) : (
            <div className="mt-1 flex items-center justify-between text-[10px] text-[#8d816c]">
              <span>
                Track {safeIndex + 1}/{tracks.length}
              </span>
              <span>
                {shuffle ? 'Shuffle' : 'Order'} · Loop {loopMode}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
