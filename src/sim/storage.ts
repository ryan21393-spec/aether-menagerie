import { createDefaultFloraForTier, getAbilitiesForSpecies, getSpeciesById, RIVAL_ZOOS_TABLE } from '../data'
import { loadSelectedTilePackId } from '../systems/tilePackManager'
import { SANTA_FIRST_VISIT_SEC } from './config'
import { createInitialParkState, SAVE_VERSION } from './engine'
import type { BestiaryEntry, ParkState, RivalZooLiveState } from './types'

const STORAGE_KEY = 'aether_menagerie_park_v1'

export function loadParkState(): ParkState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return createInitialParkState()
    const parsed = JSON.parse(raw) as Partial<ParkState>
    if (
      !parsed ||
      parsed.version !== SAVE_VERSION ||
      !Array.isArray(parsed.tiles) ||
      !parsed.enclosures ||
      !parsed.creatures
    ) {
      return createInitialParkState()
    }

    const defaults = createInitialParkState()

    // Migrate enclosures seamlessly
    for (const enc of Object.values(parsed.enclosures)) {
      if (!enc.flora) {
        enc.flora = createDefaultFloraForTier(enc.tier)
      }
    }

    // Migrate creatures seamlessly with Phase 3 fields
    for (const cr of Object.values(parsed.creatures)) {
      if (typeof cr.ageDays !== 'number') cr.ageDays = 4
      if (typeof cr.health !== 'number') cr.health = 78
      if (typeof cr.xp !== 'number') cr.xp = 0
      if (typeof cr.bonusAttack !== 'number') cr.bonusAttack = 0
      if (typeof cr.bonusDefense !== 'number') cr.bonusDefense = 0
      if (typeof cr.bonusSpeed !== 'number') cr.bonusSpeed = 0
      if (typeof cr.arenaWins !== 'number') cr.arenaWins = 0
      if (typeof cr.showCount !== 'number') cr.showCount = 0
      if (!Array.isArray(cr.unlockedAbilities)) {
        const sp = getSpeciesById(cr.speciesId)
        cr.unlockedAbilities = getAbilitiesForSpecies(sp.id, sp.isAutomaton, Boolean(cr.chimera))
          .filter((a) => a.unlockCondition === 'innate' || (sp.isAutomaton && a.unlockCondition === 'crafted'))
          .map((a) => a.id)
      }
    }

    // Migrate Bestiary entries
    const bestiary: Record<string, BestiaryEntry> = parsed.bestiary ?? {}
    for (const spId of parsed.discoveredSpecies ?? []) {
      if (!bestiary[spId]) {
        bestiary[spId] = {
          speciesId: spId,
          sighted: true,
          habitatDiet: true,
          healthBehavior: false,
          combatShow: false,
          discoveredAbilities: [],
        }
      }
    }

    // Migrate rivals
    const rivals: Record<string, RivalZooLiveState> = parsed.rivals ?? {}
    for (const r of RIVAL_ZOOS_TABLE) {
      if (!rivals[r.id]) {
        rivals[r.id] = {
          id: r.id,
          appeal: r.baseAppeal,
          showRevenue: r.baseShowRevenue,
          arenaWins: r.baseArenaWins,
          trend: 'steady',
        }
      }
    }

    return {
      ...defaults,
      ...parsed,
      salvage: typeof parsed.salvage === 'number' ? parsed.salvage : defaults.salvage,
      floraInventory: parsed.floraInventory ?? {},
      bestiary,
      discoveredChimeras: parsed.discoveredChimeras ?? [],
      weather: parsed.weather ?? 'clear',
      weatherCycleTimerSec:
        typeof parsed.weatherCycleTimerSec === 'number' ? parsed.weatherCycleTimerSec : 0,
      santa: parsed.santa ?? {
        elapsedActiveSec: 0,
        nextVisitAtSec: SANTA_FIRST_VISIT_SEC,
        sleighFlightProgress: null,
        visitsCompleted: 0,
      },
      giftBoxes: parsed.giftBoxes ?? [],
      holidayDecorInventory: parsed.holidayDecorInventory ?? {},
      placedHolidayDecorations: parsed.placedHolidayDecorations ?? [],
      unlockedHolidaySkins: parsed.unlockedHolidaySkins ?? [],
      totalArenaWins: parsed.totalArenaWins ?? 0,
      totalShowRevenue: parsed.totalShowRevenue ?? 0,
      showCooldownSec: parsed.showCooldownSec ?? 0,
      activeShowAnim: parsed.activeShowAnim ?? null,
      rivals,
      broadcasts: parsed.broadcasts ?? defaults.broadcasts,
      rivalLogs: parsed.rivalLogs ?? defaults.rivalLogs,
      unreadBroadcasts: parsed.unreadBroadcasts ?? 0,
      tutorial: parsed.tutorial ?? defaults.tutorial,
      settings: {
        christmasEnabled: parsed.settings?.christmasEnabled ?? false,
        sarcasticTone: parsed.settings?.sarcasticTone ?? 'standard',
        weatherOverride: parsed.settings?.weatherOverride ?? 'auto',
        tilePackId: parsed.settings?.tilePackId ?? loadSelectedTilePackId(),
      },
    }
  } catch {
    return createInitialParkState()
  }
}

export function saveParkState(state: ParkState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearParkState(): ParkState {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage errors
  }
  return createInitialParkState()
}
