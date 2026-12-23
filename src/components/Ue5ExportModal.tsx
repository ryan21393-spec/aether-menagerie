import React, { useState } from 'react'
import { Download, X } from 'lucide-react'
import {
  ABILITIES_TABLE,
  AGING_STAGES_TABLE,
  ENCLOSURE_UPGRADES_TABLE,
  FLORA_TABLE,
  FUSION_RECIPES_TABLE,
  GENETIC_SPLICES_TABLE,
  getAllCreatureTypes,
  getAllSpecies,
  HABITAT_CLASSIFICATIONS_TABLE,
  HOLIDAY_DECORATIONS_TABLE,
  HOLIDAY_SKINS_TABLE,
  MAGIC_INFUSIONS_TABLE,
  RIVAL_ZOOS_TABLE,
  SIGNATURE_CHIMERAS_TABLE,
  TUTORIAL_TASKS_TABLE,
  UI_COPY_TABLE,
  WEATHER_TABLE,
} from '../data'

interface Ue5ExportModalProps {
  onClose: () => void
}

export const Ue5ExportModal: React.FC<Ue5ExportModalProps> = ({ onClose }) => {
  const tables = [
    { key: 'species', label: 'DT_Species', filename: 'DT_Species.json', data: getAllSpecies() },
    { key: 'types', label: 'DT_CreatureTypes', filename: 'DT_CreatureTypes.json', data: getAllCreatureTypes() },
    { key: 'fusion', label: 'DT_FusionRecipes', filename: 'DT_FusionRecipes.json', data: FUSION_RECIPES_TABLE },
    { key: 'chimeras', label: 'DT_Chimeras', filename: 'DT_SignatureChimeras.json', data: SIGNATURE_CHIMERAS_TABLE },
    { key: 'upgrades', label: 'DT_Upgrades', filename: 'DT_EnclosureUpgrades.json', data: ENCLOSURE_UPGRADES_TABLE },
    { key: 'flora', label: 'DT_Flora', filename: 'DT_Flora.json', data: FLORA_TABLE },
    { key: 'habitats', label: 'DT_Habitats', filename: 'DT_HabitatClassifications.json', data: HABITAT_CLASSIFICATIONS_TABLE },
    { key: 'weather', label: 'DT_Weather', filename: 'DT_Weather.json', data: WEATHER_TABLE },
    { key: 'aging', label: 'DT_Aging', filename: 'DT_AgingStages.json', data: AGING_STAGES_TABLE },
    { key: 'abilities', label: 'DT_Abilities', filename: 'DT_Abilities.json', data: ABILITIES_TABLE },
    { key: 'magic', label: 'DT_MagicInfusions', filename: 'DT_MagicInfusions.json', data: MAGIC_INFUSIONS_TABLE },
    { key: 'genetics', label: 'DT_GeneticSplices', filename: 'DT_GeneticSplices.json', data: GENETIC_SPLICES_TABLE },
    { key: 'holiday', label: 'DT_HolidayItems', filename: 'DT_HolidayItems.json', data: [...HOLIDAY_DECORATIONS_TABLE, ...HOLIDAY_SKINS_TABLE] },
    { key: 'rivals', label: 'DT_Rivals', filename: 'DT_Rivals.json', data: RIVAL_ZOOS_TABLE },
    { key: 'tasks', label: 'DT_TutorialTasks', filename: 'DT_TutorialTasks.json', data: TUTORIAL_TASKS_TABLE },
    { key: 'copy', label: 'DT_UiCopy', filename: 'DT_UiCopy.json', data: UI_COPY_TABLE },
  ] as const

  const [activeKey, setActiveKey] = useState<string>('species')
  const activeTable = tables.find((t) => t.key === activeKey) ?? tables[0]
  const jsonText = JSON.stringify(activeTable.data, null, 2)

  const handleDownload = () => {
    const blob = new Blob([jsonText], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = activeTable.filename
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="iron-panel flex max-h-[84vh] w-full max-w-3xl flex-col rounded-xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="font-display text-sm font-bold tracking-wider text-amber-200 uppercase">
              Unreal Engine 5.8 Data Table Export ({tables.length} Tables)
            </h2>
            <p className="text-[11px] text-[#a59781]">
              Flat JSON row arrays with <code className="text-cyan-300">Name</code> RowKeys ready
              for direct <code className="text-cyan-300">UDataTable</code> import.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="iron-btn flex h-7 w-7 items-center justify-center rounded"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            {tables.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveKey(t.key)}
                className={`rounded px-2 py-1 text-[10px] font-semibold ${
                  activeKey === t.key ? 'bg-amber-500/90 text-[#181209]' : 'iron-btn text-[#d3c5ad]'
                }`}
              >
                {t.label} ({t.data.length})
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleDownload}
            className="brass-btn flex items-center gap-1.5 rounded px-3 py-1 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            Download {activeTable.filename}
          </button>
        </div>

        <pre className="iron-inset font-mono-gauge flex-1 overflow-auto rounded-lg p-3 text-[11px] leading-relaxed text-cyan-100/90">
          {jsonText}
        </pre>
      </div>
    </div>
  )
}
