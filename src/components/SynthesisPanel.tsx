import React, { useMemo, useState } from 'react'
import { ArrowRight, BookOpen, Cog, Dna, HelpCircle, Sparkles, Wand2 } from 'lucide-react'
import {
  FUSION_RECIPES_TABLE,
  GENETIC_SPLICES_TABLE,
  getAllSpecies,
  getSpeciesById,
  MAGIC_INFUSIONS_TABLE,
  resolveFusion,
  SIGNATURE_CHIMERAS_TABLE,
  TRAIT_EFFECTS,
} from '../data'
import {
  SYNTHESIS_CASH_COST,
  SYNTHESIS_RP_COST,
  type ParkState,
  type SynthesisOptions,
} from '../sim'
import { SpeciesIcon } from './SpeciesIcon'
import { VacuumTubeBar } from './VacuumTubeBar'

interface SynthesisPanelProps {
  state: ParkState
  onSynthesize: (parentAId: string, parentBId: string, options: SynthesisOptions) => void
  onCraftAutomaton: (speciesId: string) => void
  onOpenHelp: (sectionId: string) => void
}

export const SynthesisPanel: React.FC<SynthesisPanelProps> = ({
  state,
  onSynthesize,
  onCraftAutomaton,
  onOpenHelp,
}) => {
  const [subTab, setSubTab] = useState<'synthesis' | 'foundry'>('synthesis')
  const [parentAId, setParentAId] = useState<string>('')
  const [parentBId, setParentBId] = useState<string>('')
  const [magicId, setMagicId] = useState<string>('')
  const [spliceIds, setSpliceIds] = useState<string[]>([])
  const [showGrimoire, setShowGrimoire] = useState(false)

  const allCreatures = Object.values(state.creatures)
  const automatons = getAllSpecies().filter((s) => s.isAutomaton)

  const validA = parentAId && state.creatures[parentAId] ? parentAId : ''
  const validB = parentBId && state.creatures[parentBId] && parentBId !== validA ? parentBId : ''

  const preview = useMemo(() => {
    if (!validA || !validB) return null
    const crA = state.creatures[validA]
    const crB = state.creatures[validB]
    if (!crA || !crB) return null
    return resolveFusion(crA.speciesId, crB.speciesId, true)
  }, [validA, validB, state.creatures])

  const selectedMagic = magicId
    ? MAGIC_INFUSIONS_TABLE.find((m) => m.id === magicId) ?? null
    : null
  const selectedSplices = spliceIds
    .map((id) => GENETIC_SPLICES_TABLE.find((g) => g.id === id))
    .filter((g): g is NonNullable<typeof g> => Boolean(g))

  const totalCash =
    SYNTHESIS_CASH_COST +
    (selectedMagic?.costCash ?? 0) +
    selectedSplices.reduce((sum, s) => sum + s.costCash, 0)
  const totalRp =
    SYNTHESIS_RP_COST +
    (selectedMagic?.costResearch ?? 0) +
    selectedSplices.reduce((sum, s) => sum + s.costResearch, 0)

  const instability = Math.max(
    0,
    Math.min(
      100,
      10 +
        (selectedMagic?.instabilityDelta ?? 0) +
        selectedSplices.reduce((sum, s) => sum + s.instabilityDelta, 0) +
        (preview?.chimera?.instabilityBonus ?? 0),
    ),
  )
  const stability = 100 - instability

  const toggleSplice = (id: string) => {
    setSpliceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev,
    )
  }

  const canSynthesize =
    Boolean(validA && validB) && state.cash >= totalCash && state.researchPoints >= totalRp

  const handleFuse = () => {
    if (!canSynthesize) return
    onSynthesize(validA, validB, {
      magicInfusionId: magicId || null,
      geneticSpliceIds: spliceIds,
      allowCrossSpeciesChimera: true,
    })
    setParentAId('')
    setParentBId('')
    setMagicId('')
    setSpliceIds([])
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display flex items-center gap-1.5 text-xs font-bold tracking-[0.12em] text-amber-200 uppercase">
          <Dna className="h-3.5 w-3.5 text-cyan-400" />
          Synthesis Lab &amp; Foundry
        </h2>
        <button
          type="button"
          onClick={() => onOpenHelp('synthesis')}
          className="text-[#a59780] hover:text-amber-300"
          title="Synthesis, Chimeras & Automaton Help"
        >
          <HelpCircle className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Sub-Tabs: Synthesis & Chimeras vs. Automaton Foundry (3.16) */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => setSubTab('synthesis')}
          className={`flex items-center justify-center gap-1 rounded py-1.5 text-xs font-semibold ${
            subTab === 'synthesis' ? 'brass-btn' : 'iron-btn text-[#cbbda4]'
          }`}
        >
          <Dna className="h-3.5 w-3.5" /> Synthesis &amp; Chimeras
        </button>
        <button
          id="foundry-subtab-btn"
          type="button"
          onClick={() => setSubTab('foundry')}
          className={`flex items-center justify-center gap-1 rounded py-1.5 text-xs font-semibold ${
            subTab === 'foundry' ? 'brass-btn' : 'iron-btn text-[#cbbda4]'
          }`}
        >
          <Cog className="h-3.5 w-3.5" /> Automaton Foundry
        </button>
      </div>

      {subTab === 'synthesis' ? (
        <>
          <div className="flex items-center justify-between text-[11px] text-[#a59882]">
            <span>Fuse any two specimens — cross-species pairs form Chimeras!</span>
            <button
              type="button"
              onClick={() => setShowGrimoire((v) => !v)}
              className="iron-btn flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-[10px] text-amber-200"
            >
              <BookOpen className="h-3 w-3" /> {showGrimoire ? 'Hide' : 'Grimoire'}
            </button>
          </div>

          {/* Parent A & B */}
          <div className="grid grid-cols-1 gap-2">
            <div className="iron-inset rounded-lg p-2">
              <label className="mb-1 block text-[10px] font-semibold tracking-wider text-amber-300 uppercase">
                Parent Alpha
              </label>
              <select
                id="synth-parent-a"
                value={validA}
                onChange={(e) => setParentAId(e.target.value)}
                className="w-full rounded border border-[#b68737]/40 bg-[#0d1218] px-2 py-1.5 text-xs text-[#f0e5d1]"
              >
                <option value="">-- Select first parent --</option>
                {allCreatures.map((cr) => {
                  const sp = getSpeciesById(cr.speciesId)
                  return (
                    <option key={cr.id} value={cr.id} disabled={cr.id === validB}>
                      {sp.icon} {cr.nickname} · {sp.name} [{sp.family}]
                    </option>
                  )
                })}
              </select>
            </div>

            <div className="iron-inset rounded-lg p-2">
              <label className="mb-1 block text-[10px] font-semibold tracking-wider text-cyan-300 uppercase">
                Parent Omega
              </label>
              <select
                id="synth-parent-b"
                value={validB}
                onChange={(e) => setParentBId(e.target.value)}
                className="w-full rounded border border-[#b68737]/40 bg-[#0d1218] px-2 py-1.5 text-xs text-[#f0e5d1]"
              >
                <option value="">-- Select second parent --</option>
                {allCreatures.map((cr) => {
                  const sp = getSpeciesById(cr.speciesId)
                  return (
                    <option key={cr.id} value={cr.id} disabled={cr.id === validA}>
                      {sp.icon} {cr.nickname} · {sp.name} [{sp.family}]
                    </option>
                  )
                })}
              </select>
            </div>
          </div>

          {/* Dual Customization: Magic Infusion + Genetic Splicing (3.13) */}
          <div className="iron-inset rounded-lg p-2.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
              <Wand2 className="h-3 w-3" /> Magic Infusion (Optional)
            </div>
            <select
              id="magic-infusion-select"
              value={magicId}
              onChange={(e) => setMagicId(e.target.value)}
              className="w-full rounded border border-cyan-500/35 bg-[#0a1016] px-2 py-1 text-[11px] text-[#f0e5d1]"
            >
              <option value="">None (Standard Fusion)</option>
              {MAGIC_INFUSIONS_TABLE.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.icon} {m.name} (${m.costCash}, {m.costResearch} RP)
                </option>
              ))}
            </select>
            {selectedMagic && (
              <p className="mt-1 text-[10px] text-cyan-200/90">{selectedMagic.description}</p>
            )}

            <div className="mt-2.5 mb-1.5 flex items-center justify-between text-[10px] font-bold tracking-wider text-emerald-300 uppercase">
              <span>Genetic Splices (Up to 3)</span>
              <span className="font-mono-gauge text-[#9e917b]">{spliceIds.length}/3</span>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {GENETIC_SPLICES_TABLE.map((g) => {
                const active = spliceIds.includes(g.id)
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleSplice(g.id)}
                    title={g.description}
                    className={`rounded border px-1.5 py-1 text-left text-[10px] transition ${
                      active
                        ? 'border-emerald-400 bg-emerald-500/20 font-bold text-emerald-100'
                        : 'border-[#b68737]/25 bg-[#0c1118] text-[#bfb29b] hover:border-amber-400/50'
                    }`}
                  >
                    {g.icon} {g.name.split(' ')[0]} (${g.costCash})
                  </button>
                )
              })}
            </div>
          </div>

          {/* Offspring Forecast & Stability Meter */}
          {preview ? (
            <div className="rounded-lg border border-cyan-400/50 bg-gradient-to-b from-cyan-950/35 to-[#10161e] p-3">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[10px] font-bold tracking-widest text-cyan-300 uppercase">
                  {preview.chimera?.isSignature
                    ? '★ SIGNATURE CHIMERA'
                    : preview.chimera
                      ? '🧬 CROSS-SPECIES CHIMERA'
                      : preview.isExplicitRecipe
                        ? '★ EXPLICIT FORMULA'
                        : '↑ BLOODLINE RANK-UP'}
                </span>
                <span className="font-mono-gauge text-[10px] text-amber-200">
                  {preview.resultSpecies.tier}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 bg-[#0d1218] shadow-lg"
                  style={{ borderColor: selectedMagic?.auraColor ?? preview.resultSpecies.accentColor }}
                >
                  <SpeciesIcon speciesId={preview.resultSpecies.id} size="lg" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-[#f7eedc]">
                    {preview.chimera ? preview.chimera.customName : preview.resultSpecies.name}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px]">
                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-[#ded2bc]">
                      {preview.chimera
                        ? `${preview.resultSpecies.family} / ${preview.chimera.secondaryFamily}`
                        : preview.resultSpecies.family}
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

              <p className="mt-1.5 text-[10px] italic text-[#b4a78f]">{preview.loreNote}</p>

              {/* Live Synthesis Stability Gauge */}
              <div className="mt-2">
                <VacuumTubeBar
                  value={stability}
                  max={100}
                  tone={stability < 45 ? 'crimson' : stability < 75 ? 'amber' : 'emerald'}
                  label="Synthesis Stability"
                  rightText={`${stability}%`}
                  heightClass="h-2.5"
                />
              </div>

              <button
                id="initiate-synthesis-btn"
                type="button"
                disabled={!canSynthesize}
                onClick={handleFuse}
                className="brass-btn mt-3 flex w-full items-center justify-center gap-2 rounded-md py-2 text-xs"
              >
                <Dna className="h-3.5 w-3.5" />
                Initiate Synthesis (${totalCash} + {totalRp} RP)
              </button>
            </div>
          ) : (
            <div className="iron-inset rounded-lg p-3 text-center text-[11px] text-[#8d816d]">
              Select two parents above to preview offspring, Chimeras &amp; Magic/Genetic deltas.
              <div className="mt-1 text-cyan-300/90">
                Tip: Fuse <strong>Aether Pegasus + Crucible Dragon</strong> for the Signature{' '}
                <strong>Dracopegasus</strong>!
              </div>
            </div>
          )}

          {/* Grimoire */}
          {showGrimoire && (
            <div className="iron-inset rounded-lg p-2.5">
              <div className="mb-1.5 text-[10px] font-bold tracking-wider text-amber-200 uppercase">
                Signature Chimeras &amp; Formulas
              </div>
              <div className="flex max-h-48 flex-col gap-1 overflow-y-auto pr-1 text-[10px]">
                {SIGNATURE_CHIMERAS_TABLE.map((c) => {
                  const a = getSpeciesById(c.parentA)
                  const b = getSpeciesById(c.parentB)
                  const r = getSpeciesById(c.resultSpeciesId)
                  return (
                    <div
                      key={c.Name}
                      className="flex items-center justify-between gap-1 rounded border border-cyan-500/35 bg-cyan-950/25 px-2 py-1"
                    >
                      <span className="truncate text-cyan-100">
                        ★ {a.name} + {b.name}
                      </span>
                      <ArrowRight className="h-3 w-3 shrink-0 text-amber-400" />
                      <span className="shrink-0 font-bold text-amber-200">{r.name}</span>
                    </div>
                  )
                })}
                {FUSION_RECIPES_TABLE.map((r) => {
                  const a = getSpeciesById(r.parentA)
                  const b = getSpeciesById(r.parentB)
                  const res = getSpeciesById(r.resultSpeciesId)
                  return (
                    <div
                      key={r.Name}
                      className="flex items-center justify-between gap-1 rounded bg-[#0c1117] px-2 py-1"
                    >
                      <span className="truncate text-[#bfb29b]">
                        {a.name} + {b.name}
                      </span>
                      <ArrowRight className="h-3 w-3 shrink-0 text-amber-400" />
                      <span className="shrink-0 font-semibold text-cyan-200">{res.name}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </>
      ) : (
        /* Automaton Foundry (3.16) */
        <div className="flex flex-col gap-2.5">
          <div className="iron-inset flex items-center justify-between rounded-md px-3 py-2 text-xs">
            <span className="text-[#b8aa92]">Available Clockwork Salvage</span>
            <span className="font-mono-gauge font-bold text-amber-300">
              ⚙️ {state.salvage} Salvage
            </span>
          </div>
          <p className="text-[11px] text-[#9e917b]">
            Forge synthetic Clockwork Automatons with full Arena, Show, Ability, Bestiary, and
            Chassis Refit parity. Lightning &amp; Plasma Storms supercharge their output!
          </p>
          {automatons.map((sp) => {
            const cashCost = sp.craftCostCash ?? sp.adoptionCost
            const rpCost = sp.craftCostResearch ?? 20
            const svCost = sp.craftCostSalvage ?? 2
            const canCraft =
              state.cash >= cashCost && state.researchPoints >= rpCost && state.salvage >= svCost
            return (
              <div
                key={sp.id}
                className="iron-inset rounded-lg border-amber-500/35 p-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <SpeciesIcon speciesId={sp.id} size="md" />
                    <div>
                      <div className="font-bold text-[#f4e8d2]">{sp.name}</div>
                      <div className="text-[10px] text-[#9e917b]">
                        {sp.tier} · ATK {sp.attack} / DEF {sp.defense} / SPD {sp.speed}
                      </div>
                    </div>
                  </div>
                  <button
                    id={`craft-${sp.id}`}
                    type="button"
                    disabled={!canCraft}
                    onClick={() => onCraftAutomaton(sp.id)}
                    className="brass-btn shrink-0 rounded px-2.5 py-1 text-[11px]"
                  >
                    Forge
                  </button>
                </div>
                <p className="mt-1 text-[10px] text-[#9c907b]">{sp.description}</p>
                <div className="font-mono-gauge mt-1.5 flex items-center gap-2 text-[10px]">
                  <span className={state.cash >= cashCost ? 'text-amber-300' : 'text-red-400'}>
                    ${cashCost}
                  </span>
                  <span className={state.researchPoints >= rpCost ? 'text-cyan-300' : 'text-red-400'}>
                    {rpCost} RP
                  </span>
                  <span className={state.salvage >= svCost ? 'text-emerald-300' : 'text-red-400'}>
                    {svCost} Salvage
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
