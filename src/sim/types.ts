import type {
  ContainmentTier,
  CreatureTrait,
  FloraId,
  HealthTier,
  LifeStage,
  MaturationStage,
  MorphProfile,
  SpeciesFamily,
  UiTone,
  WeatherId,
} from '../data'

export type SimulationSpeed = 0 | 1 | 5 | 20

export type TileKind = 'empty' | 'path' | 'enclosure' | 'dock' | 'gate' | 'arena' | 'amphitheater'

export interface ParkTile {
  x: number
  y: number
  kind: TileKind
  enclosureId?: string
}

export interface Enclosure {
  id: string
  x: number
  y: number
  tier: ContainmentTier
  name: string
  /** 0 to 100 percentage */
  agePct: number
  /** 0 to 100 percentage */
  integrity: number
  /** Installed upgrade IDs from enclosureUpgrades.json */
  upgrades: string[]
  /** Planted flora counts keyed by FloraId */
  flora: Partial<Record<FloraId, number>>
  /** Assigned creature ID or null */
  creatureId: string | null
  /** Active breach state until emergency re-containment */
  isBreached: boolean
  breachDaysRemaining: number
}

export interface CreatureHealthBreakdown {
  score: number
  tier: HealthTier
  environmentScore: number
  zooStateScore: number
  balanceScore: number
  foragingEfficiency: number
  warnings: string[]
}

export interface CreatureChimeraData {
  parentASpeciesId: string
  parentBSpeciesId: string
  customName: string
  secondaryFamily: SpeciesFamily
  blendColor: string
  secondaryMorphProfile: MorphProfile
  isSignature: boolean
}

export interface OwnedCreature {
  id: string
  speciesId: string
  nickname: string
  trait: CreatureTrait
  generation: number
  enclosureId: string | null
  acquiredDay: number
  /** Age in in-game days (synced with 30-min day/night cycle) */
  ageDays: number
  /** Dynamic 0-100 health / calibration condition */
  health: number
  /** Combat/show progression */
  xp: number
  bonusAttack: number
  bonusDefense: number
  bonusSpeed: number
  arenaWins: number
  showCount: number
  /** Dual synthesis customization (3.13) */
  magicInfusionId?: string | null
  geneticSpliceIds?: string[]
  synthesisInstability?: number
  /** Unlocked unique ability IDs (3.15) */
  unlockedAbilities: string[]
  /** Equipped holiday skin ID (3.12) */
  holidaySkinId?: string | null
  /** Cross-species chimera metadata (3.21 / 3.22) */
  chimera?: CreatureChimeraData | null
}

export type ExpeditionZoneId = 'misty_moors' | 'aether_ruins' | 'abyssal_spire'

export interface ExpeditionZone {
  id: ExpeditionZoneId
  name: string
  /** 1 full in-game day (30 real minutes at 1x speed) */
  durationDays: number
  costCash: number
  costResearch: number
  speciesPool: string[]
  floraPool: FloraId[]
  soilCoreRange: [number, number]
  researchRange: [number, number]
  salvageRange: [number, number]
  dangerLabel: string
  description: string
}

export type ExpeditionNodeKind = 'flora' | 'creature' | 'salvage' | 'soil_core'

export interface ExpeditionMapNode {
  id: string
  kind: ExpeditionNodeKind
  x: number
  y: number
  label: string
  icon: string
  floraId?: FloraId
  speciesId?: string
  amount?: number
  collected: boolean
}

export interface ExpeditionCargo {
  flora: Partial<Record<FloraId, number>>
  capturedSpeciesIds: string[]
  salvage: number
  soilCores: number
  researchPoints: number
}

export interface ActiveExpedition {
  zoneId: ExpeditionZoneId
  departedDay: number
  durationDays: number
  /** Fractional days elapsed [0, durationDays] */
  progressDays: number
  roverX: number
  roverY: number
  nodes: ExpeditionMapNode[]
  cargo: ExpeditionCargo
}

export interface BestiaryEntry {
  speciesId: string
  sighted: boolean
  habitatDiet: boolean
  healthBehavior: boolean
  combatShow: boolean
  discoveredAbilities: string[]
}

export interface ChimeraBestiaryRecord {
  id: string
  name: string
  parentASpeciesId: string
  parentBSpeciesId: string
  primaryFamily: string
  secondaryFamily: string
  discoveredDay: number
  abilities: string[]
}

export interface GiftBoxDrop {
  id: string
  x: number
  y: number
  spawnedDay: number
}

export interface PlacedHolidayDecoration {
  id: string
  decorationId: string
  x: number
  y: number
}

