import {
  classifyEnclosureHabitat,
  GENETIC_SPLICES_TABLE,
  getAbilitiesForSpecies,
  getAbilityById,
  getAgingStageForDays,
  getCreatureTypeById,
  getMaturationStage,
  getMaturationStageIndex,
  getSpeciesById,
  getWeatherById,
  HEALTH_CONFIG,
  MAGIC_INFUSIONS_TABLE,
  type AbilityRow,
  type HealthTier,
} from '../data'
import { DAYLIGHT_FRACTION } from './config'
import type {
  ComputedCreatureStats,
  CreatureHealthBreakdown,
  OwnedCreature,
  ParkState,
} from './types'

export interface TimeOfDayInfo {
  clockLabel: string
  phase: 'Dawn' | 'Daylight' | 'Dusk' | 'Night'
  isNight: boolean
  /** 0 = full daylight, 1 = deep night */
  nightFactor: number
  /** Remaining minutes in current 30-min cycle at 1x */
  cycleMinute: number
}

/**
 * Maps dayProgress [0, 1) to a 30-minute real-time cycle:
 * - 0.00..0.6667 (20 min): Daylight (06:00 -> 22:00) with smooth Dawn (0.00..0.06) & Dusk (0.60..0.68)
 * - 0.6667..1.00 (10 min): Night (22:00 -> 06:00)
 */
export function getTimeOfDayInfo(dayProgress: number): TimeOfDayInfo {
  const p = ((dayProgress % 1) + 1) % 1
  // Map [0, 2/3) to 06:00..22:00 (16 in-game hours) and [2/3, 1) to 22:00..30:00 (8 in-game hours)
  let gameHours: number
  if (p < DAYLIGHT_FRACTION) {
    gameHours = 6 + (p / DAYLIGHT_FRACTION) * 16
  } else {
    gameHours = 22 + ((p - DAYLIGHT_FRACTION) / (1 - DAYLIGHT_FRACTION)) * 8
  }
  const wrappedHours = gameHours % 24
  const h24 = Math.floor(wrappedHours)
  const mins = Math.floor((wrappedHours - h24) * 60)
  const period = h24 >= 12 ? 'PM' : 'AM'
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  const clockLabel = `${h12}:${String(mins).padStart(2, '0')} ${period}`

  let nightFactor = 0
  let phase: TimeOfDayInfo['phase'] = 'Daylight'

  if (p < 0.06) {
    // Smooth dawn fade out of night
    nightFactor = 1 - p / 0.06
    phase = 'Dawn'
  } else if (p < 0.60) {
    nightFactor = 0
    phase = 'Daylight'
  } else if (p < 0.69) {
    // Smooth dusk fade into night
    nightFactor = (p - 0.60) / 0.09
    phase = 'Dusk'
  } else if (p > 0.94) {
    // Pre-dawn lighten
    nightFactor = 1 - ((p - 0.94) / 0.06) * 0.25
    phase = 'Night'
  } else {
    nightFactor = 1
    phase = 'Night'
  }

  return {
    clockLabel,
    phase,
    isNight: nightFactor > 0.45,
    nightFactor: Math.max(0, Math.min(1, nightFactor)),
    cycleMinute: Math.floor(p * 30),
  }
}

