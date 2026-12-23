import React, { useState } from 'react'
import { ArrowLeft, Compass, Minus, Package, Plus, RotateCcw } from 'lucide-react'
import { EXPEDITION_ZONES, type ParkState } from '../sim'
import { VacuumTubeBar } from './VacuumTubeBar'

interface ExpeditionMapViewProps {
  state: ParkState
  onMoveRover: (x: number, y: number) => void
  onCollectNode: (nodeId: string) => void
  onRecallNow: () => void
  onClose: () => void
}

export const ExpeditionMapView: React.FC<ExpeditionMapViewProps> = ({
  state,
  onMoveRover,
  onCollectNode,
  onRecallNow,
  onClose,
}) => {
  const [zoom, setZoom] = useState(1)
  const exp = state.activeExpedition
  if (!exp) return null

  const zone = EXPEDITION_ZONES.find((z) => z.id === exp.zoneId) ?? EXPEDITION_ZONES[0]
  const remainingFrac = Math.max(0, 1 - exp.progressDays / exp.durationDays)
  const remainingMinutes1x = Math.ceil(remainingFrac * 30)
  const remainingNodes = exp.nodes.filter((n) => !n.collected).length

  const totalFloraCargo = Object.values(exp.cargo.flora).reduce((s, n) => s + (n ?? 0), 0)

  const handleTerrainClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - rect.left) / zoom
    const y = (e.clientY - rect.top) / zoom
    onMoveRover(x, y)
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#0a1016]/96 backdrop-blur-xs">
      {/* Top Expedition Map Header */}
      <div className="iron-panel flex flex-wrap items-center justify-between gap-3 border-x-0 border-t-0 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="brass-btn flex items-center gap-1.5 rounded px-3 py-1.5 text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Return to Park
          </button>
          <div>
            <h2 className="font-display flex items-center gap-1.5 text-sm font-bold tracking-wider text-amber-200 uppercase">
              <Compass className="h-4 w-4 text-cyan-400" />
              Expedition Sector: {zone.name}
            </h2>
            <p className="text-[11px] text-[#a59780]">
              Click terrain to steer the Brass Rover · Click wild flora, creatures &amp; salvage
              nodes to gather cargo!
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-48">
            <VacuumTubeBar
              value={exp.progressDays}
              max={exp.durationDays}
              tone="cyan"
              label={`1-Day Timer (~${remainingMinutes1x}m @1x)`}
              rightText={`${Math.round((exp.progressDays / exp.durationDays) * 100)}%`}
              heightClass="h-3"
            />
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
              className="iron-btn flex h-7 w-7 items-center justify-center rounded"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono-gauge w-10 text-center text-[11px] text-amber-200">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
              className="iron-btn flex h-7 w-7 items-center justify-center rounded"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onRecallNow()
              onClose()
            }}
            className="iron-btn flex items-center gap-1 rounded px-2.5 py-1.5 text-xs font-semibold text-emerald-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Extract Cargo Now
          </button>
        </div>
      </div>

      {/* Scrollable Interactive Map + Cargo Manifest */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="flex-1 overflow-auto p-4">
          <div
            onClick={handleTerrainClick}
            style={{
              width: 960 * zoom,
              height: 600 * zoom,
            }}
            className="relative mx-auto cursor-crosshair overflow-hidden rounded-xl border-2 border-[#b68737]/50 shadow-2xl"
          >
            <div
              style={{
                width: 960,
                height: 600,
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
                background:
                  zone.id === 'abyssal_spire'
                    ? 'radial-gradient(circle at 40% 45%, #2b1830 0%, #141222 65%, #090b12 100%)'
                    : zone.id === 'aether_ruins'
                      ? 'radial-gradient(circle at 50% 45%, #16333f 0%, #0e1e29 65%, #081018 100%)'
                      : 'radial-gradient(circle at 50% 45%, #1d3c2d 0%, #12241c 65%, #0a1410 100%)',
              }}
              className="relative"
            >
              {/* Topographic brass grid lines */}
              <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-20">
                <defs>
                  <pattern id="expGrid" width="60" height="60" patternUnits="userSpaceOnUse">
                    <path d="M 60 0 L 0 0 0 60" fill="none" stroke="#d4a34b" strokeWidth="0.7" />
                  </pattern>
                </defs>
                <rect width="960" height="600" fill="url(#expGrid)" />
                <circle cx="480" cy="300" r="220" fill="none" stroke="#22d3ee" strokeDasharray="6 6" />
              </svg>

              {/* Gatherable Resource & Creature Nodes */}
              {exp.nodes.map((node) => {
                if (node.collected) return null
                const borderCol =
                  node.kind === 'creature'
                    ? 'border-amber-400 bg-amber-950/85'
                    : node.kind === 'flora'
                      ? 'border-emerald-400 bg-emerald-950/85'
                      : node.kind === 'soil_core'
                        ? 'border-cyan-400 bg-cyan-950/85'
                        : 'border-slate-400 bg-slate-900/90'
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onCollectNode(node.id)
                    }}
                    style={{ left: node.x, top: node.y }}
                    className={`group absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 px-2.5 py-1.5 text-xs shadow-lg transition hover:scale-110 ${borderCol}`}
                  >
                    <span className="mr-1 text-base">{node.icon}</span>
                    <span className="font-semibold text-[#f5ead4]">{node.label}</span>
                  </button>
                )
              })}

              {/* Player-Controlled Steam Rover */}
              <div
                style={{ left: exp.roverX, top: exp.roverY }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-cyan-300 bg-[#15202b] text-xl shadow-[0_0_24px_rgba(34,211,238,0.65)]">
                  🚜
                </div>
                <div className="mt-0.5 rounded bg-black/80 px-1.5 py-0.5 text-center text-[9px] font-bold tracking-wider text-cyan-200 uppercase">
                  Rover Team
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Cargo Manifest Sidebar */}
        <aside className="iron-panel flex w-72 shrink-0 flex-col gap-3 border-y-0 border-r-0 p-3.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display flex items-center gap-1.5 text-xs font-bold tracking-wider text-amber-200 uppercase">
              <Package className="h-3.5 w-3.5 text-amber-400" />
              Expedition Cargo
            </h3>
            <span className="font-mono-gauge text-[10px] text-cyan-300">
              {remainingNodes} nodes left
            </span>
          </div>

          <div className="iron-inset flex flex-col gap-2 rounded-lg p-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[#a79a82]">Captured Creatures</span>
              <span className="font-mono-gauge font-bold text-amber-300">
                {exp.cargo.capturedSpeciesIds.length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#a79a82]">Harvested Wild Flora</span>
              <span className="font-mono-gauge font-bold text-emerald-300">{totalFloraCargo}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#a79a82]">Clockwork Salvage</span>
              <span className="font-mono-gauge font-bold text-amber-200">+{exp.cargo.salvage}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#a79a82]">Bonus Soil Cores</span>
              <span className="font-mono-gauge font-bold text-cyan-300">+{exp.cargo.soilCores}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#a79a82]">Bonus Research</span>
              <span className="font-mono-gauge font-bold text-cyan-200">
                +{exp.cargo.researchPoints} RP
              </span>
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-[#9e917a]">
            All collected cargo transfers to your park inventory when the 1-day timer completes (or
            click <strong>Extract Cargo Now</strong> once you&apos;ve gathered what you need). Even
            unpiloted runs return with a guaranteed baseline haul.
          </p>
        </aside>
      </div>
    </div>
  )
}
