export type SpeciesFamily = 'Beast' | 'Spirit' | 'Elemental' | 'Abyssal'

export type ContainmentTier = 'Sanctuary' | 'Research' | 'Supermax'

export type MaturationStage = 'Sapling' | 'Young' | 'Mature' | 'Ancient'

export type CreatureTrait =
  | 'Docile'
  | 'Bioluminescent'
  | 'Volatile'
  | 'Aetheric'
  | 'Armored'
  | 'Void-Touched'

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
  description: string
}

export interface FusionRecipeRow {
  /** Unreal Engine 5.8 DataTable Row Name */
  Name: string
  parentA: string
  parentB: string
  resultSpeciesId: string
  guaranteedTrait: CreatureTrait
  loreNote: string
}

export interface EnclosureUpgradeRow {
  /** Unreal Engine 5.8 DataTable Row Name (mirrors id) */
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
  /** Unreal Engine 5.8 DataTable Row Name (mirrors id) */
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
  /** Unreal Engine 5.8 DataTable Row Name */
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
