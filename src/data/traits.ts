import type { CreatureTrait } from './types'

export interface TraitEffect {
  trait: CreatureTrait
  badgeColor: string
  drainMultiplier: number
  appealMultiplier: number
  dreadMultiplier: number
  grantMultiplier: number
  researchMultiplier: number
  enclosureGrowthBonus: number
  summary: string
}

export const TRAIT_EFFECTS: Readonly<Record<CreatureTrait, TraitEffect>> = {
  Docile: {
    trait: 'Docile',
    badgeColor: '#34d399',
    drainMultiplier: 0.72,
    appealMultiplier: 1.12,
    dreadMultiplier: 0.85,
    grantMultiplier: 1.0,
    researchMultiplier: 1.0,
    enclosureGrowthBonus: 0,
    summary: '-28% drain, +12% appeal, -15% dread',
  },
  Bioluminescent: {
    trait: 'Bioluminescent',
    badgeColor: '#22d3ee',
    drainMultiplier: 1.0,
    appealMultiplier: 1.28,
    dreadMultiplier: 0.9,
    grantMultiplier: 1.05,
    researchMultiplier: 1.18,
    enclosureGrowthBonus: 0.1,
    summary: '+28% appeal, +18% RP, glowing flora boost',
  },
  Volatile: {
    trait: 'Volatile',
    badgeColor: '#f97316',
    drainMultiplier: 1.35,
    appealMultiplier: 1.05,
    dreadMultiplier: 1.2,
    grantMultiplier: 1.32,
    researchMultiplier: 1.28,
    enclosureGrowthBonus: 0,
    summary: '+35% drain, +32% Defense Grant, +28% RP',
  },
  Aetheric: {
    trait: 'Aetheric',
    badgeColor: '#38bdf8',
    drainMultiplier: 0.95,
    appealMultiplier: 1.15,
    dreadMultiplier: 1.0,
    grantMultiplier: 1.15,
    researchMultiplier: 1.32,
    enclosureGrowthBonus: 0.3,
    summary: '+32% RP, +0.30x habitat growth',
  },
  Armored: {
    trait: 'Armored',
    badgeColor: '#eab308',
    drainMultiplier: 0.78,
    appealMultiplier: 1.0,
    dreadMultiplier: 1.05,
    grantMultiplier: 1.18,
    researchMultiplier: 1.05,
    enclosureGrowthBonus: 0,
    summary: '-22% drain, +18% Defense Grant',
  },
  'Void-Touched': {
    trait: 'Void-Touched',
    badgeColor: '#fb7185',
    drainMultiplier: 1.22,
    appealMultiplier: 0.95,
    dreadMultiplier: 1.35,
    grantMultiplier: 1.45,
    researchMultiplier: 1.35,
    enclosureGrowthBonus: 0,
    summary: '+35% dread, +45% Defense Grant, +35% RP',
  },
}

export const ALL_TRAITS: readonly CreatureTrait[] = Object.keys(TRAIT_EFFECTS) as CreatureTrait[]
