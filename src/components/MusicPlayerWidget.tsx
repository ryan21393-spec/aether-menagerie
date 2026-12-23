import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bell,
  BellOff,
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
import { audioBus } from '../systems/audioBus'

type LoopMode = 'playlist' | 'track' | 'off'

export const MusicPlayerWidget: React.FC = () => {
  // Fanfare/ is automatically excluded from MUSIC_PLAYLISTS by vite.config.ts (3.2)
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
  const [ducked, setDucked] = useState(false)
  const [fanfareMuted, setFanfareMuted] = useState(() => audioBus.isFanfareMuted())
  const [fanfareVol, setFanfareVol] = useState(() => audioBus.getFanfareVolume())
  const [collapsed, setCollapsed] = useState(true)
  const [playbackError, setPlaybackError] = useState<string | null>(null)

  const audioRef = useRef<HTMLAudioElement | null>(null)

  const tracks: MusicTrack[] = MUSIC_PLAYLISTS[selectedFolder] ?? []
  const safeIndex = tracks.length > 0 ? trackIndex % tracks.length : 0
  const currentTrack: MusicTrack | null = tracks[safeIndex] ?? null

  // Subscribe to Fanfare ducking & pref updates
  useEffect(() => {
    const unsubDuck = audioBus.subscribeDucking((isDucked) => setDucked(isDucked))
    const unsubPrefs = audioBus.subscribePrefs(() => {
      setFanfareMuted(audioBus.isFanfareMuted())
      setFanfareVol(audioBus.getFanfareVolume())
    })
    return () => {
      unsubDuck()
      unsubPrefs()
    }
  }, [])

  // Sync volume + automatic Fanfare BGM ducking to <audio>
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const baseVol = muted ? 0 : volume
    audio.volume = ducked ? baseVol * 0.3 : baseVol
  }, [volume, muted, ducked])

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
      audio.play().catch(() => setIsPlaying(false))
    }
  }, [currentTrack, isPlaying])

  const handleFolderChange = (folder: string) => {
    setSelectedFolder(folder)
    setTrackIndex(0)
    setPlaybackError(null)
    if ((MUSIC_PLAYLISTS[folder] ?? []).length === 0) setIsPlaying(false)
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
      while (next === safeIndex) next = Math.floor(Math.random() * tracks.length)
      return next
    }
    return (safeIndex + direction + tracks.length) % tracks.length
  }

  const handleNext = () => {
    if (tracks.length > 0) setTrackIndex(pickNextIndex(1))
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
            {folderNames.map((folder) => (
              <option key={folder} value={folder}>
                {folder} ({(MUSIC_PLAYLISTS[folder] ?? []).length})
              </option>
            ))}
          </select>
          <span
            className="truncate text-[11px] text-[#cbbda4]"
            title={currentTrack?.name ?? 'No tracks in folder'}
          >
            {currentTrack ? currentTrack.name : 'No tracks in folder'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          title={collapsed ? 'Expand Phonograph & Fanfare Controls' : 'Collapse Phonograph'}
          className="iron-btn flex h-5 w-5 shrink-0 items-center justify-center rounded text-amber-200"
        >
          {collapsed ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
        </button>
      </div>

      {!collapsed && (
        <div className="border-t border-[#b68737]/30 px-2.5 py-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={handlePrev}
                className="iron-btn flex h-6 w-6 items-center justify-center rounded"
              >
                <SkipBack className="h-3 w-3" />
              </button>
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={handleTogglePlay}
                className="brass-btn flex h-6 w-7 items-center justify-center rounded"
              >
                {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              </button>
              <button
                type="button"
                disabled={tracks.length === 0}
                onClick={handleNext}
                className="iron-btn flex h-6 w-6 items-center justify-center rounded"
              >
                <SkipForward className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setShuffle((v) => !v)}
                title="Toggle Shuffle"
                className={`ml-0.5 flex h-6 w-6 items-center justify-center rounded border ${
                  shuffle
                    ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200'
                    : 'border-[#b68737]/35 bg-[#121820] text-[#9b8e77]'
                }`}
              >
                <Shuffle className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={cycleLoopMode}
                title={`Loop: ${loopMode}`}
                className={`flex h-6 w-6 items-center justify-center rounded border ${
                  loopMode !== 'off'
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                    : 'border-[#b68737]/35 bg-[#121820] text-[#9b8e77]'
                }`}
              >
                {loopMode === 'track' ? (
                  <Repeat1 className="h-3 w-3" />
                ) : (
                  <Repeat className="h-3 w-3" />
                )}
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMuted((v) => !v)}
                className="text-amber-300"
                title="Mute Background Music"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="h-3.5 w-3.5 text-red-300" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </button>
              <input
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
                className="h-1.5 w-14 cursor-pointer accent-amber-400"
              />
            </div>
          </div>

          {/* Dedicated Fanfare Audio Channel Controls (3.2) */}
          <div className="mt-2 flex items-center justify-between border-t border-[#b68737]/20 pt-1.5 text-[10px]">
            <span className="flex items-center gap-1 text-[#b7aa92]">
              Fanfare Layer ({audioBus.getFanfareCount()} clips)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                id="fanfare-mute-btn"
                type="button"
                onClick={() => audioBus.toggleFanfareMute()}
                title={fanfareMuted ? 'Unmute Fanfare Layer' : 'Mute Fanfare Layer'}
                className="text-cyan-300 hover:text-cyan-200"
              >
                {fanfareMuted ? (
                  <BellOff className="h-3.5 w-3.5 text-red-300" />
                ) : (
                  <Bell className="h-3.5 w-3.5" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={fanfareMuted ? 0 : fanfareVol}
                onChange={(e) => audioBus.setFanfareVolume(Number(e.target.value))}
                aria-label="Fanfare volume"
                className="h-1.5 w-14 cursor-pointer accent-cyan-400"
              />
            </div>
          </div>

          {tracks.length === 0 ? (
            <div className="mt-1.5 text-[10px] text-[#8d816c]">
              Drop audio into <span className="font-mono-gauge text-cyan-300/90">public/music/{selectedFolder}/</span> or{' '}
              <span className="font-mono-gauge text-amber-300/90">Fanfare/</span>
            </div>
          ) : playbackError ? (
            <div className="mt-1 text-[10px] text-amber-300">{playbackError}</div>
          ) : null}
        </div>
      )}
    </div>
  )
}
