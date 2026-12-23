import {
  BROADCAST_TEMPLATES_TABLE,
  classifyEnclosureHabitat,
  createDefaultFloraForTier,
  GENETIC_SPLICES_TABLE,
  getAbilitiesForSpecies,
  getAllSpecies,
  getFloraById,
  getMaturationStage,
  getMaturationStageIndex,
  getSpeciesById,
  getTierIndex,
  getUpgradeById,
  getWeatherById,
  HEALTH_CONFIG,
  HOLIDAY_DECORATIONS_TABLE,
  HOLIDAY_SKINS_TABLE,
  MAGIC_INFUSIONS_TABLE,
  MAX_ENCLOSURE_FLORA,
  resolveFusion,
  RIVAL_ZOOS_TABLE,
  TRAIT_EFFECTS,
  TUTORIAL_TASKS_TABLE,
  type ContainmentTier,
  type CreatureTrait,
  type FloraId,
  type WeatherId,
} from '../data'
import { loadSelectedTilePackId } from '../systems/tilePackManager'
import {
  AMPHITHEATER_COST_CASH,
  ARENA_COST_CASH,
  BASE_GROWTH_PCT_PER_DAY,
  BASE_PASSIVE_REPAIR_PER_DAY,
  ENCLOSURE_BLUEPRINTS,
  EXPEDITION_ZONES,
  GRID_SIZE,
  NICKNAME_PREFIXES,
  PATH_COST,
  REAL_SECONDS_PER_DAY_1X,
  SANTA_FIRST_VISIT_SEC,
  SANTA_REPEAT_INTERVAL_SEC,
  SOIL_CORE_BOOST_PCT,
  SYNTHESIS_CASH_COST,
  SYNTHESIS_RP_COST,
} from './config'
import { computeCreatureHealth, computeCreatureStats, evaluateNewAbilities } from './creatureLogic'
import type {
  ActiveExpedition,
  BestiaryEntry,
  DailyEconomySummary,
  Enclosure,
  EnclosureMetrics,
  EventLogEntry,
  ExpeditionMapNode,
  ExpeditionZoneId,
  GiftBoxDrop,
  OwnedCreature,
  ParkSettings,
  ParkState,
  ParkTile,
  RivalBroadcastItem,
  RivalZooLiveState,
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
  return { id: `log_${idNum}`, day, severity, message }
}

function appendLog(
  logs: EventLogEntry[],
  day: number,
  severity: EventLogEntry['severity'],
  message: string,
  idNum: number,
): EventLogEntry[] {
  return [makeLog(day, severity, message, idNum), ...logs].slice(0, 45)
}

function generateNickname(speciesName: string, counter: number): string {
  const prefix = NICKNAME_PREFIXES[counter % NICKNAME_PREFIXES.length]
  const noun = speciesName.split(' ').pop() ?? 'Specimen'
  return `${prefix} ${noun}`
}

function ensureBestiary(
  bestiary: Record<string, BestiaryEntry>,
  speciesId: string,
): Record<string, BestiaryEntry> {
  if (bestiary[speciesId]) return bestiary
  return {
    ...bestiary,
    [speciesId]: {
      speciesId,
      sighted: true,
      habitatDiet: false,
      healthBehavior: false,
      combatShow: false,
      discoveredAbilities: [],
    },
  }
}

export function unlockBestiaryProgress(
  state: ParkState,
  speciesId: string,
  patch: Partial<Omit<BestiaryEntry, 'speciesId' | 'discoveredAbilities'>>,
  newAbilityIds: string[] = [],
): ParkState {
  const existing = state.bestiary[speciesId] ?? {
    speciesId,
    sighted: true,
    habitatDiet: false,
    healthBehavior: false,
    combatShow: false,
    discoveredAbilities: [],
  }
  const mergedAbilities = Array.from(new Set([...existing.discoveredAbilities, ...newAbilityIds]))
  const nextEntry: BestiaryEntry = {
    ...existing,
    ...patch,
    sighted: true,
    discoveredAbilities: mergedAbilities,
  }
  const discoveredSpecies = state.discoveredSpecies.includes(speciesId)
    ? state.discoveredSpecies
    : [...state.discoveredSpecies, speciesId]
  return {
    ...state,
    discoveredSpecies,
    bestiary: {
      ...state.bestiary,
      [speciesId]: nextEntry,
    },
  }
}

