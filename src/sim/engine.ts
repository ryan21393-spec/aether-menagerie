import {
  classifyEnclosureHabitat,
  createDefaultFloraForTier,
  getFloraById,
  getMaturationStage,
  getMaturationStageIndex,
  getSpeciesById,
  getTierIndex,
  getUpgradeById,
  MAX_ENCLOSURE_FLORA,
  resolveFusion,
  TRAIT_EFFECTS,
  type ContainmentTier,
  type CreatureTrait,
  type FloraId,
} from '../data'
import {
  BASE_GROWTH_PCT_PER_DAY,
  BASE_PASSIVE_REPAIR_PER_DAY,
  ENCLOSURE_BLUEPRINTS,
  EXPEDITION_ZONES,
  GRID_SIZE,
  NICKNAME_PREFIXES,
  PATH_COST,
  SOIL_CORE_BOOST_PCT,
  SYNTHESIS_CASH_COST,
  SYNTHESIS_RP_COST,
} from './config'
import type {
  DailyEconomySummary,
  Enclosure,
  EnclosureMetrics,
  EventLogEntry,
  ExpeditionZoneId,
  OwnedCreature,
  ParkState,
  ParkTile,
} from './types'

export const SAVE_VERSION = 1

export function tileIndex(x: number, y: number, size = GRID_SIZE): number {
  return y * size + x
}

export function getTile(state: ParkState, x: number, y: number): ParkTile | undefined {
  if (x < 0 || y < 0 || x >= state.gridSize || y >= state.gridSize) return undefined
  return state.tiles[tileIndex(x, y, state.gridSize)]
}

function makeLog(
  day: number,
  severity: EventLogEntry['severity'],
  message: string,
  idNum: number,
): EventLogEntry {
  return {
    id: `log_${idNum}`,
    day,
    severity,
    message,
  }
}

function appendLog(
  logs: EventLogEntry[],
  day: number,
  severity: EventLogEntry['severity'],
  message: string,
  idNum: number,
): EventLogEntry[] {
  return [makeLog(day, severity, message, idNum), ...logs].slice(0, 40)
}

function generateNickname(speciesName: string, counter: number): string {
  const prefix = NICKNAME_PREFIXES[counter % NICKNAME_PREFIXES.length]
  const noun = speciesName.split(' ').pop() ?? 'Specimen'
  return `${prefix} ${noun}`
}

