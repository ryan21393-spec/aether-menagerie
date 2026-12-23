import { FANFARE_TRACKS } from 'virtual:music-manifest'

const FANFARE_PREFS_KEY = 'aether_menagerie_fanfare_v1'

interface FanfarePrefs {
  volume: number
  muted: boolean
}

type DuckListener = (ducked: boolean) => void

class AudioBus {
  private prefs: FanfarePrefs
  private fanfareAudio: HTMLAudioElement | null = null
  private duckListeners = new Set<DuckListener>()
  private prefListeners = new Set<() => void>()
  private activeDucks = 0

  constructor() {
    this.prefs = this.loadPrefs()
  }

  private loadPrefs(): FanfarePrefs {
    try {
      const raw = window.localStorage.getItem(FANFARE_PREFS_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<FanfarePrefs>
        return {
          volume: typeof parsed.volume === 'number' ? parsed.volume : 0.72,
          muted: Boolean(parsed.muted),
        }
      }
    } catch {
      // Ignore storage errors
    }
    return { volume: 0.72, muted: false }
  }

  private savePrefs() {
    try {
      window.localStorage.setItem(FANFARE_PREFS_KEY, JSON.stringify(this.prefs))
    } catch {
      // Ignore storage errors
    }
    for (const cb of this.prefListeners) cb()
  }

  getFanfareCount(): number {
    return FANFARE_TRACKS.length
  }

  getFanfareVolume(): number {
    return this.prefs.volume
  }

  isFanfareMuted(): boolean {
    return this.prefs.muted
  }

  setFanfareVolume(volume: number) {
    this.prefs.volume = Math.max(0, Math.min(1, volume))
    if (this.prefs.volume > 0 && this.prefs.muted) this.prefs.muted = false
    if (this.fanfareAudio) {
      this.fanfareAudio.volume = this.prefs.muted ? 0 : this.prefs.volume
    }
    this.savePrefs()
  }

  toggleFanfareMute() {
    this.prefs.muted = !this.prefs.muted
    if (this.fanfareAudio) {
      this.fanfareAudio.volume = this.prefs.muted ? 0 : this.prefs.volume
    }
    this.savePrefs()
  }

  subscribeDucking(listener: DuckListener): () => void {
    this.duckListeners.add(listener)
    return () => {
      this.duckListeners.delete(listener)
    }
  }

  subscribePrefs(listener: () => void): () => void {
    this.prefListeners.add(listener)
    return () => {
      this.prefListeners.delete(listener)
    }
  }

  private notifyDucking(ducked: boolean) {
    for (const cb of this.duckListeners) cb(ducked)
  }

  /**
   * Plays a celebratory fanfare clip from public/music/Fanfare/ on a dedicated
   * audio channel layered over ambient background music with brief volume ducking.
   * Gracefully no-ops if public/music/Fanfare/ is empty or muted.
   */
  playFanfare(seedHint?: string): void {
    if (this.prefs.muted || this.prefs.volume <= 0) return
    if (FANFARE_TRACKS.length === 0) return

    let idx = Math.floor(Math.random() * FANFARE_TRACKS.length)
    if (seedHint && FANFARE_TRACKS.length > 1) {
      let hash = 0
      for (let i = 0; i < seedHint.length; i++) hash = (hash * 31 + seedHint.charCodeAt(i)) | 0
      idx = Math.abs(hash) % FANFARE_TRACKS.length
    }
    const track = FANFARE_TRACKS[idx]
    if (!track) return

    try {
      const audio = new Audio(track.url)
      audio.volume = this.prefs.volume
      this.fanfareAudio = audio

      this.activeDucks += 1
      this.notifyDucking(true)

      const releaseDuck = () => {
        this.activeDucks = Math.max(0, this.activeDucks - 1)
        if (this.activeDucks === 0) {
          this.notifyDucking(false)
        }
      }

      audio.addEventListener('ended', releaseDuck, { once: true })
      audio.addEventListener('error', releaseDuck, { once: true })
      audio.play().catch(releaseDuck)
    } catch {
      // Ignore browser autoplay restrictions gracefully
    }
  }
}

export const audioBus = new AudioBus()
