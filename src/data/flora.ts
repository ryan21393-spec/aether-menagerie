import floraJson from './flora.json'
import type { ContainmentTier, FloraId, FloraRow } from './types'

export const FLORA_TABLE: readonly FloraRow[] = floraJson as FloraRow[]

export const FLORA_BY_ID: Readonly<Record<FloraId, FloraRow>> = Object.fromEntries(
  FLORA_TABLE.map((row) => [row.id, row]),
) as Record<FloraId, FloraRow>

export const MAX_ENCLOSURE_FLORA = 12

export function getFloraById(id: FloraId): FloraRow {
  const found = FLORA_BY_ID[id]
  if (!found) {
    throw new Error(`Unknown flora id: ${id}`)
  }
  return found
}

export function createDefaultFloraForTier(tier: ContainmentTier): Partial<Record<FloraId, number>> {
  if (tier === 'Supermax') {
    return {
      blight_thorn: 3,
      conifer_pine: 1,
    }
  }
  if (tier === 'Research') {
    return {
      glow_fungi: 2,
      crystal_reed: 1,
      water_fern: 1,
    }
  }
  return {
    grass_tuft: 2,
    berry_bush: 1,
    broadleaf_tree: 1,
  }
}
