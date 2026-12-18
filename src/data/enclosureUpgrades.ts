import upgradesJson from './enclosureUpgrades.json'
import type { EnclosureUpgradeRow } from './types'

export const ENCLOSURE_UPGRADES_TABLE: readonly EnclosureUpgradeRow[] =
  upgradesJson as EnclosureUpgradeRow[]

export const UPGRADE_BY_ID: Readonly<Record<string, EnclosureUpgradeRow>> = Object.fromEntries(
  ENCLOSURE_UPGRADES_TABLE.map((row) => [row.id, row]),
)

export function getUpgradeById(id: string): EnclosureUpgradeRow {
  const found = UPGRADE_BY_ID[id]
  if (!found) {
    throw new Error(`Unknown enclosure upgrade id: ${id}`)
  }
  return found
}