export function computeEnclosureMetrics(
  enclosure: Enclosure,
  creature: OwnedCreature | null,
  activeLockdown: boolean,
): EnclosureMetrics {
  const stage = getMaturationStage(enclosure.agePct)
  const blueprint = ENCLOSURE_BLUEPRINTS[enclosure.tier]

  let growthRateMultiplier = 1.0
  let drainReductionPct = 0
  let passiveRepairPerDay = BASE_PASSIVE_REPAIR_PER_DAY
  let dreadMitigationPct = 0
  let appealBonusPct = 0
  let researchBonusPct = 0
  let upgradeUpkeep = 0

  for (const upgId of enclosure.upgrades) {
    const upg = getUpgradeById(upgId)
    growthRateMultiplier += upg.growthRateBonus
    drainReductionPct += upg.drainReductionPct
    passiveRepairPerDay += upg.passiveRepairPerDay
    dreadMitigationPct += upg.dreadMitigationPct
    appealBonusPct += upg.appealBonusPct
    researchBonusPct += upg.researchBonusPct
    upgradeUpkeep += upg.upkeepCost
  }

  // Cap total reductions sensibly so agitation still matters without upgrades/stage match
  drainReductionPct = Math.min(82, drainReductionPct)
  dreadMitigationPct = Math.min(70, dreadMitigationPct)

  if (!creature) {
    return {
      stage,
      growthRateMultiplier,
      dailyGrowthPct: BASE_GROWTH_PCT_PER_DAY * growthRateMultiplier,
      isAgitated: false,
      agitationReasons: [],
      netDrainPerDay: 0,
      passiveRepairPerDay,
      dailyTicketContribution: 0,
      dailyDefenseGrant: 0,
      dailyResearchYield: 0,
      dailyUpkeep: blueprint.baseUpkeep + upgradeUpkeep,
      effectiveAppeal: 0,
      leakedDread: 0,
    }
  }

  const species = getSpeciesById(creature.speciesId)
  const traitFx = TRAIT_EFFECTS[creature.trait]
  growthRateMultiplier += traitFx.enclosureGrowthBonus

  const currentStageIdx = getMaturationStageIndex(stage)
  const reqStageIdx = getMaturationStageIndex(species.requiredMaturationStage)
  const stageGap = Math.max(0, reqStageIdx - currentStageIdx)

  const currentTierIdx = getTierIndex(enclosure.tier)
  const reqTierIdx = getTierIndex(species.tier)
  const tierGap = Math.max(0, reqTierIdx - currentTierIdx)

  const agitationReasons: string[] = []
  if (stageGap > 0) {
    agitationReasons.push(
      `Habitat too young (${stage} < required ${species.requiredMaturationStage})`,
    )
  }
  if (tierGap > 0) {
    agitationReasons.push(
      `Containment class insufficient (${enclosure.tier} < ${species.tier})`,
    )
  }

  const isAgitated = agitationReasons.length > 0

  // Base drain occurs whenever agitated, scaling sharply with stage/tier mismatch
  let rawDrain = 0
  if (isAgitated) {
    const severityFactor = 1 + (stageGap > 0 ? (stageGap - 1) * 0.65 : 0) + tierGap * 0.9
    rawDrain = species.containmentDrainRate * severityFactor * traitFx.drainMultiplier
  } else if (species.tier === 'Supermax' && enclosure.tier !== 'Supermax') {
    rawDrain = species.containmentDrainRate * 0.8
  }

  const netDrainPerDay = isAgitated
    ? Math.max(1.5, rawDrain * (1 - drainReductionPct / 100))
    : 0

  // Appeal & Dread calculation
  const effectiveAppeal =
    species.guestAppeal * traitFx.appealMultiplier * (1 + appealBonusPct / 100)
  const rawDread = species.dreadAura * traitFx.dreadMultiplier

  let leakedDread = 0
  let dailyTicketContribution = 0
  let dailyDefenseGrant = 0
  let dailyResearchYield = 0

  if (enclosure.tier === 'Supermax') {
    // Supermax excludes guests completely; dread does not leak unless breached!
    leakedDread = enclosure.isBreached ? rawDread * 1.4 : 0
    const fullContainment = !enclosure.isBreached && !activeLockdown && enclosure.integrity >= 99.5
    if (fullContainment && species.defenseGrant > 0) {
      dailyDefenseGrant = Math.round(species.defenseGrant * traitFx.grantMultiplier)
      dailyResearchYield = Math.round(
        species.researchYield * traitFx.researchMultiplier * (1 + researchBonusPct / 100),
      )
    } else if (!enclosure.isBreached && !activeLockdown && species.defenseGrant > 0) {
      // Partial telemetry while repairing back to 100%
      dailyResearchYield = Math.max(1, Math.round(species.researchYield * 0.35))
    }
  } else if (enclosure.tier === 'Research') {
    leakedDread = rawDread * (1 - dreadMitigationPct / 100) * 0.7
    if (!enclosure.isBreached && !activeLockdown) {
      dailyTicketContribution = Math.max(0, Math.round((effectiveAppeal - leakedDread) * 0.85))
      dailyResearchYield = Math.round(
        species.researchYield *
          traitFx.researchMultiplier *
          (1.25 + researchBonusPct / 100),
      )
      if (enclosure.integrity >= 99.5 && species.defenseGrant > 0 && species.tier === 'Research') {
        dailyDefenseGrant = Math.round(species.defenseGrant * 0.45 * traitFx.grantMultiplier)
      }
    }
  } else {
    // Sanctuary
    leakedDread = rawDread * (1 - dreadMitigationPct / 100)
    if (!enclosure.isBreached && !activeLockdown) {
      dailyTicketContribution = Math.max(0, Math.round((effectiveAppeal - leakedDread) * 1.45))
      dailyResearchYield = Math.max(
        1,
        Math.round(
          species.researchYield * traitFx.researchMultiplier * (0.7 + researchBonusPct / 100),
        ),
      )
    }
  }

  return {
    stage,
    growthRateMultiplier,
    dailyGrowthPct: BASE_GROWTH_PCT_PER_DAY * growthRateMultiplier,
    isAgitated,
    agitationReasons,
    netDrainPerDay,
    passiveRepairPerDay,
    dailyTicketContribution,
    dailyDefenseGrant,
    dailyResearchYield,
    dailyUpkeep: blueprint.baseUpkeep + upgradeUpkeep + species.upkeepCost,
    effectiveAppeal,
    leakedDread,
  }
}

export function computeDailyEconomySummary(state: ParkState): DailyEconomySummary {
  const activeLockdown = state.lockdownDays > 0
  let guestAppealTotal = 0
  let leakedDreadTotal = 0
  let guestTickets = 0
  let defenseContracts = 0
  let researchIncome = 0
  let upkeep = 0
  let activeBreaches = 0
  let agitatedCount = 0
  let totalDreadPresence = 0

  for (const enc of Object.values(state.enclosures)) {
    const creature = enc.creatureId ? state.creatures[enc.creatureId] ?? null : null
    const metrics = computeEnclosureMetrics(enc, creature, activeLockdown)
    upkeep += metrics.dailyUpkeep
    if (enc.isBreached) activeBreaches += 1
    if (metrics.isAgitated) agitatedCount += 1

    if (creature) {
      const sp = getSpeciesById(creature.speciesId)
      totalDreadPresence += sp.dreadAura
    }

    if (enc.tier !== 'Supermax') {
      guestAppealTotal += metrics.effectiveAppeal
    }
    leakedDreadTotal += metrics.leakedDread
    guestTickets += metrics.dailyTicketContribution
    defenseContracts += metrics.dailyDefenseGrant
    researchIncome += metrics.dailyResearchYield
  }

  // Global dread spillover penalty against ticket revenue if open enclosures leak heavy dread
  const netPublicAppeal = Math.max(0, guestAppealTotal - leakedDreadTotal)
  if (activeLockdown || state.panicDays > 0) {
    guestTickets = 0
  } else if (leakedDreadTotal > 0 && guestAppealTotal > 0) {
    const moodRatio = Math.max(0.15, netPublicAppeal / guestAppealTotal)
    guestTickets = Math.round(guestTickets * moodRatio)
  }

  const visitorCount =
    activeLockdown || state.panicDays > 0
      ? 0
      : Math.min(34, Math.max(2, Math.round(netPublicAppeal / 6)))

  const threatRaw =
    totalDreadPresence * 0.25 +
    agitatedCount * 16 +
    activeBreaches * 35 +
    (activeLockdown ? 40 : 0)
  const threatLevel = Math.min(100, Math.round(threatRaw))

  let threatLabel: DailyEconomySummary['threatLabel'] = 'LOW'
  if (activeLockdown) threatLabel = 'LOCKDOWN'
  else if (threatLevel >= 75) threatLabel = 'CRITICAL'
  else if (threatLevel >= 48) threatLabel = 'ELEVATED'
  else if (threatLevel >= 22) threatLabel = 'GUARDED'

  return {
    guestTickets,
    defenseContracts,
    researchIncome,
    upkeep,
    netCash: guestTickets + defenseContracts - upkeep,
    guestAppealTotal: Math.round(guestAppealTotal),
    leakedDreadTotal: Math.round(leakedDreadTotal),
    visitorCount,
    threatLevel,
    threatLabel,
    activeLockdown,
    activeBreaches,
  }
}

