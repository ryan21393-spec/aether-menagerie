import React, { useState } from 'react'
import { Download, X } from 'lucide-react'
import {
  ENCLOSURE_UPGRADES_TABLE,
  FLORA_TABLE,
  FUSION_RECIPES_TABLE,
  HABITAT_CLASSIFICATIONS_TABLE,
  SPECIES_TABLE,
} from '../data'

interface Ue5ExportModalProps {
  onClose: () => void
}

type TableKey = 'species' | 'fusionRecipes' | 'enclosureUpgrades' | 'flora' | 'habitats'

const TABLES: Record<TableKey, { label: string; filename: string; data: readonly unknown[] }> = {
  species: {
    label: 'DT_Species',
    filename: 'DT_Species.json',
    data: SPECIES_TABLE,
  },
  fusionRecipes: {
    label: 'DT_FusionRecipes',
    filename: 'DT_FusionRecipes.json',
    data: FUSION_RECIPES_TABLE,
  },
  enclosureUpgrades: {
    label: 'DT_EnclosureUpgrades',
    filename: 'DT_EnclosureUpgrades.json',
    data: ENCLOSURE_UPGRADES_TABLE,
  },
  flora: {
    label: 'DT_Flora',
    filename: 'DT_Flora.json',
    data: FLORA_TABLE,
  },
  habitats: {
    label: 'DT_Habitats',
    filename: 'DT_HabitatClassifications.json',
    data: HABITAT_CLASSIFICATIONS_TABLE,
  },
}

export const Ue5ExportModal: React.FC<Ue5ExportModalProps> = ({ onClose }) => {
  const [activeKey, setActiveKey] = useState<TableKey>('species')
  const activeTable = TABLES[activeKey]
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
      <div className="iron-panel flex max-h-[82vh] w-full max-w-2xl flex-col rounded-xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="font-display text-sm font-bold tracking-wider text-amber-200 uppercase">
              Unreal Engine 5.8 Data Table Export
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

        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex gap-1.5">
            {(Object.keys(TABLES) as TableKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveKey(key)}
                className={`rounded px-2.5 py-1 text-xs font-semibold ${
                  activeKey === key
                    ? 'bg-amber-500/90 text-[#181209]'
                    : 'iron-btn text-[#d3c5ad]'
                }`}
              >
                {TABLES[key].label} ({TABLES[key].data.length})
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
