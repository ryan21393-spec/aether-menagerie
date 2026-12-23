import React, { useEffect, useRef, useState } from 'react'
import { Award, BookOpen, Radio, Swords, TrendingDown, TrendingUp, Tv, X } from 'lucide-react'
import { getSpeciesById, RIVAL_ZOOS_TABLE } from '../data'
import type { ParkState, RivalBroadcastItem } from '../sim'
import { drawProceduralCreature } from './creatureRenderer'

interface BroadcastModalProps {
  state: ParkState
  onAcceptChallenge: (broadcastId: string) => void
  onStudyFootage: (broadcastId: string) => void
  onClose: () => void
}

export const BroadcastModal: React.FC<BroadcastModalProps> = ({
  state,
  onAcceptChallenge,
  onStudyFootage,
  onClose,
}) => {
  const [tab, setTab] = useState<'feed' | 'standings' | 'log'>('feed')
  const [activeBcId, setActiveBcId] = useState<string>(state.broadcasts[0]?.id ?? '')
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const activeBc: RivalBroadcastItem | undefined =
    state.broadcasts.find((b) => b.id === activeBcId) ?? state.broadcasts[0]
  const activeRival = activeBc
    ? RIVAL_ZOOS_TABLE.find((r) => r.id === activeBc.rivalId) ?? RIVAL_ZOOS_TABLE[0]
    : RIVAL_ZOOS_TABLE[0]

  // Animated vintage CRT mini-Canvas video broadcast player (3.18)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !activeBc) return
    let rafId = 0
    const sp = getSpeciesById(activeBc.speciesId)

    const draw = (ts: number) => {
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const w = canvas.width
      const h = canvas.height
      const t = ts / 1000

      // Scene background based on broadcast type
      const grad = ctx.createLinearGradient(0, 0, 0, h)
      if (activeBc.sceneType === 'storm_breach') {
        grad.addColorStop(0, '#2a134d')
        grad.addColorStop(1, '#100c1f')
      } else if (activeBc.sceneType === 'holiday_gala') {
        grad.addColorStop(0, '#13352b')
        grad.addColorStop(1, '#0b1918')
      } else if (activeBc.sceneType === 'sparring') {
        grad.addColorStop(0, '#3a2717')
        grad.addColorStop(1, '#18110b')
      } else {
        grad.addColorStop(0, '#102e42')
        grad.addColorStop(1, '#0b1722')
      }
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, w, h)

      // Spotlight / plasma arcs
      if (activeBc.sceneType === 'show' || activeBc.sceneType === 'holiday_gala') {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.16)'
        ctx.beginPath()
        ctx.moveTo(w * 0.25, 0)
        ctx.lineTo(w * 0.5 + Math.sin(t * 2.5) * 60, h)
        ctx.lineTo(w * 0.5 + Math.sin(t * 2.5) * 60 + 50, h)
        ctx.closePath()
        ctx.fill()
      } else if (activeBc.sceneType === 'storm_breach') {
        if ((t % 1.8) < 0.25) {
          ctx.strokeStyle = '#22d3ee'
          ctx.lineWidth = 2.5
          ctx.beginPath()
          ctx.moveTo(w * 0.7, 0)
          ctx.lineTo(w * 0.62, h * 0.45)
          ctx.lineTo(w * 0.68, h * 0.75)
          ctx.stroke()
        }
      }

      // Stage floor ellipse
      ctx.fillStyle = 'rgba(0,0,0,0.35)'
      ctx.beginPath()
      ctx.ellipse(w * 0.5, h * 0.74, w * 0.34, h * 0.16, 0, 0, Math.PI * 2)
      ctx.fill()

      // Animated rival creature star (reusing shared procedural + tilepack renderer!)
      const cx = w * 0.5 + Math.sin(t * 2.2) * (activeBc.sceneType === 'sparring' ? 42 : 28)
      const cy = h * 0.64 - Math.abs(Math.sin(t * 4.2)) * 16
      drawProceduralCreature({
        ctx,
        x: cx,
        y: cy,
        z: 1.55,
        timeSec: t,
        phase: 1,
        species: sp,
        lifeStage: 'Adult',
        healthTier: activeBc.sceneType === 'storm_breach' ? 'Normal' : 'Thriving',
        agitated: activeBc.sceneType === 'storm_breach',
        christmasEnabled: activeBc.sceneType === 'holiday_gala' || state.settings.christmasEnabled,
        tilePackId: state.settings.tilePackId,
      })

      // Vintage CRT scanlines & live REC indicator
      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)'
      for (let y = 0; y < h; y += 3) {
        ctx.fillRect(0, y, w, 1)
      }

      // LIVE badge
      ctx.fillStyle = 'rgba(153, 27, 27, 0.9)'
      ctx.beginPath()
      ctx.roundRect(10, 10, 82, 18, 4)
      ctx.fill()
      ctx.fillStyle = (Math.floor(t * 2) % 2 === 0) ? '#fecaca' : '#ef4444'
      ctx.beginPath()
      ctx.arc(20, 19, 3.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.font = '700 10px JetBrains Mono, monospace'
      ctx.fillText(`LIVE ${activeRival.callsign}`, 28, 22)

      // Bottom scrolling news ticker
      ctx.fillStyle = 'rgba(10, 14, 20, 0.86)'
      ctx.fillRect(0, h - 22, w, 22)
      ctx.fillStyle = '#fde68a'
      ctx.font = '600 10px JetBrains Mono, monospace'
      const tickerText = `  ★ ${activeBc.ticker}  ★ ${activeRival.motto}  `
      const offset = (t * 48) % (w + 340)
      ctx.fillText(tickerText, w - offset, h - 8)

      rafId = requestAnimationFrame(draw)
    }

    rafId = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(rafId)
  }, [activeBc, activeRival, state.settings.christmasEnabled, state.settings.tilePackId])

  // Build Rival Standings comparing player vs competitors
  const standings = [
    {
      id: 'player',
      name: 'Aether Menagerie (You)',
      emblem: '⚙️',
      appeal: state.lastDailySummary.guestAppealTotal,
      showRevenue: state.totalShowRevenue,
      arenaWins: state.totalArenaWins,
      trend: 'up' as const,
      isPlayer: true,
    },
    ...RIVAL_ZOOS_TABLE.map((r) => {
      const live = state.rivals[r.id]
      return {
        id: r.id,
        name: r.name,
        emblem: r.emblemIcon,
        appeal: live?.appeal ?? r.baseAppeal,
        showRevenue: live?.showRevenue ?? r.baseShowRevenue,
        arenaWins: live?.arenaWins ?? r.baseArenaWins,
        trend: live?.trend ?? ('steady' as const),
        isPlayer: false,
      }
    }),
  ].sort((a, b) => b.appeal + b.arenaWins * 18 - (a.appeal + a.arenaWins * 18))

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="iron-panel flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#b68737]/40 px-4 py-3">
          <div className="flex items-center gap-2">
            <Tv className="h-4 w-4 text-cyan-400" />
            <h2 className="font-display text-sm font-bold tracking-wider text-amber-200 uppercase">
              Aether-Vision Rival Broadcasts &amp; Standings
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex gap-1">
              {(['feed', 'standings', 'log'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`rounded px-2.5 py-1 text-xs font-semibold capitalize ${
                    tab === t ? 'brass-btn' : 'iron-btn text-[#d3c5ad]'
                  }`}
                >
                  {t === 'feed' ? 'Live Broadcast' : t === 'standings' ? 'Standings' : 'Rival Log'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="iron-btn flex h-7 w-7 items-center justify-center rounded"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'feed' && activeBc && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
              {/* Left: CRT Monitor */}
              <div className="md:col-span-3">
                <div className="overflow-hidden rounded-lg border-2 border-[#b68737] bg-black shadow-2xl">
                  <canvas
                    ref={canvasRef}
                    width={420}
                    height={230}
                    className="block h-[220px] w-full object-cover"
                  />
                </div>
                <div className="iron-inset mt-2.5 rounded-lg p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-200">
                      {activeRival.emblemIcon} {activeBc.headline}
                    </span>
                    <span className="font-mono-gauge text-[10px] text-[#9b8e77]">
                      Day {activeBc.day}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#d3c5ad]">{activeBc.caption}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={activeBc.resolved}
                      onClick={() => onAcceptChallenge(activeBc.id)}
                      className="brass-btn flex items-center gap-1.5 rounded px-3 py-1.5 text-xs"
                    >
                      <Swords className="h-3.5 w-3.5" />
                      {activeBc.resolved
                        ? 'Challenge Completed'
                        : `Accept Challenge (+$${activeBc.challengeRewardCash}, +${activeBc.challengeRewardRp} RP)`}
                    </button>
                    <button
                      type="button"
                      disabled={activeBc.studied}
                      onClick={() => onStudyFootage(activeBc.id)}
                      className="iron-btn flex items-center gap-1.5 rounded px-3 py-1.5 text-xs text-cyan-200"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      {activeBc.studied ? 'Footage Studied' : 'Study Footage (+Bestiary & 10 RP)'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Right: Recent Dispatches */}
              <div className="flex flex-col gap-1.5 md:col-span-2">
                <div className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-amber-200 uppercase">
                  <Radio className="h-3 w-3 text-cyan-400" />
                  Incoming Dispatches ({state.broadcasts.length})
                </div>
                {state.broadcasts.map((bc) => {
                  const rv = RIVAL_ZOOS_TABLE.find((r) => r.id === bc.rivalId)
                  const selected = bc.id === activeBc.id
                  return (
                    <button
                      key={bc.id}
                      type="button"
                      onClick={() => setActiveBcId(bc.id)}
                      className={`rounded-md border p-2 text-left text-[11px] transition ${
                        selected
                          ? 'border-cyan-400 bg-cyan-950/35 text-cyan-100'
                          : 'border-[#b68737]/25 bg-[#10161e] text-[#c7baa3] hover:border-amber-400/60'
                      }`}
                    >
                      <div className="flex items-center justify-between font-semibold">
                        <span className="truncate">
                          {rv?.emblemIcon} {rv?.name}
                        </span>
                        <span className="font-mono-gauge text-[9px] text-[#8f836e]">D{bc.day}</span>
                      </div>
                      <div className="mt-0.5 truncate text-[10px] opacity-85">{bc.headline}</div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {tab === 'standings' && (
            <div className="flex flex-col gap-2">
              {standings.map((row, idx) => (
                <div
                  key={row.id}
                  className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
                    row.isPlayer
                      ? 'border-amber-400/70 bg-amber-500/15'
                      : 'border-[#b68737]/25 bg-[#11171f]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono-gauge flex h-6 w-6 items-center justify-center rounded-full bg-black/40 text-xs font-bold text-amber-300">
                      #{idx + 1}
                    </span>
                    <span className="text-lg">{row.emblem}</span>
                    <div>
                      <div className="font-bold text-[#f4e8d2]">{row.name}</div>
                      <div className="flex items-center gap-1 text-[10px] text-[#9e917b]">
                        {row.trend === 'up' && (
                          <span className="flex items-center text-emerald-400">
                            <TrendingUp className="mr-0.5 h-3 w-3" /> Rising
                          </span>
                        )}
                        {row.trend === 'down' && (
                          <span className="flex items-center text-red-400">
                            <TrendingDown className="mr-0.5 h-3 w-3" /> Falling
                          </span>
                        )}
                        {row.trend === 'steady' && <span>Steady</span>}
                      </div>
                    </div>
                  </div>
                  <div className="font-mono-gauge flex items-center gap-4 text-[11px]">
                    <div className="text-right">
                      <div className="text-[9px] text-[#8d816d]">Appeal</div>
                      <div className="font-bold text-emerald-300">{row.appeal}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[9px] text-[#8d816d]">Show Rev</div>
                      <div className="font-bold text-amber-300">${row.showRevenue}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[9px] text-[#8d816d]">Arena Wins</div>
                      <div className="flex items-center justify-end gap-0.5 font-bold text-cyan-300">
                        <Award className="h-3 w-3" />
                        {row.arenaWins}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'log' && (
            <div className="flex flex-col gap-1.5">
              {state.rivalLogs.map((entry) => {
                const rv = RIVAL_ZOOS_TABLE.find((r) => r.id === entry.rivalId)
                return (
                  <div
                    key={entry.id}
                    className="iron-inset flex items-start gap-2 rounded-md px-3 py-2 text-xs"
                  >
                    <span className="font-mono-gauge shrink-0 text-[10px] text-amber-300">
                      D{entry.day}
                    </span>
                    <span className="text-[#d6cab2]">
                      <strong>
                        {rv?.emblemIcon} {rv?.name}:
                      </strong>{' '}
                      {entry.text}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