export function createInitialParkState(): ParkState {
  const tiles: ParkTile[] = []
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      tiles.push({ x, y, kind: 'empty' })
    }
  }

  const setTileKind = (x: number, y: number, kind: ParkTile['kind'], enclosureId?: string) => {
    const idx = tileIndex(x, y, GRID_SIZE)
    tiles[idx] = { x, y, kind, enclosureId }
  }

  // Airship dock on northwest edge, main park gate on southwest edge
  setTileKind(0, 3, 'dock')
  setTileKind(3, 7, 'gate')

  // Central cobblestone promenade connecting gate, sanctuary wings, and airship dock
  const pathCoords: Array<[number, number]> = [
    [1, 3],
    [2, 3],
    [3, 3],
    [4, 3],
    [5, 3],
    [3, 4],
    [3, 5],
    [3, 6],
    [3, 2],
    [3, 1],
  ]
  for (const [px, py] of pathCoords) {
    setTileKind(px, py, 'path')
  }

  // Starter Enclosures
  const enc1: Enclosure = {
    id: 'enc_1',
    x: 2,
    y: 2,
    tier: 'Sanctuary',
    name: 'West Brass Glade',
    agePct: 32, // Young stage
    integrity: 100,
    upgrades: [],
    flora: {
      grass_tuft: 2,
      berry_bush: 2,
      broadleaf_tree: 1,
    },
    creatureId: 'cr_1',
    isBreached: false,
    breachDaysRemaining: 0,
  }

  const enc2: Enclosure = {
    id: 'enc_2',
    x: 4,
    y: 2,
    tier: 'Sanctuary',
    name: 'East Lantern Plot',
    agePct: 12, // Sapling stage
    integrity: 100,
    upgrades: ['piston_soil_aerators'],
    flora: {
      glow_fungi: 2,
      water_fern: 1,
      crystal_reed: 1,
    },
    creatureId: 'cr_2',
    isBreached: false,
    breachDaysRemaining: 0,
  }

  setTileKind(2, 2, 'enclosure', enc1.id)
  setTileKind(4, 2, 'enclosure', enc2.id)

  const creatures: Record<string, OwnedCreature> = {
    cr_1: {
      id: 'cr_1',
      speciesId: 'brass_fawn',
      nickname: 'Aether Fawn',
      trait: 'Docile',
      generation: 1,
      enclosureId: enc1.id,
      acquiredDay: 1,
    },
    cr_2: {
      id: 'cr_2',
      speciesId: 'wisp_moth',
      nickname: 'Lantern Wisp',
      trait: 'Bioluminescent',
      generation: 1,
      enclosureId: enc2.id,
      acquiredDay: 1,
    },
    cr_3: {
      id: 'cr_3',
      speciesId: 'cinder_newt',
      nickname: 'Boiler Newt',
      trait: 'Aetheric',
      generation: 1,
      enclosureId: null,
      acquiredDay: 1,
    },
  }

  const baseState: ParkState = {
    version: SAVE_VERSION,
    day: 1,
    dayProgress: 0,
    cash: 1150,
    researchPoints: 35,
    soilCores: 2,
    gridSize: GRID_SIZE,
    tiles,
    enclosures: {
      [enc1.id]: enc1,
      [enc2.id]: enc2,
    },
    creatures,
    discoveredSpecies: ['brass_fawn', 'wisp_moth', 'cinder_newt'],
    activeExpedition: null,
    lockdownDays: 0,
    panicDays: 0,
    totalBreaches: 0,
    totalSyntheses: 0,
    logs: [
      makeLog(
        1,
        'info',
        'Aether Menagerie chartered. Grow habitats, synthesize hybrids, and transition from Sanctuary to Supermax vaults.',
        1,
      ),
    ],
    lastDailySummary: {
      guestTickets: 0,
      defenseContracts: 0,
      researchIncome: 0,
      upkeep: 0,
      netCash: 0,
      guestAppealTotal: 0,
      leakedDreadTotal: 0,
      visitorCount: 6,
      threatLevel: 0,
      threatLabel: 'LOW',
      activeLockdown: false,
      activeBreaches: 0,
    },
    nextIdCounter: 10,
  }

  baseState.lastDailySummary = computeDailyEconomySummary(baseState)
  return baseState
}

