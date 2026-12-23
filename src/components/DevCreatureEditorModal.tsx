import React, { useEffect, useRef, useState } from 'react'
import { Copy, Download, Plus, RotateCcw, Save, Upload, Wrench, X } from 'lucide-react'
import {
  getAllCreatureTypes,
  getAllSpecies,
  loadDevOverrides,
  resetDevOverrides,
  saveDevOverrides,
  type ContainmentTier,
  type CreatureTypeRow,
  type DietType,
  type HealthTier,
  type LifeStage,
  type MaturationStage,
  type MorphProfile,
  type SpeciesRow,
} from '../data'
import { drawProceduralCreature } from './creatureRenderer'

interface DevCreatureEditorModalProps {
  tilePackId: string
  onOverridesChanged: () => void
  onClose: () => void
}

export const DevCreatureEditorModal: React.FC<DevCreatureEditorModalProps> = ({
  tilePackId,
  onOverridesChanged,
  onClose,
}) => {
  const [mode, setMode] = useState<'species' | 'types'>('species')
  const [speciesList, setSpeciesList] = useState<SpeciesRow[]>(() => getAllSpecies())
  const [typesList, setTypesList] = useState<CreatureTypeRow[]>(() => getAllCreatureTypes())

  const [selectedSpeciesId, setSelectedSpeciesId] = useState<string>(speciesList[0]?.id ?? '')
  const [selectedTypeId, setSelectedTypeId] = useState<string>(typesList[0]?.id ?? '')

  const [draftSpecies, setDraftSpecies] = useState<SpeciesRow>(speciesList[0])
  const [draftType, setDraftType] = useState<CreatureTypeRow>(typesList[0])

  // Live Canvas preview controls
  const [previewStage, setPreviewStage] = useState<LifeStage>('Adult')
  const [previewHealth, setPreviewHealth] = useState<HealthTier>('Thriving')
  const [previewSpikes, setPreviewSpikes] = useState<number>(2)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const found = speciesList.find((s) => s.id === selectedSpeciesId)
    if (found) setDraftSpecies({ ...found })
  }, [selectedSpeciesId, speciesList])

  useEffect(() => {
    const found = typesList.find((t) => t.id === selectedTypeId)
    if (found) setDraftType({ ...found, morphFlags: { ...found.morphFlags } })
  }, [selectedTypeId, typesList])

  // Live animated procedural preview Canvas
  useEffect(() => {
    const canvas = previewCanvasRef.current
    if (!canvas) return
    let rafId = 0

    const draw = (ts: number) => {
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const w = canvas.width
      const h = canvas.height
      const t = ts / 1000

      ctx.fillStyle = '#0c121a'
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = 'rgba(182, 135, 55, 0.25)'
      ctx.beginPath()
      ctx.ellipse(w * 0.5, h * 0.72, 54, 22, 0, 0, Math.PI * 2)
      ctx.stroke()

      drawProceduralCreature({
        ctx,
        x: w * 0.5,
        y: h * 0.65,
        z: 1.9,
        timeSec: t,
        phase: 0.5,
        species: draftSpecies,
        lifeStage: previewStage,
        dorsalSpikeLevel: previewSpikes,
        healthTier: previewHealth,
        agitated: false,
        tilePackId,
        showZoomBadge: true,
      })

      rafId = requestAnimationFrame(draw)
    }
    rafId = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(rafId)
  }, [draftSpecies, previewStage, previewHealth, previewSpikes, tilePackId])

  const handleApplySpecies = () => {
    const ov = loadDevOverrides()
    const cleanRow: SpeciesRow = { ...draftSpecies, Name: draftSpecies.id }
    saveDevOverrides({
      ...ov,
      species: { ...ov.species, [cleanRow.id]: cleanRow },
    })
    const updated = getAllSpecies()
    setSpeciesList(updated)
    setSelectedSpeciesId(cleanRow.id)
    onOverridesChanged()
    setStatusMsg(`Applied "${cleanRow.name}" live to running game!`)
  }

  const handleCloneSpecies = () => {
    const newId = `${draftSpecies.id}_custom_${Math.floor(Math.random() * 900 + 100)}`
    const cloned: SpeciesRow = {
      ...draftSpecies,
      Name: newId,
      id: newId,
      name: `${draftSpecies.name} Mk.II`,
    }
    setDraftSpecies(cloned)
    setStatusMsg(`Cloned into "${cloned.id}" — edit fields and click Apply Live.`)
  }

  const handleApplyType = () => {
    const ov = loadDevOverrides()
    const cleanType: CreatureTypeRow = { ...draftType, Name: draftType.id }
    saveDevOverrides({
      ...ov,
      creatureTypes: { ...ov.creatureTypes, [cleanType.id]: cleanType },
    })
    const updated = getAllCreatureTypes()
    setTypesList(updated)
    setSelectedTypeId(cleanType.id)
    onOverridesChanged()
    setStatusMsg(`Saved Creature Type "${cleanType.name}" live!`)
  }

  const handleNewType = () => {
    const newId = `CustomType_${Math.floor(Math.random() * 90 + 10)}`
    setDraftType({
      Name: newId,
      id: newId,
      name: newId,
      primaryColor: '#38bdf8',
      accentColor: '#fbbf24',
      defaultDiet: 'omnivore',
      preferredHabitat: 'Forest',
      weatherSynergy: 'lightning_storm',
      morphProfile: 'armored_draconic',
      morphFlags: {
        dorsalSpikes: true,
        wingspan: false,
        fins: false,
        maneCoat: false,
        arcaneAura: true,
        clockworkChassis: false,
      },
      description: 'Custom creature family created in Dev Editor.',
    })
    setStatusMsg(`Drafting new type "${newId}" — click Apply Live to save.`)
  }

  const exportJson = () => {
    const payload = mode === 'species' ? getAllSpecies() : getAllCreatureTypes()
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = mode === 'species' ? 'DT_Species_Custom.json' : 'DT_CreatureTypes_Custom.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  const exportCsv = () => {
    const rows = getAllSpecies()
    const headers = [
      'Name',
      'id',
      'name',
      'family',
      'tier',
      'requiredMaturationStage',
      'attack',
      'defense',
      'speed',
      'guestAppeal',
      'dreadAura',
      'diet',
      'preferredHabitat',
      'morphProfile',
    ] as const
    const lines = [
      headers.join(','),
      ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? '')).join(',')),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'DT_Species_UE58.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    file.text().then((text) => {
      try {
        const parsed = JSON.parse(text) as unknown
        if (!Array.isArray(parsed)) throw new Error('Expected JSON array')
        const ov = loadDevOverrides()
        if (mode === 'species') {
          const map = { ...ov.species }
          for (const item of parsed as SpeciesRow[]) {
            if (item.id) map[item.id] = { ...item, Name: item.id }
          }
          saveDevOverrides({ ...ov, species: map })
          setSpeciesList(getAllSpecies())
        } else {
          const map = { ...ov.creatureTypes }
          for (const item of parsed as CreatureTypeRow[]) {
            if (item.id) map[item.id] = { ...item, Name: item.id }
          }
          saveDevOverrides({ ...ov, creatureTypes: map })
          setTypesList(getAllCreatureTypes())
        }
        onOverridesChanged()
        setStatusMsg(`Imported ${parsed.length} rows live!`)
      } catch {
        setStatusMsg('Import failed: invalid JSON Data Table array.')
      }
    })
  }

  const handleResetDefaults = () => {
    resetDevOverrides()
    setSpeciesList(getAllSpecies())
    setTypesList(getAllCreatureTypes())
    onOverridesChanged()
    setStatusMsg('Reset all species & types back to built-in defaults.')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
      <div className="iron-panel flex h-[86vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#b68737]/40 px-4 py-3">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-cyan-400" />
            <h2 className="font-display text-sm font-bold tracking-wider text-amber-200 uppercase">
              Dev Tools — Creature &amp; Type Editor (UE 5.8 Modding)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMode('species')}
              className={`rounded px-2.5 py-1 text-xs font-semibold ${
                mode === 'species' ? 'brass-btn' : 'iron-btn text-[#d3c5ad]'
              }`}
            >
              Species ({speciesList.length})
            </button>
            <button
              type="button"
              onClick={() => setMode('types')}
              className={`rounded px-2.5 py-1 text-xs font-semibold ${
                mode === 'types' ? 'brass-btn' : 'iron-btn text-[#d3c5ad]'
              }`}
            >
              Creature Types ({typesList.length})
            </button>
            <button
              type="button"
              onClick={exportJson}
              className="iron-btn flex items-center gap-1 rounded px-2 py-1 text-[11px] text-amber-200"
            >
              <Download className="h-3 w-3" /> JSON
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="iron-btn flex items-center gap-1 rounded px-2 py-1 text-[11px] text-cyan-200"
            >
              <Download className="h-3 w-3" /> CSV
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="iron-btn flex items-center gap-1 rounded px-2 py-1 text-[11px] text-emerald-200"
            >
              <Upload className="h-3 w-3" /> Import
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={handleResetDefaults}
              className="iron-btn flex items-center gap-1 rounded px-2 py-1 text-[11px] text-red-300"
            >
              <RotateCcw className="h-3 w-3" /> Defaults
            </button>
            <button
              type="button"
              onClick={onClose}
              className="iron-btn flex h-7 w-7 items-center justify-center rounded"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {statusMsg && (
          <div className="border-b border-cyan-500/30 bg-cyan-950/40 px-4 py-1.5 text-xs font-semibold text-cyan-200">
            {statusMsg}
          </div>
        )}

        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Left Roster */}
          <aside className="flex w-56 shrink-0 flex-col gap-1 overflow-y-auto border-r border-[#b68737]/30 bg-[#0f151d] p-2">
            {mode === 'species' ? (
              <>
                <button
                  type="button"
                  onClick={handleCloneSpecies}
                  className="iron-btn mb-1 flex items-center justify-center gap-1 rounded py-1.5 text-xs text-emerald-300"
                >
                  <Copy className="h-3 w-3" /> Clone Selected
                </button>
                {speciesList.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedSpeciesId(s.id)}
                    className={`rounded px-2 py-1.5 text-left text-xs ${
                      s.id === selectedSpeciesId
                        ? 'bg-amber-500/20 font-bold text-amber-200'
                        : 'text-[#bfb29b] hover:bg-white/5'
                    }`}
                  >
                    {s.icon} {s.name}
                  </button>
                ))}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleNewType}
                  className="iron-btn mb-1 flex items-center justify-center gap-1 rounded py-1.5 text-xs text-emerald-300"
                >
                  <Plus className="h-3 w-3" /> New Creature Type
                </button>
                {typesList.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTypeId(t.id)}
                    className={`rounded px-2 py-1.5 text-left text-xs ${
                      t.id === selectedTypeId
                        ? 'bg-amber-500/20 font-bold text-amber-200'
                        : 'text-[#bfb29b] hover:bg-white/5'
                    }`}
                  >
                    <span
                      className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: t.accentColor }}
                    />
                    {t.name}
                  </button>
                ))}
              </>
            )}
          </aside>

          {/* Center Form */}
          <div className="flex-1 overflow-y-auto p-4 text-xs">
            {mode === 'species' ? (
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] text-[#a59780]">ID / RowName</span>
                  <input
                    value={draftSpecies.id}
                    onChange={(e) => setDraftSpecies({ ...draftSpecies, id: e.target.value })}
                    className="rounded border border-[#b68737]/40 bg-[#0c1117] px-2 py-1 text-[#f0e5d1]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] text-[#a59780]">Display Name</span>
                  <input
                    value={draftSpecies.name}
                    onChange={(e) => setDraftSpecies({ ...draftSpecies, name: e.target.value })}
                    className="rounded border border-[#b68737]/40 bg-[#0c1117] px-2 py-1 text-[#f0e5d1]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] text-[#a59780]">Creature Type / Family</span>
                  <select
                    value={draftSpecies.family}
                    onChange={(e) => setDraftSpecies({ ...draftSpecies, family: e.target.value })}
                    className="rounded border border-[#b68737]/40 bg-[#0c1117] px-2 py-1 text-[#f0e5d1]"
                  >
                    {typesList.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] text-[#a59780]">Tier</span>
                  <select
                    value={draftSpecies.tier}
                    onChange={(e) =>
                      setDraftSpecies({ ...draftSpecies, tier: e.target.value as ContainmentTier })
                    }
                    className="rounded border border-[#b68737]/40 bg-[#0c1117] px-2 py-1 text-[#f0e5d1]"
                  >
                    <option value="Sanctuary">Sanctuary</option>
                    <option value="Research">Research</option>
                    <option value="Supermax">Supermax</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] text-[#a59780]">Diet</span>
                  <select
                    value={draftSpecies.diet}
                    onChange={(e) =>
                      setDraftSpecies({ ...draftSpecies, diet: e.target.value as DietType })
                    }
                    className="rounded border border-[#b68737]/40 bg-[#0c1117] px-2 py-1 text-[#f0e5d1]"
                  >
                    <option value="herbivore">herbivore</option>
                    <option value="carnivore">carnivore</option>
                    <option value="omnivore">omnivore</option>
                    <option value="synthetic">synthetic</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] text-[#a59780]">Morph Profile</span>
                  <select
                    value={draftSpecies.morphProfile}
                    onChange={(e) =>
                      setDraftSpecies({
                        ...draftSpecies,
                        morphProfile: e.target.value as MorphProfile,
                      })
                    }
                    className="rounded border border-[#b68737]/40 bg-[#0c1117] px-2 py-1 text-[#f0e5d1]"
                  >
                    <option value="beast_pastoral">beast_pastoral</option>
                    <option value="armored_draconic">armored_draconic (dorsal spikes)</option>
                    <option value="avian_winged">avian_winged (expanding wings)</option>
                    <option value="aquatic_amphibious">aquatic_amphibious (fins)</option>
                    <option value="arcane_wisp">arcane_wisp (rune aura)</option>
                    <option value="automaton_chassis">automaton_chassis (clockwork)</option>
                    <option value="pegasus_dragon_chimera">pegasus_dragon_chimera</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] text-[#a59780]">Required Stage</span>
                  <select
                    value={draftSpecies.requiredMaturationStage}
                    onChange={(e) =>
                      setDraftSpecies({
                        ...draftSpecies,
                        requiredMaturationStage: e.target.value as MaturationStage,
                      })
                    }
                    className="rounded border border-[#b68737]/40 bg-[#0c1117] px-2 py-1 text-[#f0e5d1]"
                  >
                    <option value="Sapling">Sapling</option>
                    <option value="Young">Young</option>
                    <option value="Mature">Mature</option>
                    <option value="Ancient">Ancient</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] text-[#a59780]">Preferred Habitat</span>
                  <input
                    value={draftSpecies.preferredHabitat}
                    onChange={(e) =>
                      setDraftSpecies({ ...draftSpecies, preferredHabitat: e.target.value })
                    }
                    className="rounded border border-[#b68737]/40 bg-[#0c1117] px-2 py-1 text-[#f0e5d1]"
                  />
                </label>
                <div className="col-span-2 grid grid-cols-4 gap-2">
                  {(
                    [
                      ['attack', 'ATK'],
                      ['defense', 'DEF'],
                      ['speed', 'SPD'],
                      ['guestAppeal', 'Appeal'],
                    ] as const
                  ).map(([field, lbl]) => (
                    <label key={field} className="flex flex-col gap-1">
                      <span className="text-[10px] text-[#a59780]">{lbl}</span>
                      <input
                        type="number"
                        value={draftSpecies[field]}
                        onChange={(e) =>
                          setDraftSpecies({ ...draftSpecies, [field]: Number(e.target.value) })
                        }
                        className="rounded border border-[#b68737]/40 bg-[#0c1117] px-2 py-1 font-mono-gauge text-[#f0e5d1]"
                      />
                    </label>
                  ))}
                </div>
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] text-[#a59780]">Icon Glyph</span>
                  <input
                    value={draftSpecies.icon}
                    onChange={(e) => setDraftSpecies({ ...draftSpecies, icon: e.target.value })}
                    className="rounded border border-[#b68737]/40 bg-[#0c1117] px-2 py-1 text-[#f0e5d1]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] text-[#a59780]">Accent Color</span>
                  <input
                    type="color"
                    value={draftSpecies.accentColor}
                    onChange={(e) =>
                      setDraftSpecies({ ...draftSpecies, accentColor: e.target.value })
                    }
                    className="h-7 w-full rounded border border-[#b68737]/40 bg-[#0c1117]"
                  />
                </label>
                <label className="col-span-2 flex flex-col gap-1">
                  <span className="text-[10px] text-[#a59780]">
                    Custom TilePack Sprite Key (optional)
                  </span>
                  <input
                    value={draftSpecies.spriteKey ?? ''}
                    placeholder={draftSpecies.id}
                    onChange={(e) =>
                      setDraftSpecies({ ...draftSpecies, spriteKey: e.target.value || undefined })
                    }
                    className="rounded border border-[#b68737]/40 bg-[#0c1117] px-2 py-1 font-mono-gauge text-[#f0e5d1]"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleApplySpecies}
                  className="brass-btn col-span-2 flex items-center justify-center gap-1.5 rounded py-2 text-xs"
                >
                  <Save className="h-3.5 w-3.5" /> Apply Live to Running Game
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] text-[#a59780]">Type ID</span>
                  <input
                    value={draftType.id}
                    onChange={(e) => setDraftType({ ...draftType, id: e.target.value })}
                    className="rounded border border-[#b68737]/40 bg-[#0c1117] px-2 py-1 text-[#f0e5d1]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] text-[#a59780]">Type Name</span>
                  <input
                    value={draftType.name}
                    onChange={(e) => setDraftType({ ...draftType, name: e.target.value })}
                    className="rounded border border-[#b68737]/40 bg-[#0c1117] px-2 py-1 text-[#f0e5d1]"
                  />
                </label>
                <div className="col-span-2 rounded border border-[#b68737]/30 bg-[#0d1218] p-2.5">
                  <div className="mb-2 text-[10px] font-bold tracking-wider text-amber-200 uppercase">
                    Aging Visual Morph Flags
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['dorsalSpikes', 'Dorsal Spikes'],
                        ['wingspan', 'Wingspan Growth'],
                        ['fins', 'Fins & Frills'],
                        ['maneCoat', 'Mane / Coat'],
                        ['arcaneAura', 'Arcane Aura'],
                        ['clockworkChassis', 'Clockwork Cogs'],
                      ] as const
                    ).map(([flag, lbl]) => (
                      <label key={flag} className="flex items-center gap-1.5 text-[11px]">
                        <input
                          type="checkbox"
                          checked={draftType.morphFlags[flag]}
                          onChange={(e) =>
                            setDraftType({
                              ...draftType,
                              morphFlags: { ...draftType.morphFlags, [flag]: e.target.checked },
                            })
                          }
                        />
                        {lbl}
                      </label>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleApplyType}
                  className="brass-btn col-span-2 flex items-center justify-center gap-1.5 rounded py-2 text-xs"
                >
                  <Save className="h-3.5 w-3.5" /> Apply Creature Type Live
                </button>
              </div>
            )}
          </div>

          {/* Right Live Procedural Preview */}
          <div className="flex w-64 shrink-0 flex-col gap-2.5 border-l border-[#b68737]/30 bg-[#0f151d] p-3">
            <div className="font-display text-[11px] font-bold tracking-wider text-amber-200 uppercase">
              Live Morph Preview
            </div>
            <canvas
              ref={previewCanvasRef}
              width={220}
              height={180}
              className="w-full rounded-lg border border-[#b68737]/40"
            />
            <div className="flex flex-col gap-2 text-[11px]">
              <label className="flex flex-col gap-1">
                <span className="text-[10px] text-[#a59780]">Preview Life Stage</span>
                <select
                  value={previewStage}
                  onChange={(e) => setPreviewStage(e.target.value as LifeStage)}
                  className="rounded border border-[#b68737]/40 bg-[#0c1117] px-2 py-1 text-[#f0e5d1]"
                >
                  <option value="Juvenile">Juvenile / Prototype</option>
                  <option value="Adolescent">Adolescent / Clockwork</option>
                  <option value="Adult">Adult / Brass-Forged</option>
                  <option value="Elder">Elder / Grand Relic</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] text-[#a59780]">Preview Health State</span>
                <select
                  value={previewHealth}
                  onChange={(e) => setPreviewHealth(e.target.value as HealthTier)}
                  className="rounded border border-[#b68737]/40 bg-[#0c1117] px-2 py-1 text-[#f0e5d1]"
                >
                  <option value="Degraded">Degraded</option>
                  <option value="Normal">Normal</option>
                  <option value="Healthy">Healthy</option>
                  <option value="Thriving">Thriving</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] text-[#a59780]">
                  Dorsal Spikes Level ({previewSpikes})
                </span>
                <input
                  type="range"
                  min={0}
                  max={3}
                  value={previewSpikes}
                  onChange={(e) => setPreviewSpikes(Number(e.target.value))}
                  className="accent-amber-400"
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
