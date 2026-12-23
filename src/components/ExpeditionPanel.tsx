import React from 'react'
import { Compass, HelpCircle, Map, Plane, PlusCircle, Sparkles } from 'lucide-react'
import { getAllSpecies, getSpeciesById, getUiCopy, TRAIT_EFFECTS } from '../data'
import { EXPEDITION_ZONES, type ExpeditionZoneId, type ParkState } from '../sim'
import { SpeciesIcon } from './SpeciesIcon'
import { VacuumTubeBar } from './VacuumTubeBar'

interface ExpeditionPanelProps {
  state: ParkState
  onDispatchExpedition: (zoneId: ExpeditionZoneId) => void
  onOpenExpeditionMap: () => void
  onAdoptSpecies: (speciesId: string) => void
  onOpenHelp: (sectionId: string) => void
}

export const ExpeditionPanel: React.FC<ExpeditionPanelProps> = ({
  state,
  onDispatchExpedition,
  onOpenExpeditionMap,
  onAdoptSpecies,
  onOpenHelp,
}) => {
  const adoptableSpecies = getAllSpecies().filter(
    (s) => !s.isAutomaton && !s.isSignatureChimera && (s.tier === 'Sanctuary' || s.id === 'cinder_wyrm'),
  )
  const holdingBay = Object.values(state.creatures).filter((c) => c.enclosureId === null)
  const exp = state.activeExpedition
  const activeZone = exp ? EXPEDITION_ZONES.find((z) => z.id === exp.zoneId) : null

  return (
    <div className="flex flex-col gap-3.5">
      {/* Airship Expedition Dispatch (1-Day Interactive Runs) */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display flex items-center gap-1.5 text-xs font-bold tracking-[0.12em] text-amber-200 uppercase">
            <Compass className="h-3.5 w-3.5 text-cyan-400" />
            HMS Brasswind (1-Day Runs)
          </h2>
          <div className="flex items-center gap-1.5">
            <span className="font-mono-gauge text-[10px] text-cyan-300">
              {exp ? 'IN FLIGHT' : 'DOCKED'}
            </span>
            <button
              type="button"
              onClick={() => onOpenHelp('expeditions')}
              className="text-[#a59780] hover:text-amber-300"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {exp && activeZone ? (
          <div className="iron-inset rounded-lg border-cyan-500/40 p-3">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-bold text-cyan-200">
                <Plane className="h-3.5 w-3.5 animate-pulse text-cyan-400" />
                {activeZone.name}
              </span>
              <span className="font-mono-gauge text-[11px] text-amber-200">
                {Math.round((exp.progressDays / exp.durationDays) * 100)}%
              </span>
            </div>
            <VacuumTubeBar value={exp.progressDays} max={exp.durationDays} tone="cyan" />
            <button
              id="open-expedition-map-btn"
              type="button"
              onClick={onOpenExpeditionMap}
              className="brass-btn mt-2.5 flex w-full items-center justify-center gap-1.5 rounded py-1.5 text-xs"
            >
              <Map className="h-3.5 w-3.5" />
              Open Interactive Expedition Map
            </button>
            <p className="mt-1.5 text-[10px] text-[#a69a84]">
              Pilot the rover to gather wild flora, creatures &amp; salvage—or let the 1-day run
              auto-resolve in the background.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {EXPEDITION_ZONES.map((zone) => {
              const canAfford =
                state.cash >= zone.costCash && state.researchPoints >= zone.costResearch
              return (
                <div
                  key={zone.id}
                  className="iron-inset rounded-lg p-2.5 transition hover:border-amber-400/50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[#f3e8d2]">{zone.name}</div>
                      <div className="mt-0.5 text-[10px] text-[#a3967f]">
                        1 Game Day · {zone.dangerLabel} · +{zone.salvageRange[0]}–{zone.salvageRange[1]} Salvage · +{zone.researchRange[0]}–{zone.researchRange[1]} RP
                      </div>
                    </div>
                    <button
                      id={`dispatch-${zone.id}`}
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onDispatchExpedition(zone.id)}
                      className="brass-btn shrink-0 rounded px-2.5 py-1 text-[11px]"
                    >
                      Launch
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[#958974]">{zone.description}</p>
                  <div className="font-mono-gauge mt-1 flex items-center gap-2 text-[10px]">
                    <span className={state.cash >= zone.costCash ? 'text-amber-300' : 'text-red-400'}>
                      Cost: ${zone.costCash}
                    </span>
                    {zone.costResearch > 0 && (
                      <span
                        className={
                          state.researchPoints >= zone.costResearch
                            ? 'text-cyan-300'
                            : 'text-red-400'
                        }
                      >
                        + {zone.costResearch} RP
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="brass-divider" />

      {/* Direct Adoption Exchange (includes Aether Pegasus & Crucible Dragon!) */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-display flex items-center gap-1.5 text-xs font-bold tracking-[0.12em] text-amber-200 uppercase">
            <PlusCircle className="h-3.5 w-3.5 text-emerald-400" />
            Specimen Adoption Exchange
          </h3>
        </div>
        <div className="flex flex-col gap-1.5">
          {adoptableSpecies.map((sp) => {
            const canAfford = state.cash >= sp.adoptionCost
            return (
              <div
                key={sp.id}
                className="flex items-center justify-between rounded-md border border-[#b68737]/25 bg-[#121820]/90 px-2.5 py-2"
              >
                <div className="flex items-center gap-2">
                  <SpeciesIcon speciesId={sp.id} size="md" />
                  <div>
                    <div className="text-xs font-semibold text-[#efe4d0]">
                      {sp.name}{' '}
                      {sp.tier === 'Supermax' && (
                        <span className="rounded bg-red-950/70 px-1 text-[9px] text-red-300">
                          Supermax
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-[#9e917b]">
                      {sp.family} ({sp.diet}) · Req:{' '}
                      <span className="text-emerald-300">{sp.requiredMaturationStage}</span>
                    </div>
                  </div>
                </div>
                <button
                  id={`adopt-${sp.id}`}
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onAdoptSpecies(sp.id)}
                  className="iron-btn font-mono-gauge shrink-0 rounded px-2 py-1 text-[11px] font-semibold text-amber-200"
                >
                  ${sp.adoptionCost}
                </button>
              </div>
            )
          })}
        </div>
      </div>

      <div className="brass-divider" />

      {/* Holding Bay */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <h3 className="text-[11px] font-semibold tracking-wider text-[#b5a78e] uppercase">
            Holding Bay ({holdingBay.length} unassigned)
          </h3>
          <span className="text-[10px] text-[#8d816c]">Assign in Inspector</span>
        </div>
        {holdingBay.length === 0 ? (
          <div className="iron-inset rounded-md p-2.5 text-center text-[11px] text-[#8b7f6b]">
            {getUiCopy('empty_holding_bay', state.settings.sarcasticTone)}
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {holdingBay.map((cr) => {
              const sp = getSpeciesById(cr.speciesId)
              const tfx = TRAIT_EFFECTS[cr.trait]
              return (
                <div
                  key={cr.id}
                  className="flex items-center justify-between rounded-md border border-[#b68737]/25 bg-[#121820] px-2.5 py-1.5 text-[11px]"
                >
                  <div className="flex items-center gap-2">
                    <SpeciesIcon speciesId={sp.id} size="md" />
                    <div>
                      <div className="font-semibold text-[#efe4d0]">
                        {cr.nickname}{' '}
                        <span className="text-[10px] font-normal text-[#9e917b]">
                          ({cr.chimera ? cr.chimera.customName : sp.name})
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px]">
                        <span
                          className="rounded px-1 py-0.2 font-semibold"
                          style={{
                            backgroundColor: `${tfx.badgeColor}20`,
                            color: tfx.badgeColor,
                          }}
                        >
                          <Sparkles className="mr-0.5 inline h-2.5 w-2.5" />
                          {cr.trait}
                        </span>
                        <span className="text-[#948872]">
                          {sp.tier} · Req {sp.requiredMaturationStage}
                        </span>
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-gauge text-[10px] text-amber-300/80">
                    Gen {cr.generation}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