/**
 * Advances simulation by a single full in-game day.
 * Deterministic except for expedition loot rolls upon airship return.
 */
export function advanceOneDay(prev: ParkState): ParkState {
  const nextDay = prev.day + 1
  let nextId = prev.nextIdCounter
  let cash = prev.cash
  let researchPoints = prev.researchPoints
  let soilCores = prev.soilCores
  let lockdownDays = Math.max(0, prev.lockdownDays - 1)
  let panicDays = Math.max(0, prev.panicDays - 1)
  let totalBreaches = prev.totalBreaches
  let logs = prev.logs
  const creatures = { ...prev.creatures }
  const discoveredSet = new Set(prev.discoveredSpecies)
  const enclosures: Record<string, Enclosure> = {}

  const wasLockdown = prev.lockdownDays > 0

  for (const [id, origEnc] of Object.entries(prev.enclosures)) {
    const enc: Enclosure = { ...origEnc }
    const creature = enc.creatureId ? creatures[enc.creatureId] ?? null : null
    const prevStage = getMaturationStage(enc.agePct)
    const metrics = computeEnclosureMetrics(enc, creature, wasLockdown)

    // 1. Habitat maturation
    if (enc.agePct < 100) {
      enc.agePct = Math.min(100, Number((enc.agePct + metrics.dailyGrowthPct).toFixed(2)))
      const newStage = getMaturationStage(enc.agePct)
      if (newStage !== prevStage) {
        logs = appendLog(
          logs,
          nextDay,
          'success',
          `${enc.name} matured to ${newStage} stage (${Math.round(enc.agePct)}%).`,
          nextId++,
        )
      }
    }

    // 2. Containment integrity & Breach events
    if (enc.isBreached) {
      enc.breachDaysRemaining = Math.max(0, enc.breachDaysRemaining - 1)
      if (enc.breachDaysRemaining === 0) {
        enc.isBreached = false
        enc.integrity = 45
        logs = appendLog(
          logs,
          nextDay,
          'info',
          `Emergency crews re-sealed ${enc.name} (45% integrity).`,
          nextId++,
        )
      }
    } else if (metrics.isAgitated && creature) {
      enc.integrity = Math.max(0, Number((enc.integrity - metrics.netDrainPerDay).toFixed(1)))
      if (enc.integrity <= 0) {
        enc.isBreached = true
        totalBreaches += 1
        const sp = getSpeciesById(creature.speciesId)
        if (sp.tier === 'Supermax' || enc.tier === 'Supermax') {
          const fine = 620 + Math.round(sp.dreadAura * 2.5)
          cash = Math.max(0, cash - fine)
          lockdownDays = Math.max(lockdownDays, 5)
          panicDays = Math.max(panicDays, 5)
          enc.breachDaysRemaining = 5
          logs = appendLog(
            logs,
            nextDay,
            'danger',
            `SUPERMAX BREACH! ${creature.nickname} (${sp.name}) ruptured ${enc.name}! Facility LOCKDOWN (-$${fine} containment & casualty settlement).`,
            nextId++,
          )
        } else {
          const fine = 180 + Math.round(sp.dreadAura * 3)
          cash = Math.max(0, cash - fine)
          panicDays = Math.max(panicDays, 3)
          enc.breachDaysRemaining = 3
          logs = appendLog(
            logs,
            nextDay,
            'danger',
            `BREACH! Agitated ${creature.nickname} escaped ${enc.name}! Guests fleeing (-$${fine} property damages).`,
            nextId++,
          )
        }
      }
    } else if (enc.integrity < 100) {
      enc.integrity = Math.min(
        100,
        Number((enc.integrity + metrics.passiveRepairPerDay).toFixed(1)),
      )
    }

    enclosures[id] = enc
  }

  // 3. Expedition progression & return rewards
  let activeExpedition = prev.activeExpedition ? { ...prev.activeExpedition } : null
  if (activeExpedition) {
    activeExpedition.progressDays += 1
    if (activeExpedition.progressDays >= activeExpedition.durationDays) {
      const zone = EXPEDITION_ZONES.find((z) => z.id === activeExpedition!.zoneId)!
      const pickedSpeciesId =
        zone.speciesPool[Math.floor(Math.random() * zone.speciesPool.length)]
      const species = getSpeciesById(pickedSpeciesId)

      const traits: CreatureTrait[] = [
        'Docile',
        'Bioluminescent',
        'Volatile',
        'Aetheric',
        'Armored',
        'Void-Touched',
      ]
      const rolledTrait = traits[Math.floor(Math.random() * traits.length)]

      const [minCore, maxCore] = zone.soilCoreRange
      const gainedCores = minCore + Math.floor(Math.random() * (maxCore - minCore + 1))

      const [minRp, maxRp] = zone.researchRange
      const gainedRp = minRp + Math.floor(Math.random() * (maxRp - minRp + 1))

      const newCrId = `cr_${nextId++}`
      creatures[newCrId] = {
        id: newCrId,
        speciesId: species.id,
        nickname: generateNickname(species.name, nextId),
        trait: rolledTrait,
        generation: 1,
        enclosureId: null,
        acquiredDay: nextDay,
      }
      discoveredSet.add(species.id)
      soilCores += gainedCores
      researchPoints += gainedRp

      logs = appendLog(
        logs,
        nextDay,
        'success',
        `Airship returned from ${zone.name}: captured ${species.name} (${rolledTrait}), +${gainedCores} Soil Core${gainedCores > 1 ? 's' : ''}, +${gainedRp} RP!`,
        nextId++,
      )
      activeExpedition = null
    }
  }

  // 4. Dual Economy Settlement
  const intermediate: ParkState = {
    ...prev,
    day: nextDay,
    cash,
    researchPoints,
    soilCores,
    enclosures,
    creatures,
    discoveredSpecies: Array.from(discoveredSet),
    activeExpedition,
    lockdownDays,
    panicDays,
    totalBreaches,
    logs,
    nextIdCounter: nextId,
  }

  const summary = computeDailyEconomySummary(intermediate)
  intermediate.cash = Math.max(0, Math.round(intermediate.cash + summary.netCash))
  intermediate.researchPoints = Math.round(intermediate.researchPoints + summary.researchIncome)
  intermediate.lastDailySummary = summary

  return intermediate
}

