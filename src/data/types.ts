export type BuiltInSpeciesFamily =
  | 'Beast'
  | 'Spirit'
  | 'Elemental'
  | 'Abyssal'
  | 'Automaton'
  | 'Pegasus'
  | 'Dragon'

/** Open string union so Dev Creature Editor can register custom types at runtime */
export type SpeciesFamily = BuiltInSpeciesFamily | (string & {})

export type ContainmentTier = 'Sanctuary' | 'Research' | 'Supermax'

export type MaturationStage = 'Sapling' | 'Young' | 'Mature' | 'Ancient'

export type CreatureTrait =
  | 'Docile'
  | 'Bioluminescent'
  | 'Volatile'
  | 'Aetheric'
  | 'Armored'
  | 'Void-Touched'

export type DietType = 'herbivore' | 'carnivore' | 'omnivore' | 'synthetic'

export type MorphProfile =
  | 'armored_draconic'
  | 'beast_pastoral'
  | 'avian_winged'
  | 'aquatic_amphibious'
  | 'arcane_wisp'
  | 'automaton_chassis'
  | 'pegasus_dragon_chimera'

export type LifeStage = 'Juvenile' | 'Adolescent' | 'Adult' | 'Elder'

export type HealthTier = 'Degraded' | 'Normal' | 'Healthy' | 'Thriving'

export type WeatherId = 'clear' | 'rain' | 'lightning_storm' | 'plasma_storm'

export type UiTone = 'standard' | 'sarcastic'

export interface MorphFlags {
  dorsalSpikes: boolean
  wingspan: boolean
  fins: boolean
  maneCoat: boolean
  arcaneAura: boolean
  clockworkChassis: boolean
}

export interface CreatureTypeRow {
  Name: string
  id: string
  name: string
  primaryColor: string
  accentColor: string
  defaultDiet: DietType
  preferredHabitat: string
  weatherSynergy: WeatherId | 'none'
  morphProfile: MorphProfile
  morphFlags: MorphFlags
  description: string
}

export interface SpeciesRow {
  /** Unreal Engine 5.8 DataTable Row Name (mirrors id) */
  Name: string
  id: string
  name: string
  family: SpeciesFamily
  tier: ContainmentTier
  requiredMaturationStage: MaturationStage
  containmentDrainRate: number
  guestAppeal: number
  dreadAura: number
  upkeepCost: number
  adoptionCost: number
  defenseGrant: number
  researchYield: number
  icon: string
  accentColor: string
  bodyColor?: string
  description: string
  /** Arena combat & show parameters (UE 5.8 ready) */
  attack: number
  defense: number
  speed: number
  diet: DietType
  preferredHabitat: string
  morphProfile: MorphProfile
  /** Automaton crafting fields (optional) */
  isAutomaton?: boolean
  craftCostCash?: number
  craftCostResearch?: number
  craftCostSalvage?: number
  /** Optional custom sprite key override for Tile Pack system */
  spriteKey?: string
  /** Optional chimera flag */
  isSignatureChimera?: boolean
}

export interface FusionRecipeRow {
  Name: string
  parentA: string
  parentB: string
  resultSpeciesId: string
  guaranteedTrait: CreatureTrait
  loreNote: string
}

export interface SignatureChimeraRow {
  Name: string
  id: string
  parentA: string
  parentB: string
  resultSpeciesId: string
  secondaryFamily: SpeciesFamily
  chimeraAbilityId: string
  instabilityBonus: number
  loreNote: string
}

export interface EnclosureUpgradeRow {
  Name: string
  id: string
  name: string
  category: 'Growth' | 'Containment' | 'Economy' | 'Staff'
  costCash: number
  costResearch: number
  upkeepCost: number
  growthRateBonus: number
  drainReductionPct: number
  passiveRepairPerDay: number
  dreadMitigationPct: number
  appealBonusPct: number
  researchBonusPct: number
  icon: string
  description: string
}

export type FloraCategory = 'Meadow' | 'Forest' | 'Wetland' | 'Mycelial' | 'Blighted'

export type FloraId =
  | 'grass_tuft'
  | 'berry_bush'
  | 'broadleaf_tree'
  | 'conifer_pine'
  | 'water_fern'
  | 'crystal_reed'
  | 'glow_fungi'
  | 'blight_thorn'

export interface FloraRow {
  Name: string
  id: FloraId
  name: string
  category: FloraCategory
  costCash: number
  icon: string
  color: string
  preferredTier: ContainmentTier
  description: string
}

export interface HabitatClassificationRow {
  Name: string
  id: string
  habitatType: string
  floraCategory: FloraCategory | 'Any' | 'None'
  minRatio: number
  minCount: number
  priority: number
  floorColorTop: string
  floorColorBottom: string
  accentColor: string
  saplingTitle: string
  youngTitle: string
  matureTitle: string
  ancientTitle: string
  description: string
}

