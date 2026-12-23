import React from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  HeartPulse,
  HelpCircle,
  Leaf,
  Minus,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Sprout,
  UserMinus,
  Wrench,
} from 'lucide-react'
import {
  classifyEnclosureHabitat,
  ENCLOSURE_UPGRADES_TABLE,
  FLORA_TABLE,
  GENETIC_SPLICES_TABLE,
  getAbilityById,
  getNextAgingStage,
  getSpeciesById,
  HOLIDAY_SKINS_TABLE,
  MAGIC_INFUSIONS_TABLE,
  MATURATION_STAGE_ORDER,
  MAX_ENCLOSURE_FLORA,
  TRAIT_EFFECTS,
  type FloraId,
} from '../data'
import {
  computeCreatureHealth,
  computeCreatureStats,
  computeEnclosureMetrics,
  SOIL_CORE_BOOST_PCT,
  type ParkState,
} from '../sim'
import { SpeciesIcon } from './SpeciesIcon'
import { VacuumTubeBar } from './VacuumTubeBar'

interface InspectorPanelProps {
  state: ParkState
  selectedEnclosureId: string | null
  onSelectEnclosure: (id: string) => void
  onFocusEnclosure: (x: number, y: number) => void
  onAssignCreature: (creatureId: string, enclosureId: string | null) => void
  onApplySoilCore: (enclosureId: string) => void
  onAddFlora: (enclosureId: string, floraId: FloraId) => void
  onRemoveFlora: (enclosureId: string, floraId: FloraId) => void
  onInstallUpgrade: (enclosureId: string, upgradeId: string) => void
  onRepairEnclosure: (enclosureId: string) => void
  onEquipHolidaySkin: (creatureId: string, skinId: string | null) => void
  onOpenHelp: (sectionId: string) => void
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  state,
  selectedEnclosureId,
  onSelectEnclosure,
  onFocusEnclosure,
  onAssignCreature,
  onApplySoilCore,
  onAddFlora,
  onRemoveFlora,
  onInstallUpgrade,
  onRepairEnclosure,
  onEquipHolidaySkin,
  onOpenHelp,
}) => {
  const enclosuresList = Object.values(state.enclosures)
  const enclosure = selectedEnclosureId ? state.enclosures[selectedEnclosureId] ?? null : null

  if (!enclosure) {
    return (
      <div className="flex flex-col gap-3">
        <h2 className="font-display text-xs font-bold tracking-[0.12em] text-amber-200 uppercase">
          Enclosure Inspector
        </h2>
        <div className="iron-inset rounded-lg p-4 text-center text-xs text-[#9c907b]">
          Click any enclosure on the park map or pick one below to inspect habitat, flora, fauna
          health, aging, skins, and upgrades.
        </div>
        <div className="flex flex-col gap-1.5">
          {enclosuresList.map((enc) => (
            <button
              key={enc.id}
              type="button"
              onClick={() => onSelectEnclosure(enc.id)}
              className="iron-btn flex items-center justify-between rounded-md px-3 py-2 text-xs"
            >
              <span className="font-semibold text-[#f0e5d1]">{enc.name}</span>
              <span className="font-mono-gauge text-[11px] text-amber-300">
                {enc.tier} · {Math.round(enc.agePct)}%
              </span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  const creature = enclosure.creatureId ? state.creatures[enclosure.creatureId] ?? null : null
  const species = creature ? getSpeciesById(creature.speciesId) : null
  const cStats = creature ? computeCreatureStats(creature) : null
  const health = creature ? computeCreatureHealth(state, creature) : null
  const nextAgeStage = cStats ? getNextAgingStage(cStats.lifeStage) : null
  const metrics = computeEnclosureMetrics(
    enclosure,
    creature,
    state.lockdownDays > 0,
    state.weather,
  )
  const habitat = classifyEnclosureHabitat(enclosure.flora, metrics.stage)
  const unassignedCreatures = Object.values(state.creatures).filter((c) => c.enclosureId === null)

  const repairCost = enclosure.isBreached ? (enclosure.tier === 'Supermax' ? 280 : 140) : 75
  const integrityTone =
    enclosure.isBreached || enclosure.integrity < 35
      ? 'crimson'
      : enclosure.integrity < 75
        ? 'amber'
        : 'cyan'

  const healthTone =
    !health
      ? 'emerald'
      : health.tier === 'Thriving'
        ? 'emerald'
        : health.tier === 'Healthy'
          ? 'cyan'
          : health.tier === 'Normal'
            ? 'amber'
            : 'crimson'

  return (
    <div className="flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-sm font-bold text-[#f4e5c8]">{enclosure.name}</h2>
          <div className="text-[10px] tracking-wider text-[#a59780] uppercase">
            {enclosure.tier} · Sector ({enclosure.x}, {enclosure.y})
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            id="zoom-enclosure-btn"
            type="button"
            onClick={() => onFocusEnclosure(enclosure.x, enclosure.y)}
            className="iron-btn flex items-center gap-1 rounded px-2 py-1 text-[10px] font-semibold text-cyan-200"
          >
            <Search className="h-3 w-3 text-cyan-400" />
            Zoom
          </button>
          <button
            type="button"
            onClick={() => onOpenHelp('enclosures')}
            title="Enclosure & Fauna Health Guide"
            className="text-[#a59780] hover:text-amber-300"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Housed Specimen + Dynamic Health + Aging + Abilities + Holiday Skin */}
      <div className="iron-inset rounded-lg p-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[10px] font-bold tracking-wider text-amber-200 uppercase">
            Housed Specimen
          </span>
          {creature && (
            <button
              id="evict-creature-btn"
              type="button"
              onClick={() => onAssignCreature(creature.id, null)}
              className="flex items-center gap-1 text-[10px] text-[#cbbda4] hover:text-amber-300"
            >
              <UserMinus className="h-3 w-3" /> Move to Bay
            </button>
          )}
        </div>

        {creature && species && cStats && health ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 bg-[#0d1218]"
                style={{ borderColor: species.accentColor }}
              >
                <SpeciesIcon speciesId={species.id} size="lg" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-bold text-[#f3e8d2]">
                  {creature.nickname}{' '}
                  <span className="font-normal text-[#9e917b]">
                    · {creature.chimera ? creature.chimera.customName : species.name}
                  </span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px]">
                  <span
                    className="rounded px-1.5 py-0.2 font-semibold"
                    style={{
                      backgroundColor: `${TRAIT_EFFECTS[creature.trait].badgeColor}22`,
                      color: TRAIT_EFFECTS[creature.trait].badgeColor,
                    }}
                  >
                    <Sparkles className="mr-0.5 inline h-2.5 w-2.5" />
                    {creature.trait}
                  </span>
                  <span className="rounded bg-white/10 px-1.5 text-[#dfd3bd]">
                    {cStats.stageDisplayLabel} ({Math.floor(creature.ageDays ?? 0)}d)
                  </span>
                  {creature.chimera && (
                    <span className="rounded bg-cyan-500/20 px-1.5 text-cyan-200">
                      🧬 Chimera
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Magic Infusion & Genetic Splice Badges (3.13) */}
            {(creature.magicInfusionId || (creature.geneticSpliceIds?.length ?? 0) > 0) && (
              <div className="flex flex-wrap gap-1 text-[9px]">
                {creature.magicInfusionId && (
                  <span className="rounded border border-cyan-400/40 bg-cyan-950/50 px-1.5 py-0.5 font-semibold text-cyan-200">
                    {MAGIC_INFUSIONS_TABLE.find((m) => m.id === creature.magicInfusionId)?.icon}{' '}
                    {MAGIC_INFUSIONS_TABLE.find((m) => m.id === creature.magicInfusionId)?.name}
                  </span>
                )}
                {(creature.geneticSpliceIds ?? []).map((sid) => {
                  const g = GENETIC_SPLICES_TABLE.find((x) => x.id === sid)
                  if (!g) return null
                  return (
                    <span
                      key={sid}
                      className="rounded border border-emerald-400/40 bg-emerald-950/50 px-1.5 py-0.5 font-semibold text-emerald-200"
                    >
                      {g.icon} {g.name}
                    </span>
                  )
                })}
              </div>
            )}

            {/* Dynamic Fauna Health & Condition Breakdown (3.9) */}
            <div className="rounded border border-[#b68737]/25 bg-black/30 p-2">
              <div className="mb-1 flex items-center justify-between text-[10px]">
                <span className="flex items-center gap-1 font-bold text-[#efe4d0]">
                  <HeartPulse className="h-3 w-3 text-emerald-400" />
                  {species.isAutomaton ? 'Calibration' : 'Fauna Health'}:{' '}
                  <span
                    className={
                      health.tier === 'Thriving'
                        ? 'text-emerald-300'
                        : health.tier === 'Healthy'
                          ? 'text-cyan-300'
                          : health.tier === 'Normal'
                            ? 'text-amber-300'
                            : 'text-red-400'
                    }
                  >
                    {health.tier}
                  </span>
                </span>
                <span className="font-mono-gauge text-[#d6cab2]">{health.score}%</span>
              </div>
              <VacuumTubeBar value={health.score} max={100} tone={healthTone} heightClass="h-2.5" />
              <div className="mt-1.5 grid grid-cols-3 gap-1 text-center font-mono-gauge text-[9px] text-[#a79a82]">
                <div>Env {health.environmentScore}%</div>
                <div>Zoo {health.zooStateScore}%</div>
                <div>Bal {health.balanceScore}%</div>
              </div>
              {health.warnings.length > 0 && (
                <div className="mt-1.5 flex flex-col gap-0.5 text-[10px] text-amber-300/95">
                  {health.warnings.slice(0, 2).map((w) => (
                    <div key={w}>⚠ {w}</div>
                  ))}
                </div>
              )}
            </div>

            {/* Life Stage / Aging Progress Bar (3.14) */}
            {nextAgeStage && (
              <VacuumTubeBar
                value={creature.ageDays ?? 0}
                max={nextAgeStage.minAgeDays}
                tone="amber"
                label={`Age → Next: ${species.isAutomaton ? nextAgeStage.automatonLabel : nextAgeStage.stage}`}
                rightText={`${Math.floor(creature.ageDays ?? 0)}/${nextAgeStage.minAgeDays}d`}
                heightClass="h-2"
                showTicks={false}
              />
            )}

            {/* Unlocked Unique Abilities (3.15) */}
            {creature.unlockedAbilities.length > 0 && (
              <div className="flex flex-wrap gap-1 text-[9px]">
                {creature.unlockedAbilities.map((abId) => {
                  const ab = getAbilityById(abId)
                  if (!ab) return null
                  return (
                    <span
                      key={abId}
                      title={ab.description}
                      className="rounded bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-200"
                    >
                      {ab.icon} {ab.name}
                    </span>
                  )
                })}
              </div>
            )}

            {/* Holiday Skin Equipper (3.12) */}
            {state.unlockedHolidaySkins.length > 0 && (
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="text-emerald-300">🎄 Holiday Skin:</span>
                <select
                  value={creature.holidaySkinId ?? ''}
                  onChange={(e) => onEquipHolidaySkin(creature.id, e.target.value || null)}
                  className="rounded border border-emerald-500/40 bg-[#0c1218] px-1.5 py-0.5 text-[10px] text-emerald-100"
                >
                  <option value="">None</option>
                  {state.unlockedHolidaySkins.map((sid) => {
                    const sk = HOLIDAY_SKINS_TABLE.find((x) => x.id === sid)
                    if (!sk) return null
                    return (
                      <option key={sid} value={sid}>
                        {sk.icon} {sk.name}
                      </option>
                    )
                  })}
                </select>
              </div>
            )}
          </div>
        ) : (
          <div>
            {unassignedCreatures.length === 0 ? (
              <div className="text-[11px] text-[#8d816c]">Holding Bay is empty.</div>
            ) : (
              <div className="flex flex-col gap-1.5">
                {unassignedCreatures.map((cr) => {
                  const sp = getSpeciesById(cr.speciesId)
                  return (
                    <button
                      key={cr.id}
                      type="button"
                      onClick={() => onAssignCreature(cr.id, enclosure.id)}
                      className="iron-btn flex items-center justify-between rounded px-2.5 py-1.5 text-left text-[11px]"
                    >
                      <span className="flex items-center gap-1.5">
                        <SpeciesIcon speciesId={sp.id} size="sm" />
                        <span className="font-semibold text-[#f1e6d2]">{cr.nickname}</span>
                      </span>
                      <span className="font-mono-gauge text-[10px] text-amber-300">
                        Req {sp.requiredMaturationStage}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Dynamic Habitat Classification & Flora Proportions */}
      <div className="iron-inset rounded-lg p-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[#a59880] uppercase">
              <Leaf className="h-3 w-3 text-emerald-400" />
              Dynamic Habitat
            </div>
            <div className="mt-0.5 text-sm font-bold text-[#f5ead4]">{habitat.habitatName}</div>
          </div>
          <span
            className="shrink-0 rounded border px-2 py-0.5 text-[10px] font-bold"
            style={{
              borderColor: `${habitat.rule.accentColor}77`,
              backgroundColor: `${habitat.rule.accentColor}20`,
              color: habitat.rule.accentColor,
            }}
          >
            {habitat.habitatType}
          </span>
        </div>

        <div className="mt-2">
          <div className="mb-1 flex items-center justify-between text-[10px] text-[#a79a82]">
            <span>Flora Proportions</span>
            <span className="font-mono-gauge">
              {habitat.totalPlants}/{MAX_ENCLOSURE_FLORA}
            </span>
          </div>
          {habitat.breakdown.length > 0 && (
            <>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-black/45">
                {habitat.breakdown.map((b) => (
                  <div
                    key={b.category}
                    style={{ width: `${Math.round(b.ratio * 100)}%`, backgroundColor: b.color }}
                  />
                ))}
              </div>
              <div className="mt-1 flex flex-wrap gap-1">
                {habitat.breakdown.map((b) => (
                  <span
                    key={b.category}
                    className="font-mono-gauge rounded bg-black/30 px-1.5 py-0.5 text-[9px] text-[#ded2bc]"
                  >
                    {b.category} {Math.round(b.ratio * 100)}%
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Maturation Gauge */}
      <div className="iron-inset rounded-lg p-2.5">
        <VacuumTubeBar
          value={enclosure.agePct}
          max={100}
          tone={metrics.stage === 'Ancient' ? 'cyan' : 'emerald'}
          label={`Maturation · ${metrics.stage}`}
          rightText={`${Math.round(enclosure.agePct)}%`}
        />
        <div className="mt-1.5 grid grid-cols-4 gap-1 text-center text-[9px]">
          {MATURATION_STAGE_ORDER.map((st) => (
            <div
              key={st}
              className={`rounded py-0.5 font-semibold ${
                metrics.stage === st
                  ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50'
                  : 'bg-black/25 text-[#7f7462]'
              }`}
            >
              {st}
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px]">
          <span className="text-[#a89b84]">
            Growth: <strong className="font-mono-gauge text-emerald-300">{metrics.growthRateMultiplier.toFixed(2)}x</strong>
          </span>
          <button
            id="apply-soil-core-btn"
            type="button"
            disabled={state.soilCores <= 0 || enclosure.agePct >= 100}
            onClick={() => onApplySoilCore(enclosure.id)}
            className="iron-btn flex items-center gap-1 rounded px-2 py-1 text-[10px] font-semibold text-emerald-200"
          >
            <Sprout className="h-3 w-3 text-emerald-400" />
            Soil Core (+{SOIL_CORE_BOOST_PCT}%)
          </button>
        </div>
      </div>

      {/* Plant & Sculpt Flora (shows free harvested Expedition stock!) */}
      <div className="iron-inset rounded-lg p-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <h3 className="font-display text-[11px] font-bold tracking-wider text-amber-200 uppercase">
            Plant &amp; Sculpt Flora
          </h3>
          <span className="text-[10px] text-[#9b8e78]">Free stock used first</span>
        </div>
        <div className="grid grid-cols-1 gap-1">
          {FLORA_TABLE.map((fl) => {
            const count = enclosure.flora?.[fl.id] ?? 0
            const wildStock = state.floraInventory[fl.id] ?? 0
            const canAdd =
              habitat.totalPlants < MAX_ENCLOSURE_FLORA &&
              (wildStock > 0 || state.cash >= fl.costCash)
            return (
              <div
                key={fl.id}
                className="flex items-center justify-between rounded border border-[#b68737]/20 bg-[#0d1218]/90 px-2 py-1 text-[11px]"
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span>{fl.icon}</span>
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-[#efe4d0]">{fl.name}</div>
                    <div className="text-[9px] text-[#8f836e]">
                      {fl.category} ·{' '}
                      {wildStock > 0 ? (
                        <span className="font-bold text-emerald-300">Free ({wildStock} wild)</span>
                      ) : (
                        `$${fl.costCash}`
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={count <= 0}
                    onClick={() => onRemoveFlora(enclosure.id, fl.id)}
                    className="iron-btn flex h-5 w-5 items-center justify-center rounded text-red-300"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="font-mono-gauge w-4 text-center text-[11px] font-bold text-amber-200">
                    {count}
                  </span>
                  <button
                    type="button"
                    disabled={!canAdd}
                    onClick={() => onAddFlora(enclosure.id, fl.id)}
                    className="iron-btn flex h-5 w-5 items-center justify-center rounded text-emerald-300"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Containment Integrity */}
      <div className="iron-inset rounded-lg p-2.5">
        <VacuumTubeBar
          value={enclosure.integrity}
          max={100}
          tone={integrityTone}
          label="Containment Integrity"
          rightText={enclosure.isBreached ? 'BREACHED (0%)' : `${Math.round(enclosure.integrity)}%`}
        />
        <div className="mt-2">
          {enclosure.isBreached ? (
            <div className="flex items-start gap-2 rounded border border-red-500/60 bg-red-950/60 p-2 text-[11px] text-red-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <div>ACTIVE BREACH — Dispatch emergency crew or wait {enclosure.breachDaysRemaining}d.</div>
            </div>
          ) : metrics.isAgitated ? (
            <div className="flex items-start gap-2 rounded border border-red-500/45 bg-red-950/35 p-2 text-[11px] text-red-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <div>
                <div className="font-bold text-red-300">
                  AGITATED (-{metrics.netDrainPerDay.toFixed(1)}%/d)
                </div>
                {metrics.agitationReasons.map((r) => (
                  <div key={r} className="text-[10px]">
                    • {r}
                  </div>
                ))}
              </div>
            </div>
          ) : creature ? (
            <div className="flex items-center justify-between rounded border border-emerald-500/35 bg-emerald-950/30 px-2 py-1 text-[11px] text-emerald-200">
              <span className="flex items-center gap-1 font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Contained
              </span>
              <span className="font-mono-gauge text-[10px]">+{metrics.passiveRepairPerDay}%/d</span>
            </div>
          ) : null}
        </div>
        {(enclosure.isBreached || enclosure.integrity < 100) && (
          <button
            type="button"
            disabled={state.cash < repairCost}
            onClick={() => onRepairEnclosure(enclosure.id)}
            className="brass-btn mt-2 flex w-full items-center justify-center gap-1.5 rounded py-1.5 text-xs"
          >
            <Wrench className="h-3.5 w-3.5" />
            {enclosure.isBreached
              ? `Emergency Re-Contain ($${repairCost})`
              : `Restore Containment ($${repairCost})`}
          </button>
        )}
      </div>

      {/* Upgrades */}
      <div className="flex flex-col gap-1.5">
        <div className="font-display text-[11px] font-bold tracking-wider text-amber-200 uppercase">
          Arcanepunk Upgrades ({enclosure.upgrades.length}/{ENCLOSURE_UPGRADES_TABLE.length})
        </div>
        {ENCLOSURE_UPGRADES_TABLE.map((upg) => {
          const installed = enclosure.upgrades.includes(upg.id)
          const canAfford = state.cash >= upg.costCash && state.researchPoints >= upg.costResearch
          return (
            <div
              key={upg.id}
              className={`rounded-md border p-2 ${
                installed
                  ? 'border-emerald-500/45 bg-emerald-950/25'
                  : 'border-[#b68737]/25 bg-[#121820]/90'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 text-sm leading-none">{upg.icon}</span>
                  <div>
                    <div className="text-xs font-semibold text-[#f1e6d2]">{upg.name}</div>
                    <p className="text-[10px] text-[#9d907a]">{upg.description}</p>
                  </div>
                </div>
                {installed ? (
                  <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                    Active
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onInstallUpgrade(enclosure.id, upg.id)}
                    className="iron-btn font-mono-gauge shrink-0 rounded px-2 py-1 text-[10px] font-semibold text-amber-200"
                  >
                    ${upg.costCash}
                    {upg.costResearch > 0 ? ` · ${upg.costResearch}RP` : ''}
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