export function advanceSimulationTime(
  state: ParkState,
  deltaSeconds: number,
  speed: number,
): ParkState {
  if (speed <= 0) return state
  // At 1x speed: 1 in-game day takes 2.5 seconds
  const daysDelta = (deltaSeconds * speed) / 2.5
  let progress = state.dayProgress + daysDelta
  let current = state
  let daysToRun = Math.floor(progress)
  progress -= daysToRun

  // Safety cap per frame
  daysToRun = Math.min(daysToRun, 5)
  for (let i = 0; i < daysToRun; i++) {
    current = advanceOneDay(current)
  }

  return {
    ...current,
    dayProgress: progress,
  }
}

export function advanceMultipleDays(state: ParkState, days: number): ParkState {
  let current = state
  for (let i = 0; i < days; i++) {
    current = advanceOneDay(current)
  }
  return { ...current, dayProgress: 0 }
}

// --- Player Actions ---

export function buildEnclosureAt(
  state: ParkState,
  x: number,
  y: number,
  tier: ContainmentTier,
): { state: ParkState; error?: string; enclosureId?: string } {
  const tile = getTile(state, x, y)
  if (!tile || tile.kind !== 'empty') {
    return { state, error: 'Select an empty grass plot to build an enclosure.' }
  }
  const bp = ENCLOSURE_BLUEPRINTS[tier]
  if (state.cash < bp.costCash) {
    return { state, error: `Requires $${bp.costCash} cash.` }
  }
  if (state.researchPoints < bp.costResearch) {
    return { state, error: `Requires ${bp.costResearch} RP.` }
  }

  const nextId = state.nextIdCounter
  const encId = `enc_${nextId}`
  const countOfTier =
    Object.values(state.enclosures).filter((e) => e.tier === tier).length + 1
  const newEnclosure: Enclosure = {
    id: encId,
    x,
    y,
    tier,
    name: `${bp.shortLabel} Sector ${countOfTier}`,
    agePct: 0, // Every new enclosure starts at Sapling (0%)
    integrity: 100,
    upgrades: [],
    flora: createDefaultFloraForTier(tier),
    creatureId: null,
    isBreached: false,
    breachDaysRemaining: 0,
  }

  const tiles = [...state.tiles]
  tiles[tileIndex(x, y, state.gridSize)] = {
    x,
    y,
    kind: 'enclosure',
    enclosureId: encId,
  }

  const nextState: ParkState = {
    ...state,
    cash: state.cash - bp.costCash,
    researchPoints: state.researchPoints - bp.costResearch,
    tiles,
    enclosures: { ...state.enclosures, [encId]: newEnclosure },
    logs: appendLog(
      state.logs,
      state.day,
      'info',
      `Constructed ${newEnclosure.name} (${tier}) at Sapling 0%.`,
      nextId + 1,
    ),
    nextIdCounter: nextId + 2,
  }
  nextState.lastDailySummary = computeDailyEconomySummary(nextState)
  return { state: nextState, enclosureId: encId }
}

export function buildPathAt(
  state: ParkState,
  x: number,
  y: number,
): { state: ParkState; error?: string } {
  const tile = getTile(state, x, y)
  if (!tile || tile.kind !== 'empty') {
    return { state, error: 'Select an empty plot to lay cobblestone.' }
  }
  if (state.cash < PATH_COST) {
    return { state, error: `Requires $${PATH_COST}.` }
  }

  const tiles = [...state.tiles]
  tiles[tileIndex(x, y, state.gridSize)] = { x, y, kind: 'path' }

  const nextState: ParkState = {
    ...state,
    cash: state.cash - PATH_COST,
    tiles,
  }
  return { state: nextState }
}

