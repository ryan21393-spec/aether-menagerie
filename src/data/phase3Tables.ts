import abilitiesJson from './abilities.json'
import agingJson from './aging.json'
import healthConfigJson from './healthConfig.json'
import holidayItemsJson from './holidayItems.json'
import manualJson from './manual.json'
import rivalsJson from './rivals.json'
import synthesisModsJson from './synthesisMods.json'
import tutorialTasksJson from './tutorialTasks.json'
import uiCopyJson from './uiCopy.json'
import weatherJson from './weather.json'
import type {
  AbilityRow,
  AgingStageRow,
  BroadcastTemplateRow,
  GeneticSpliceRow,
  HealthConfigData,
  HolidayDecorationRow,
  HolidaySkinRow,
  LifeStage,
  MagicInfusionRow,
  ManualSectionRow,
  RivalZooRow,
  SignatureChimeraRow,
  TutorialTaskRow,
  UiCopyRow,
  UiTone,
  WeatherId,
  WeatherRow,
} from './types'

export const HEALTH_CONFIG: HealthConfigData = healthConfigJson as HealthConfigData

export const WEATHER_TABLE: readonly WeatherRow[] = weatherJson as WeatherRow[]
export const WEATHER_BY_ID: Readonly<Record<WeatherId, WeatherRow>> = Object.fromEntries(
  WEATHER_TABLE.map((w) => [w.id, w]),
) as Record<WeatherId, WeatherRow>

export function getWeatherById(id: WeatherId): WeatherRow {
  return WEATHER_BY_ID[id] ?? WEATHER_TABLE[0]
}

const holidayParsed = holidayItemsJson as {
  decorations: HolidayDecorationRow[]
  skins: HolidaySkinRow[]
}
export const HOLIDAY_DECORATIONS_TABLE: readonly HolidayDecorationRow[] = holidayParsed.decorations
export const HOLIDAY_SKINS_TABLE: readonly HolidaySkinRow[] = holidayParsed.skins

const synthParsed = synthesisModsJson as {
  magicInfusions: MagicInfusionRow[]
  geneticSplices: GeneticSpliceRow[]
  signatureChimeras: SignatureChimeraRow[]
}
export const MAGIC_INFUSIONS_TABLE: readonly MagicInfusionRow[] = synthParsed.magicInfusions
export const GENETIC_SPLICES_TABLE: readonly GeneticSpliceRow[] = synthParsed.geneticSplices
export const SIGNATURE_CHIMERAS_TABLE: readonly SignatureChimeraRow[] = synthParsed.signatureChimeras

export const AGING_STAGES_TABLE: readonly AgingStageRow[] = agingJson as AgingStageRow[]

export function getAgingStageForDays(ageDays: number): AgingStageRow {
  let matched = AGING_STAGES_TABLE[0]
  for (const row of AGING_STAGES_TABLE) {
    if (ageDays >= row.minAgeDays) matched = row
  }
  return matched
}

export function getNextAgingStage(stage: LifeStage): AgingStageRow | null {
  const idx = AGING_STAGES_TABLE.findIndex((s) => s.stage === stage)
  if (idx < 0 || idx >= AGING_STAGES_TABLE.length - 1) return null
  return AGING_STAGES_TABLE[idx + 1]
}

export const ABILITIES_TABLE: readonly AbilityRow[] = abilitiesJson as AbilityRow[]

export function getAbilitiesForSpecies(
  speciesId: string,
  isAutomaton?: boolean,
  isChimera?: boolean,
): AbilityRow[] {
  return ABILITIES_TABLE.filter(
    (ab) =>
      ab.speciesId === speciesId ||
      (isAutomaton && ab.speciesId === 'automaton_any') ||
      (isChimera && ab.speciesId === 'chimera_any'),
  )
}

export function getAbilityById(id: string): AbilityRow | undefined {
  return ABILITIES_TABLE.find((a) => a.id === id)
}

export const TUTORIAL_TASKS_TABLE: readonly TutorialTaskRow[] = (
  tutorialTasksJson as TutorialTaskRow[]
).sort((a, b) => a.order - b.order)

const rivalsParsed = rivalsJson as {
  rivals: RivalZooRow[]
  templates: BroadcastTemplateRow[]
}
export const RIVAL_ZOOS_TABLE: readonly RivalZooRow[] = rivalsParsed.rivals
export const BROADCAST_TEMPLATES_TABLE: readonly BroadcastTemplateRow[] = rivalsParsed.templates

export const MANUAL_SECTIONS_TABLE: readonly ManualSectionRow[] = manualJson as ManualSectionRow[]

export const UI_COPY_TABLE: readonly UiCopyRow[] = uiCopyJson as UiCopyRow[]
const UI_COPY_BY_ID: Readonly<Record<string, UiCopyRow>> = Object.fromEntries(
  UI_COPY_TABLE.map((c) => [c.id, c]),
)

export function getUiCopy(
  key: string,
  tone: UiTone,
  vars?: Record<string, string | number>,
): string {
  const row = UI_COPY_BY_ID[key]
  let template = row ? (tone === 'sarcastic' ? row.sarcastic : row.standard) : key
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      template = template.replaceAll(`{${k}}`, String(v))
    }
  }
  return template
}
