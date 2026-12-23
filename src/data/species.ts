import creatureTypesJson from './creatureTypes.json'
import speciesJson from './species.json'
import type { CreatureTypeRow, SpeciesRow } from './types'

const DEV_OVERRIDES_KEY = 'aether_menagerie_dev_overrides_v1'

export interface DevDataOverrides {
  species: Record<string, SpeciesRow>
  creatureTypes: Record<string, CreatureTypeRow>
}

export const BASE_SPECIES_TABLE: readonly SpeciesRow[] = speciesJson as SpeciesRow[]
export const BASE_CREATURE_TYPES_TABLE: readonly CreatureTypeRow[] =
  creatureTypesJson as CreatureTypeRow[]

let cachedOverrides: DevDataOverrides | null = null

export function loadDevOverrides(): DevDataOverrides {
  if (cachedOverrides) return cachedOverrides
  try {
    const raw = window.localStorage.getItem(DEV_OVERRIDES_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DevDataOverrides>
      cachedOverrides = {
        species: parsed.species ?? {},
        creatureTypes: parsed.creatureTypes ?? {},
      }
      return cachedOverrides
    }
  } catch {
    // Ignore storage errors
  }
  cachedOverrides = { species: {}, creatureTypes: {} }
  return cachedOverrides
}

export function saveDevOverrides(overrides: DevDataOverrides): void {
  cachedOverrides = overrides
  try {
    window.localStorage.setItem(DEV_OVERRIDES_KEY, JSON.stringify(overrides))
  } catch {
    // Ignore quota errors
  }
}

export function resetDevOverrides(): DevDataOverrides {
  cachedOverrides = { species: {}, creatureTypes: {} }
  try {
    window.localStorage.removeItem(DEV_OVERRIDES_KEY)
  } catch {
    // Ignore errors
  }
  return cachedOverrides
}

export function getAllSpecies(): SpeciesRow[] {
  const overrides = loadDevOverrides().species
  const merged = new Map<string, SpeciesRow>()
  for (const row of BASE_SPECIES_TABLE) {
    merged.set(row.id, overrides[row.id] ?? row)
  }
  for (const [id, custom] of Object.entries(overrides)) {
    if (!merged.has(id)) merged.set(id, custom)
  }
  return Array.from(merged.values())
}

export function getAllCreatureTypes(): CreatureTypeRow[] {
  const overrides = loadDevOverrides().creatureTypes
  const merged = new Map<string, CreatureTypeRow>()
  for (const row of BASE_CREATURE_TYPES_TABLE) {
    merged.set(row.id, overrides[row.id] ?? row)
  }
  for (const [id, custom] of Object.entries(overrides)) {
    if (!merged.has(id)) merged.set(id, custom)
  }
  return Array.from(merged.values())
}

export function getCreatureTypeById(id: string): CreatureTypeRow {
  const all = getAllCreatureTypes()
  return all.find((t) => t.id === id) ?? BASE_CREATURE_TYPES_TABLE[0]
}

// Keep static export for UE5 export modal & read-only references
export const SPECIES_TABLE: readonly SpeciesRow[] = BASE_SPECIES_TABLE

export const SPECIES_BY_ID: Readonly<Record<string, SpeciesRow>> = Object.fromEntries(
  BASE_SPECIES_TABLE.map((row) => [row.id, row]),
)

export function getSpeciesById(id: string): SpeciesRow {
  const overrides = loadDevOverrides().species
  if (overrides[id]) return overrides[id]
  const found = SPECIES_BY_ID[id]
  if (found) return found
  // Graceful fallback to prevent crash on deleted custom species
  return BASE_SPECIES_TABLE[0]
}
