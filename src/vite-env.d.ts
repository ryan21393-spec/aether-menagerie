/// <reference types="vite/client" />

declare module 'virtual:music-manifest' {
  export interface MusicTrack {
    name: string
    filename: string
    url: string
  }
  export const MUSIC_PLAYLISTS: Record<string, MusicTrack[]>
  export const FANFARE_TRACKS: MusicTrack[]
  export default MUSIC_PLAYLISTS
}

declare module 'virtual:tilepacks-manifest' {
  export interface TilePackEntry {
    id: string
    name: string
    description: string
    sprites: Record<string, string>
  }
  export const TILE_PACKS: TilePackEntry[]
  export default TILE_PACKS
}
