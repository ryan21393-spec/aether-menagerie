import fusionRecipesJson from './fusionRecipes.json'
import { SPECIES_BY_ID, SPECIES_TABLE } from './species'
import {
  getMaturationStageIndex,
  getTierIndex,
  type CreatureTrait,
  type FusionRecipeRow,
  type SpeciesRow,
} from './types'

export const FUSION_RECIPES_TABLE: readonly FusionRecipeRow[] =
  fusionRecipesJson as FusionRecipeRow[]

export interface FusionResolution {
  resultSpecies: SpeciesRow
  trait: CreatureTrait
  isExplicitRecipe: boolean
  recipeName: string | null
  loreNote: string
}

const FALLBACK_TRAITS_BY_FAMILY: Record<SpeciesRow['family'], CreatureTrait> = {
  Beast: 'Armored',
  Spirit: 'Bioluminescent',
  Elemental: 'Volatile',
  Abyssal: 'Void-Touched',
}

function speciesPowerRank(sp: SpeciesRow): number {
  return getTierIndex(sp.tier) * 10 + getMaturationStageIndex(sp.requiredMaturationStage) * 2
}

/**
 * Resolves a DQM-style order-independent fusion between any two species.
 * Checks explicit recipes first; otherwise performs a deterministic rank-up
 * into the next higher tier/stage species matching either parent's lineage.
 */
export function resolveFusion(speciesIdA: string, speciesIdB: string): FusionResolution {
  const exact = FUSION_RECIPES_TABLE.find(
    (r) =>
      (r.parentA === speciesIdA && r.parentB === speciesIdB) ||
      (r.parentA === speciesIdB && r.parentB === speciesIdA),
  )

  if (exact) {
    const resultSpecies = SPECIES_BY_ID[exact.resultSpeciesId]
    if (resultSpecies) {
      return {
        resultSpecies,
        trait: exact.guaranteedTrait,
        isExplicitRecipe: true,
        recipeName: exact.Name,
        loreNote: exact.loreNote,
      }
    }
  }

  const spA = SPECIES_BY_ID[speciesIdA]
  const spB = SPECIES_BY_ID[speciesIdB]
  if (!spA || !spB) {
    throw new Error(`Invalid fusion parents: ${speciesIdA}, ${speciesIdB}`)
  }

  const baseRank = Math.max(speciesPowerRank(spA), speciesPowerRank(spB))
  const sameSpecies = spA.id === spB.id

  // Rank-up candidates strictly stronger than max parent rank
  const higherPool = SPECIES_TABLE.filter((candidate) => {
    if (candidate.id === spA.id || candidate.id === spB.id) return false
    return speciesPowerRank(candidate) > baseRank
  }).sort((a, b) => speciesPowerRank(a) - speciesPowerRank(b))

  // Prefer matching one of the parent families first
  const familyMatch = higherPool.find(
    (c) => c.family === spA.family || c.family === spB.family,
  )

  let chosen = familyMatch ?? higherPool[0]

  // If both parents are already apex tier, cross-synthesize into top anomaly
  if (!chosen) {
    const apexPool = SPECIES_TABLE.filter((c) => c.tier === 'Supermax').sort(
      (a, b) => b.defenseGrant - a.defenseGrant,
    )
    chosen = apexPool.find((c) => c.id !== spA.id && c.id !== spB.id) ?? apexPool[0]
  }

  // Pick a meaningful hybrid trait
  let trait: CreatureTrait = FALLBACK_TRAITS_BY_FAMILY[chosen.family]
  if (sameSpecies && chosen.tier === 'Sanctuary') {
    trait = 'Docile'
  } else if (spA.family === 'Spirit' || spB.family === 'Spirit') {
    trait = chosen.tier === 'Supermax' ? 'Aetheric' : 'Bioluminescent'
  } else if (spA.family === 'Abyssal' || spB.family === 'Abyssal') {
    trait = 'Void-Touched'
  }

  return {
    resultSpecies: chosen,
    trait,
    isExplicitRecipe: false,
    recipeName: null,
    loreNote: sameSpecies
      ? `Lineage amplification concentrates ${spA.family} essence into a higher-order specimen.`
      : `Cross-family rank-up merges ${spA.family} & ${spB.family} bloodlines into an elevated hybrid.`,
  }
}
