import React, { useEffect, useRef, useState } from 'react'
import { HelpCircle, Shield, Swords, Trophy, Zap } from 'lucide-react'
import { getSpeciesById } from '../data'
import { computeCreatureStats, type ParkState } from '../sim'
import { SpeciesIcon } from './SpeciesIcon'
import { VacuumTubeBar } from './VacuumTubeBar'

interface ArenaPanelProps {
  state: ParkState
  onMatchComplete: (winnerId: string, loserId: string) => {
    cashReward: number
    rpReward: number
    supermaxStressWarning?: string
  }
  onBuildArenaShortcut: () => void
  onOpenHelp: (sectionId: string) => void
}

interface FloatingHit {
  id: number
  side: 'A' | 'B'
  text: string
  color: string
  life: number
}

export const ArenaPanel: React.FC<ArenaPanelProps> = ({
  state,
  onMatchComplete,
  onBuildArenaShortcut,
  onOpenHelp,
}) => {
  const hasArena = state.tiles.some((t) => t.kind === 'arena')
  const creatures = Object.values(state.creatures)

  const [fighterAId, setFighterAId] = useState('')
  const [fighterBId, setFighterBId] = useState('')
  const [isFighting, setIsFighting] = useState(false)
  const [hpA, setHpA] = useState(100)
  const [hpB, setHpB] = useState(100)
  const [lungeSide, setLungeSide] = useState<'A' | 'B' | null>(null)
  const [hits, setHits] = useState<FloatingHit[]>([])
  const [summary, setSummary] = useState<{
    winnerName: string
    loserName: string
    cashReward: number
    rpReward: number
    warning?: string
  } | null>(null)

  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current)
    }
  }, [])

  const validA = fighterAId && state.creatures[fighterAId] ? fighterAId : ''
  const validB = fighterBId && state.creatures[fighterBId] && fighterBId !== validA ? fighterBId : ''
  const crA = validA ? state.creatures[validA] : null
  const crB = validB ? state.creatures[validB] : null
  const statsA = crA ? computeCreatureStats(crA) : null
  const statsB = crB ? computeCreatureStats(crB) : null

  const startMatch = () => {
    if (!crA || !crB || !statsA || !statsB || isFighting) return
    setIsFighting(true)
    setSummary(null)
    setHpA(100)
    setHpB(100)
    setHits([])

    let curA = 100
    let curB = 100
    let turn: 'A' | 'B' = statsA.speed >= statsB.speed ? 'A' : 'B'
    let hitId = 1

    timerRef.current = window.setInterval(() => {
      const attacker = turn === 'A' ? statsA : statsB
      const defender = turn === 'A' ? statsB : statsA
      const crit = Math.random() < 0.22
      const baseDmg = Math.max(8, Math.round((attacker.attack * 0.65 - defender.defense * 0.26) + (Math.random() * 10)))
      const dmg = crit ? Math.round(baseDmg * 1.45) : baseDmg

      setLungeSide(turn)
      window.setTimeout(() => setLungeSide(null), 220)

      const targetSide = turn === 'A' ? 'B' : 'A'
      if (targetSide === 'B') {
        curB = Math.max(0, curB - dmg)
        setHpB(curB)
      } else {
        curA = Math.max(0, curA - dmg)
        setHpA(curA)
      }

      setHits((prev) => [
        ...prev.slice(-3),
        {
          id: hitId++,
          side: targetSide,
          text: crit ? `CRIT -${dmg}!` : `-${dmg}`,
          color: crit ? '#fde047' : '#fca5a5',
          life: 1,
        },
      ])

      if (curA <= 0 || curB <= 0) {
        if (timerRef.current) window.clearInterval(timerRef.current)
        timerRef.current = null
        setIsFighting(false)
        const winnerId = curA > curB ? crA.id : crB.id
        const loserId = curA > curB ? crB.id : crA.id
        const winnerName = curA > curB ? crA.nickname : crB.nickname
        const loserName = curA > curB ? crB.nickname : crA.nickname
        const res = onMatchComplete(winnerId, loserId)
        setSummary({
          winnerName,
          loserName,
          cashReward: res.cashReward,
          rpReward: res.rpReward,
          warning: res.supermaxStressWarning,
        })
      } else {
        turn = turn === 'A' ? 'B' : 'A'
      }
    }, 520)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display flex items-center gap-1.5 text-xs font-bold tracking-[0.12em] text-amber-200 uppercase">
          <Swords className="h-3.5 w-3.5 text-amber-400" />
          Training Arena
        </h2>
        <div className="flex items-center gap-1.5">
          <span className="font-mono-gauge text-[10px] text-amber-300">
            {state.totalArenaWins} Wins
          </span>
          <button
            type="button"
            onClick={() => onOpenHelp('arena')}
            title="Arena Help"
            className="text-[#a59780] hover:text-amber-300"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {!hasArena && (
        <div className="rounded-lg border border-amber-500/45 bg-amber-950/30 p-2.5 text-[11px] text-amber-100">
          <div className="font-semibold">Training Arena Not Yet Built on Map</div>
          <p className="mt-0.5 text-[10px] text-amber-200/80">
            Build the brass-and-iron Training Arena ($420) on your park grid to host spectator bouts
            visually—or spar right away below in practice mode.
          </p>
          <button
            type="button"
            onClick={onBuildArenaShortcut}
            className="brass-btn mt-2 rounded px-2.5 py-1 text-[10px]"
          >
            Place Training Arena ($420)
          </button>
        </div>
      )}

      {/* Fighter Selectors */}
      <div className="grid grid-cols-1 gap-2">
        <div className="iron-inset rounded-lg p-2">
          <label className="mb-1 block text-[10px] font-bold tracking-wider text-amber-300 uppercase">
            Challenger Alpha
          </label>
          <select
            value={validA}
            disabled={isFighting}
            onChange={(e) => setFighterAId(e.target.value)}
            className="w-full rounded border border-[#b68737]/40 bg-[#0d1218] px-2 py-1.5 text-xs text-[#f0e5d1]"
          >
            <option value="">-- Select creature --</option>
            {creatures.map((cr) => {
              const sp = getSpeciesById(cr.speciesId)
              const st = computeCreatureStats(cr)
              return (
                <option key={cr.id} value={cr.id} disabled={cr.id === validB}>
                  {sp.icon} {cr.nickname} ({st.stageDisplayLabel} · ATK {st.attack} / DEF {st.defense} / SPD {st.speed})
                </option>
              )
            })}
          </select>
        </div>

        <div className="iron-inset rounded-lg p-2">
          <label className="mb-1 block text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
            Challenger Omega
          </label>
          <select
            value={validB}
            disabled={isFighting}
            onChange={(e) => setFighterBId(e.target.value)}
            className="w-full rounded border border-[#b68737]/40 bg-[#0d1218] px-2 py-1.5 text-xs text-[#f0e5d1]"
          >
            <option value="">-- Select opponent --</option>
            {creatures.map((cr) => {
              const sp = getSpeciesById(cr.speciesId)
              const st = computeCreatureStats(cr)
              return (
                <option key={cr.id} value={cr.id} disabled={cr.id === validA}>
                  {sp.icon} {cr.nickname} ({st.stageDisplayLabel} · ATK {st.attack} / DEF {st.defense} / SPD {st.speed})
                </option>
              )
            })}
          </select>
        </div>
      </div>

      {/* Animated Live Sparring Ring */}
      {crA && crB && statsA && statsB && (
        <div className="rounded-lg border border-[#b68737]/50 bg-gradient-to-b from-[#1e1a14] to-[#11151b] p-3">
          <div className="relative flex h-28 items-center justify-between overflow-hidden rounded-md border border-amber-500/30 bg-[radial-gradient(circle_at_center,#463621_0%,#1c1610_85%)] px-6">
            {/* Fighter A */}
            <div
              className={`flex flex-col items-center transition-transform duration-150 ${
                lungeSide === 'A' ? 'translate-x-8 scale-110' : ''
              }`}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-amber-400 bg-[#141a22] shadow-lg">
                <SpeciesIcon speciesId={crA.speciesId} size="lg" />
              </div>
              <span className="mt-1 text-[10px] font-bold text-amber-200">{crA.nickname}</span>
            </div>

            <div className="font-display text-sm font-extrabold tracking-widest text-amber-400/70">
              VS
            </div>

            {/* Fighter B */}
            <div
              className={`flex flex-col items-center transition-transform duration-150 ${
                lungeSide === 'B' ? '-translate-x-8 scale-110' : ''
              }`}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-cyan-400 bg-[#141a22] shadow-lg">
                <SpeciesIcon speciesId={crB.speciesId} size="lg" />
              </div>
              <span className="mt-1 text-[10px] font-bold text-cyan-200">{crB.nickname}</span>
            </div>

            {/* Floating Damage Numbers */}
            {hits.map((h) => (
              <div
                key={h.id}
                className={`font-mono-gauge pointer-events-none absolute top-2 animate-bounce text-xs font-extrabold ${
                  h.side === 'A' ? 'left-8' : 'right-8'
                }`}
                style={{ color: h.color }}
              >
                {h.text}
              </div>
            ))}
          </div>

          {/* HP Bars */}
          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            <VacuumTubeBar
              value={hpA}
              max={100}
              tone={hpA < 35 ? 'crimson' : 'amber'}
              label={crA.nickname}
              rightText={`${hpA}%`}
              heightClass="h-2.5"
            />
            <VacuumTubeBar
              value={hpB}
              max={100}
              tone={hpB < 35 ? 'crimson' : 'cyan'}
              label={crB.nickname}
              rightText={`${hpB}%`}
              heightClass="h-2.5"
            />
          </div>

          {/* Stat Compare */}
          <div className="mt-2 grid grid-cols-2 gap-2 text-[10px] text-[#b9ab92]">
            <div className="flex items-center justify-around rounded bg-black/30 py-1 font-mono-gauge">
              <span>⚔️{statsA.attack}</span>
              <span>
                <Shield className="inline h-2.5 w-2.5" />
                {statsA.defense}
              </span>
              <span>
                <Zap className="inline h-2.5 w-2.5" />
                {statsA.speed}
              </span>
            </div>
            <div className="flex items-center justify-around rounded bg-black/30 py-1 font-mono-gauge">
              <span>⚔️{statsB.attack}</span>
              <span>
                <Shield className="inline h-2.5 w-2.5" />
                {statsB.defense}
              </span>
              <span>
                <Zap className="inline h-2.5 w-2.5" />
                {statsB.speed}
              </span>
            </div>
          </div>

          <button
            id="start-arena-match-btn"
            type="button"
            disabled={isFighting}
            onClick={startMatch}
            className="brass-btn mt-3 flex w-full items-center justify-center gap-1.5 rounded-md py-2 text-xs"
          >
            <Swords className="h-3.5 w-3.5" />
            {isFighting ? 'Bout In Progress...' : 'Start Sparring Match'}
          </button>
        </div>
      )}

      {/* Post-Match Summary */}
      {summary && (
        <div className="rounded-lg border border-emerald-400/50 bg-emerald-950/30 p-3 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-emerald-200">
            <Trophy className="h-4 w-4 text-amber-400" />
            Winner: {summary.winnerName}
          </div>
          <div className="mt-1 text-[11px] text-[#d6cab2]">
            Earned <strong className="text-amber-300">+${summary.cashReward}</strong> purse &amp;{' '}
            <strong className="text-cyan-300">+{summary.rpReward} RP</strong> · Winner +2 ATK/+1 SPD,{' '}
            {summary.loserName} +1 DEF.
          </div>
          {summary.warning && (
            <div className="mt-1.5 rounded bg-red-950/60 px-2 py-1 text-[10px] font-semibold text-red-200">
              ⚠️ {summary.warning}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
