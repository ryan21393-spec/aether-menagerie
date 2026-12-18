import type { ContainmentTier } from '../data'
import type { ExpeditionZone } from './types'

export const GRID_SIZE = 8
export const BASE_GROWTH_PCT_PER_DAY = 2.6
export const SOIL_CORE_BOOST_PCT = 25
export const BASE_PASSIVE_REPAIR_PER_DAY = 6
export const SYNTHESIS_CASH_COST = 120
export const SYNTHESIS_RP_COST = 10

export interface EnclosureBlueprint {
  tier: ContainmentTier
  name: string
  shortLabel: string
  costCash: number
  costResearch: number
  baseUpkeep: number
  excludesGuests: boolean
  description: string
  accentHex: string
}

export const ENCLOSURE_BLUEPRINTS: Readonly<Record<ContainmentTier, EnclosureBlueprint>> = {
  Sanctuary: {
    tier: 'Sanctuary',
    name: 'Sanctuary Paddock',
    shortLabel: 'Sanctuary',
    costCash: 180,
    costResearch: 0,
    baseUpkeep: 5,
    excludesGuests: false,
    description:
      'Open brass-fenced garden welcoming park visitors. Earns Guest Ticket revenue from Appeal minus Dread.',
    accentHex: '#34d399',
  },
  Research: {
    tier: 'Research',
    name: 'Arcane Conservatory',
    shortLabel: 'Research',
    costCash: 360,
    costResearch: 0,
    baseUpkeep: 12,
    excludesGuests: false,
    description:
      'Riveted glass-and-copper dome blending modest public viewing with dedicated arcane telemetry (+RP).',
    accentHex: '#22d3ee',
  },
  Supermax: {
    tier: 'Supermax',
    name: 'Supermax Isolation Vault',
    shortLabel: 'Supermax',
    costCash: 640,
    costResearch: 20,
    baseUpkeep: 26,
    excludesGuests: true,
    description:
      'Sealed iron monolith that excludes guests (blocks Dread Aura) and pays Admiralty Defense Contracts at 100% containment.',
    accentHex: '#f59e0b',
  },
}

export const PATH_COST = 20

export const EXPEDITION_ZONES: readonly ExpeditionZone[] = [
  {
    id: 'misty_moors',
    name: 'Misty Moorlands',
    durationDays: 4,
    costCash: 140,
    costResearch: 0,
    speciesPool: ['brass_fawn', 'wisp_moth', 'cinder_newt', 'moss_stag', 'aether_owl'],
    soilCoreRange: [1, 2],
    researchRange: [12, 22],
    dangerLabel: 'Low Risk',
    description: 'Fog-shrouded heathland rich in Sanctuary wildlife and fertile humus cores.',
  },
  {
    id: 'aether_ruins',
    name: 'Sunken Aether Ruins',
    durationDays: 7,
    costCash: 320,
    costResearch: 0,
    speciesPool: [
      'gloom_lynx',
      'gilded_griffin',
      'tempest_drake',
      'mirage_kitsune',
      'basalt_golem',
    ],
    soilCoreRange: [1, 3],
    researchRange: [28, 48],
    dangerLabel: 'Moderate Risk',
    description: 'Collapsed clockwork viaducts sheltering volatile Research-tier entities.',
  },
  {
    id: 'abyssal_spire',
    name: 'Abyssal Trench Spire',
    durationDays: 10,
    costCash: 580,
    costResearch: 15,
    speciesPool: [
      'miasma_hound',
      'chronos_sphinx',
      'iron_manticore',
      'solar_leviathan',
      'abyss_kraken',
    ],
    soilCoreRange: [2, 3],
    researchRange: [55, 90],
    dangerLabel: 'Extreme Risk',
    description: 'Deep-rift obelisk harboring malevolent Supermax anomalies prized by the Admiralty.',
  },
]

export const NICKNAME_PREFIXES = [
  'Aether',
  'Brass',
  'Cinder',
  'Vesper',
  'Copper',
  'Nox',
  'Gilded',
  'Soot',
  'Quill',
  'Mire',
  'Opal',
  'Tarnish',
  'Wick',
  'Prism',
]
