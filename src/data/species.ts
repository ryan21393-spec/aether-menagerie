import speciesJson from './species.json'
import type { SpeciesRow } from './types'

export const SPECIES_TABLE: readonly SpeciesRow[] = speciesJson as SpeciesRow[]

export const SPECIES_BY_ID: Readonly<Record<string, SpeciesRow>> = Object.fromEntries(
  SPECIES_TABLE.map((row) => [row.id, row]),
)

export function getSpeciesById(id: string): SpeciesRow {
  const found = SPECIES_BY_ID[id]
  if (!found) {
    throw new Error(`Unknown species id: ${id}`)
  }
  return found
}
