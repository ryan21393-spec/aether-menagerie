import React from 'react'
import { Eye, Footprints, Gift, Hammer, Shield, Sparkles, Swords, Theater, Trash2 } from 'lucide-react'
import {
  classifyEnclosureHabitat,
  CONTAINMENT_TIER_ORDER,
  getMaturationStage,
  getSpeciesById,
  HOLIDAY_DECORATIONS_TABLE,
} from '../data'
import {
  AMPHITHEATER_COST_CASH,
  ARENA_COST_CASH,
  ENCLOSURE_BLUEPRINTS,
  PATH_COST,
  type ParkState,
} from '../sim'
import type { BuildTool } from './IsoParkCanvas'
import { SpeciesIcon } from './SpeciesIcon'

interface BuildPanelProps {
  state: ParkState
  tool: BuildTool
  onSelectTool: (tool: BuildTool) => void
  onSelectEnclosure: (enclosureId: string) => void
}

export const BuildPanel: React.FC<BuildPanelProps> = ({
  state,
  tool,
  onSelectTool,
  onSelectEnclosure,
}) => {
  const econ = state.lastDailySummary
  const enclosuresList = Object.values(state.enclosures)
  const hasArena = state.tiles.some((t) => t.kind === 'arena')
  const hasAmphitheater = state.tiles.some((t) => t.kind === 'amphitheater')
  const ownedDecorEntries = Object.entries(state.holidayDecorInventory).filter(([, qty]) => qty > 0)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xs font-bold tracking-[0.12em] text-amber-200 uppercase">
          Park Construction
        </h2>
        {tool.mode !== 'inspect' && (
          <button
            type="button"
            onClick={() => onSelectTool({ mode: 'inspect' })}
            className="iron-btn flex items-center gap-1 rounded px-2 py-1 text-[11px] text-amber-200"
          >
            <Eye className="h-3 w-3" /> Back to Inspect
          </button>
        )}
      </div>

      {/* Enclosure Blueprints */}
      <div className="flex flex-col gap-2">
        {CONTAINMENT_TIER_ORDER.map((tier) => {
          const bp = ENCLOSURE_BLUEPRINTS[tier]
          const isActive = tool.mode === 'build' && tool.tier === tier
          const canAfford = state.cash >= bp.costCash && state.researchPoints >= bp.costResearch

          return (
            <button
              key={tier}
              id={`build-${tier.toLowerCase()}-btn`}
              type="button"
              onClick={() =>
                onSelectTool(isActive ? { mode: 'inspect' } : { mode: 'build', tier })
              }
              className={`group rounded-lg border p-2.5 text-left transition ${
                isActive
                  ? 'border-amber-400 bg-amber-500/15 shadow-[0_0_16px_rgba(245,158,11,0.22)]'
                  : 'border-[#b68737]/35 bg-[#121820]/90 hover:border-amber-400/70 hover:bg-[#19222d]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="flex h-6 w-6 items-center justify-center rounded border border-white/15 text-xs"
                    style={{ backgroundColor: `${bp.accentHex}22`, color: bp.accentHex }}
                  >
                    {tier === 'Sanctuary' ? (
                      <Sparkles className="h-3.5 w-3.5" />
                    ) : tier === 'Research' ? (
                      <Hammer className="h-3.5 w-3.5" />
                    ) : (
                      <Shield className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <span className="text-xs font-bold text-[#f3e8d2]">{bp.name}</span>
                </div>
                <div className="font-mono-gauge flex items-center gap-1.5 text-[11px] font-semibold">
                  <span className={state.cash >= bp.costCash ? 'text-amber-300' : 'text-red-400'}>
                    ${bp.costCash}
                  </span>
                  {bp.costResearch > 0 && (
                    <span
                      className={
                        state.researchPoints >= bp.costResearch ? 'text-cyan-300' : 'text-red-400'
                      }
                    >
                      {bp.costResearch} RP
                    </span>
                  )}
                </div>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-[#a99c84]">{bp.description}</p>
              {!canAfford && (
                <div className="mt-1 text-[10px] font-semibold text-red-400">Insufficient Funds</div>
              )}
            </button>
          )
        })}
      </div>

      {/* Special Park Facilities: Training Arena & Show Amphitheater (3.3 & 3.5) */}
      <div className="grid grid-cols-2 gap-2">
        <button
          id="build-arena-btn"
          type="button"
          disabled={hasArena}
          onClick={() =>
            onSelectTool(
              tool.mode === 'structure' && tool.kind === 'arena'
                ? { mode: 'inspect' }
                : { mode: 'structure', kind: 'arena' },
            )
          }
          className={`flex flex-col rounded-md border p-2 text-left text-xs transition ${
            tool.mode === 'structure' && tool.kind === 'arena'
              ? 'border-amber-400 bg-amber-500/20 text-amber-100'
              : 'border-[#b68737]/35 bg-[#121820] text-[#d5c7ae] hover:border-amber-400/65 disabled:opacity-50'
          }`}
        >
          <div className="flex items-center justify-between font-bold">
            <span className="flex items-center gap-1">
              <Swords className="h-3.5 w-3.5 text-amber-400" /> Arena
            </span>
            <span className="font-mono-gauge text-[10px] text-amber-300">
              {hasArena ? 'Built' : `$${ARENA_COST_CASH}`}
            </span>
          </div>
          <span className="mt-0.5 text-[10px] text-[#9b8e78]">Creature sparring pit</span>
        </button>

        <button
          id="build-amphitheater-btn"
          type="button"
          disabled={hasAmphitheater}
          onClick={() =>
            onSelectTool(
              tool.mode === 'structure' && tool.kind === 'amphitheater'
                ? { mode: 'inspect' }
                : { mode: 'structure', kind: 'amphitheater' },
            )
          }
          className={`flex flex-col rounded-md border p-2 text-left text-xs transition ${
            tool.mode === 'structure' && tool.kind === 'amphitheater'
              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
              : 'border-[#b68737]/35 bg-[#121820] text-[#d5c7ae] hover:border-cyan-400/65 disabled:opacity-50'
          }`}
        >
          <div className="flex items-center justify-between font-bold">
            <span className="flex items-center gap-1">
              <Theater className="h-3.5 w-3.5 text-cyan-400" /> Shows
            </span>
            <span className="font-mono-gauge text-[10px] text-cyan-300">
              {hasAmphitheater ? 'Built' : `$${AMPHITHEATER_COST_CASH}`}
            </span>
          </div>
          <span className="mt-0.5 text-[10px] text-[#9b8e78]">Live show amphitheater</span>
        </button>
      </div>

      {/* Path & Demolish */}
      <div className="grid grid-cols-2 gap-2">
        <button
          id="build-path-btn"
          type="button"
          onClick={() =>
            onSelectTool(tool.mode === 'path' ? { mode: 'inspect' } : { mode: 'path' })
          }
          className={`flex items-center justify-between rounded-md border px-2.5 py-2 text-xs font-semibold transition ${
            tool.mode === 'path'
              ? 'border-amber-400 bg-amber-500/20 text-amber-100'
              : 'border-[#b68737]/35 bg-[#121820] text-[#d5c7ae] hover:border-amber-400/65'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <Footprints className="h-3.5 w-3.5 text-amber-300" />
            Walkway
          </span>
          <span className="font-mono-gauge text-[11px] text-amber-300">${PATH_COST}</span>
        </button>

        <button
          id="demolish-tool-btn"
          type="button"
          onClick={() =>
            onSelectTool(tool.mode === 'demolish' ? { mode: 'inspect' } : { mode: 'demolish' })
          }
          className={`flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-semibold transition ${
            tool.mode === 'demolish'
              ? 'border-red-400 bg-red-500/20 text-red-100'
              : 'border-[#b68737]/35 bg-[#121820] text-[#d5c7ae] hover:border-red-400/60'
          }`}
        >
          <Trash2 className="h-3.5 w-3.5 text-red-400" />
          Demolish
        </button>
      </div>

      {/* Holiday Decorations Inventory from Santa Gifts (3.12) */}
      {ownedDecorEntries.length > 0 && (
        <div className="iron-inset rounded-lg p-2.5">
          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-emerald-300 uppercase">
            <Gift className="h-3 w-3 text-red-400" />
            Holiday Decorations (Click to Place)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ownedDecorEntries.map(([decId, qty]) => {
              const row = HOLIDAY_DECORATIONS_TABLE.find((d) => d.id === decId)
              if (!row) return null
              const active = tool.mode === 'holiday_decor' && tool.decorationId === decId
              return (
                <button
                  key={decId}
                  type="button"
                  onClick={() =>
                    onSelectTool(
                      active ? { mode: 'inspect' } : { mode: 'holiday_decor', decorationId: decId },
                    )
                  }
                  className={`rounded border px-2 py-1 text-[11px] font-semibold ${
                    active
                      ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                      : 'border-emerald-500/35 bg-[#10181d] text-emerald-200 hover:border-emerald-400'
                  }`}
                >
                  {row.icon} {row.name} ({qty})
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Dual Economy Ledger */}
      <div className="iron-inset rounded-lg p-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="font-display text-[11px] font-bold tracking-wider text-amber-200 uppercase">
            Dual Economy Ledger
          </span>
          <span className="font-mono-gauge text-[10px] text-[#a6987e]">
            {econ.visitorCount} Guests
          </span>
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
          <div className="flex justify-between text-[#b9ab92]">
            <span>Sanctuary Tickets</span>
            <span className="font-mono-gauge text-emerald-300">+${econ.guestTickets}</span>
          </div>
          <div className="flex justify-between text-[#b9ab92]">
            <span>Defense Grants</span>
            <span className="font-mono-gauge text-amber-300">+${econ.defenseContracts}</span>
          </div>
          <div className="flex justify-between text-[#b9ab92]">
            <span>Appeal / Dread</span>
            <span className="font-mono-gauge text-[#e5d8c0]">
              {econ.guestAppealTotal} / {econ.leakedDreadTotal}
            </span>
          </div>
          <div className="flex justify-between text-[#b9ab92]">
            <span>Daily Upkeep</span>
            <span className="font-mono-gauge text-red-300">-${econ.upkeep}</span>
          </div>
        </div>
      </div>

      {/* Active Enclosures */}
      <div>
        <div className="mb-1.5 text-[11px] font-semibold tracking-wider text-[#b5a78e] uppercase">
          Active Enclosures ({enclosuresList.length})
        </div>
        <div className="flex flex-col gap-1.5">
          {enclosuresList.map((enc) => {
            const cr = enc.creatureId ? state.creatures[enc.creatureId] : null
            const sp = cr ? getSpeciesById(cr.speciesId) : null
            const stage = getMaturationStage(enc.agePct)
            const habitat = classifyEnclosureHabitat(enc.flora, stage)
            return (
              <button
                key={enc.id}
                type="button"
                onClick={() => onSelectEnclosure(enc.id)}
                className="flex items-center justify-between rounded-md border border-[#b68737]/25 bg-[#121820]/80 px-2.5 py-1.5 text-left text-[11px] hover:border-amber-400/65"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center">
                    {sp ? <SpeciesIcon speciesId={sp.id} size="sm" /> : '🌿'}
                  </span>
                  <div>
                    <div className="font-semibold text-[#ece3d2]">{enc.name}</div>
                    <div className="text-[10px] text-[#9b8f7a]">
                      {habitat.habitatName} · {Math.round(enc.agePct)}%
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono-gauge text-[10px]">
                  <div
                    className={
                      enc.isBreached
                        ? 'font-bold text-red-400'
                        : enc.integrity < 70
                          ? 'text-amber-300'
                          : 'text-cyan-300'
                    }
                  >
                    {enc.isBreached ? 'BREACHED' : `${Math.round(enc.integrity)}%`}
                  </div>
                  <div className="text-[#8e826d]">{sp ? sp.name : 'Vacant'}</div>
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
