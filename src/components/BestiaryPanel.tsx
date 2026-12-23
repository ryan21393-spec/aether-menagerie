import React, { useState } from 'react'
import { BookOpen, Dna, HelpCircle, Lock, Sparkles } from 'lucide-react'
import {
  getAbilitiesForSpecies,
  getAllSpecies,
  getSpeciesById,
} from '../data'
import type { ParkState } from '../sim'
import { SpeciesIcon } from './SpeciesIcon'
import { VacuumTubeBar } from './VacuumTubeBar'

interface BestiaryPanelProps {
  state: ParkState
  onOpenHelp: (sectionId: string) => void
}

export const BestiaryPanel: React.FC<BestiaryPanelProps> = ({ state, onOpenHelp }) => {
  const [subTab, setSubTab] = useState<'species' | 'chimeras'>('species')
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<string | null>(null)

  const allSpecies = getAllSpecies()
  const discoveredCount = allSpecies.filter((sp) => state.bestiary[sp.id]?.sighted).length

  const selectedSp = selectedSpeciesId ? getSpeciesById(selectedSpeciesId) : null
  const selectedEntry = selectedSp ? state.bestiary[selectedSp.id] : undefined

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display flex items-center gap-1.5 text-xs font-bold tracking-[0.12em] text-amber-200 uppercase">
          <BookOpen className="h-3.5 w-3.5 text-amber-400" />
          Progressive Bestiary
        </h2>
        <div className="flex items-center gap-2">
          <span className="font-mono-gauge text-[10px] text-cyan-300">
            {discoveredCount}/{allSpecies.length} Found
          </span>
          <button
            type="button"
            onClick={() => onOpenHelp('health')}
            className="text-[#a59780] hover:text-amber-300"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Sub-tabs: Species vs. Hybrids/Chimeras */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => setSubTab('species')}
          className={`rounded py-1.5 text-xs font-semibold ${
            subTab === 'species' ? 'brass-btn' : 'iron-btn text-[#cbbda4]'
          }`}
        >
          Species ({discoveredCount}/{allSpecies.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('chimeras')}
          className={`flex items-center justify-center gap-1 rounded py-1.5 text-xs font-semibold ${
            subTab === 'chimeras' ? 'brass-btn' : 'iron-btn text-[#cbbda4]'
          }`}
        >
          <Dna className="h-3.5 w-3.5" />
          Chimeras ({state.discoveredChimeras.length})
        </button>
      </div>

      {subTab === 'species' ? (
        <>
          {/* Detailed Species Card when selected */}
          {selectedSp && selectedEntry?.sighted && (
            <div className="rounded-lg border border-amber-400/50 bg-[#121922] p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-full border-2 bg-[#0d1218]"
                    style={{ borderColor: selectedSp.accentColor }}
                  >
                    <SpeciesIcon speciesId={selectedSp.id} size="lg" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#f4e8d2]">{selectedSp.name}</div>
                    <div className="text-[10px] text-[#a59780]">
                      {selectedSp.family} · {selectedSp.tier} · {selectedSp.diet}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedSpeciesId(null)}
                  className="text-[10px] text-amber-300 hover:underline"
                >
                  Close
                </button>
              </div>

              <p className="mt-2 text-[11px] text-[#bfb29b]">{selectedSp.description}</p>

              {/* 4 Discovery Milestones */}
              <div className="mt-2.5 flex flex-col gap-1.5 text-[10px]">
                <div className="rounded bg-black/30 px-2 py-1 text-emerald-300">
                  ✓ <strong>Sighting:</strong> {selectedSp.family} ({selectedSp.tier})
                </div>
                <div
                  className={`rounded bg-black/30 px-2 py-1 ${
                    selectedEntry.habitatDiet ? 'text-emerald-200' : 'text-[#7c7261]'
                  }`}
                >
                  {selectedEntry.habitatDiet ? (
                    <>
                      ✓ <strong>Habitat &amp; Diet:</strong> Prefers {selectedSp.preferredHabitat} (
                      {selectedSp.requiredMaturationStage}) · Diet: {selectedSp.diet}
                    </>
                  ) : (
                    '🔒 Habitat & Diet: Place in an enclosure to unlock'
                  )}
                </div>
                <div
                  className={`rounded bg-black/30 px-2 py-1 ${
                    selectedEntry.healthBehavior ? 'text-cyan-200' : 'text-[#7c7261]'
                  }`}
                >
                  {selectedEntry.healthBehavior ? (
                    <>
                      ✓ <strong>Health &amp; Care:</strong> Drain {selectedSp.containmentDrainRate}/d
                      · Dread {selectedSp.dreadAura} · Keep habitat matched to avoid harm
                    </>
                  ) : (
                    '🔒 Health & Behavior: Reach Healthy/Thriving state to unlock'
                  )}
                </div>
                <div
                  className={`rounded bg-black/30 px-2 py-1 ${
                    selectedEntry.combatShow ? 'text-amber-200' : 'text-[#7c7261]'
                  }`}
                >
                  {selectedEntry.combatShow ? (
                    <>
                      ✓ <strong>Arena &amp; Show:</strong> ATK {selectedSp.attack} / DEF{' '}
                      {selectedSp.defense} / SPD {selectedSp.speed} · Show Appeal{' '}
                      {selectedSp.guestAppeal}
                    </>
                  ) : (
                    '🔒 Combat & Show Data: Compete in Arena or host a Show to unlock'
                  )}
                </div>
              </div>

              {/* Abilities Section (3.15) */}
              <div className="mt-2.5 border-t border-[#b68737]/25 pt-2">
                <div className="mb-1 flex items-center gap-1 text-[10px] font-bold tracking-wider text-amber-200 uppercase">
                  <Sparkles className="h-3 w-3 text-cyan-400" />
                  Unique Abilities
                </div>
                <div className="flex flex-col gap-1">
                  {getAbilitiesForSpecies(
                    selectedSp.id,
                    selectedSp.isAutomaton,
                    Boolean(selectedSp.isSignatureChimera),
                  ).map((ab) => {
                    const unlocked = selectedEntry.discoveredAbilities.includes(ab.id)
                    return (
                      <div
                        key={ab.id}
                        className="rounded bg-black/35 px-2 py-1 text-[10px]"
                      >
                        {unlocked ? (
                          <div>
                            <span className="font-bold text-cyan-200">
                              {ab.icon} {ab.name}
                            </span>{' '}
                            <span className="rounded bg-white/10 px-1 text-[9px] text-amber-200">
                              {ab.category}
                            </span>
                            <div className="text-[#a89b84]">{ab.description}</div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between text-[#7f7462]">
                            <span>🔒 ??? ({ab.category})</span>
                            <span className="italic">{ab.unlockHint}</span>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Species Roster Grid */}
          <div className="flex flex-col gap-1.5">
            {allSpecies.map((sp) => {
              const entry = state.bestiary[sp.id]
              const discovered = Boolean(entry?.sighted)
              const notesUnlocked = entry
                ? [entry.sighted, entry.habitatDiet, entry.healthBehavior, entry.combatShow].filter(
                    Boolean,
                  ).length
                : 0
              const spAbilities = getAbilitiesForSpecies(
                sp.id,
                sp.isAutomaton,
                Boolean(sp.isSignatureChimera),
              )
              const abUnlocked = entry?.discoveredAbilities.length ?? 0

              return (
                <button
                  key={sp.id}
                  type="button"
                  disabled={!discovered}
                  onClick={() => setSelectedSpeciesId(sp.id)}
                  className={`flex items-center justify-between rounded-md border px-2.5 py-2 text-left transition ${
                    discovered
                      ? 'border-[#b68737]/30 bg-[#121820] hover:border-amber-400/70'
                      : 'cursor-not-allowed border-white/5 bg-[#0c1015]/80 opacity-65'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#b68737]/40 bg-[#0a0e14]">
                      {discovered ? (
                        <SpeciesIcon speciesId={sp.id} size="md" />
                      ) : (
                        <Lock className="h-3.5 w-3.5 text-slate-600" />
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#efe4d0]">
                        {discovered ? sp.name : '???'}
                      </div>
                      <div className="text-[10px] text-[#8f836e]">
                        {discovered
                          ? `${sp.family} · ${sp.tier} · ${abUnlocked}/${spAbilities.length} abilities`
                          : 'Undiscovered — Explore or Synthesize'}
                      </div>
                    </div>
                  </div>
                  <div className="w-20">
                    <VacuumTubeBar
                      value={notesUnlocked}
                      max={4}
                      tone={notesUnlocked === 4 ? 'emerald' : 'amber'}
                      rightText={`${notesUnlocked}/4`}
                      heightClass="h-2"
                      showTicks={false}
                    />
                  </div>
                </button>
              )
            })}
          </div>
        </>
      ) : (
        /* Hybrids / Chimeras Subsection (3.21 & 3.22) */
        <div className="flex flex-col gap-2">
          {state.discoveredChimeras.length === 0 ? (
            <div className="iron-inset rounded-lg p-4 text-center text-xs text-[#9b8e77]">
              No Chimeras cataloged yet. Fuse two different families in the Synthesis Lab—try{' '}
              <strong className="text-cyan-300">Aether Pegasus × Crucible Dragon</strong> to unveil
              the signature <strong>Dracopegasus</strong>!
            </div>
          ) : (
            state.discoveredChimeras.map((ch) => {
              const pA = getSpeciesById(ch.parentASpeciesId)
              const pB = getSpeciesById(ch.parentBSpeciesId)
              return (
                <div
                  key={ch.id}
                  className="rounded-lg border border-cyan-400/40 bg-[#101822] p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-cyan-200">🧬 {ch.name}</span>
                    <span className="font-mono-gauge text-[10px] text-amber-300">
                      Day {ch.discoveredDay}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-[10px] text-[#b5a78f]">
                    <span>
                      {pA.icon} {pA.name}
                    </span>
                    <span className="text-amber-400">×</span>
                    <span>
                      {pB.icon} {pB.name}
                    </span>
                  </div>
                  <div className="mt-1 text-[10px] text-emerald-300">
                    Dual Lineage: {ch.primaryFamily} / {ch.secondaryFamily} · {ch.abilities.length}{' '}
                    inherited abilities
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
