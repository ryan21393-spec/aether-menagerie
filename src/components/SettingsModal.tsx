import React, { useState } from 'react'
import { Database, Gift, Layers, MessageSquareQuote, RotateCcw, Settings, Wrench, X } from 'lucide-react'
import type { ParkSettings, ParkState } from '../sim'
import { getAvailableTilePacks, saveSelectedTilePackId } from '../systems/tilePackManager'

interface SettingsModalProps {
  state: ParkState
  onUpdateSettings: (patch: Partial<ParkSettings>) => void
  onOpenDevEditor: () => void
  onOpenUe5Export: () => void
  onReplayTutorial: () => void
  onTriggerSantaNow: () => void
  onResetPark: () => void
  onClose: () => void
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  state,
  onUpdateSettings,
  onOpenDevEditor,
  onOpenUe5Export,
  onReplayTutorial,
  onTriggerSantaNow,
  onResetPark,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = useState(false)
  const tilePacks = getAvailableTilePacks()

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="iron-panel flex w-full max-w-lg flex-col gap-3 rounded-xl p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display flex items-center gap-2 text-sm font-bold tracking-wider text-amber-200 uppercase">
            <Settings className="h-4 w-4 text-amber-400" />
            Park Settings &amp; Modding Tools
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="iron-btn flex h-7 w-7 items-center justify-center rounded"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Graphics / Tile Pack Selector (3.4) */}
        <div className="iron-inset rounded-lg p-3">
          <label
            htmlFor="tile-pack-select"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-amber-200"
          >
            <Layers className="h-3.5 w-3.5 text-cyan-400" />
            Graphics / Tile Pack
          </label>
          <select
            id="tile-pack-select"
            value={state.settings.tilePackId}
            onChange={(e) => {
              const id = e.target.value
              saveSelectedTilePackId(id)
              onUpdateSettings({ tilePackId: id })
            }}
            className="w-full rounded border border-[#b68737]/40 bg-[#0d1218] px-2.5 py-1.5 text-xs text-[#f0e5d1]"
          >
            {tilePacks.map((pack) => (
              <option key={pack.id} value={pack.id}>
                {pack.name} {pack.id !== 'procedural' ? `(${pack.spriteCount} sprites)` : ''}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-[10px] text-[#9b8e78]">
            Drop custom PNG/WebP sprite packs into{' '}
            <code className="text-cyan-300">public/tilepacks/&lt;pack-name&gt;/</code>. Missing
            sprites automatically fall back to procedural rendering.
          </p>
        </div>

        {/* Sarcastic Mode / UI Tone Toggle (3.19) */}
        <div className="iron-inset flex items-center justify-between rounded-lg p-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
              <MessageSquareQuote className="h-3.5 w-3.5 text-amber-400" />
              UI Narrative Tone
            </div>
            <div className="mt-0.5 text-[10px] text-[#9e917b]">
              Switch notifications, warnings &amp; summaries between Standard and Sarcastic quips.
            </div>
          </div>
          <button
            id="toggle-sarcastic-mode"
            type="button"
            onClick={() =>
              onUpdateSettings({
                sarcasticTone: state.settings.sarcasticTone === 'sarcastic' ? 'standard' : 'sarcastic',
              })
            }
            className={`rounded-md px-3 py-1.5 text-xs font-bold ${
              state.settings.sarcasticTone === 'sarcastic' ? 'brass-btn' : 'iron-btn text-[#d6cab2]'
            }`}
          >
            {state.settings.sarcasticTone === 'sarcastic' ? 'Sarcastic ON' : 'Standard'}
          </button>
        </div>

        {/* Holiday / Santa quick trigger if Christmas mode active */}
        {state.settings.christmasEnabled && (
          <div className="iron-inset flex items-center justify-between rounded-lg p-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                <Gift className="h-3.5 w-3.5 text-red-400" />
                Santa Sleigh Delivery
              </div>
              <div className="text-[10px] text-[#9e917b]">
                Scheduled automatically (5 min first visit, then every 15 min) — or summon now.
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onTriggerSantaNow()
                onClose()
              }}
              className="iron-btn rounded px-2.5 py-1.5 text-xs font-semibold text-amber-200"
            >
              Summon Sleigh
            </button>
          </div>
        )}

        {/* Dev Tools, UE5 Export & Tutorial Replay */}
        <div className="grid grid-cols-2 gap-2">
          <button
            id="open-dev-creature-editor"
            type="button"
            onClick={() => {
              onClose()
              onOpenDevEditor()
            }}
            className="iron-btn flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold text-cyan-200"
          >
            <Wrench className="h-3.5 w-3.5 text-cyan-400" />
            Dev Creature Editor
          </button>

          <button
            type="button"
            onClick={() => {
              onClose()
              onOpenUe5Export()
            }}
            className="iron-btn flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold text-amber-200"
          >
            <Database className="h-3.5 w-3.5 text-amber-400" />
            UE 5.8 Data Tables
          </button>
        </div>

        <div className="flex items-center justify-between border-t border-[#b68737]/30 pt-2">
          <button
            type="button"
            onClick={() => {
              onReplayTutorial()
              onClose()
            }}
            className="iron-btn flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs text-[#d6cab2]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Replay Tutorial
          </button>

          {confirmReset ? (
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-red-300">Wipe save?</span>
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false)
                  onResetPark()
                  onClose()
                }}
                className="rounded bg-red-600 px-2.5 py-1 text-xs font-bold text-white"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="iron-btn rounded px-2 py-1 text-xs"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="iron-btn rounded px-3 py-1.5 text-xs font-semibold text-red-300 hover:border-red-400"
            >
              Reset Park Save
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