export function computeCreatureStats(creature: OwnedCreature): ComputedCreatureStats {
  const sp = getSpeciesById(creature.speciesId)
  const stageRow = getAgingStageForDays(creature.ageDays ?? 0)
  const typeRow = getCreatureTypeById(sp.family)

  let atk = sp.attack
  let def = sp.defense
  let spd = sp.speed
  let appeal = sp.guestAppeal

  // Chimera stat blend with second parent
  if (creature.chimera) {
    const parentB = getSpeciesById(creature.chimera.parentBSpeciesId)
    atk = Math.round((sp.attack + parentB.attack) * 0.56)
    def = Math.round((sp.defense + parentB.defense) * 0.56)
    spd = Math.round((sp.speed + parentB.speed) * 0.56)
    appeal = Math.round((sp.guestAppeal + parentB.guestAppeal) * 0.62)
  }

  // Apply Life Stage / Chassis Refit scaling with type-driven Elder specialization
  let atkMult = stageRow.attackMult
  let defMult = stageRow.defenseMult
  let spdMult = stageRow.speedMult
  let appealMult = stageRow.appealMult

  if (stageRow.stage === 'Elder') {
    if (sp.morphProfile === 'armored_draconic' || sp.morphProfile === 'automaton_chassis') {
      atkMult += 0.08
      defMult += 0.12
    } else if (sp.morphProfile === 'avian_winged' || sp.morphProfile === 'aquatic_amphibious') {
      appealMult += 0.14
      spdMult += 0.06
    } else if (sp.morphProfile === 'arcane_wisp') {
      appealMult += 0.12
    }
  }

  atk = Math.round(atk * atkMult) + (creature.bonusAttack ?? 0)
  def = Math.round(def * defMult) + (creature.bonusDefense ?? 0)
  spd = Math.round(spd * spdMult) + (creature.bonusSpeed ?? 0)
  appeal = Math.round(appeal * appealMult)

  let agitationMult = 1.0
  let scaleFactor = stageRow.scaleFactor

  // Magic Infusion modifiers (3.13)
  if (creature.magicInfusionId) {
    const magic = MAGIC_INFUSIONS_TABLE.find((m) => m.id === creature.magicInfusionId)
    if (magic) {
      atk += magic.attackDelta
      def += magic.defenseDelta
      spd += magic.speedDelta
      appeal += magic.appealDelta
      agitationMult *= magic.agitationMult
    }
  }

  // Genetic Splices modifiers (3.13)
  if (creature.geneticSpliceIds && creature.geneticSpliceIds.length > 0) {
    for (const sid of creature.geneticSpliceIds) {
      const splice = GENETIC_SPLICES_TABLE.find((g) => g.id === sid)
      if (!splice) continue
      atk += splice.attackDelta
      def += splice.defenseDelta
      spd += splice.speedDelta
      agitationMult *= splice.agitationMult
      scaleFactor *= splice.scaleMult
    }
  }

  // Unlocked ability bonuses (3.15)
  for (const abId of creature.unlockedAbilities ?? []) {
    const ab = getAbilityById(abId)
    if (!ab) continue
    atk += Math.round(ab.powerBonus * 0.45)
    appeal += ab.appealBonus
  }

  const hasDorsalSpikes =
    typeRow.morphFlags.dorsalSpikes ||
    sp.morphProfile === 'armored_draconic' ||
    sp.morphProfile === 'pegasus_dragon_chimera' ||
    Boolean(creature.chimera?.secondaryMorphProfile === 'armored_draconic')

  return {
    attack: Math.max(5, atk),
    defense: Math.max(5, def),
    speed: Math.max(5, spd),
    appeal: Math.max(10, appeal),
    lifeStage: stageRow.stage,
    stageDisplayLabel: sp.isAutomaton ? stageRow.automatonLabel : stageRow.stage,
    scaleFactor: Number(scaleFactor.toFixed(2)),
    dorsalSpikeLevel: hasDorsalSpikes ? stageRow.dorsalSpikeLevel : 0,
    wingScale: stageRow.wingScale,
    auraRadiusMult: stageRow.auraRadiusMult,
    agitationMult,
  }
}

export function classifyHealthTier(score: number): HealthTier {
  if (score <= HEALTH_CONFIG.degradedMax) return 'Degraded'
  if (score <= HEALTH_CONFIG.normalMax) return 'Normal'
  if (score <= HEALTH_CONFIG.healthyMax) return 'Healthy'
  return 'Thriving'
}

/**
 * Dynamic Fauna Health / Condition System (3.9 & 3.16):
 * Weighted from Environment (45%), Zoo State (30%), and Balance (25%),
 * including Herbivore foraging penalties and Automaton calibration/weather rules.
 */