export interface HealthConfigData {
  environmentWeight: number
  zooStateWeight: number
  balanceWeight: number
  degradedMax: number
  normalMax: number
  healthyMax: number
  herbivoreSparseFloraPenalty: number
  herbivoreMismatchForagingMult: number
  automatonRainCorrosionPenalty: number
  automatonStormChargeBonus: number
  dailyRecoveryRate: number
  dailyHarmRate: number
}

export interface WeatherRow {
  Name: string
  id: WeatherId
  name: string
  icon: string
  skyTint: string
  ambientAlpha: number
  volatileDrainMultiplier: number
  researchBonusPct: number
  hydrationBonus: number
  automatonPowerBonus: number
  automatonRiskBonus: number
  arcaneEmpowerBonus: number
  description: string
}

export interface HolidayDecorationRow {
  Name: string
  id: string
  name: string
  icon: string
  placement: 'park' | 'enclosure' | 'both'
  accentColor: string
  description: string
}

export interface HolidaySkinRow {
  Name: string
  id: string
  name: string
  icon: string
  accentColor: string
  visualTag: 'santa_hat' | 'festive_antlers' | 'peppermint_aura' | 'garland_collar' | 'frostfire_coat' | 'tinsel_plating'
  description: string
}

export interface MagicInfusionRow {
  Name: string
  id: string
  name: string
  element: string
  icon: string
  auraColor: string
  costCash: number
  costResearch: number
  attackDelta: number
  defenseDelta: number
  speedDelta: number
  appealDelta: number
  instabilityDelta: number
  agitationMult: number
  description: string
}

export interface GeneticSpliceRow {
  Name: string
  id: string
  name: string
  icon: string
  costCash: number
  costResearch: number
  attackDelta: number
  defenseDelta: number
  speedDelta: number
  healthToleranceBonus: number
  agitationMult: number
  instabilityDelta: number
  scaleMult: number
  visualTag: 'plating' | 'lean' | 'muscle' | 'hardy' | 'docile' | 'giant'
  description: string
}

export interface AgingStageRow {
  Name: string
  stage: LifeStage
  automatonLabel: string
  minAgeDays: number
  scaleFactor: number
  dorsalSpikeLevel: number
  wingScale: number
  auraRadiusMult: number
  attackMult: number
  defenseMult: number
  speedMult: number
  appealMult: number
  upkeepMult: number
  researchMult: number
}

export type AbilityCategory = 'Arena' | 'Show' | 'Passive' | 'Weather' | 'Chimera'

export type AbilityUnlockCondition =
  | 'innate'
  | 'age_adolescent'
  | 'age_adult'
  | 'age_elder'
  | 'thriving'
  | 'arena_win'
  | 'show_star'
  | 'storm_exposure'
  | 'synthesis'
  | 'crafted'

export interface AbilityRow {
  Name: string
  id: string
  speciesId: string | 'chimera_any' | 'automaton_any'
  name: string
  icon: string
  category: AbilityCategory
  unlockCondition: AbilityUnlockCondition
  unlockHint: string
  powerBonus: number
  appealBonus: number
  drainReductionPct: number
  description: string
}

export interface TutorialTaskRow {
  Name: string
  id: string
  order: number
  title: string
  hint: string
  triggerKey: string
  rewardCash: number
  rewardResearch: number
  highlightTarget: string
  manualSectionId: string
}

export interface RivalZooRow {
  Name: string
  id: string
  name: string
  callsign: string
  director: string
  emblemIcon: string
  accentColor: string
  signatureSpeciesId: string
  baseAppeal: number
  baseShowRevenue: number
  baseArenaWins: number
  motto: string
}

export interface BroadcastTemplateRow {
  Name: string
  id: string
  sceneType: 'sparring' | 'show' | 'unveiling' | 'storm_breach' | 'holiday_gala'
  headline: string
  ticker: string
  caption: string
  challengeRewardCash: number
  challengeRewardRp: number
}

export interface ManualSectionRow {
  Name: string
  id: string
  title: string
  icon: string
  summary: string
  bullets: string[]
}

export interface UiCopyRow {
  Name: string
  id: string
  standard: string
  sarcastic: string
}

export const MATURATION_STAGE_ORDER: readonly MaturationStage[] = [
  'Sapling',
  'Young',
  'Mature',
  'Ancient',
] as const

export const CONTAINMENT_TIER_ORDER: readonly ContainmentTier[] = [
  'Sanctuary',
  'Research',
  'Supermax',
] as const

export const LIFE_STAGE_ORDER: readonly LifeStage[] = [
  'Juvenile',
  'Adolescent',
  'Adult',
  'Elder',
] as const

export function getMaturationStage(agePct: number): MaturationStage {
  if (agePct <= 25) return 'Sapling'
  if (agePct <= 60) return 'Young'
  if (agePct <= 90) return 'Mature'
  return 'Ancient'
}

export function getMaturationStageIndex(stage: MaturationStage): number {
  return MATURATION_STAGE_ORDER.indexOf(stage)
}

export function getTierIndex(tier: ContainmentTier): number {
  return CONTAINMENT_TIER_ORDER.indexOf(tier)
}
