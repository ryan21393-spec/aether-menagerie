import habitatClassificationsJson from './habitatClassifications.json'
import { FLORA_BY_ID } from './flora'
import type {
  FloraCategory,
  FloraId,
  HabitatClassificationRow,
  MaturationStage,
} from './types'

export const HABITAT_CLASSIFICATIONS_TABLE: readonly HabitatClassificationRow[] =
  habitatClassificationsJson as HabitatClassificationRow[]

export interface FloraCategoryBreakdown {
  category: FloraCategory
  count: number
  ratio: number
  color: string
}

export interface HabitatClassificationResult {
  rule: HabitatClassificationRow
  habitatType: string
  habitatName: string
  totalPlants: number
  breakdown: FloraCategoryBreakdown[]
}

const CATEGORY_COLORS: Record<FloraCategory, string> = {
  Meadow: '#4ade80',
  Forest: '#10b981',
  Wetland: '#2dd4bf',
  Mycelial: '#22d3ee',
  Blighted: '#f43f5e',
}

function getStageTitle(rule: HabitatClassificationRow, stage: MaturationStage): string {
  switch (stage) {
    case 'Sapling':
      return rule.saplingTitle
    case 'Young':
      return rule.youngTitle
    case 'Mature':
      return rule.matureTitle
    case 'Ancient':
      return rule.ancientTitle
  }
}

/**
 * Dynamically computes an enclosure's Habitat Type & Habitat Name from
 * the types/proportions of planted flora and the overall maturation stage.
 */
export function classifyEnclosureHabitat(
  flora: Partial<Record<FloraId, number>> | undefined,
  stage: MaturationStage,
): HabitatClassificationResult {
  const categoryCounts: Record<FloraCategory, number> = {
    Meadow: 0,
    Forest: 0,
    Wetland: 0,
    Mycelial: 0,
    Blighted: 0,
  }

  let totalPlants = 0
  if (flora) {
    for (const [id, rawCount] of Object.entries(flora) as Array<[FloraId, number | undefined]>) {
      const count = Math.max(0, Math.floor(rawCount ?? 0))
      if (count <= 0) continue
      const row = FLORA_BY_ID[id]
      if (!row) continue
      categoryCounts[row.category] += count
      totalPlants += count
    }
  }

  const breakdown: FloraCategoryBreakdown[] = (
    Object.entries(categoryCounts) as Array<[FloraCategory, number]>
  )
    .filter(([, count]) => count > 0)
    .map(([category, count]) => ({
      category,
      count,
      ratio: totalPlants > 0 ? count / totalPlants : 0,
      color: CATEGORY_COLORS[category],
    }))
    .sort((a, b) => b.count - a.count)

  const sortedRules = [...HABITAT_CLASSIFICATIONS_TABLE].sort((a, b) => b.priority - a.priority)

  let matched: HabitatClassificationRow | undefined
  if (totalPlants === 0) {
    matched = sortedRules.find((r) => r.floraCategory === 'None')
  } else {
    for (const rule of sortedRules) {
      if (rule.floraCategory === 'None') continue
      if (rule.floraCategory === 'Any') {
        if (totalPlants >= rule.minCount) {
          matched = rule
          break
        }
        continue
      }
      const catCount = categoryCounts[rule.floraCategory]
      const ratio = catCount / totalPlants
      if (catCount >= rule.minCount && ratio >= rule.minRatio) {
        matched = rule
        break
      }
    }
  }

  const finalRule = matched ?? sortedRules[sortedRules.length - 1]
  return {
    rule: finalRule,
    habitatType: finalRule.habitatType,
    habitatName: getStageTitle(finalRule, stage),
    totalPlants,
    breakdown,
  }
}
