import type { ContainmentTier, CreatureTrait, FloraId, MaturationStage } from '../data'

export type SimulationSpeed = 0 | 1 | 5 | 20

export type TileKind = 'empty' | 'path' | 'enclosure' | 'dock' | 'gate'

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
  /** Number of days remaining before an automatic crew patches minor breaches if player doesn't intervene */
  breachDaysRemaining: number
}

export interface OwnedCreature {
  id: string
  speciesId: string
  nickname: string
  trait: CreatureTrait
  generation: number
  enclosureId: string | null
  acquiredDay: number
}

export type ExpeditionZoneId = 'misty_moors' | 'aether_ruins' | 'abyssal_spire'

export interface ExpeditionZone {
  id: ExpeditionZoneId
  name: string
  durationDays: number
  costCash: number
  costResearch: number
  speciesPool: string[]
  soilCoreRange: [number, number]
  researchRange: [number, number]
  dangerLabel: string
  description: string
}

export interface ActiveExpedition {
  zoneId: ExpeditionZoneId
  departedDay: number
  durationDays: number
  progressDays: number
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

export interface ParkState {
  version: number
  day: number
  /** Fractional progress toward the next day [0, 1) */
  dayProgress: number
  cash: number
  researchPoints: number
  soilCores: number
  gridSize: number
  tiles: ParkTile[]
  enclosures: Record<string, Enclosure>
  creatures: Record<string, OwnedCreature>
  discoveredSpecies: string[]
  activeExpedition: ActiveExpedition | null
  lockdownDays: number
  panicDays: number
  totalBreaches: number
  totalSyntheses: number
  logs: EventLogEntry[]
  lastDailySummary: DailyEconomySummary
  nextIdCounter: number
}