export function demolishTileAt(
  state: ParkState,
  x: number,
  y: number,
): { state: ParkState; error?: string } {
  const tile = getTile(state, x, y)
  if (!tile || (tile.kind !== 'path' && tile.kind !== 'enclosure')) {
    return { state, error: 'Nothing removable on this tile.' }
  }

  const tiles = [...state.tiles]
  tiles[tileIndex(x, y, state.gridSize)] = { x, y, kind: 'empty' }

  if (tile.kind === 'path') {
    return { state: { ...state, cash: state.cash + 10, tiles } }
  }

  const encId = tile.enclosureId!
  const enc = state.enclosures[encId]
  const enclosures = { ...state.enclosures }
  delete enclosures[encId]

  const creatures = { ...state.creatures }
  if (enc?.creatureId && creatures[enc.creatureId]) {
    creatures[enc.creatureId] = {
      ...creatures[enc.creatureId],
      enclosureId: null,
    }
  }

  const refund = enc ? Math.round(ENCLOSURE_BLUEPRINTS[enc.tier].costCash * 0.45) : 0
  const nextState: ParkState = {
    ...state,
    cash: state.cash + refund,
    tiles,
    enclosures,
    creatures,
    logs: appendLog(
      state.logs,
      state.day,
      'info',
      `Decommissioned ${enc?.name ?? 'enclosure'} (+$${refund} salvage).`,
      state.nextIdCounter,
    ),
    nextIdCounter: state.nextIdCounter + 1,
  }
  nextState.lastDailySummary = computeDailyEconomySummary(nextState)
  return { state: nextState }
}

export function assignCreatureToEnclosure(
  state: ParkState,
  creatureId: string,
  enclosureId: string | null,
): { state: ParkState; error?: string } {
  const creature = state.creatures[creatureId]
  if (!creature) return { state, error: 'Creature not found.' }

  const creatures = { ...state.creatures }
  const enclosures = { ...state.enclosures }

  // Remove from previous enclosure if housed
  if (creature.enclosureId && enclosures[creature.enclosureId]) {
    enclosures[creature.enclosureId] = {
      ...enclosures[creature.enclosureId],
      creatureId: null,
    }
  }

  if (enclosureId === null) {
    creatures[creatureId] = { ...creature, enclosureId: null }
    const nextState = { ...state, creatures, enclosures }
    nextState.lastDailySummary = computeDailyEconomySummary(nextState)
    return { state: nextState }
  }

  const targetEnc = enclosures[enclosureId]
  if (!targetEnc) return { state, error: 'Enclosure not found.' }

  // Evict existing occupant to Holding Bay if occupied
  if (targetEnc.creatureId && creatures[targetEnc.creatureId]) {
    creatures[targetEnc.creatureId] = {
      ...creatures[targetEnc.creatureId],
      enclosureId: null,
    }
  }

  enclosures[enclosureId] = { ...targetEnc, creatureId }
  creatures[creatureId] = { ...creature, enclosureId }

  const metrics = computeEnclosureMetrics(
    enclosures[enclosureId],
    creatures[creatureId],
    state.lockdownDays > 0,
  )
  const sp = getSpeciesById(creature.speciesId)

  const logs = appendLog(
    state.logs,
    state.day,
    metrics.isAgitated ? 'warning' : 'info',
    metrics.isAgitated
      ? `Transferred ${creature.nickname} (${sp.name}) to ${targetEnc.name} — AGITATED! ${metrics.agitationReasons[0]}.`
      : `Transferred ${creature.nickname} (${sp.name}) to ${targetEnc.name}.`,
    state.nextIdCounter,
  )

  const nextState: ParkState = {
    ...state,
    enclosures,
    creatures,
    logs,
    nextIdCounter: state.nextIdCounter + 1,
  }
  nextState.lastDailySummary = computeDailyEconomySummary(nextState)
  return { state: nextState }
}

export function applySoilCoreToEnclosure(
  state: ParkState,
  enclosureId: string,
): { state: ParkState; error?: string } {
  const enc = state.enclosures[enclosureId]
  if (!enc) return { state, error: 'Enclosure not found.' }
  if (state.soilCores <= 0) return { state, error: 'No Soil Cores available. Dispatch an airship!' }
  if (enc.agePct >= 100) return { state, error: 'Habitat has already reached Ancient (100%).' }

  const newAge = Math.min(100, enc.agePct + SOIL_CORE_BOOST_PCT)
  const newStage = getMaturationStage(newAge)
  const enclosures = {
    ...state.enclosures,
    [enclosureId]: { ...enc, agePct: newAge },
  }

  const nextState: ParkState = {
    ...state,
    soilCores: state.soilCores - 1,
    enclosures,
    logs: appendLog(
      state.logs,
      state.day,
      'success',
      `Injected Soil Core into ${enc.name}: matured to ${Math.round(newAge)}% (${newStage}).`,
      state.nextIdCounter,
    ),
    nextIdCounter: state.nextIdCounter + 1,
  }
  nextState.lastDailySummary = computeDailyEconomySummary(nextState)
  return { state: nextState }
}

export function installUpgradeOnEnclosure(
  state: ParkState,
  enclosureId: string,
  upgradeId: string,
): { state: ParkState; error?: string } {
  const enc = state.enclosures[enclosureId]
  if (!enc) return { state, error: 'Enclosure not found.' }
  if (enc.upgrades.includes(upgradeId)) {
    return { state, error: 'Upgrade already installed.' }
  }
  const upg = getUpgradeById(upgradeId)
  if (state.cash < upg.costCash) return { state, error: `Requires $${upg.costCash}.` }
  if (state.researchPoints < upg.costResearch) {
    return { state, error: `Requires ${upg.costResearch} RP.` }
  }

  const enclosures = {
    ...state.enclosures,
    [enclosureId]: {
      ...enc,
      upgrades: [...enc.upgrades, upgradeId],
    },
  }

  const nextState: ParkState = {
    ...state,
    cash: state.cash - upg.costCash,
    researchPoints: state.researchPoints - upg.costResearch,
    enclosures,
    logs: appendLog(
      state.logs,
      state.day,
      'success',
      `Installed ${upg.name} on ${enc.name}.`,
      state.nextIdCounter,
    ),
    nextIdCounter: state.nextIdCounter + 1,
  }
  nextState.lastDailySummary = computeDailyEconomySummary(nextState)
  return { state: nextState }
}

