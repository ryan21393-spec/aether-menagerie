import React, { useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  Coins,
  Database,
  FastForward,
  FlaskConical,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sprout,
} from 'lucide-react'
import type { ParkState, SimulationSpeed } from '../sim'

interface TopControlBarProps {
  state: ParkState
  speed: SimulationSpeed
  onSetSpeed: (speed: SimulationSpeed) => void
  onJumpTenDays: () => void
  onResetPark: () => void
  onOpenUe5Export: () => void
}

const SPEEDS: Array<{ value: SimulationSpeed; label: string }> = [
  { value: 0, label: 'Pause' },
  { value: 1, label: '1x' },
  { value: 5, label: '5x' },
  { value: 20, label: '20x' },
]

export const TopControlBar: React.FC<TopControlBarProps> = ({
  state,
  speed,
  onSetSpeed,
  onJumpTenDays,
  onResetPark,
  onOpenUe5Export,
}) => {
  const [confirmReset, setConfirmReset] = useState(false)
  const econ = state.lastDailySummary

  const threatColor =
    econ.threatLabel === 'LOCKDOWN' || econ.threatLabel === 'CRITICAL'
      ? 'text-red-400 border-red-500/60 bg-red-950/60'
      : econ.threatLabel === 'ELEVATED'
        ? 'text-amber-300 border-amber-500/50 bg-amber-950/50'
        : econ.threatLabel === 'GUARDED'
          ? 'text-cyan-300 border-cyan-500/40 bg-cyan-950/40'
          : 'text-emerald-300 border-emerald-500/40 bg-emerald-950/40'

  return (
    <header className="iron-panel relative z-20 flex flex-wrap items-center justify-between gap-2 border-x-0 border-t-0 px-3.5 py-2">
      {/* Brand + Day Counter */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md border border-amber-400/60 bg-gradient-to-b from-amber-500/25 to-amber-950/60 shadow-[inset_0_1px_0_rgba(255,230,170,0.35)]">
            <span className="text-base leading-none">⚙️</span>
          </div>
          <div>
            <h1 className="font-display text-sm leading-tight font-bold tracking-[0.09em] text-[#f2dfb7]">
              AETHER MENAGERIE
            </h1>
            <div className="flex items-center gap-2 text-[10px] tracking-wider text-[#a6987e] uppercase">
              <span>Day {state.day}</span>
              <span>·</span>
              <span>
                {state.discoveredSpecies.length}/16 Species
              </span>
            </div>
          </div>
        </div>

        {/* Simulation Speed Controls */}
        <div className="iron-inset ml-1 flex items-center gap-0.5 rounded-md p-0.5">
          {SPEEDS.map((s) => {
            const active = speed === s.value
            return (
              <button
                key={s.value}
                id={`speed-btn-${s.value}`}
                type="button"
                onClick={() => onSetSpeed(s.value)}
                className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'bg-amber-500/90 text-[#181209] shadow-[0_0_10px_rgba(245,158,11,0.45)]'
                    : 'text-[#cbbda4] hover:bg-white/5 hover:text-amber-200'
                }`}
              >
                {s.value === 0 ? (
                  <Pause className="h-3 w-3" />
                ) : s.value === 1 ? (
                  <Play className="h-3 w-3" />
                ) : null}
                {s.label}
              </button>
            )
          })}
        </div>

        {/* +10 Days Debug Button */}
        <button
          id="debug-plus-10-days"
          type="button"
          onClick={onJumpTenDays}
          title="Instantly simulate 10 in-game days (debug & maturation testing)"
          className="iron-btn flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-semibold text-cyan-200"
        >
          <FastForward className="h-3.5 w-3.5 text-cyan-400" />
          +10 Days
        </button>
      </div>

      {/* Resource Gauges */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Cash */}
        <div className="iron-inset flex items-center gap-2 rounded-md px-2.5 py-1">
          <Coins className="h-4 w-4 text-amber-400" />
          <div className="leading-tight">
            <div className="font-mono-gauge text-xs font-bold text-amber-100">
              ${state.cash.toLocaleString()}
            </div>
            <div
              className={`font-mono-gauge text-[10px] ${
                econ.netCash >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {econ.netCash >= 0
                ? `+$${econ.netCash}/d`
                : `-$${Math.abs(econ.netCash)}/d`}
            </div>
          </div>
        </div>

        {/* Research Points */}
        <div className="iron-inset flex items-center gap-2 rounded-md px-2.5 py-1">
          <FlaskConical className="h-4 w-4 text-cyan-400" />
          <div className="leading-tight">
            <div className="font-mono-gauge text-xs font-bold text-cyan-100">
              {state.researchPoints} RP
            </div>
            <div className="font-mono-gauge text-[10px] text-cyan-400/90">
              +{econ.researchIncome}/d
            </div>
          </div>
        </div>

        {/* Soil Cores */}
        <div
          className="iron-inset flex items-center gap-1.5 rounded-md px-2.5 py-1"
          title="Soil Cores: Inject in Enclosure Inspector for instant +25% maturation"
        >
          <Sprout className="h-4 w-4 text-emerald-400" />
          <div className="leading-tight">
            <div className="font-mono-gauge text-xs font-bold text-emerald-100">
              {state.soilCores}
            </div>
            <div className="text-[10px] text-[#9f937d]">Cores</div>
          </div>
        </div>

        {/* Threat Level */}
        <div
          className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 ${threatColor}`}
          title={`Threat Level ${econ.threatLevel}/100 · Dread: ${econ.leakedDreadTotal} · Active Breaches: ${econ.activeBreaches}`}
        >
          {econ.activeLockdown || econ.activeBreaches > 0 ? (
            <ShieldAlert className="h-4 w-4 animate-pulse" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5" />
          )}
          <div className="leading-tight">
            <div className="font-mono-gauge text-[11px] font-bold tracking-wider">
              {econ.threatLabel}
            </div>
            <div className="font-mono-gauge text-[10px] opacity-85">
              Threat {econ.threatLevel}%
            </div>
          </div>
        </div>

        {/* Instruction Manual PDF Download */}
        <a
          id="download-manual-pdf"
          href="/Aether_Menagerie_Instruction_Manual.pdf"
          download="Aether_Menagerie_Instruction_Manual.pdf"
          target="_blank"
          rel="noopener noreferrer"
          title="Download Illustrated Warden's Instruction Manual (PDF)"
          className="iron-btn flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium text-[#d8cab1]"
        >
          <BookOpen className="h-3.5 w-3.5 text-amber-400" />
          <span className="hidden xl:inline">Manual</span>
        </a>

        {/* UE5 Data Export */}
        <button
          id="open-ue5-export"
          type="button"
          onClick={onOpenUe5Export}
          title="Preview & export UE 5.8 Data Table JSON files"
          className="iron-btn flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium text-[#d8cab1]"
        >
          <Database className="h-3.5 w-3.5 text-amber-400" />
          <span className="hidden xl:inline">UE5 Tables</span>
        </button>

        {/* Reset Park */}
        {confirmReset ? (
          <div className="flex items-center gap-1 rounded-md border border-red-500/60 bg-red-950/75 px-2 py-1 text-[11px]">
            <span className="text-red-200">Reset?</span>
            <button
              id="confirm-reset-park"
              type="button"
              onClick={() => {
                setConfirmReset(false)
                onResetPark()
              }}
              className="rounded bg-red-600 px-1.5 py-0.5 font-bold text-white hover:bg-red-500"
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="rounded bg-slate-700 px-1.5 py-0.5 text-slate-200 hover:bg-slate-600"
            >
              No
            </button>
          </div>
        ) : (
          <button
            id="reset-park-btn"
            type="button"
            onClick={() => setConfirmReset(true)}
            title="Clear saved state and reset park"
            className="iron-btn flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium text-[#cbbda4] hover:text-red-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Reset Park</span>
          </button>
        )}
      </div>
    </header>
  )
}