export function computeCreatureHealth(
  state: ParkState,
  creature: OwnedCreature,
): CreatureHealthBreakdown {
  const sp = getSpeciesById(creature.speciesId)
  const enc = creature.enclosureId ? state.enclosures[creature.enclosureId] ?? null : null
  const weather = getWeatherById(state.weather)
  const warnings: string[] = []

  // Genetic Hardy tolerance bonus
  let toleranceBonus = 0
  for (const sid of creature.geneticSpliceIds ?? []) {
    const splice = GENETIC_SPLICES_TABLE.find((g) => g.id === sid)
    if (splice) toleranceBonus += splice.healthToleranceBonus
  }

  // 1. Environment Score (0-100)
  let envScore = 72
  let foragingEfficiency = 1.0

  if (!enc) {
    envScore = 65
    warnings.push('In Holding Bay — transfer to an enclosure to thrive.')
  } else {
    const stage = getMaturationStage(enc.agePct)
    const habitat = classifyEnclosureHabitat(enc.flora, stage)
    const curStageIdx = getMaturationStageIndex(stage)
    const reqStageIdx = getMaturationStageIndex(sp.requiredMaturationStage)

    if (sp.isAutomaton || sp.diet === 'synthetic') {
      // Automaton Calibration / Integrity Care (3.16)
      envScore = 78 + (enc.integrity >= 95 ? 14 : -15)
      if (enc.upgrades.length > 0) envScore += Math.min(12, enc.upgrades.length * 5)
      if (state.weather === 'rain') {
        envScore -= HEALTH_CONFIG.automatonRainCorrosionPenalty
        warnings.push('Rain corrosion slightly lowering Automaton calibration.')
      } else if (state.weather === 'lightning_storm' || state.weather === 'plasma_storm') {
        envScore += HEALTH_CONFIG.automatonStormChargeBonus
        if (!enc.upgrades.includes('runic_nullification_pylons')) {
          warnings.push('Storm supercharging core (add Runic Pylons to prevent overload).')
        }
      }
    } else {
      // Organic creature biome & flora evaluation
      const matchesPreferred =
        habitat.habitatType === sp.preferredHabitat ||
        habitat.habitatType === 'Mixed Arboretum' ||
        (creature.chimera &&
          habitat.habitatType === getSpeciesById(creature.chimera.parentBSpeciesId).preferredHabitat)

      envScore = matchesPreferred ? 86 : 54
      if (!matchesPreferred) {
        warnings.push(`Prefers ${sp.preferredHabitat} habitat (currently ${habitat.habitatType}).`)
      }

      if (curStageIdx >= reqStageIdx) {
        envScore += 10
      } else {
        const gap = reqStageIdx - curStageIdx
        envScore -= gap * 16
        warnings.push(
          `Habitat too young (${stage} < required ${sp.requiredMaturationStage}).`,
        )
      }

      // Herbivore Foraging Penalty (3.9)
      if (sp.diet === 'herbivore') {
        if (habitat.totalPlants < 3) {
          envScore -= HEALTH_CONFIG.herbivoreSparseFloraPenalty
          foragingEfficiency = 0.45
          warnings.push(
            'Herbivore foraging severely impaired: plant at least 3 flora inside enclosure.',
          )
        } else if (!matchesPreferred) {
          foragingEfficiency = HEALTH_CONFIG.herbivoreMismatchForagingMult
          envScore -= 10
          warnings.push(
            `Herbivore grazing reduced (${Math.round(foragingEfficiency * 100)}%): improve ${sp.preferredHabitat} flora.`,
          )
        } else if (habitat.totalPlants >= 5) {
          envScore += 8
          foragingEfficiency = 1.15
        }
      }

      // Hydration weather bonus
      if (weather.hydrationBonus > 0) {
        envScore += 5
      }
    }
  }

  envScore = Math.max(10, Math.min(100, Math.round(envScore + toleranceBonus * 0.6)))

  // 2. Zoo State Score (0-100): integrity, breaches, lockdown, crowd stress
  let zooScore = 92
  if (state.lockdownDays > 0) {
    zooScore -= 36
    warnings.push('Facility Lockdown stressing park specimens.')
  } else if (state.panicDays > 0) {
    zooScore -= 20
    warnings.push('Recent breach panic unsettling visitors and fauna.')
  }
  if (enc && enc.integrity < 85) {
    zooScore -= Math.round((85 - enc.integrity) * 0.55)
    warnings.push(`Enclosure containment damaged (${Math.round(enc.integrity)}%).`)
  }
  const overcrowded = state.lastDailySummary.visitorCount > 26 && enc?.tier !== 'Supermax'
  if (overcrowded) {
    zooScore -= 12
    warnings.push('Heavy guest crowds raising ambient stress.')
  }
  zooScore = Math.max(12, Math.min(100, Math.round(zooScore + toleranceBonus * 0.4)))

  // 3. Balance Score (0-100): penalizes wide imbalance between environment & zoo state
  const imbalance = Math.abs(envScore - zooScore)
  const balanceScore = Math.max(15, Math.min(100, Math.round(100 - imbalance * 1.15)))

  const targetScore = Math.round(
    envScore * HEALTH_CONFIG.environmentWeight +
      zooScore * HEALTH_CONFIG.zooStateWeight +
      balanceScore * HEALTH_CONFIG.balanceWeight,
  )

  const currentScore = Math.max(0, Math.min(100, Math.round(creature.health ?? targetScore)))
  const effectiveScore = Math.round(currentScore * 0.5 + targetScore * 0.5)

  return {
    score: effectiveScore,
    tier: classifyHealthTier(effectiveScore),
    environmentScore: envScore,
    zooStateScore: zooScore,
    balanceScore,
    foragingEfficiency,
    warnings,
  }
}

export function evaluateNewAbilities(
  state: ParkState,
  creature: OwnedCreature,
): AbilityRow[] {
  const sp = getSpeciesById(creature.speciesId)
  const stageRow = getAgingStageForDays(creature.ageDays ?? 0)
  const health = computeCreatureHealth(state, creature)
  const existing = new Set(creature.unlockedAbilities ?? [])
  const candidates = getAbilitiesForSpecies(sp.id, sp.isAutomaton, Boolean(creature.chimera))

  const unlockedNow: AbilityRow[] = []
  for (const ab of candidates) {
    if (existing.has(ab.id)) continue
    let met = false
    switch (ab.unlockCondition) {
      case 'innate':
        met = true
        break
      case 'crafted':
        met = Boolean(sp.isAutomaton)
        break
      case 'synthesis':
        met = creature.generation >= 2 || Boolean(creature.chimera)
        break
      case 'age_adolescent':
        met = stageRow.stage !== 'Juvenile'
        break
      case 'age_adult':
        met = stageRow.stage === 'Adult' || stageRow.stage === 'Elder'
        break
      case 'age_elder':
        met = stageRow.stage === 'Elder'
        break
      case 'thriving':
        met = health.tier === 'Thriving'
        break
      case 'arena_win':
        met = (creature.arenaWins ?? 0) >= 1
        break
      case 'show_star':
        met = (creature.showCount ?? 0) >= 1
        break
      case 'storm_exposure':
        met =
          Boolean(creature.enclosureId) &&
          (state.weather === 'lightning_storm' || state.weather === 'plasma_storm')
        break
    }
    if (met) {
      unlockedNow.push(ab)
    }
  }
  return unlockedNow
}
