import React from 'react'
import { Compass, Plane, PlusCircle, Sparkles } from 'lucide-react'
import { getSpeciesById, SPECIES_TABLE, TRAIT_EFFECTS } from '../data'
import { EXPEDITION_ZONES, type ExpeditionZoneId, type ParkState } from '../sim'
import { SpeciesIcon } from './SpeciesIcon'
import { VacuumTubeBar } from './VacuumTubeBar'

interface ExpeditionPanelProps {
  state: ParkState
  onDispatchExpedition: (zoneId: ExpeditionZoneId) => void
  onAdoptSpecies: (speciesId: string) => void
}

export const ExpeditionPanel: React.FC<ExpeditionPanelProps> = ({
  state,
  onDispatchExpedition,
  onAdoptSpecies,
}) => {
  const adoptableSpecies = SPECIES_TABLE.filter((s) => s.tier === 'Sanctuary')
  const holdingBay = Object.values(state.creatures).filter((c) => c.enclosureId === null)
  const exp = state.activeExpedition
  const activeZone = exp ? EXPEDITION_ZONES.find((z) => z.id === exp.zoneId) : null

  return (
    <div className="flex flex-col gap-3.5">
      {/* Airship Expedition Dispatch */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display flex items-center gap-1.5 text-xs font-bold tracking-[0.12em] text-amber-200 uppercase">
            <Compass className="h-3.5 w-3.5 text-cyan-400" />
            HMS Brasswind Expeditions
          </h2>
          <span className="font-mono-gauge text-[10px] text-cyan-300">
            {exp ? 'IN FLIGHT' : 'DOCKED'}
          </span>
        </div>

        {exp && activeZone ? (
          <div className="iron-inset rounded-lg border-cyan-500/40 p-3">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-bold text-cyan-200">
                <Plane className="h-3.5 w-3.5 animate-pulse text-cyan-400" />
                {activeZone.name}
              </span>
              <span className="font-mono-gauge text-[11px] text-amber-200">
                {Math.min(exp.durationDays, exp.progressDays)}/{exp.durationDays}d
              </span>
            </div>
            <VacuumTubeBar
              value={exp.progressDays + state.dayProgress}
              max={exp.durationDays}
              tone="cyan"
            />
            <p className="mt-2 text-[11px] text-[#a69a84]">
              Returning with random specimen, Soil Cores, and Research telemetry. Watch the airship
              return to the northwest dock!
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
                        {zone.durationDays} Days · {zone.dangerLabel} · +{zone.soilCoreRange[0]}–
                        {zone.soilCoreRange[1]} Soil Cores · +{zone.researchRange[0]}–
                        {zone.researchRange[1]} RP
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
                  <div className="font-mono-gauge mt-1.5 flex items-center gap-2 text-[10px]">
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

      {/* Direct Sanctuary Adoption */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-display flex items-center gap-1.5 text-xs font-bold tracking-[0.12em] text-amber-200 uppercase">
            <PlusCircle className="h-3.5 w-3.5 text-emerald-400" />
            Sanctuary Adoption Exchange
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
                    <div className="text-xs font-semibold text-[#efe4d0]">{sp.name}</div>
                    <div className="text-[10px] text-[#9e917b]">
                      {sp.family} · Req: <span className="text-emerald-300">{sp.requiredMaturationStage}</span> · Appeal {sp.guestAppeal} / Dread {sp.dreadAura}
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

      {/* Cryo-Holding Bay Roster */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <h3 className="text-[11px] font-semibold tracking-wider text-[#b5a78e] uppercase">
            Holding Bay ({holdingBay.length} unassigned)
          </h3>
          <span className="text-[10px] text-[#8d816c]">Assign in Inspector</span>
        </div>
        {holdingBay.length === 0 ? (
          <div className="iron-inset rounded-md p-2.5 text-center text-[11px] text-[#8b7f6b]">
            No specimens awaiting transfer. Adopt, synthesize, or dispatch an airship.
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
                          ({sp.name})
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
