import type { ContainmentTier } from '../data'
import type { ExpeditionZone } from './types'

export const GRID_SIZE = 8
/** 1 full in-game day = 30 real-world minutes (1800s) at 1x normal speed */
export const REAL_SECONDS_PER_DAY_1X = 1800
/** Daylight = first 20 min (2/3 of day); Night = last 10 min (1/3 of day) */
export const DAYLIGHT_FRACTION = 2 / 3

export const SANTA_FIRST_VISIT_SEC = 5 * 60 // 5 minutes into a new game
export const SANTA_REPEAT_INTERVAL_SEC = 15 * 60 // every 15 minutes after

export const BASE_GROWTH_PCT_PER_DAY = 3.2
export const SOIL_CORE_BOOST_PCT = 25
export const BASE_PASSIVE_REPAIR_PER_DAY = 7
export const SYNTHESIS_CASH_COST = 120
export const SYNTHESIS_RP_COST = 10

export const ARENA_COST_CASH = 420
export const AMPHITHEATER_COST_CASH = 480
export const PATH_COST = 20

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

/** All expeditions last 1 full in-game day (30 real minutes at 1x speed) */
export const EXPEDITION_ZONES: readonly ExpeditionZone[] = [
  {
    id: 'misty_moors',
    name: 'Misty Moorlands',
    durationDays: 1,
    costCash: 140,
    costResearch: 0,
    speciesPool: ['brass_fawn', 'wisp_moth', 'cinder_newt', 'sky_pegasus', 'moss_stag', 'aether_owl'],
    floraPool: ['grass_tuft', 'berry_bush', 'broadleaf_tree', 'water_fern'],
    soilCoreRange: [1, 2],
    researchRange: [14, 24],
    salvageRange: [1, 3],
    dangerLabel: 'Low Risk',
    description:
      'Fog-shrouded heathland rich in Sanctuary wildlife (including Aether Pegasus), meadow flora, and brass salvage.',
  },
  {
    id: 'aether_ruins',
    name: 'Sunken Aether Ruins',
    durationDays: 1,
    costCash: 320,
    costResearch: 0,
    speciesPool: [
      'gloom_lynx',
      'gilded_griffin',
      'tempest_drake',
      'mirage_kitsune',
      'basalt_golem',
      'sky_pegasus',
    ],
    floraPool: ['glow_fungi', 'crystal_reed', 'water_fern', 'conifer_pine'],
    soilCoreRange: [1, 3],
    researchRange: [30, 50],
    salvageRange: [2, 5],
    dangerLabel: 'Moderate Risk',
    description:
      'Collapsed clockwork viaducts sheltering Research entities, glowing fungi, and prime Automaton salvage.',
  },
  {
    id: 'abyssal_spire',
    name: 'Abyssal Trench Spire',
    durationDays: 1,
    costCash: 580,
    costResearch: 15,
    speciesPool: [
      'miasma_hound',
      'cinder_wyrm',
      'chronos_sphinx',
      'iron_manticore',
      'solar_leviathan',
      'abyss_kraken',
    ],
    floraPool: ['blight_thorn', 'glow_fungi', 'crystal_reed', 'conifer_pine'],
    soilCoreRange: [2, 3],
    researchRange: [55, 90],
    salvageRange: [4, 7],
    dangerLabel: 'Extreme Risk',
    description:
      'Deep-rift obelisk harboring Crucible Dragons, Abyssal anomalies, blighted flora, and rare relic salvage.',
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
  'Zephyr',
  'Ember',
]