export function repairEnclosure(
  state: ParkState,
  enclosureId: string,
): { state: ParkState; error?: string } {
  const enc = state.enclosures[enclosureId]
  if (!enc) return { state, error: 'Enclosure not found.' }
  if (!enc.isBreached && enc.integrity >= 100) {
    return { state, error: 'Containment is already at 100%.' }
  }

  const cost = enc.isBreached ? (enc.tier === 'Supermax' ? 280 : 140) : 75
  if (state.cash < cost) return { state, error: `Requires $${cost} for emergency crew.` }

  const enclosures = {
    ...state.enclosures,
    [enclosureId]: {
      ...enc,
      integrity: 100,
      isBreached: false,
      breachDaysRemaining: 0,
    },
  }

  // If no Supermax breaches remain, lift lockdown immediately
  const remainingSupermaxBreach = Object.values(enclosures).some(
    (e) => e.isBreached && e.tier === 'Supermax',
  )

  const nextState: ParkState = {
    ...state,
    cash: state.cash - cost,
    enclosures,
    lockdownDays: remainingSupermaxBreach ? state.lockdownDays : 0,
    logs: appendLog(
      state.logs,
      state.day,
      'success',
      enc.isBreached
        ? `Emergency team re-contained ${enc.name} and restored seals to 100% (-$${cost}).`
        : `Reinforced ${enc.name} containment to 100% (-$${cost}).`,
      state.nextIdCounter,
    ),
    nextIdCounter: state.nextIdCounter + 1,
  }
  nextState.lastDailySummary = computeDailyEconomySummary(nextState)
  return { state: nextState }
}

export function adoptSpecies(
  state: ParkState,
  speciesId: string,
): { state: ParkState; error?: string; creatureId?: string } {
  const species = getSpeciesById(speciesId)
  if (state.cash < species.adoptionCost) {
    return { state, error: `Requires $${species.adoptionCost}.` }
  }

  const nextId = state.nextIdCounter
  const crId = `cr_${nextId}`
  const defaultTraits: CreatureTrait[] = ['Docile', 'Bioluminescent', 'Aetheric', 'Armored']
  const trait = defaultTraits[nextId % defaultTraits.length]

  const newCreature: OwnedCreature = {
    id: crId,
    speciesId: species.id,
    nickname: generateNickname(species.name, nextId),
    trait,
    generation: 1,
    enclosureId: null,
    acquiredDay: state.day,
  }

  const discovered = new Set(state.discoveredSpecies)
  discovered.add(species.id)

  const nextState: ParkState = {
    ...state,
    cash: state.cash - species.adoptionCost,
    creatures: { ...state.creatures, [crId]: newCreature },
    discoveredSpecies: Array.from(discovered),
    logs: appendLog(
      state.logs,
      state.day,
      'info',
      `Adopted ${newCreature.nickname} (${species.name} • ${trait}) into Holding Bay.`,
      nextId + 1,
    ),
    nextIdCounter: nextId + 2,
  }
  return { state: nextState, creatureId: crId }
}

export function dispatchExpedition(
  state: ParkState,
  zoneId: ExpeditionZoneId,
): { state: ParkState; error?: string } {
  if (state.activeExpedition) {
    return { state, error: 'Airship is already deployed on an expedition.' }
  }
  const zone = EXPEDITION_ZONES.find((z) => z.id === zoneId)
  if (!zone) return { state, error: 'Unknown expedition zone.' }
  if (state.cash < zone.costCash) return { state, error: `Requires $${zone.costCash}.` }
  if (state.researchPoints < zone.costResearch) {
    return { state, error: `Requires ${zone.costResearch} RP.` }
  }

  const nextState: ParkState = {
    ...state,
    cash: state.cash - zone.costCash,
    researchPoints: state.researchPoints - zone.costResearch,
    activeExpedition: {
      zoneId,
      departedDay: state.day,
      durationDays: zone.durationDays,
      progressDays: 0,
    },
    logs: appendLog(
      state.logs,
      state.day,
      'info',
      `Dispatched HMS Brasswind to ${zone.name} (${zone.durationDays} days).`,
      state.nextIdCounter,
    ),
    nextIdCounter: state.nextIdCounter + 1,
  }
  return { state: nextState }
}

