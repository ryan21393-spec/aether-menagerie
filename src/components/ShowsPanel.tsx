import React, { useState } from 'react'
import { AlertTriangle, HelpCircle, Sparkles, Theater, Users } from 'lucide-react'
import { getSpeciesById } from '../data'
import { computeCreatureStats, type ParkState, type ShowOutcome } from '../sim'
import { SpeciesIcon } from './SpeciesIcon'

interface ShowsPanelProps {
  state: ParkState
  onStartShow: (creatureId: string) => ShowOutcome
  onBuildAmphitheaterShortcut: () => void
  onOpenHelp: (sectionId: string) => void
}

export const ShowsPanel: React.FC<ShowsPanelProps> = ({
  state,
  onStartShow,
  onBuildAmphitheaterShortcut,
  onOpenHelp,
}) => {
  const hasAmphitheater = state.tiles.some((t) => t.kind === 'amphitheater')
  const creatures = Object.values(state.creatures)
  const [starId, setStarId] = useState('')
  const [lastOutcome, setLastOutcome] = useState<Omit<ShowOutcome, 'state'> | null>(null)

  const validStarId = starId && state.creatures[starId] ? starId : creatures[0]?.id ?? ''
  const star = validStarId ? state.creatures[validStarId] : null
  const sp = star ? getSpeciesById(star.speciesId) : null
  const stats = star ? computeCreatureStats(star) : null

  const isRisky =
    Boolean(sp && (sp.tier === 'Supermax' || star?.trait === 'Volatile'))
  const cooldown = Math.ceil(state.showCooldownSec)

  const handleLaunch = () => {
    if (!star || cooldown > 0) return
    const res = onStartShow(star.id)
    setLastOutcome({
      attendance: res.attendance,
      cashEarned: res.cashEarned,
      rpEarned: res.rpEarned,
      incidentOccurred: res.incidentOccurred,
      summaryText: res.summaryText,
    })
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display flex items-center gap-1.5 text-xs font-bold tracking-[0.12em] text-amber-200 uppercase">
          <Theater className="h-3.5 w-3.5 text-cyan-400" />
          Show Amphitheater
        </h2>
        <div className="flex items-center gap-1.5">
          <span className="font-mono-gauge text-[10px] text-emerald-300">
            ${state.totalShowRevenue.toLocaleString()} gross
          </span>
          <button
            type="button"
            onClick={() => onOpenHelp('shows')}
            title="Show Amphitheater Help"
            className="text-[#a59780] hover:text-amber-300"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {!hasAmphitheater && (
        <div className="rounded-lg border border-cyan-500/45 bg-cyan-950/30 p-2.5 text-[11px] text-cyan-100">
          <div className="font-semibold">Show Amphitheater Not Yet Placed</div>
          <p className="mt-0.5 text-[10px] text-cyan-200/80">
            Construct the tiered Show Amphitheater ($480) on the park map to watch live leaps,
            spotlights, and cheering crowds right on the island!
          </p>
          <button
            type="button"
            onClick={onBuildAmphitheaterShortcut}
            className="brass-btn mt-2 rounded px-2.5 py-1 text-[10px]"
          >
            Place Show Amphitheater ($480)
          </button>
        </div>
      )}

      {/* Star Picker */}
      <div className="iron-inset rounded-lg p-2.5">
        <label className="mb-1 block text-[10px] font-bold tracking-wider text-amber-300 uppercase">
          Featured Performer
        </label>
        <select
          value={validStarId}
          onChange={(e) => setStarId(e.target.value)}
          className="w-full rounded border border-[#b68737]/40 bg-[#0d1218] px-2 py-1.5 text-xs text-[#f0e5d1]"
        >
          {creatures.map((cr) => {
            const s = getSpeciesById(cr.speciesId)
            const st = computeCreatureStats(cr)
            return (
              <option key={cr.id} value={cr.id}>
                {s.icon} {cr.nickname} ({s.tier} · {st.stageDisplayLabel} · Appeal {st.appeal})
              </option>
            )
          })}
        </select>
      </div>

      {star && sp && stats && (
        <div className="rounded-lg border border-cyan-500/40 bg-gradient-to-b from-[#102638] to-[#0f1620] p-3">
          {/* Mini Performance Stage Preview */}
          <div className="relative flex h-24 flex-col items-center justify-center overflow-hidden rounded border border-cyan-400/30 bg-[radial-gradient(circle_at_center,#0e4f6e_0%,#0a1929_85%)]">
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-full border-2 bg-[#0d1218] shadow-xl ${
                state.activeShowAnim ? 'animate-bounce border-amber-300' : 'border-cyan-400'
              }`}
            >
              <SpeciesIcon speciesId={sp.id} size="lg" />
            </div>
            <div className="mt-1 text-[10px] font-bold text-cyan-100">
              {state.activeShowAnim ? '✨ LIVE PERFORMANCE IN PROGRESS ✨' : `${star.nickname} · ${sp.name}`}
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded bg-black/30 p-1.5 text-center font-mono-gauge text-[10px]">
            <div>
              <div className="text-[#8d816d]">Show Appeal</div>
              <div className="font-bold text-amber-300">{stats.appeal}</div>
            </div>
            <div>
              <div className="text-[#8d816d]">Payout Mult</div>
              <div className="font-bold text-emerald-300">
                {sp.tier === 'Supermax' ? '2.6x' : sp.tier === 'Research' ? '1.55x' : '1.15x'}
              </div>
            </div>
            <div>
              <div className="text-[#8d816d]">Risk Profile</div>
              <div className={`font-bold ${isRisky ? 'text-red-400' : 'text-emerald-300'}`}>
                {sp.tier === 'Supermax' ? 'HIGH' : isRisky ? 'MOD' : 'SAFE'}
              </div>
            </div>
          </div>

          {isRisky && (
            <div className="mt-2 flex items-start gap-1.5 rounded border border-red-500/45 bg-red-950/40 p-2 text-[10px] text-red-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
              <span>
                Volatile / Supermax star offers massive ticket multipliers, but risks crowd panic
                and -26% containment drain!
              </span>
            </div>
          )}

          <button
            id="launch-show-btn"
            type="button"
            disabled={cooldown > 0}
            onClick={handleLaunch}
            className="brass-btn mt-3 flex w-full items-center justify-center gap-1.5 rounded-md py-2 text-xs"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {cooldown > 0 ? `Stage Prep Cooldown (${cooldown}s)` : 'Launch Live Amphitheater Show'}
          </button>
        </div>
      )}

      {lastOutcome && (
        <div
          className={`rounded-lg border p-2.5 text-xs ${
            lastOutcome.incidentOccurred
              ? 'border-red-500/50 bg-red-950/35 text-red-100'
              : 'border-emerald-500/45 bg-emerald-950/30 text-emerald-100'
          }`}
        >
          <div className="flex items-center justify-between font-bold">
            <span className="flex items-center gap-1">
              <Users className="h-3.5 w-3.5" /> {lastOutcome.attendance} Guests Attended
            </span>
            <span className="font-mono-gauge text-amber-300">
              +${lastOutcome.cashEarned} · +{lastOutcome.rpEarned} RP
            </span>
          </div>
          <p className="mt-1 text-[11px] opacity-90">{lastOutcome.summaryText}</p>
        </div>
      )}
    </div>
  )
}
