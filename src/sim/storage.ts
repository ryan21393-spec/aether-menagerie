import { createDefaultFloraForTier } from '../data'
import { createInitialParkState, SAVE_VERSION } from './engine'
import type { ParkState } from './types'

const STORAGE_KEY = 'aether_menagerie_park_v1'

export function loadParkState(): ParkState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return createInitialParkState()
    const parsed = JSON.parse(raw) as ParkState
    if (
      !parsed ||
      parsed.version !== SAVE_VERSION ||
      !Array.isArray(parsed.tiles) ||
      !parsed.enclosures ||
      !parsed.creatures
    ) {
      return createInitialParkState()
    }
    // Migrate older saves seamlessly by seeding tier-appropriate flora if missing
    for (const enc of Object.values(parsed.enclosures)) {
      if (!enc.flora) {
        enc.flora = createDefaultFloraForTier(enc.tier)
      }
    }
    return parsed
  } catch {
    return createInitialParkState()
  }
}

export function saveParkState(state: ParkState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearParkState(): ParkState {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage errors
  }
  return createInitialParkState()
}
