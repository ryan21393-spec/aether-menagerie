/// <reference types="vite/client" />

declare module 'virtual:music-manifest' {
  export interface MusicTrack {
    name: string
    filename: string
    url: string
  }
  export const MUSIC_PLAYLISTS: Record<string, MusicTrack[]>
  export default MUSIC_PLAYLISTS
}