export interface SantaVisitState {
  /** Elapsed active game seconds (respecting pause & speed) */
  elapsedActiveSec: number
  /** Next scheduled visit at elapsedActiveSec (300s first visit, then +900s each) */
  nextVisitAtSec: number
  /** Non-null while Santa's sleigh is visibly flying across the park sky */
  sleighFlightProgress: number | null
  visitsCompleted: number
}

export interface RivalZooLiveState {
  id: string
  appeal: number
  showRevenue: number
  arenaWins: number
  trend: 'up' | 'steady' | 'down'
}

export interface RivalBroadcastItem {
  id: string
  rivalId: string
  sceneType: 'sparring' | 'show' | 'unveiling' | 'storm_breach' | 'holiday_gala'
  day: number
  headline: string
  ticker: string
  caption: string
  speciesId: string
  challengeRewardCash: number
  challengeRewardRp: number
  resolved: boolean
  studied: boolean
}

export interface RivalStatusLog {
  id: string
  day: number
  rivalId: string
  text: string
}

export interface TutorialProgress {
  completedIds: string[]
  dismissed: boolean
}

export interface ParkSettings {
  christmasEnabled: boolean
  sarcasticTone: UiTone
  weatherOverride: WeatherId | 'auto'
  tilePackId: string
}

export interface EventLogEntry {
  id: string
  day: number
  severity: 'info' | 'success' | 'warning' | 'danger'
  message: string
}

export interface DailyEconomySummary {
  guestTickets: number
  defenseContracts: number
  researchIncome: number
  upkeep: number
  netCash: number
  guestAppealTotal: number
  leakedDreadTotal: number
  visitorCount: number
  threatLevel: number
  threatLabel: 'LOW' | 'GUARDED' | 'ELEVATED' | 'CRITICAL' | 'LOCKDOWN'
  activeLockdown: boolean
  activeBreaches: number
}

export interface EnclosureMetrics {
  stage: MaturationStage
  growthRateMultiplier: number
  dailyGrowthPct: number
  isAgitated: boolean
  agitationReasons: string[]
  netDrainPerDay: number
  passiveRepairPerDay: number
  dailyTicketContribution: number
  dailyDefenseGrant: number
  dailyResearchYield: number
  dailyUpkeep: number
  effectiveAppeal: number
  leakedDread: number
}

export interface ComputedCreatureStats {
  attack: number
  defense: number
  speed: number
  appeal: number
  lifeStage: LifeStage
  stageDisplayLabel: string
  scaleFactor: number
  dorsalSpikeLevel: number
  wingScale: number
  auraRadiusMult: number
  agitationMult: number
}

export interface ParkState {
  version: number
  day: number
  /** Fractional progress toward the next day [0, 1); 1 full day = 30 real min at 1x */
  dayProgress: number
  cash: number
  researchPoints: number
  soilCores: number
  /** Salvage/relics gathered from Expeditions for Automaton crafting */
  salvage: number
  /** Harvested wild flora from Expedition Map ready to plant for free */
  floraInventory: Partial<Record<FloraId, number>>
  gridSize: number
  tiles: ParkTile[]
  enclosures: Record<string, Enclosure>
  creatures: Record<string, OwnedCreature>
  discoveredSpecies: string[]
  bestiary: Record<string, BestiaryEntry>
  discoveredChimeras: ChimeraBestiaryRecord[]
  activeExpedition: ActiveExpedition | null
  /** Weather state */
  weather: WeatherId
  weatherCycleTimerSec: number
  /** Holiday / Santa systems */
  santa: SantaVisitState
  giftBoxes: GiftBoxDrop[]
  holidayDecorInventory: Record<string, number>
  placedHolidayDecorations: PlacedHolidayDecoration[]
  unlockedHolidaySkins: string[]
  /** Arena & Show stats/cooldowns */
  totalArenaWins: number
  totalShowRevenue: number
  showCooldownSec: number
  activeShowAnim: {
    creatureId: string
    remainingSec: number
    isIncident: boolean
  } | null
  /** Rivals & Broadcasts */
  rivals: Record<string, RivalZooLiveState>
  broadcasts: RivalBroadcastItem[]
  rivalLogs: RivalStatusLog[]
  unreadBroadcasts: number
  /** Guided onboarding tasks */
  tutorial: TutorialProgress
  /** User preferences persisted in save */
  settings: ParkSettings
  lockdownDays: number
  panicDays: number
  totalBreaches: number
  totalSyntheses: number
  logs: EventLogEntry[]
  lastDailySummary: DailyEconomySummary
  nextIdCounter: number
}
