import fusionRecipesJson from './fusionRecipes.json'
import { SIGNATURE_CHIMERAS_TABLE } from './phase3Tables'
import { getAllSpecies, getSpeciesById } from './species'
import {
  getMaturationStageIndex,
  getTierIndex,
  type CreatureTrait,
  type FusionRecipeRow,
  type MorphProfile,
  type SpeciesFamily,
  type SpeciesRow,
} from './types'

export const FUSION_RECIPES_TABLE: readonly FusionRecipeRow[] =
  fusionRecipesJson as FusionRecipeRow[]

export interface ChimeraPreviewMeta {
  isChimera: true
  isSignature: boolean
  customName: string
  parentASpeciesId: string
  parentBSpeciesId: string
  secondaryFamily: SpeciesFamily
  blendColor: string
  secondaryMorphProfile: MorphProfile
  chimeraAbilityId: string
  instabilityBonus: number
}

export interface FusionResolution {
  resultSpecies: SpeciesRow
  trait: CreatureTrait
  isExplicitRecipe: boolean
  recipeName: string | null
  loreNote: string
  chimera: ChimeraPreviewMeta | null
}

const FALLBACK_TRAITS_BY_FAMILY: Record<string, CreatureTrait> = {
  Beast: 'Armored',
  Spirit: 'Bioluminescent',
  Elemental: 'Volatile',
  Abyssal: 'Void-Touched',
  Automaton: 'Armored',
  Pegasus: 'Aetheric',
  Dragon: 'Volatile',
}

function speciesPowerRank(sp: SpeciesRow): number {
  return getTierIndex(sp.tier) * 10 + getMaturationStageIndex(sp.requiredMaturationStage) * 2
}

function buildPortmanteau(nameA: string, nameB: string): string {
  const firstWord = nameA.split(' ')[0] ?? nameA
  const secondWord = nameB.split(' ').pop() ?? nameB
  if (firstWord.toLowerCase() === secondWord.toLowerCase()) {
    return `Chimeric ${secondWord}`
  }
  return `${firstWord}-${secondWord}`
}

/**
 * Resolves a DQM-style order-independent fusion between any two species,
 * supporting:
 * 1. Curated Signature Chimeras (e.g. Pegasus × Dragon -> Dracopegasus)
 * 2. Explicit bloodline fusion recipes
 * 3. Cross-Species Procedural Chimeras (when forceChimera or mismatched families)
 * 4. Standard rank-up fallback
 */
export function resolveFusion(
  speciesIdA: string,
  speciesIdB: string,
  allowCrossSpeciesChimera = true,
): FusionResolution {
  const spA = getSpeciesById(speciesIdA)
  const spB = getSpeciesById(speciesIdB)

  // 1. Check Curated Signature Chimeras first (e.g. Pegasus x Dragon -> Dracopegasus)
  const sig = SIGNATURE_CHIMERAS_TABLE.find(
    (c) =>
      (c.parentA === speciesIdA && c.parentB === speciesIdB) ||
      (c.parentA === speciesIdB && c.parentB === speciesIdA),
  )
  if (sig) {
    const resultSpecies = getSpeciesById(sig.resultSpeciesId)
    return {
      resultSpecies,
      trait: 'Aetheric',
      isExplicitRecipe: true,
      recipeName: sig.Name,
      loreNote: sig.loreNote,
      chimera: {
        isChimera: true,
        isSignature: true,
        customName: resultSpecies.name,
        parentASpeciesId: spA.id,
        parentBSpeciesId: spB.id,
        secondaryFamily: sig.secondaryFamily,
        blendColor: spA.accentColor,
        secondaryMorphProfile:
          spA.morphProfile === 'avian_winged' ? spB.morphProfile : spA.morphProfile,
        chimeraAbilityId: sig.chimeraAbilityId,
        instabilityBonus: sig.instabilityBonus,
      },
    }
  }

  // 2. Check explicit bloodline recipe
  const exact = FUSION_RECIPES_TABLE.find(
    (r) =>
      (r.parentA === speciesIdA && r.parentB === speciesIdB) ||
      (r.parentA === speciesIdB && r.parentB === speciesIdA),
  )
  if (exact) {
    const resultSpecies = getSpeciesById(exact.resultSpeciesId)
    return {
      resultSpecies,
      trait: exact.guaranteedTrait,
      isExplicitRecipe: true,
      recipeName: exact.Name,
      loreNote: exact.loreNote,
      chimera: null,
    }
  }

  // 3. Procedural Cross-Species Chimera when fusing two distinct families!
  if (allowCrossSpeciesChimera && spA.family !== spB.family) {
    const primary = speciesPowerRank(spA) >= speciesPowerRank(spB) ? spA : spB
    const secondary = primary.id === spA.id ? spB : spA
    const customName = buildPortmanteau(primary.name, secondary.name)
    const trait = FALLBACK_TRAITS_BY_FAMILY[secondary.family] ?? 'Aetheric'
    return {
      resultSpecies: primary,
      trait,
      isExplicitRecipe: false,
      recipeName: null,
      loreNote: `Cross-species Chimera combining ${primary.family} & ${secondary.family} genetics with dual inherited abilities.`,
      chimera: {
        isChimera: true,
        isSignature: false,
        customName,
        parentASpeciesId: primary.id,
        parentBSpeciesId: secondary.id,
        secondaryFamily: secondary.family,
        blendColor: secondary.accentColor,
        secondaryMorphProfile: secondary.morphProfile,
        chimeraAbilityId: 'ab_chimeric_surge',
        instabilityBonus: 12,
      },
    }
  }

  // 4. Same-family rank-up fallback
  const allSpecies = getAllSpecies()
  const baseRank = Math.max(speciesPowerRank(spA), speciesPowerRank(spB))
  const sameSpecies = spA.id === spB.id

  const higherPool = allSpecies
    .filter((candidate) => {
      if (candidate.id === spA.id || candidate.id === spB.id || candidate.isAutomaton) return false
      return speciesPowerRank(candidate) > baseRank
    })
    .sort((a, b) => speciesPowerRank(a) - speciesPowerRank(b))

  const familyMatch = higherPool.find((c) => c.family === spA.family || c.family === spB.family)
  let chosen = familyMatch ?? higherPool[0]

  if (!chosen) {
    const apexPool = allSpecies
      .filter((c) => c.tier === 'Supermax' && !c.isAutomaton)
      .sort((a, b) => b.defenseGrant - a.defenseGrant)
    chosen = apexPool.find((c) => c.id !== spA.id && c.id !== spB.id) ?? apexPool[0]
  }

  let trait: CreatureTrait = FALLBACK_TRAITS_BY_FAMILY[chosen.family] ?? 'Aetheric'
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
      : `Bloodline rank-up elevates ${spA.family} ancestry into a higher containment tier.`,
    chimera: null,
  }
}