export function synthesizeCreatures(
  state: ParkState,
  parentAId: string,
  parentBId: string,
): { state: ParkState; error?: string; offspringId?: string } {
  if (parentAId === parentBId) {
    return { state, error: 'Select two distinct creatures to synthesize.' }
  }
  const parentA = state.creatures[parentAId]
  const parentB = state.creatures[parentBId]
  if (!parentA || !parentB) {
    return { state, error: 'Selected parents not found.' }
  }
  if (state.cash < SYNTHESIS_CASH_COST) {
    return { state, error: `Requires $${SYNTHESIS_CASH_COST}.` }
  }
  if (state.researchPoints < SYNTHESIS_RP_COST) {
    return { state, error: `Requires ${SYNTHESIS_RP_COST} RP.` }
  }

  const result = resolveFusion(parentA.speciesId, parentB.speciesId)
  const creatures = { ...state.creatures }
  const enclosures = { ...state.enclosures }

  // Vacate parent enclosures if they were housed
  for (const parent of [parentA, parentB]) {
    if (parent.enclosureId && enclosures[parent.enclosureId]) {
      enclosures[parent.enclosureId] = {
        ...enclosures[parent.enclosureId],
        creatureId: null,
      }
    }
    delete creatures[parent.id]
  }

  const nextId = state.nextIdCounter
  const offspringId = `cr_${nextId}`
  const generation = Math.max(parentA.generation, parentB.generation) + 1
  const offspring: OwnedCreature = {
    id: offspringId,
    speciesId: result.resultSpecies.id,
    nickname: generateNickname(result.resultSpecies.name, nextId),
    trait: result.trait,
    generation,
    enclosureId: null,
    acquiredDay: state.day,
  }
  creatures[offspringId] = offspring

  const discovered = new Set(state.discoveredSpecies)
  discovered.add(result.resultSpecies.id)

  const nextState: ParkState = {
    ...state,
    cash: state.cash - SYNTHESIS_CASH_COST,
    researchPoints: state.researchPoints - SYNTHESIS_RP_COST,
    enclosures,
    creatures,
    discoveredSpecies: Array.from(discovered),
    totalSyntheses: state.totalSyntheses + 1,
    logs: appendLog(
      state.logs,
      state.day,
      'success',
      `SYNTHESIS COMPLETE: Fused ${parentA.nickname} + ${parentB.nickname} → ${offspring.nickname} (${result.resultSpecies.name} • ${result.trait} • Gen ${generation})!`,
      nextId + 1,
    ),
    nextIdCounter: nextId + 2,
  }
  nextState.lastDailySummary = computeDailyEconomySummary(nextState)
  return { state: nextState, offspringId }
}

export function addFloraToEnclosure(
  state: ParkState,
  enclosureId: string,
  floraId: FloraId,
): { state: ParkState; error?: string } {
  const enc = state.enclosures[enclosureId]
  if (!enc) return { state, error: 'Enclosure not found.' }
  const floraRow = getFloraById(floraId)
  const currentFlora = enc.flora ?? {}
  const totalCount = Object.values(currentFlora).reduce((acc, n) => acc + (n ?? 0), 0)
  if (totalCount >= MAX_ENCLOSURE_FLORA) {
    return {
      state,
      error: `Enclosure flora capacity reached (${MAX_ENCLOSURE_FLORA} plants max). Remove a plant first.`,
    }
  }
  if (state.cash < floraRow.costCash) {
    return { state, error: `Requires $${floraRow.costCash} to plant ${floraRow.name}.` }
  }

  const nextFlora: Partial<Record<FloraId, number>> = {
    ...currentFlora,
    [floraId]: (currentFlora[floraId] ?? 0) + 1,
  }
  const updatedEnc: Enclosure = { ...enc, flora: nextFlora }
  const stage = getMaturationStage(updatedEnc.agePct)
  const prevClass = classifyEnclosureHabitat(currentFlora, stage)
  const nextClass = classifyEnclosureHabitat(nextFlora, stage)

  let logs = state.logs
  let nextId = state.nextIdCounter
  if (nextClass.habitatName !== prevClass.habitatName) {
    logs = appendLog(
      logs,
      state.day,
      'info',
      `${enc.name} reclassified as ${nextClass.habitatName} (${nextClass.habitatType}).`,
      nextId++,
    )
  }

  return {
    state: {
      ...state,
      cash: state.cash - floraRow.costCash,
      enclosures: { ...state.enclosures, [enclosureId]: updatedEnc },
      logs,
      nextIdCounter: nextId,
    },
  }
}

export function removeFloraFromEnclosure(
  state: ParkState,
  enclosureId: string,
  floraId: FloraId,
): { state: ParkState; error?: string } {
  const enc = state.enclosures[enclosureId]
  if (!enc) return { state, error: 'Enclosure not found.' }
  const currentFlora = enc.flora ?? {}
  const curCount = currentFlora[floraId] ?? 0
  if (curCount <= 0) return { state, error: 'None planted in this enclosure.' }

  const nextFlora: Partial<Record<FloraId, number>> = { ...currentFlora }
  if (curCount <= 1) {
    delete nextFlora[floraId]
  } else {
    nextFlora[floraId] = curCount - 1
  }

  const floraRow = getFloraById(floraId)
  const refund = Math.floor(floraRow.costCash * 0.5)
  const updatedEnc: Enclosure = { ...enc, flora: nextFlora }
  const stage = getMaturationStage(updatedEnc.agePct)
  const prevClass = classifyEnclosureHabitat(currentFlora, stage)
  const nextClass = classifyEnclosureHabitat(nextFlora, stage)

  let logs = state.logs
  let nextId = state.nextIdCounter
  if (nextClass.habitatName !== prevClass.habitatName) {
    logs = appendLog(
      logs,
      state.day,
      'info',
      `${enc.name} reclassified as ${nextClass.habitatName} (${nextClass.habitatType}).`,
      nextId++,
    )
  }

  return {
    state: {
      ...state,
      cash: state.cash + refund,
      enclosures: { ...state.enclosures, [enclosureId]: updatedEnc },
      logs,
      nextIdCounter: nextId,
    },
  }
}

