import React, { useMemo, useState } from 'react'
import { ArrowRight, BookOpen, Dna, Sparkles } from 'lucide-react'
import {
  FUSION_RECIPES_TABLE,
  getSpeciesById,
  resolveFusion,
  TRAIT_EFFECTS,
} from '../data'
import { SYNTHESIS_CASH_COST, SYNTHESIS_RP_COST, type ParkState } from '../sim'
import { SpeciesIcon } from './SpeciesIcon'

interface SynthesisPanelProps {
  state: ParkState
  onSynthesize: (parentAId: string, parentBId: string) => void
}

export const SynthesisPanel: React.FC<SynthesisPanelProps> = ({ state, onSynthesize }) => {
  const allCreatures = Object.values(state.creatures)
  const [parentAId, setParentAId] = useState<string>('')
  const [parentBId, setParentBId] = useState<string>('')
  const [showGrimoire, setShowGrimoire] = useState(false)

  const validA = parentAId && state.creatures[parentAId] ? parentAId : ''
  const validB = parentBId && state.creatures[parentBId] && parentBId !== validA ? parentBId : ''

  const preview = useMemo(() => {
    if (!validA || !validB) return null
    const crA = state.creatures[validA]
    const crB = state.creatures[validB]
    if (!crA || !crB) return null
    return resolveFusion(crA.speciesId, crB.speciesId)
  }, [validA, validB, state.creatures])

  const canSynthesize =
    Boolean(validA && validB) &&
    state.cash >= SYNTHESIS_CASH_COST &&
    state.researchPoints >= SYNTHESIS_RP_COST

  const handleFuse = () => {
    if (!canSynthesize) return
    onSynthesize(validA, validB)
    setParentAId('')
    setParentBId('')
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display flex items-center gap-1.5 text-xs font-bold tracking-[0.12em] text-amber-200 uppercase">
          <Dna className="h-3.5 w-3.5 text-cyan-400" />
          Arcane Synthesis Lab
        </h2>
        <button
          type="button"
          onClick={() => setShowGrimoire((v) => !v)}
          className="iron-btn flex items-center gap-1 rounded px-2 py-1 text-[10px] text-amber-200"
        >
          <BookOpen className="h-3 w-3" />
          {showGrimoire ? 'Hide Recipes' : 'Grimoire'}
        </button>
      </div>

      <p className="text-[11px] leading-snug text-[#a59882]">
        Fuse any two owned specimens (DQM-style) to unlock higher containment tiers and hybrid
        traits. Explicit bloodline recipes take priority; any other pair ranks up automatically.
      </p>

      {/* Parent A & B Selectors */}
      <div className="grid grid-cols-1 gap-2">
        <div className="iron-inset rounded-lg p-2.5">
          <label
            htmlFor="synth-parent-a"
            className="mb-1 block text-[10px] font-semibold tracking-wider text-amber-300/90 uppercase"
          >
            Specimen Alpha (Parent A)
          </label>
          <select
            id="synth-parent-a"
            value={validA}
            onChange={(e) => setParentAId(e.target.value)}
            className="w-full rounded border border-[#b68737]/40 bg-[#0d1218] px-2 py-1.5 text-xs text-[#f0e5d1] focus:border-amber-400 focus:outline-none"
          >
            <option value="">-- Select first parent --</option>
            {allCreatures.map((cr) => {
              const sp = getSpeciesById(cr.speciesId)
              const loc = cr.enclosureId
                ? state.enclosures[cr.enclosureId]?.name ?? 'Housed'
                : 'Holding Bay'
              return (
                <option key={cr.id} value={cr.id} disabled={cr.id === validB}>
                  {sp.icon} {cr.nickname} · {sp.name} [{cr.trait}] ({loc})
                </option>
              )
            })}
          </select>
        </div>

        <div className="iron-inset rounded-lg p-2.5">
          <label
            htmlFor="synth-parent-b"
            className="mb-1 block text-[10px] font-semibold tracking-wider text-cyan-300/90 uppercase"
          >
            Specimen Omega (Parent B)
          </label>
          <select
            id="synth-parent-b"
            value={validB}
            onChange={(e) => setParentBId(e.target.value)}
            className="w-full rounded border border-[#b68737]/40 bg-[#0d1218] px-2 py-1.5 text-xs text-[#f0e5d1] focus:border-cyan-400 focus:outline-none"
          >
            <option value="">-- Select second parent --</option>
            {allCreatures.map((cr) => {
              const sp = getSpeciesById(cr.speciesId)
              const loc = cr.enclosureId
                ? state.enclosures[cr.enclosureId]?.name ?? 'Housed'
                : 'Holding Bay'
              return (
                <option key={cr.id} value={cr.id} disabled={cr.id === validA}>
                  {sp.icon} {cr.nickname} · {sp.name} [{cr.trait}] ({loc})
                </option>
              )
            })}
          </select>
        </div>
      </div>

      {/* Offspring Forecast Chamber */}
      {preview ? (
        <div className="rounded-lg border border-cyan-400/50 bg-gradient-to-b from-cyan-950/35 to-[#10161e] p-3 shadow-[inset_0_0_20px_rgba(34,211,238,0.12)]">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[10px] font-bold tracking-widest text-cyan-300 uppercase">
              {preview.isExplicitRecipe ? '★ Explicit Formula Match' : '↑ Bloodline Rank-Up'}
            </span>
            <span className="font-mono-gauge text-[10px] text-amber-200">
              {preview.resultSpecies.tier} Tier
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 bg-[#0d1218] shadow-lg"
              style={{ borderColor: preview.resultSpecies.accentColor }}
            >
              <SpeciesIcon speciesId={preview.resultSpecies.id} size="lg" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-[#f7eedc]">
                {preview.resultSpecies.name}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[#ded2bc]">
                  {preview.resultSpecies.family}
                </span>
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-300">
                  Req: {preview.resultSpecies.requiredMaturationStage}
                </span>
                <span
                  className="rounded px-1.5 py-0.5 font-semibold"
                  style={{
                    backgroundColor: `${TRAIT_EFFECTS[preview.trait].badgeColor}24`,
                    color: TRAIT_EFFECTS[preview.trait].badgeColor,
                  }}
                >
                  <Sparkles className="mr-0.5 inline h-2.5 w-2.5" />
                  {preview.trait}
                </span>
              </div>
            </div>
          </div>

          <p className="mt-2 text-[11px] italic text-[#b4a78f]">{preview.loreNote}</p>

          <div className="mt-2 grid grid-cols-3 gap-1.5 rounded bg-black/30 p-1.5 text-center font-mono-gauge text-[10px]">
            <div>
              <div className="text-[#8e826d]">Appeal / Dread</div>
              <div className="font-semibold text-[#eee2cc]">
                {preview.resultSpecies.guestAppeal} / {preview.resultSpecies.dreadAura}
              </div>
            </div>
            <div>
              <div className="text-[#8e826d]">Drain</div>
              <div className="font-semibold text-amber-300">
                {preview.resultSpecies.containmentDrainRate}/d
              </div>
            </div>
            <div>
              <div className="text-[#8e826d]">Defense Grant</div>
              <div className="font-semibold text-cyan-300">
                ${preview.resultSpecies.defenseGrant}/d
              </div>
            </div>
          </div>

          <button
            id="initiate-synthesis-btn"
            type="button"
            disabled={!canSynthesize}
            onClick={handleFuse}
            className="brass-btn mt-3 flex w-full items-center justify-center gap-2 rounded-md py-2 text-xs"
          >
            <Dna className="h-3.5 w-3.5" />
            Initiate Synthesis (${SYNTHESIS_CASH_COST} + {SYNTHESIS_RP_COST} RP)
          </button>
          <div className="mt-1 text-center text-[10px] text-[#9b8e77]">
            Consumes both parents · Offspring delivered to Holding Bay
          </div>
        </div>
      ) : (
        <div className="iron-inset rounded-lg p-4 text-center text-[11px] text-[#8d816d]">
          Select two distinct specimens above to preview synthesized offspring and hybrid traits.
        </div>
      )}

      {/* Recipe Grimoire */}
      {showGrimoire && (
        <div className="iron-inset rounded-lg p-2.5">
          <div className="mb-2 text-[10px] font-bold tracking-wider text-amber-200 uppercase">
            Known Arcane Formulas ({FUSION_RECIPES_TABLE.length})
          </div>
          <div className="flex max-h-56 flex-col gap-1.5 overflow-y-auto pr-1">
            {FUSION_RECIPES_TABLE.map((r) => {
              const spA = getSpeciesById(r.parentA)
              const spB = getSpeciesById(r.parentB)
              const res = getSpeciesById(r.resultSpeciesId)
              return (
                <div
                  key={r.Name}
                  className="flex items-center justify-between gap-1 rounded bg-[#0c1117] px-2 py-1.5 text-[10px]"
                >
                  <span className="flex min-w-0 items-center gap-1 truncate text-[#bfb29b]">
                    <SpeciesIcon speciesId={spA.id} size="sm" /> {spA.name} +{' '}
                    <SpeciesIcon speciesId={spB.id} size="sm" /> {spB.name}
                  </span>
                  <ArrowRight className="h-3 w-3 shrink-0 text-amber-400" />
                  <span className="flex shrink-0 items-center gap-1 font-semibold text-cyan-200">
                    <SpeciesIcon speciesId={res.id} size="sm" /> {res.name}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
