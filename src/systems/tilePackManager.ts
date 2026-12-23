import { TILE_PACKS, type TilePackEntry } from 'virtual:tilepacks-manifest'

export const PROCEDURAL_PACK_ID = 'procedural'
const TILEPACK_STORAGE_KEY = 'aether_menagerie_tilepack_v1'

export interface AvailableTilePack {
  id: string
  name: string
  description: string
  spriteCount: number
  sprites: Record<string, string>
}

export function getAvailableTilePacks(): AvailableTilePack[] {
  const builtIn: AvailableTilePack = {
    id: PROCEDURAL_PACK_ID,
    name: 'Procedural (Default)',
    description: 'Built-in Victorian arcanepunk procedural Canvas renderer.',
    spriteCount: 0,
    sprites: {},
  }
  const custom: AvailableTilePack[] = TILE_PACKS.map((p: TilePackEntry) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    spriteCount: Object.keys(p.sprites).length,
    sprites: p.sprites,
  }))
  return [builtIn, ...custom]
}

export function loadSelectedTilePackId(): string {
  try {
    const saved = window.localStorage.getItem(TILEPACK_STORAGE_KEY)
    if (saved && getAvailableTilePacks().some((p) => p.id === saved)) {
      return saved
    }
  } catch {
    // Ignore storage errors
  }
  return PROCEDURAL_PACK_ID
}

export function saveSelectedTilePackId(packId: string): void {
  try {
    window.localStorage.setItem(TILEPACK_STORAGE_KEY, packId)
  } catch {
    // Ignore storage errors
  }
}

class TilePackSpriteCache {
  private cache = new Map<string, HTMLImageElement | 'loading' | 'error'>()

  /**
   * Attempts to retrieve a loaded sprite for any candidate key in priority order
   * (e.g. ['creatures/cinder_wyrm_Elder', 'creatures/cinder_wyrm']).
   * Returns null if not available yet or missing, allowing immediate procedural fallback.
   */
  getSprite(packId: string, candidateKeys: string[]): HTMLImageElement | null {
    if (!packId || packId === PROCEDURAL_PACK_ID) return null
    const pack = TILE_PACKS.find((p) => p.id === packId)
    if (!pack) return null

    for (const key of candidateKeys) {
      const url = pack.sprites[key]
      if (!url) continue
      const cacheKey = `${packId}::${key}`
      const existing = this.cache.get(cacheKey)
      if (existing instanceof HTMLImageElement) {
        return existing
      }
      if (existing === 'loading' || existing === 'error') {
        continue
      }
      this.cache.set(cacheKey, 'loading')
      const img = new Image()
      img.onload = () => {
        this.cache.set(cacheKey, img)
      }
      img.onerror = () => {
        this.cache.set(cacheKey, 'error')
      }
      img.src = url
    }
    return null
  }
}

export const tilePackCache = new TilePackSpriteCache()