export function computeEnclosureMetrics(
  enclosure: Enclosure,
  creature: OwnedCreature | null,
  activeLockdown: boolean,
  weatherId: WeatherId = 'clear',
): EnclosureMetrics {
  const stage = getMaturationStage(enclosure.agePct)
  const blueprint = ENCLOSURE_BLUEPRINTS[enclosure.tier]
  const weather = getWeatherById(weatherId)

  let growthRateMultiplier = 1.0
  let drainReductionPct = 0
  let passiveRepairPerDay = BASE_PASSIVE_REPAIR_PER_DAY
  let dreadMitigationPct = 0
  let appealBonusPct = 0
  let researchBonusPct = weather.researchBonusPct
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
  const cStats = computeCreatureStats(creature)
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
    agitationReasons.push(`Containment class insufficient (${enclosure.tier} < ${species.tier})`)
  }

  const isStormVolatile =
    (weatherId === 'lightning_storm' || weatherId === 'plasma_storm') &&
    (species.tier === 'Supermax' || creature.trait === 'Volatile' || species.family === 'Dragon')

  if (isStormVolatile && !enclosure.upgrades.includes('runic_nullification_pylons')) {
    agitationReasons.push(`${weather.name} agitating volatile specimen`)
  }

  const isAgitated = agitationReasons.length > 0

  let rawDrain = 0
  if (isAgitated) {
    const severityFactor = 1 + (stageGap > 0 ? (stageGap - 1) * 0.65 : 0) + tierGap * 0.9
    const weatherMult = isStormVolatile ? weather.volatileDrainMultiplier : 1
    rawDrain =
      species.containmentDrainRate *
      severityFactor *
      traitFx.drainMultiplier *
      cStats.agitationMult *
      weatherMult
  }

  const netDrainPerDay = isAgitated
    ? Math.max(1.5, rawDrain * (1 - drainReductionPct / 100))
    : 0

  // Appeal & Dread calculation
  const effectiveAppeal =
    cStats.appeal * traitFx.appealMultiplier * (1 + appealBonusPct / 100)
  const rawDread = species.dreadAura * traitFx.dreadMultiplier

  let leakedDread = 0
  let dailyTicketContribution = 0
  let dailyDefenseGrant = 0
  let dailyResearchYield = 0

  const stormAutomatonRpBonus =
    species.isAutomaton && (weatherId === 'lightning_storm' || weatherId === 'plasma_storm')
      ? 1.35
      : 1.0
  const stormArcaneRpBonus =
    (species.family === 'Spirit' || species.id === 'wisp_moth') && weatherId === 'plasma_storm'
      ? 1.45
      : 1.0

  if (enclosure.tier === 'Supermax') {
    leakedDread = enclosure.isBreached ? rawDread * 1.4 : 0
    const fullContainment = !enclosure.isBreached && !activeLockdown && enclosure.integrity >= 99.5
    if (fullContainment && species.defenseGrant > 0) {
      dailyDefenseGrant = Math.round(species.defenseGrant * traitFx.grantMultiplier)
      dailyResearchYield = Math.round(
        species.researchYield *
          traitFx.researchMultiplier *
          (1 + researchBonusPct / 100) *
          stormAutomatonRpBonus *
          stormArcaneRpBonus,
      )
    } else if (!enclosure.isBreached && !activeLockdown && species.defenseGrant > 0) {
      dailyResearchYield = Math.max(1, Math.round(species.researchYield * 0.35))
    }
  } else if (enclosure.tier === 'Research') {
    leakedDread = rawDread * (1 - dreadMitigationPct / 100) * 0.7
    if (!enclosure.isBreached && !activeLockdown) {
      dailyTicketContribution = Math.max(0, Math.round((effectiveAppeal - leakedDread) * 0.85))
      dailyResearchYield = Math.round(
        species.researchYield *
          traitFx.researchMultiplier *
          (1.25 + researchBonusPct / 100) *
          stormAutomatonRpBonus *
          stormArcaneRpBonus,
      )
      if (enclosure.integrity >= 99.5 && species.defenseGrant > 0 && species.tier === 'Research') {
        dailyDefenseGrant = Math.round(species.defenseGrant * 0.45 * traitFx.grantMultiplier)
      }
    }
  } else {
    leakedDread = rawDread * (1 - dreadMitigationPct / 100)
    if (!enclosure.isBreached && !activeLockdown) {
      dailyTicketContribution = Math.max(0, Math.round((effectiveAppeal - leakedDread) * 1.45))
      dailyResearchYield = Math.max(
        1,
        Math.round(
          species.researchYield *
            traitFx.researchMultiplier *
            (0.7 + researchBonusPct / 100) *
            stormAutomatonRpBonus *
            stormArcaneRpBonus,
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
    const metrics = computeEnclosureMetrics(enc, creature, activeLockdown, state.weather)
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

function makeInnateAbilities(speciesId: string, isAutomaton?: boolean): string[] {
  return getAbilitiesForSpecies(speciesId, isAutomaton, false)
    .filter((a) => a.unlockCondition === 'innate' || (isAutomaton && a.unlockCondition === 'crafted'))
    .map((a) => a.id)
}

function createRivalBroadcast(
  day: number,
  rivalId: string,
  nextId: number,
  preferredScene?: RivalBroadcastItem['sceneType'],
): RivalBroadcastItem {
  const rival = RIVAL_ZOOS_TABLE.find((r) => r.id === rivalId) ?? RIVAL_ZOOS_TABLE[0]
  const template =
    (preferredScene && BROADCAST_TEMPLATES_TABLE.find((t) => t.sceneType === preferredScene)) ||
    BROADCAST_TEMPLATES_TABLE[nextId % BROADCAST_TEMPLATES_TABLE.length]
  const sp = getSpeciesById(rival.signatureSpeciesId)

  const fill = (s: string) =>
    s
      .replaceAll('{RIVAL}', rival.name)
      .replaceAll('{DIRECTOR}', rival.director)
      .replaceAll('{SPECIES}', sp.name)

  return {
    id: `bc_${nextId}`,
    rivalId: rival.id,
    sceneType: template.sceneType,
    day,
    headline: fill(template.headline),
    ticker: fill(template.ticker),
    caption: fill(template.caption),
    speciesId: sp.id,
    challengeRewardCash: template.challengeRewardCash,
    challengeRewardRp: template.challengeRewardRp,
    resolved: false,
    studied: false,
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

  setTileKind(0, 3, 'dock')
  setTileKind(3, 7, 'gate')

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

  const enc1: Enclosure = {
    id: 'enc_1',
    x: 2,
    y: 2,
    tier: 'Sanctuary',
    name: 'West Brass Glade',
    agePct: 32,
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
    agePct: 12,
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
      ageDays: 5,
      health: 84,
      xp: 0,
      bonusAttack: 0,
      bonusDefense: 0,
      bonusSpeed: 0,
      arenaWins: 0,
      showCount: 0,
      unlockedAbilities: makeInnateAbilities('brass_fawn'),
    },
    cr_2: {
      id: 'cr_2',
      speciesId: 'wisp_moth',
      nickname: 'Lantern Wisp',
      trait: 'Bioluminescent',
      generation: 1,
      enclosureId: enc2.id,
      acquiredDay: 1,
      ageDays: 4,
      health: 86,
      xp: 0,
      bonusAttack: 0,
      bonusDefense: 0,
      bonusSpeed: 0,
      arenaWins: 0,
      showCount: 0,
      unlockedAbilities: makeInnateAbilities('wisp_moth'),
    },
    cr_3: {
      id: 'cr_3',
      speciesId: 'sky_pegasus',
      nickname: 'Zephyr Pegasus',
      trait: 'Aetheric',
      generation: 1,
      enclosureId: null,
      acquiredDay: 1,
      ageDays: 6,
      health: 78,
      xp: 0,
      bonusAttack: 0,
      bonusDefense: 0,
      bonusSpeed: 0,
      arenaWins: 0,
      showCount: 0,
      unlockedAbilities: makeInnateAbilities('sky_pegasus'),
    },
  }

  const rivals: Record<string, RivalZooLiveState> = {}
  for (const r of RIVAL_ZOOS_TABLE) {
    rivals[r.id] = {
      id: r.id,
      appeal: r.baseAppeal,
      showRevenue: r.baseShowRevenue,
      arenaWins: r.baseArenaWins,
      trend: 'steady',
    }
  }

  const initialBroadcast = createRivalBroadcast(1, 'rival_skygardens', 5, 'show')

  const bestiary: Record<string, BestiaryEntry> = {
    brass_fawn: {
      speciesId: 'brass_fawn',
      sighted: true,
      habitatDiet: true,
      healthBehavior: false,
      combatShow: false,
      discoveredAbilities: makeInnateAbilities('brass_fawn'),
    },
    wisp_moth: {
      speciesId: 'wisp_moth',
      sighted: true,
      habitatDiet: true,
      healthBehavior: false,
      combatShow: false,
      discoveredAbilities: makeInnateAbilities('wisp_moth'),
    },
    sky_pegasus: {
      speciesId: 'sky_pegasus',
      sighted: true,
      habitatDiet: false,
      healthBehavior: false,
      combatShow: false,
      discoveredAbilities: makeInnateAbilities('sky_pegasus'),
    },
  }

  const baseState: ParkState = {
    version: SAVE_VERSION,
    day: 1,
    dayProgress: 0.14, // Start mid-morning in crisp daylight
    cash: 1550,
    researchPoints: 50,
    soilCores: 2,
    salvage: 4,
    floraInventory: { grass_tuft: 2, glow_fungi: 1 },
    gridSize: GRID_SIZE,
    tiles,
    enclosures: {
      [enc1.id]: enc1,
      [enc2.id]: enc2,
    },
    creatures,
    discoveredSpecies: ['brass_fawn', 'wisp_moth', 'sky_pegasus'],
    bestiary,
    discoveredChimeras: [],
    activeExpedition: null,
    weather: 'clear',
    weatherCycleTimerSec: 0,
    santa: {
      elapsedActiveSec: 0,
      nextVisitAtSec: SANTA_FIRST_VISIT_SEC,
      sleighFlightProgress: null,
      visitsCompleted: 0,
    },
    giftBoxes: [],
    holidayDecorInventory: {},
    placedHolidayDecorations: [],
    unlockedHolidaySkins: [],
    totalArenaWins: 0,
    totalShowRevenue: 0,
    showCooldownSec: 0,
    activeShowAnim: null,
    rivals,
    broadcasts: [initialBroadcast],
    rivalLogs: [
      {
        id: 'rlog_1',
        day: 1,
        rivalId: 'rival_skygardens',
        text: 'Gilded Skygardens opened their spring Pegasus showcase to strong early crowds.',
      },
    ],
    unreadBroadcasts: 1,
    tutorial: {
      completedIds: [],
      dismissed: false,
    },
    settings: {
      christmasEnabled: false,
      sarcasticTone: 'standard',
      weatherOverride: 'auto',
      tilePackId: loadSelectedTilePackId(),
    },
    lockdownDays: 0,
    panicDays: 0,
    totalBreaches: 0,
    totalSyntheses: 0,
    logs: [
      makeLog(
        1,
        'info',
        'Aether Menagerie chartered. Explore enclosures, expeditions, the Training Arena, Show Amphitheater, Synthesis Lab, and Automaton Foundry.',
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
    nextIdCounter: 20,
  }

  baseState.lastDailySummary = computeDailyEconomySummary(baseState)
  return baseState
}

function generateExpeditionNodes(zoneId: ExpeditionZoneId, seedStart: number): ExpeditionMapNode[] {
  const zone = EXPEDITION_ZONES.find((z) => z.id === zoneId) ?? EXPEDITION_ZONES[0]
  const nodes: ExpeditionMapNode[] = []
  let s = seedStart
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 0xffffffff
  }

  // 5 wild flora harvest nodes
  for (let i = 0; i < 5; i++) {
    const flId = zone.floraPool[i % zone.floraPool.length]
    const fl = getFloraById(flId)
    nodes.push({
      id: `node_fl_${i}_${seedStart}`,
      kind: 'flora',
      x: 120 + rand() * 740,
      y: 90 + rand() * 440,
      label: fl.name,
      icon: fl.icon,
      floraId: flId,
      amount: 1 + (i % 2),
      collected: false,
    })
  }

  // 3 wild creature sighting/capture nodes
  for (let i = 0; i < 3; i++) {
    const spId = zone.speciesPool[Math.floor(rand() * zone.speciesPool.length)]
    const sp = getSpeciesById(spId)
    nodes.push({
      id: `node_cr_${i}_${seedStart}`,
      kind: 'creature',
      x: 150 + rand() * 700,
      y: 100 + rand() * 420,
      label: sp.name,
      icon: sp.icon,
      speciesId: spId,
      collected: false,
    })
  }

  // 3 salvage relic caches + 2 soil core deposits
  for (let i = 0; i < 3; i++) {
    nodes.push({
      id: `node_sv_${i}_${seedStart}`,
      kind: 'salvage',
      x: 110 + rand() * 760,
      y: 95 + rand() * 430,
      label: 'Clockwork Salvage',
      icon: '⚙️',
      amount: 1 + Math.floor(rand() * 2),
      collected: false,
    })
  }
  for (let i = 0; i < 2; i++) {
    nodes.push({
      id: `node_sc_${i}_${seedStart}`,
      kind: 'soil_core',
      x: 140 + rand() * 720,
      y: 110 + rand() * 400,
      label: 'Aether Soil Core',
      icon: '🌱',
      amount: 1,
      collected: false,
    })
  }

  return nodes
}

function finalizeExpedition(prev: ParkState, exp: ActiveExpedition, nextDay: number): ParkState {
  const zone = EXPEDITION_ZONES.find((z) => z.id === exp.zoneId) ?? EXPEDITION_ZONES[0]
  let nextId = prev.nextIdCounter
  const creatures = { ...prev.creatures }
  let bestiary = { ...prev.bestiary }
  const discoveredSet = new Set(prev.discoveredSpecies)

  // Baseline automatic haul + anything manually gathered on the Expedition Map
  const [minCore, maxCore] = zone.soilCoreRange
  const baseCores = minCore + Math.floor(Math.random() * (maxCore - minCore + 1))
  const [minRp, maxRp] = zone.researchRange
  const baseRp = minRp + Math.floor(Math.random() * (maxRp - minRp + 1))
  const [minSv, maxSv] = zone.salvageRange
  const baseSv = minSv + Math.floor(Math.random() * (maxSv - minSv + 1))

  const speciesToGrant =
    exp.cargo.capturedSpeciesIds.length > 0
      ? [...exp.cargo.capturedSpeciesIds]
      : [zone.speciesPool[Math.floor(Math.random() * zone.speciesPool.length)]]

  const traits: CreatureTrait[] = [
    'Docile',
    'Bioluminescent',
    'Volatile',
    'Aetheric',
    'Armored',
    'Void-Touched',
  ]

  const grantedNames: string[] = []
  for (const spId of speciesToGrant) {
    const sp = getSpeciesById(spId)
    const rolledTrait = traits[Math.floor(Math.random() * traits.length)]
    const crId = `cr_${nextId++}`
    const innate = makeInnateAbilities(sp.id, sp.isAutomaton)
    creatures[crId] = {
      id: crId,
      speciesId: sp.id,
      nickname: generateNickname(sp.name, nextId),
      trait: rolledTrait,
      generation: 1,
      enclosureId: null,
      acquiredDay: nextDay,
      ageDays: 1,
      health: 80,
      xp: 0,
      bonusAttack: 0,
      bonusDefense: 0,
      bonusSpeed: 0,
      arenaWins: 0,
      showCount: 0,
      unlockedAbilities: innate,
    }
    discoveredSet.add(sp.id)
    bestiary = ensureBestiary(bestiary, sp.id)
    grantedNames.push(sp.name)
  }

  // Merge harvested wild flora into park floraInventory
  const floraInventory = { ...prev.floraInventory }
  let floraAddedCount = 0
  for (const [fId, count] of Object.entries(exp.cargo.flora) as Array<[FloraId, number | undefined]>) {
    if (!count) continue
    floraInventory[fId] = (floraInventory[fId] ?? 0) + count
    floraAddedCount += count
  }

  const totalCores = baseCores + exp.cargo.soilCores
  const totalRp = baseRp + exp.cargo.researchPoints
  const totalSv = baseSv + exp.cargo.salvage

  const logs = appendLog(
    prev.logs,
    nextDay,
    'success',
    `HMS Brasswind returned from ${zone.name}: ${grantedNames.join(', ')}, +${totalCores} Soil Cores, +${totalSv} Salvage, +${totalRp} RP${floraAddedCount > 0 ? `, +${floraAddedCount} wild flora` : ''}!`,
    nextId++,
  )

  return {
    ...prev,
    soilCores: prev.soilCores + totalCores,
    researchPoints: prev.researchPoints + totalRp,
    salvage: prev.salvage + totalSv,
    floraInventory,
    creatures,
    bestiary,
    discoveredSpecies: Array.from(discoveredSet),
    activeExpedition: null,
    logs,
    nextIdCounter: nextId,
  }
}

function spawnSantaGifts(state: ParkState): ParkState {
  const candidates = state.tiles.filter(
    (t) => t.kind === 'empty' || t.kind === 'path' || t.kind === 'enclosure',
  )
  const shuffled = [...candidates].sort(() => Math.random() - 0.5)
  const drops: GiftBoxDrop[] = []
  let nextId = state.nextIdCounter
  for (let i = 0; i < 5 && i < shuffled.length; i++) {
    const t = shuffled[i]
    drops.push({
      id: `gift_${nextId++}`,
      x: t.x,
      y: t.y,
      spawnedDay: state.day,
    })
  }
  const logs = appendLog(
    state.logs,
    state.day,
    'success',
    `Santa's sleigh crossed the twilight sky and dropped 5 wrapped holiday gifts! Click them on the map to unwrap.`,
    nextId++,
  )
  return {
    ...state,
    giftBoxes: [...state.giftBoxes, ...drops].slice(-15),
    logs,
    nextIdCounter: nextId,
  }
}

/**
 * Advances simulation by one full in-game day (economy, maturation, creature aging,
 * dynamic health, breaches, rival zoos, weather, ability unlocks, and expedition completion).
 */
export function advanceOneDay(prev: ParkState): ParkState {
  const nextDay = prev.day + 1
  let nextId = prev.nextIdCounter
  let cash = prev.cash
  let researchPoints = prev.researchPoints
  let lockdownDays = Math.max(0, prev.lockdownDays - 1)
  let panicDays = Math.max(0, prev.panicDays - 1)
  let totalBreaches = prev.totalBreaches
  let logs = prev.logs
  const creatures: Record<string, OwnedCreature> = {}
  for (const [cid, cr] of Object.entries(prev.creatures)) {
    creatures[cid] = { ...cr }
  }
  const enclosures: Record<string, Enclosure> = {}
  const wasLockdown = prev.lockdownDays > 0

  // 1. Weather natural rotation if on Auto
  let weather = prev.weather
  if (prev.settings.weatherOverride === 'auto') {
    const roll = Math.random()
    if (roll < 0.5) weather = 'clear'
    else if (roll < 0.74) weather = 'rain'
    else if (roll < 0.89) weather = 'lightning_storm'
    else weather = 'plasma_storm'
  } else {
    weather = prev.settings.weatherOverride
  }

  // 2. Enclosure maturation & containment
  for (const [id, origEnc] of Object.entries(prev.enclosures)) {
    const enc: Enclosure = { ...origEnc }
    const creature = enc.creatureId ? creatures[enc.creatureId] ?? null : null
    const prevStage = getMaturationStage(enc.agePct)
    const metrics = computeEnclosureMetrics(enc, creature, wasLockdown, weather)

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
            `SUPERMAX BREACH! ${creature.nickname} (${sp.name}) ruptured ${enc.name}! LOCKDOWN (-$${fine}).`,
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
            `BREACH! Agitated ${creature.nickname} escaped ${enc.name}! Guests fleeing (-$${fine}).`,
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

  // 3. Creature aging, dynamic health progression, Bestiary & Ability unlocks
  let tempState: ParkState = {
    ...prev,
    day: nextDay,
    weather,
    cash,
    researchPoints,
    enclosures,
    creatures,
    lockdownDays,
    panicDays,
    totalBreaches,
    logs,
    nextIdCounter: nextId,
  }

  for (const cr of Object.values(creatures)) {
    cr.ageDays = Number(((cr.ageDays ?? 0) + 1).toFixed(2))
    const breakdown = computeCreatureHealth(tempState, cr)
    // Shift creature health toward environmental/zoo target
    const target = Math.round(
      breakdown.environmentScore * HEALTH_CONFIG.environmentWeight +
        breakdown.zooStateScore * HEALTH_CONFIG.zooStateWeight +
        breakdown.balanceScore * HEALTH_CONFIG.balanceWeight,
    )
    if (target > cr.health) {
      cr.health = Math.min(100, Math.round(cr.health + HEALTH_CONFIG.dailyRecoveryRate * breakdown.foragingEfficiency))
    } else if (target < cr.health) {
      cr.health = Math.max(8, Math.round(cr.health - HEALTH_CONFIG.dailyHarmRate))
    }

    if (breakdown.tier === 'Healthy' || breakdown.tier === 'Thriving') {
      tempState = unlockBestiaryProgress(tempState, cr.speciesId, { healthBehavior: true })
    }

    const newlyUnlocked = evaluateNewAbilities(tempState, cr)
    if (newlyUnlocked.length > 0) {
      cr.unlockedAbilities = [
        ...(cr.unlockedAbilities ?? []),
        ...newlyUnlocked.map((a) => a.id),
      ]
      tempState = unlockBestiaryProgress(
        tempState,
        cr.speciesId,
        {},
        newlyUnlocked.map((a) => a.id),
      )
      for (const ab of newlyUnlocked) {
        tempState.logs = appendLog(
          tempState.logs,
          nextDay,
          'success',
          `${cr.nickname} unlocked unique ability: ${ab.icon} ${ab.name}!`,
          tempState.nextIdCounter++,
        )
      }
    }
  }

  // 4. Rival Zoos daily simulation & periodic Video Broadcast
  const rivals = { ...tempState.rivals }
  let broadcasts = [...tempState.broadcasts]
  let rivalLogs = [...tempState.rivalLogs]
  let unreadBroadcasts = tempState.unreadBroadcasts

  for (const rProfile of RIVAL_ZOOS_TABLE) {
    const cur = rivals[rProfile.id] ?? {
      id: rProfile.id,
      appeal: rProfile.baseAppeal,
      showRevenue: rProfile.baseShowRevenue,
      arenaWins: rProfile.baseArenaWins,
      trend: 'steady' as const,
    }
    const deltaAppeal = Math.round((Math.random() - 0.38) * 14)
    const nextAppeal = Math.max(30, cur.appeal + deltaAppeal)
    const gainedWin = Math.random() < 0.25 ? 1 : 0
    rivals[rProfile.id] = {
      ...cur,
      appeal: nextAppeal,
      showRevenue: Math.max(80, cur.showRevenue + Math.round((Math.random() - 0.35) * 45)),
      arenaWins: cur.arenaWins + gainedWin,
      trend: deltaAppeal > 2 ? 'up' : deltaAppeal < -2 ? 'down' : 'steady',
    }
  }

  // Generate a rival broadcast every 2 days or during storms/Christmas
  if (nextDay % 2 === 0 || weather === 'plasma_storm') {
    const pickedRival = RIVAL_ZOOS_TABLE[nextDay % RIVAL_ZOOS_TABLE.length]
    const preferredScene =
      weather === 'lightning_storm' || weather === 'plasma_storm'
        ? 'storm_breach'
        : tempState.settings.christmasEnabled && nextDay % 4 === 0
          ? 'holiday_gala'
          : undefined
    const bc = createRivalBroadcast(nextDay, pickedRival.id, tempState.nextIdCounter++, preferredScene)
    broadcasts = [bc, ...broadcasts].slice(0, 14)
    rivalLogs = [
      {
        id: `rlog_${tempState.nextIdCounter++}`,
        day: nextDay,
        rivalId: pickedRival.id,
        text: bc.caption,
      },
      ...rivalLogs,
    ].slice(0, 30)
    unreadBroadcasts += 1
  }

  tempState = {
    ...tempState,
    rivals,
    broadcasts,
    rivalLogs,
    unreadBroadcasts,
  }

  // 5. Expedition progression & completion
  if (tempState.activeExpedition) {
    const updatedExp: ActiveExpedition = {
      ...tempState.activeExpedition,
      progressDays: tempState.activeExpedition.progressDays + 1,
    }
    if (updatedExp.progressDays >= updatedExp.durationDays) {
      tempState = finalizeExpedition(tempState, updatedExp, nextDay)
    } else {
      tempState = { ...tempState, activeExpedition: updatedExp }
    }
  }

  // 6. Dual Economy settlement
  const summary = computeDailyEconomySummary(tempState)
  tempState.cash = Math.max(0, Math.round(tempState.cash + summary.netCash))
  tempState.researchPoints = Math.round(tempState.researchPoints + summary.researchIncome)
  tempState.lastDailySummary = summary

  return tempState
}

/**
 * Advances real-time simulation:
 * - 30 real-world minutes (1800s) per full in-game day at 1x speed (scaled by speed)
 * - Syncs 1-day expedition progress continuously with the day/night cycle
 * - Advances Santa visit timer (5 min first visit, then every 15 min) when Christmas toggle is active
 * - Cycles weather gently every ~6 real minutes at 1x when on Auto
 */
export function advanceSimulationTime(
  state: ParkState,
  deltaSeconds: number,
  speed: number,
): { state: ParkState; santaArrived: boolean; expeditionReturned: boolean } {
  if (speed <= 0) return { state, santaArrived: false, expeditionReturned: false }

  const scaledSec = deltaSeconds * speed
  const daysDelta = scaledSec / REAL_SECONDS_PER_DAY_1X
  let current = state
  let santaArrived = false
  let expeditionReturned = false

  // Update Show cooldown & animation timer
  if (current.showCooldownSec > 0 || current.activeShowAnim) {
    const nextAnim = current.activeShowAnim
      ? current.activeShowAnim.remainingSec - deltaSeconds > 0
        ? {
            ...current.activeShowAnim,
            remainingSec: current.activeShowAnim.remainingSec - deltaSeconds,
          }
        : null
      : null
    current = {
      ...current,
      showCooldownSec: Math.max(0, current.showCooldownSec - deltaSeconds),
      activeShowAnim: nextAnim,
    }
  }

  // Update active expedition fractional progress continuously
  if (current.activeExpedition) {
    const nextExp: ActiveExpedition = {
      ...current.activeExpedition,
      progressDays: current.activeExpedition.progressDays + daysDelta,
    }
    if (nextExp.progressDays >= nextExp.durationDays) {
      current = finalizeExpedition(current, nextExp, current.day)
      expeditionReturned = true
    } else {
      current = { ...current, activeExpedition: nextExp }
    }
  }

  // Weather ambient cycle (~6 min at 1x) if on auto
  if (current.settings.weatherOverride === 'auto') {
    const nextW = current.weatherCycleTimerSec + scaledSec
    if (nextW >= 360) {
      const roll = Math.random()
      const nextWeather: WeatherId =
        roll < 0.48 ? 'clear' : roll < 0.72 ? 'rain' : roll < 0.88 ? 'lightning_storm' : 'plasma_storm'
      current = { ...current, weather: nextWeather, weatherCycleTimerSec: 0 }
    } else {
      current = { ...current, weatherCycleTimerSec: nextW }
    }
  }

  // Santa Visit Timer (when Christmas toggle is active)
  if (current.settings.christmasEnabled) {
    let santa = { ...current.santa }
    santa.elapsedActiveSec += scaledSec
    if (santa.sleighFlightProgress !== null) {
      // Sleigh flies visibly across the park over ~9 real seconds
      santa.sleighFlightProgress += deltaSeconds / 9
      if (santa.sleighFlightProgress >= 1) {
        santa.sleighFlightProgress = null
      }
    }
    if (santa.elapsedActiveSec >= santa.nextVisitAtSec) {
      santa.visitsCompleted += 1
      santa.nextVisitAtSec = santa.elapsedActiveSec + SANTA_REPEAT_INTERVAL_SEC
      santa.sleighFlightProgress = 0
      current = { ...current, santa }
      current = spawnSantaGifts(current)
      santaArrived = true
    } else {
      current = { ...current, santa }
    }
  }

  // Advance dayProgress and roll full days if crossed
  let progress = current.dayProgress + daysDelta
  const daysToRun = Math.min(5, Math.floor(progress))
  progress -= Math.floor(progress)

  for (let i = 0; i < daysToRun; i++) {
    current = advanceOneDay(current)
  }

  return {
    state: { ...current, dayProgress: progress },
    santaArrived,
    expeditionReturned,
  }
}

export function advanceMultipleDays(state: ParkState, days: number): ParkState {
  let current = state
  for (let i = 0; i < days; i++) {
    current = advanceOneDay(current)
  }
  return { ...current, dayProgress: 0.15 }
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
  if (state.cash < bp.costCash) return { state, error: `Requires $${bp.costCash} cash.` }
  if (state.researchPoints < bp.costResearch) return { state, error: `Requires ${bp.costResearch} RP.` }

  const nextId = state.nextIdCounter
  const encId = `enc_${nextId}`
  const countOfTier = Object.values(state.enclosures).filter((e) => e.tier === tier).length + 1
  const newEnclosure: Enclosure = {
    id: encId,
    x,
    y,
    tier,
    name: `${bp.shortLabel} Sector ${countOfTier}`,
    agePct: 0,
    integrity: 100,
    upgrades: [],
    flora: createDefaultFloraForTier(tier),
    creatureId: null,
    isBreached: false,
    breachDaysRemaining: 0,
  }

  const tiles = [...state.tiles]
  tiles[tileIndex(x, y, state.gridSize)] = { x, y, kind: 'enclosure', enclosureId: encId }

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

export function buildStructureAt(
  state: ParkState,
  x: number,
  y: number,
  kind: 'arena' | 'amphitheater',
): { state: ParkState; error?: string } {
  const tile = getTile(state, x, y)
  if (!tile || tile.kind !== 'empty') {
    return { state, error: 'Select an empty grass plot to construct this facility.' }
  }
  const alreadyExists = state.tiles.some((t) => t.kind === kind)
  if (alreadyExists) {
    return {
      state,
      error: `Your park already has a ${kind === 'arena' ? 'Training Arena' : 'Show Amphitheater'}.`,
    }
  }
  const cost = kind === 'arena' ? ARENA_COST_CASH : AMPHITHEATER_COST_CASH
  if (state.cash < cost) return { state, error: `Requires $${cost}.` }

  const tiles = [...state.tiles]
  tiles[tileIndex(x, y, state.gridSize)] = { x, y, kind }
  const label = kind === 'arena' ? 'Training Arena' : 'Show Amphitheater'

  return {
    state: {
      ...state,
      cash: state.cash - cost,
      tiles,
      logs: appendLog(state.logs, state.day, 'success', `Constructed ${label} at (${x}, ${y})!`, state.nextIdCounter),
      nextIdCounter: state.nextIdCounter + 1,
    },
  }
}

export function buildPathAt(state: ParkState, x: number, y: number): { state: ParkState; error?: string } {
  const tile = getTile(state, x, y)
  if (!tile || tile.kind !== 'empty') return { state, error: 'Select an empty plot to lay cobblestone.' }
  if (state.cash < PATH_COST) return { state, error: `Requires $${PATH_COST}.` }

  const tiles = [...state.tiles]
  tiles[tileIndex(x, y, state.gridSize)] = { x, y, kind: 'path' }
  return { state: { ...state, cash: state.cash - PATH_COST, tiles } }
}

export function placeHolidayDecorationAt(
  state: ParkState,
  x: number,
  y: number,
  decorationId: string,
): { state: ParkState; error?: string } {
  const count = state.holidayDecorInventory[decorationId] ?? 0
  if (count <= 0) return { state, error: 'None in inventory — open Santa gift boxes!' }
  const tile = getTile(state, x, y)
  if (!tile || tile.kind === 'dock' || tile.kind === 'gate') {
    return { state, error: 'Cannot place holiday decor on the Gate or Airship Dock.' }
  }

  const nextInv = { ...state.holidayDecorInventory, [decorationId]: count - 1 }
  if (nextInv[decorationId] <= 0) delete nextInv[decorationId]
  const decor = HOLIDAY_DECORATIONS_TABLE.find((d) => d.id === decorationId)

  return {
    state: {
      ...state,
      holidayDecorInventory: nextInv,
      placedHolidayDecorations: [
        ...state.placedHolidayDecorations,
        { id: `hdec_${state.nextIdCounter}`, decorationId, x, y },
      ],
      logs: appendLog(
        state.logs,
        state.day,
        'success',
        `Placed festive ${decor?.name ?? decorationId} at (${x}, ${y})!`,
        state.nextIdCounter + 1,
      ),
      nextIdCounter: state.nextIdCounter + 2,
    },
  }
}

export function demolishTileAt(state: ParkState, x: number, y: number): { state: ParkState; error?: string } {
  const tile = getTile(state, x, y)
  if (
    !tile ||
    (tile.kind !== 'path' &&
      tile.kind !== 'enclosure' &&
      tile.kind !== 'arena' &&
      tile.kind !== 'amphitheater')
  ) {
    return { state, error: 'Nothing removable on this tile.' }
  }

  const tiles = [...state.tiles]
  tiles[tileIndex(x, y, state.gridSize)] = { x, y, kind: 'empty' }

  if (tile.kind === 'path') {
    return { state: { ...state, cash: state.cash + 10, tiles } }
  }
  if (tile.kind === 'arena' || tile.kind === 'amphitheater') {
    const refund = Math.round((tile.kind === 'arena' ? ARENA_COST_CASH : AMPHITHEATER_COST_CASH) * 0.5)
    return { state: { ...state, cash: state.cash + refund, tiles } }
  }

  const encId = tile.enclosureId!
  const enc = state.enclosures[encId]
  const enclosures = { ...state.enclosures }
  delete enclosures[encId]

  const creatures = { ...state.creatures }
  if (enc?.creatureId && creatures[enc.creatureId]) {
    creatures[enc.creatureId] = { ...creatures[enc.creatureId], enclosureId: null }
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

  if (creature.enclosureId && enclosures[creature.enclosureId]) {
    enclosures[creature.enclosureId] = { ...enclosures[creature.enclosureId], creatureId: null }
  }

  if (enclosureId === null) {
    creatures[creatureId] = { ...creature, enclosureId: null }
    const nextState = { ...state, creatures, enclosures }
    nextState.lastDailySummary = computeDailyEconomySummary(nextState)
    return { state: nextState }
  }

  const targetEnc = enclosures[enclosureId]
  if (!targetEnc) return { state, error: 'Enclosure not found.' }

  if (targetEnc.creatureId && creatures[targetEnc.creatureId]) {
    creatures[targetEnc.creatureId] = { ...creatures[targetEnc.creatureId], enclosureId: null }
  }

  enclosures[enclosureId] = { ...targetEnc, creatureId }
  creatures[creatureId] = { ...creature, enclosureId }

  const metrics = computeEnclosureMetrics(
    enclosures[enclosureId],
    creatures[creatureId],
    state.lockdownDays > 0,
    state.weather,
  )
  const sp = getSpeciesById(creature.speciesId)

  let nextState: ParkState = {
    ...state,
    enclosures,
    creatures,
    logs: appendLog(
      state.logs,
      state.day,
      metrics.isAgitated ? 'warning' : 'info',
      metrics.isAgitated
        ? `Transferred ${creature.nickname} (${sp.name}) to ${targetEnc.name} — AGITATED! ${metrics.agitationReasons[0]}.`
        : `Transferred ${creature.nickname} (${sp.name}) to ${targetEnc.name}.`,
      state.nextIdCounter,
    ),
    nextIdCounter: state.nextIdCounter + 1,
  }
  nextState = unlockBestiaryProgress(nextState, creature.speciesId, { habitatDiet: true })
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
  const enclosures = { ...state.enclosures, [enclosureId]: { ...enc, agePct: newAge } }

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
  if (enc.upgrades.includes(upgradeId)) return { state, error: 'Upgrade already installed.' }
  const upg = getUpgradeById(upgradeId)
  if (state.cash < upg.costCash) return { state, error: `Requires $${upg.costCash}.` }
  if (state.researchPoints < upg.costResearch) return { state, error: `Requires ${upg.costResearch} RP.` }

  const enclosures = {
    ...state.enclosures,
    [enclosureId]: { ...enc, upgrades: [...enc.upgrades, upgradeId] },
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
  if (!enc.isBreached && enc.integrity >= 100) return { state, error: 'Containment is already at 100%.' }

  const cost = enc.isBreached ? (enc.tier === 'Supermax' ? 280 : 140) : 75
  if (state.cash < cost) return { state, error: `Requires $${cost} for emergency crew.` }

  const enclosures = {
    ...state.enclosures,
    [enclosureId]: { ...enc, integrity: 100, isBreached: false, breachDaysRemaining: 0 },
  }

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
        ? `Emergency team re-contained ${enc.name} to 100% (-$${cost}).`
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
): { state: ParkState; error?: string; creatureId?: string; isNewSpecies?: boolean } {
  const species = getSpeciesById(speciesId)
  if (state.cash < species.adoptionCost) return { state, error: `Requires $${species.adoptionCost}.` }

  const nextId = state.nextIdCounter
  const crId = `cr_${nextId}`
  const defaultTraits: CreatureTrait[] = ['Docile', 'Bioluminescent', 'Aetheric', 'Armored']
  const trait = defaultTraits[nextId % defaultTraits.length]
  const isNewSpecies = !state.discoveredSpecies.includes(species.id)
  const innate = makeInnateAbilities(species.id, species.isAutomaton)

  const newCreature: OwnedCreature = {
    id: crId,
    speciesId: species.id,
    nickname: generateNickname(species.name, nextId),
    trait,
    generation: 1,
    enclosureId: null,
    acquiredDay: state.day,
    ageDays: 2,
    health: 80,
    xp: 0,
    bonusAttack: 0,
    bonusDefense: 0,
    bonusSpeed: 0,
    arenaWins: 0,
    showCount: 0,
    unlockedAbilities: innate,
  }

  let nextState: ParkState = {
    ...state,
    cash: state.cash - species.adoptionCost,
    creatures: { ...state.creatures, [crId]: newCreature },
    logs: appendLog(
      state.logs,
      state.day,
      'info',
      `Adopted ${newCreature.nickname} (${species.name} • ${trait}) into Holding Bay.`,
      nextId + 1,
    ),
    nextIdCounter: nextId + 2,
  }
  nextState = unlockBestiaryProgress(nextState, species.id, { sighted: true }, innate)
  return { state: nextState, creatureId: crId, isNewSpecies }
}

export function craftAutomaton(
  state: ParkState,
  speciesId: string,
): { state: ParkState; error?: string; creatureId?: string; isNewSpecies?: boolean } {
  const sp = getSpeciesById(speciesId)
  if (!sp.isAutomaton) return { state, error: 'Selected species is not a craftable Automaton.' }
  const costCash = sp.craftCostCash ?? sp.adoptionCost
  const costRp = sp.craftCostResearch ?? 20
  const costSv = sp.craftCostSalvage ?? 2

  if (state.cash < costCash) return { state, error: `Requires $${costCash}.` }
  if (state.researchPoints < costRp) return { state, error: `Requires ${costRp} RP.` }
  if (state.salvage < costSv) return { state, error: `Requires ${costSv} Salvage (gather on Expeditions).` }

  const nextId = state.nextIdCounter
  const crId = `cr_${nextId}`
  const isNewSpecies = !state.discoveredSpecies.includes(sp.id)
  const innate = makeInnateAbilities(sp.id, true)

  const newAutomaton: OwnedCreature = {
    id: crId,
    speciesId: sp.id,
    nickname: generateNickname(sp.name, nextId),
    trait: 'Armored',
    generation: 1,
    enclosureId: null,
    acquiredDay: state.day,
    ageDays: 0,
    health: 92,
    xp: 0,
    bonusAttack: 0,
    bonusDefense: 0,
    bonusSpeed: 0,
    arenaWins: 0,
    showCount: 0,
    unlockedAbilities: innate,
  }

  let nextState: ParkState = {
    ...state,
    cash: state.cash - costCash,
    researchPoints: state.researchPoints - costRp,
    salvage: state.salvage - costSv,
    creatures: { ...state.creatures, [crId]: newAutomaton },
    logs: appendLog(
      state.logs,
      state.day,
      'success',
      `FOUNDRY COMPLETE: Crafted Automaton ${newAutomaton.nickname} (${sp.name})!`,
      nextId + 1,
    ),
    nextIdCounter: nextId + 2,
  }
  nextState = unlockBestiaryProgress(nextState, sp.id, { sighted: true }, innate)
  return { state: nextState, creatureId: crId, isNewSpecies }
}

export function dispatchExpedition(
  state: ParkState,
  zoneId: ExpeditionZoneId,
): { state: ParkState; error?: string } {
  if (state.activeExpedition) return { state, error: 'Airship is already deployed on an expedition.' }
  const zone = EXPEDITION_ZONES.find((z) => z.id === zoneId)
  if (!zone) return { state, error: 'Unknown expedition zone.' }
  if (state.cash < zone.costCash) return { state, error: `Requires $${zone.costCash}.` }
  if (state.researchPoints < zone.costResearch) return { state, error: `Requires ${zone.costResearch} RP.` }

  const nodes = generateExpeditionNodes(zoneId, state.day * 97 + state.nextIdCounter * 13)
  const nextState: ParkState = {
    ...state,
    cash: state.cash - zone.costCash,
    researchPoints: state.researchPoints - zone.costResearch,
    activeExpedition: {
      zoneId,
      departedDay: state.day,
      durationDays: zone.durationDays,
      progressDays: 0,
      roverX: 480,
      roverY: 300,
      nodes,
      cargo: {
        flora: {},
        capturedSpeciesIds: [],
        salvage: 0,
        soilCores: 0,
        researchPoints: 0,
      },
    },
    logs: appendLog(
      state.logs,
      state.day,
      'info',
      `Dispatched HMS Brasswind to ${zone.name} (1-day run). Open Expedition Map to pilot!`,
      state.nextIdCounter,
    ),
    nextIdCounter: state.nextIdCounter + 1,
  }
  return { state: nextState }
}

export function moveExpeditionRover(state: ParkState, x: number, y: number): ParkState {
  if (!state.activeExpedition) return state
  return {
    ...state,
    activeExpedition: {
      ...state.activeExpedition,
      roverX: Math.max(40, Math.min(920, x)),
      roverY: Math.max(40, Math.min(560, y)),
    },
  }
}

export function collectExpeditionNode(
  state: ParkState,
  nodeId: string,
): { state: ParkState; rewardText?: string; isNewSpecies?: boolean } {
  const exp = state.activeExpedition
  if (!exp) return { state }
  const node = exp.nodes.find((n) => n.id === nodeId)
  if (!node || node.collected) return { state }

  const nodes = exp.nodes.map((n) => (n.id === nodeId ? { ...n, collected: true } : n))
  const cargo = {
    ...exp.cargo,
    flora: { ...exp.cargo.flora },
    capturedSpeciesIds: [...exp.cargo.capturedSpeciesIds],
  }

  let rewardText = ''
  let nextState = state
  let isNewSpecies = false

  if (node.kind === 'flora' && node.floraId) {
    const qty = node.amount ?? 1
    cargo.flora[node.floraId] = (cargo.flora[node.floraId] ?? 0) + qty
    rewardText = `Harvested +${qty} ${node.label} for your enclosures!`
  } else if (node.kind === 'creature' && node.speciesId) {
    cargo.capturedSpeciesIds.push(node.speciesId)
    isNewSpecies = !state.discoveredSpecies.includes(node.speciesId)
    nextState = unlockBestiaryProgress(nextState, node.speciesId, { sighted: true })
    rewardText = `Captured wild ${node.label} into expedition cargo!`
  } else if (node.kind === 'salvage') {
    const qty = node.amount ?? 1
    cargo.salvage += qty
    cargo.researchPoints += 5
    rewardText = `Salvaged +${qty} Clockwork Salvage & +5 RP!`
  } else if (node.kind === 'soil_core') {
    cargo.soilCores += 1
    rewardText = `Extracted +1 Aether Soil Core!`
  }

  return {
    state: {
      ...nextState,
      activeExpedition: {
        ...exp,
        roverX: node.x,
        roverY: node.y,
        nodes,
        cargo,
      },
    },
    rewardText,
    isNewSpecies,
  }
}

export function recallExpeditionNow(state: ParkState): ParkState {
  if (!state.activeExpedition) return state
  return finalizeExpedition(state, state.activeExpedition, state.day)
}

export interface SynthesisOptions {
  magicInfusionId?: string | null
  geneticSpliceIds?: string[]
  allowCrossSpeciesChimera?: boolean
}

export function synthesizeCreatures(
  state: ParkState,
  parentAId: string,
  parentBId: string,
  options: SynthesisOptions = {},
): {
  state: ParkState
  error?: string
  offspringId?: string
  offspringName?: string
  isNewSpecies?: boolean
  isChimera?: boolean
} {
  if (parentAId === parentBId) return { state, error: 'Select two distinct creatures to synthesize.' }
  const parentA = state.creatures[parentAId]
  const parentB = state.creatures[parentBId]
  if (!parentA || !parentB) return { state, error: 'Selected parents not found.' }

  const magic = options.magicInfusionId
    ? MAGIC_INFUSIONS_TABLE.find((m) => m.id === options.magicInfusionId) ?? null
    : null
  const splices = (options.geneticSpliceIds ?? [])
    .map((id) => GENETIC_SPLICES_TABLE.find((g) => g.id === id))
    .filter((g): g is NonNullable<typeof g> => Boolean(g))

  const totalCash =
    SYNTHESIS_CASH_COST +
    (magic?.costCash ?? 0) +
    splices.reduce((sum, s) => sum + s.costCash, 0)
  const totalRp =
    SYNTHESIS_RP_COST +
    (magic?.costResearch ?? 0) +
    splices.reduce((sum, s) => sum + s.costResearch, 0)

  if (state.cash < totalCash) return { state, error: `Requires $${totalCash}.` }
  if (state.researchPoints < totalRp) return { state, error: `Requires ${totalRp} RP.` }

  const result = resolveFusion(
    parentA.speciesId,
    parentB.speciesId,
    options.allowCrossSpeciesChimera ?? true,
  )

  const creatures = { ...state.creatures }
  const enclosures = { ...state.enclosures }

  for (const parent of [parentA, parentB]) {
    if (parent.enclosureId && enclosures[parent.enclosureId]) {
      enclosures[parent.enclosureId] = { ...enclosures[parent.enclosureId], creatureId: null }
    }
    delete creatures[parent.id]
  }

  const instability = Math.max(
    0,
    Math.min(
      100,
      10 +
        (magic?.instabilityDelta ?? 0) +
        splices.reduce((sum, s) => sum + s.instabilityDelta, 0) +
        (result.chimera?.instabilityBonus ?? 0),
    ),
  )

  // Inherit abilities from both parents + signature/chimera ability
  const inheritedAbilities = new Set<string>(
    makeInnateAbilities(result.resultSpecies.id, result.resultSpecies.isAutomaton),
  )
  if (parentA.unlockedAbilities[0]) inheritedAbilities.add(parentA.unlockedAbilities[0])
  if (parentB.unlockedAbilities[0]) inheritedAbilities.add(parentB.unlockedAbilities[0])
  if (result.chimera?.chimeraAbilityId) inheritedAbilities.add(result.chimera.chimeraAbilityId)

  const nextId = state.nextIdCounter
  const offspringId = `cr_${nextId}`
  const generation = Math.max(parentA.generation, parentB.generation) + 1
  const displaySpeciesName = result.chimera ? result.chimera.customName : result.resultSpecies.name
  const isNewSpecies = !state.discoveredSpecies.includes(result.resultSpecies.id)

  const offspring: OwnedCreature = {
    id: offspringId,
    speciesId: result.resultSpecies.id,
    nickname: generateNickname(displaySpeciesName, nextId),
    trait: result.trait,
    generation,
    enclosureId: null,
    acquiredDay: state.day,
    ageDays: 0,
    health: 86,
    xp: 0,
    bonusAttack: 0,
    bonusDefense: 0,
    bonusSpeed: 0,
    arenaWins: 0,
    showCount: 0,
    magicInfusionId: magic?.id ?? null,
    geneticSpliceIds: splices.map((s) => s.id),
    synthesisInstability: instability,
    unlockedAbilities: Array.from(inheritedAbilities),
    chimera: result.chimera
      ? {
          parentASpeciesId: result.chimera.parentASpeciesId,
          parentBSpeciesId: result.chimera.parentBSpeciesId,
          customName: result.chimera.customName,
          secondaryFamily: result.chimera.secondaryFamily,
          blendColor: result.chimera.blendColor,
          secondaryMorphProfile: result.chimera.secondaryMorphProfile,
          isSignature: result.chimera.isSignature,
        }
      : null,
  }
  creatures[offspringId] = offspring

  const discoveredChimeras = result.chimera
    ? [
        {
          id: `chim_${nextId}`,
          name: result.chimera.customName,
          parentASpeciesId: result.chimera.parentASpeciesId,
          parentBSpeciesId: result.chimera.parentBSpeciesId,
          primaryFamily: result.resultSpecies.family,
          secondaryFamily: result.chimera.secondaryFamily,
          discoveredDay: state.day,
          abilities: Array.from(inheritedAbilities),
        },
        ...state.discoveredChimeras,
      ].slice(0, 30)
    : state.discoveredChimeras

  // Trigger a rival broadcast reaction when unveiling a new Chimera!
  let broadcasts = state.broadcasts
  let unreadBroadcasts = state.unreadBroadcasts
  if (result.chimera) {
    const rival = RIVAL_ZOOS_TABLE[nextId % RIVAL_ZOOS_TABLE.length]
    const bc: RivalBroadcastItem = {
      id: `bc_${nextId + 3}`,
      rivalId: rival.id,
      sceneType: 'unveiling',
      day: state.day,
      headline: `RIVAL ALERT: ${rival.name.toUpperCase()} RESPONDS TO YOUR ${result.chimera.customName.toUpperCase()}!`,
      ticker: `${rival.director} stunned by your cross-species Chimera breakthrough`,
      caption: `News of your ${result.chimera.customName} reached ${rival.name}. Accept their exhibition challenge for bonus Cash & RP!`,
      speciesId: result.resultSpecies.id,
      challengeRewardCash: 260,
      challengeRewardRp: 30,
      resolved: false,
      studied: false,
    }
    broadcasts = [bc, ...broadcasts].slice(0, 14)
    unreadBroadcasts += 1
  }

  let nextState: ParkState = {
    ...state,
    cash: state.cash - totalCash,
    researchPoints: state.researchPoints - totalRp,
    enclosures,
    creatures,
    discoveredChimeras,
    broadcasts,
    unreadBroadcasts,
    totalSyntheses: state.totalSyntheses + 1,
    logs: appendLog(
      state.logs,
      state.day,
      'success',
      `SYNTHESIS: ${parentA.nickname} + ${parentB.nickname} → ${offspring.nickname} (${displaySpeciesName}${magic ? ` · ${magic.element}` : ''} · Gen ${generation})!`,
      nextId + 1,
    ),
    nextIdCounter: nextId + 5,
  }
  nextState = unlockBestiaryProgress(
    nextState,
    result.resultSpecies.id,
    { sighted: true },
    Array.from(inheritedAbilities),
  )
  nextState.lastDailySummary = computeDailyEconomySummary(nextState)
  return {
    state: nextState,
    offspringId,
    offspringName: `${offspring.nickname} (${displaySpeciesName})`,
    isNewSpecies,
    isChimera: Boolean(result.chimera),
  }
}

export function addFloraToEnclosure(
  state: ParkState,
  enclosureId: string,
  floraId: FloraId,
): { state: ParkState; error?: string; usedInventory?: boolean } {
  const enc = state.enclosures[enclosureId]
  if (!enc) return { state, error: 'Enclosure not found.' }
  const floraRow = getFloraById(floraId)
  const currentFlora = enc.flora ?? {}
  const totalCount = Object.values(currentFlora).reduce((acc, n) => acc + (n ?? 0), 0)
  if (totalCount >= MAX_ENCLOSURE_FLORA) {
    return { state, error: `Enclosure flora capacity reached (${MAX_ENCLOSURE_FLORA} plants max).` }
  }

  const stock = state.floraInventory[floraId] ?? 0
  const useStock = stock > 0
  if (!useStock && state.cash < floraRow.costCash) {
    return { state, error: `Requires $${floraRow.costCash} to plant ${floraRow.name}.` }
  }

  const nextFlora: Partial<Record<FloraId, number>> = {
    ...currentFlora,
    [floraId]: (currentFlora[floraId] ?? 0) + 1,
  }
  const floraInventory = { ...state.floraInventory }
  if (useStock) {
    floraInventory[floraId] = stock - 1
    if (floraInventory[floraId]! <= 0) delete floraInventory[floraId]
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
      cash: useStock ? state.cash : state.cash - floraRow.costCash,
      floraInventory,
      enclosures: { ...state.enclosures, [enclosureId]: updatedEnc },
      logs,
      nextIdCounter: nextId,
    },
    usedInventory: useStock,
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
  if (curCount <= 1) delete nextFlora[floraId]
  else nextFlora[floraId] = curCount - 1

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

// --- Arena & Show Resolution (3.3 & 3.5) ---

export function recordArenaMatchResult(
  state: ParkState,
  winnerId: string,
  loserId: string,
): { state: ParkState; cashReward: number; rpReward: number; supermaxStressWarning?: string } {
  const winner = state.creatures[winnerId]
  const loser = state.creatures[loserId]
  if (!winner || !loser) return { state, cashReward: 0, rpReward: 0 }

  const spW = getSpeciesById(winner.speciesId)
  const spL = getSpeciesById(loser.speciesId)
  const isSupermaxMatch = spW.tier === 'Supermax' || spL.tier === 'Supermax'
  const cashReward = isSupermaxMatch ? 95 : 145 + Math.round((spW.guestAppeal + spL.guestAppeal) * 0.55)
  const rpReward = 14 + (isSupermaxMatch ? 18 : 6)

  const creatures = { ...state.creatures }
  creatures[winnerId] = {
    ...winner,
    xp: (winner.xp ?? 0) + 35,
    bonusAttack: (winner.bonusAttack ?? 0) + 2,
    bonusSpeed: (winner.bonusSpeed ?? 0) + 1,
    arenaWins: (winner.arenaWins ?? 0) + 1,
  }
  creatures[loserId] = {
    ...loser,
    xp: (loser.xp ?? 0) + 18,
    bonusDefense: (loser.bonusDefense ?? 0) + 1,
  }

  const enclosures = { ...state.enclosures }
  let supermaxStressWarning: string | undefined
  if (spL.tier === 'Supermax' && loser.enclosureId && enclosures[loser.enclosureId]) {
    const enc = enclosures[loser.enclosureId]
    enclosures[loser.enclosureId] = {
      ...enc,
      integrity: Math.max(15, enc.integrity - 18),
    }
    supermaxStressWarning = `${loser.nickname} grew agitated after losing (-18% integrity in ${enc.name})!`
  }

  let nextState: ParkState = {
    ...state,
    cash: state.cash + cashReward,
    researchPoints: state.researchPoints + rpReward,
    totalArenaWins: state.totalArenaWins + 1,
    creatures,
    enclosures,
    logs: appendLog(
      state.logs,
      state.day,
      supermaxStressWarning ? 'warning' : 'success',
      `ARENA: ${winner.nickname} defeated ${loser.nickname} (+$${cashReward}, +${rpReward} RP, stat gains).`,
      state.nextIdCounter,
    ),
    nextIdCounter: state.nextIdCounter + 1,
  }

  nextState = unlockBestiaryProgress(nextState, winner.speciesId, { combatShow: true })
  nextState = unlockBestiaryProgress(nextState, loser.speciesId, { combatShow: true })

  // Check arena_win ability unlock on winner
  const newly = evaluateNewAbilities(nextState, nextState.creatures[winnerId])
  if (newly.length > 0) {
    nextState.creatures[winnerId] = {
      ...nextState.creatures[winnerId],
      unlockedAbilities: [
        ...nextState.creatures[winnerId].unlockedAbilities,
        ...newly.map((a) => a.id),
      ],
    }
    nextState = unlockBestiaryProgress(
      nextState,
      winner.speciesId,
      {},
      newly.map((a) => a.id),
    )
  }

  return { state: nextState, cashReward, rpReward, supermaxStressWarning }
}

export interface ShowOutcome {
  state: ParkState
  attendance: number
  cashEarned: number
  rpEarned: number
  incidentOccurred: boolean
  summaryText: string
}

export function runShowExhibit(state: ParkState, creatureId: string): ShowOutcome {
  const creature = state.creatures[creatureId]
  if (!creature) {
    return {
      state,
      attendance: 0,
      cashEarned: 0,
      rpEarned: 0,
      incidentOccurred: false,
      summaryText: 'Creature not found.',
    }
  }

  const sp = getSpeciesById(creature.speciesId)
  const cStats = computeCreatureStats(creature)
  const enc = creature.enclosureId ? state.enclosures[creature.enclosureId] ?? null : null
  const maturityBonus = enc ? 1 + (enc.agePct / 100) * 0.45 : 1.0
  const isRisky =
    sp.tier === 'Supermax' ||
    creature.trait === 'Volatile' ||
    (enc ? computeEnclosureMetrics(enc, creature, state.lockdownDays > 0, state.weather).isAgitated : false)

  const tierMult = sp.tier === 'Supermax' ? 2.6 : sp.tier === 'Research' ? 1.55 : 1.15
  const attendance = Math.round(18 + cStats.appeal * 0.75 * maturityBonus)
  const cashEarned = Math.round(cStats.appeal * 2.4 * maturityBonus * tierMult)
  const rpEarned = sp.tier === 'Sanctuary' ? 6 : Math.round(sp.researchYield * 1.4)

  const panicChance = sp.tier === 'Supermax' ? 0.42 : isRisky ? 0.25 : 0
  const incidentOccurred = Math.random() < panicChance

  const creatures = {
    ...state.creatures,
    [creatureId]: {
      ...creature,
      showCount: (creature.showCount ?? 0) + 1,
      xp: (creature.xp ?? 0) + 20,
    },
  }
  const enclosures = { ...state.enclosures }
  let panicDays = state.panicDays
  if (incidentOccurred) {
    panicDays = Math.max(panicDays, 1)
    if (enc) {
      enclosures[enc.id] = {
        ...enc,
        integrity: Math.max(10, enc.integrity - 26),
      }
    }
  }

  const summaryText = incidentOccurred
    ? `${creature.nickname} startled ${attendance} spectators! Collected +$${cashEarned} & +${rpEarned} RP, but containment took -26% drain.`
    : `${creature.nickname} wowed ${attendance} cheering spectators for +$${cashEarned} & +${rpEarned} RP!`

  let nextState: ParkState = {
    ...state,
    cash: state.cash + cashEarned,
    researchPoints: state.researchPoints + rpEarned,
    totalShowRevenue: state.totalShowRevenue + cashEarned,
    showCooldownSec: 18,
    activeShowAnim: { creatureId, remainingSec: 7.5, isIncident: incidentOccurred },
    panicDays,
    creatures,
    enclosures,
    logs: appendLog(
      state.logs,
      state.day,
      incidentOccurred ? 'warning' : 'success',
      `SHOW: ${summaryText}`,
      state.nextIdCounter,
    ),
    nextIdCounter: state.nextIdCounter + 1,
  }

  nextState = unlockBestiaryProgress(nextState, creature.speciesId, { combatShow: true })

  // Unlock show_star ability if eligible
  const newly = evaluateNewAbilities(nextState, nextState.creatures[creatureId])
  if (newly.length > 0) {
    nextState.creatures[creatureId] = {
      ...nextState.creatures[creatureId],
      unlockedAbilities: [
        ...nextState.creatures[creatureId].unlockedAbilities,
        ...newly.map((a) => a.id),
      ],
    }
    nextState = unlockBestiaryProgress(
      nextState,
      creature.speciesId,
      {},
      newly.map((a) => a.id),
    )
  }

  return { state: nextState, attendance, cashEarned, rpEarned, incidentOccurred, summaryText }
}

// --- Santa Gifts, Holiday Skins, Rivals & Tutorial (3.12, 3.17, 3.18) ---

export function openGiftBox(
  state: ParkState,
  giftId: string,
): { state: ParkState; rewardTitle: string; rewardDetail: string; rewardKind: 'decoration' | 'lore' | 'skin' } {
  const gift = state.giftBoxes.find((g) => g.id === giftId)
  if (!gift) {
    return { state, rewardTitle: 'Empty Box', rewardDetail: '', rewardKind: 'decoration' }
  }
  const remaining = state.giftBoxes.filter((g) => g.id !== giftId)
  const roll = Math.random()

  // 1. Holiday Skin (if any locked skins remain)
  const lockedSkins = HOLIDAY_SKINS_TABLE.filter(
    (s) => !state.unlockedHolidaySkins.includes(s.id),
  )
  if (roll < 0.34 && lockedSkins.length > 0) {
    const picked = lockedSkins[Math.floor(Math.random() * lockedSkins.length)]
    return {
      state: {
        ...state,
        giftBoxes: remaining,
        unlockedHolidaySkins: [...state.unlockedHolidaySkins, picked.id],
        logs: appendLog(
          state.logs,
          state.day,
          'success',
          `Santa Gift: Unlocked Holiday Skin "${picked.name}"! Equip it in the Enclosure Inspector.`,
          state.nextIdCounter,
        ),
        nextIdCounter: state.nextIdCounter + 1,
      },
      rewardTitle: `${picked.icon} ${picked.name}`,
      rewardDetail: 'Holiday Creature Skin unlocked! Toggle it on any creature in the Enclosure Inspector.',
      rewardKind: 'skin',
    }
  }

  // 2. Lore Book (fills out missing Bestiary entry or ability)
  if (roll < 0.68) {
    const allSp = getAllSpecies()
    const incomplete = allSp.find((sp) => {
      const b = state.bestiary[sp.id]
      return !b || !b.habitatDiet || !b.healthBehavior || !b.combatShow
    }) ?? allSp[Math.floor(Math.random() * allSp.length)]

    const spAbilities = getAbilitiesForSpecies(incomplete.id, incomplete.isAutomaton, false).map(
      (a) => a.id,
    )
    let nextState = unlockBestiaryProgress(
      { ...state, giftBoxes: remaining },
      incomplete.id,
      { sighted: true, habitatDiet: true, healthBehavior: true, combatShow: true },
      spAbilities.slice(0, 2),
    )
    nextState = {
      ...nextState,
      researchPoints: nextState.researchPoints + 15,
      logs: appendLog(
        nextState.logs,
        state.day,
        'success',
        `Santa Gift: Lore Book of ${incomplete.name}! Bestiary notes & abilities unlocked (+15 RP).`,
        nextState.nextIdCounter,
      ),
      nextIdCounter: nextState.nextIdCounter + 1,
    }
    return {
      state: nextState,
      rewardTitle: `📖 Lore Book: ${incomplete.name}`,
      rewardDetail: `Unlocked full Bestiary notes, hidden abilities, and +15 RP for ${incomplete.name}!`,
      rewardKind: 'lore',
    }
  }

  // 3. Holiday Zoo / Habitat Decoration
  const decor =
    HOLIDAY_DECORATIONS_TABLE[Math.floor(Math.random() * HOLIDAY_DECORATIONS_TABLE.length)]
  const nextInv = {
    ...state.holidayDecorInventory,
    [decor.id]: (state.holidayDecorInventory[decor.id] ?? 0) + 1,
  }
  return {
    state: {
      ...state,
      giftBoxes: remaining,
      holidayDecorInventory: nextInv,
      logs: appendLog(
        state.logs,
        state.day,
        'success',
        `Santa Gift: Received ${decor.icon} ${decor.name}! Place it from the Build tab.`,
        state.nextIdCounter,
      ),
      nextIdCounter: state.nextIdCounter + 1,
    },
    rewardTitle: `${decor.icon} ${decor.name}`,
    rewardDetail: 'Holiday Decoration added to your Build tab inventory for free placement!',
    rewardKind: 'decoration',
  }
}

export function equipHolidaySkin(
  state: ParkState,
  creatureId: string,
  skinId: string | null,
): ParkState {
  const cr = state.creatures[creatureId]
  if (!cr) return state
  return {
    ...state,
    creatures: {
      ...state.creatures,
      [creatureId]: { ...cr, holidaySkinId: skinId },
    },
  }
}

export function triggerTutorialCheck(
  state: ParkState,
  triggerKey: string,
): { state: ParkState; completedTask?: (typeof TUTORIAL_TASKS_TABLE)[number] } {
  if (state.tutorial.dismissed) return { state }
  const nextTask = TUTORIAL_TASKS_TABLE.find(
    (t) => !state.tutorial.completedIds.includes(t.id),
  )
  if (!nextTask || nextTask.triggerKey !== triggerKey) return { state }

  return {
    state: {
      ...state,
      cash: state.cash + nextTask.rewardCash,
      researchPoints: state.researchPoints + nextTask.rewardResearch,
      tutorial: {
        ...state.tutorial,
        completedIds: [...state.tutorial.completedIds, nextTask.id],
      },
      logs: appendLog(
        state.logs,
        state.day,
        'success',
        `Tutorial Complete: ${nextTask.title} (+$${nextTask.rewardCash}, +${nextTask.rewardResearch} RP)!`,
        state.nextIdCounter,
      ),
      nextIdCounter: state.nextIdCounter + 1,
    },
    completedTask: nextTask,
  }
}

export function resolveRivalChallenge(
  state: ParkState,
  broadcastId: string,
): { state: ParkState; rewardText?: string } {
  const bc = state.broadcasts.find((b) => b.id === broadcastId)
  if (!bc || bc.resolved) return { state }

  const broadcasts = state.broadcasts.map((b) =>
    b.id === broadcastId ? { ...b, resolved: true } : b,
  )
  return {
    state: {
      ...state,
      cash: state.cash + bc.challengeRewardCash,
      researchPoints: state.researchPoints + bc.challengeRewardRp,
      totalArenaWins: state.totalArenaWins + 1,
      broadcasts,
      logs: appendLog(
        state.logs,
        state.day,
        'success',
        `Accepted rival broadcast challenge: earned +$${bc.challengeRewardCash} & +${bc.challengeRewardRp} RP!`,
        state.nextIdCounter,
      ),
      nextIdCounter: state.nextIdCounter + 1,
    },
    rewardText: `+$${bc.challengeRewardCash} & +${bc.challengeRewardRp} RP`,
  }
}

export function studyRivalBroadcast(
  state: ParkState,
  broadcastId: string,
): { state: ParkState; speciesName?: string } {
  const bc = state.broadcasts.find((b) => b.id === broadcastId)
  if (!bc || bc.studied) return { state }

  const sp = getSpeciesById(bc.speciesId)
  const broadcasts = state.broadcasts.map((b) =>
    b.id === broadcastId ? { ...b, studied: true } : b,
  )
  const nextState = unlockBestiaryProgress(
    { ...state, broadcasts, researchPoints: state.researchPoints + 10 },
    sp.id,
    { sighted: true, habitatDiet: true, combatShow: true },
  )
  return { state: nextState, speciesName: sp.name }
}

export function updateParkSettings(
  state: ParkState,
  patch: Partial<ParkSettings>,
): ParkState {
  const nextSettings: ParkSettings = { ...state.settings, ...patch }
  let nextWeather = state.weather
  if (patch.weatherOverride && patch.weatherOverride !== 'auto') {
    nextWeather = patch.weatherOverride
  }
  return {
    ...state,
    weather: nextWeather,
    settings: nextSettings,
  }
}

export function triggerSantaVisitNow(state: ParkState): ParkState {
  const withSleigh: ParkState = {
    ...state,
    santa: {
      ...state.santa,
      sleighFlightProgress: 0,
      visitsCompleted: state.santa.visitsCompleted + 1,
      nextVisitAtSec: state.santa.elapsedActiveSec + SANTA_REPEAT_INTERVAL_SEC,
    },
  }
  return spawnSantaGifts(withSleigh)
}
