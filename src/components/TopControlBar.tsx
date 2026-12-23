import React, { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Cog,
  Coins,
  FastForward,
  FlaskConical,
  HelpCircle,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  Settings,
  ShieldAlert,
  Sprout,
  Sun,
  TreePine,
  Tv,
} from 'lucide-react'
import { WEATHER_TABLE, type WeatherId } from '../data'
import { getTimeOfDayInfo, type ParkState, type SimulationSpeed } from '../sim'

interface TopControlBarProps {
  state: ParkState
  speed: SimulationSpeed
  onSetSpeed: (speed: SimulationSpeed) => void
  onJumpTenDays: () => void
  onToggleChristmas: () => void
  onChangeWeather: (weather: WeatherId | 'auto') => void
  onOpenManual: () => void
  onOpenBroadcasts: () => void
  onOpenSettings: () => void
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
  onToggleChristmas,
  onChangeWeather,
  onOpenManual,
  onOpenBroadcasts,
  onOpenSettings,
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false)
  const econ = state.lastDailySummary
  const tod = getTimeOfDayInfo(state.dayProgress)

  // Sync fullscreen icon/state whenever browser enters/exits fullscreen (including Esc!)
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {
        // Ignore browser fullscreen refusal
      })
    } else {
      document.exitFullscreen?.().catch(() => {
        // Ignore error
      })
    }
  }

  const threatColor =
    econ.threatLabel === 'LOCKDOWN' || econ.threatLabel === 'CRITICAL'
      ? 'text-red-400 border-red-500/60 bg-red-950/60'
      : econ.threatLabel === 'ELEVATED'
        ? 'text-amber-300 border-amber-500/50 bg-amber-950/50'
        : econ.threatLabel === 'GUARDED'
          ? 'text-cyan-300 border-cyan-500/40 bg-cyan-950/40'
          : 'text-emerald-300 border-emerald-500/40 bg-emerald-950/40'

  return (
    <header className="iron-panel relative z-20 flex flex-wrap items-center justify-between gap-2 border-x-0 border-t-0 px-3 py-1.5">
      {/* Brand + Day/Night Clock + Speed Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md border border-amber-400/60 bg-gradient-to-b from-amber-500/25 to-amber-950/60">
            <span className="text-sm leading-none">⚙️</span>
          </div>
          <div>
            <h1 className="font-display text-xs leading-tight font-bold tracking-[0.09em] text-[#f2dfb7]">
              AETHER MENAGERIE
            </h1>
            <div className="flex items-center gap-1.5 text-[10px] tracking-wider text-[#a6987e]">
              <span>DAY {state.day}</span>
              <span>·</span>
              <span className="flex items-center gap-1 text-amber-200/95">
                {tod.isNight ? (
                  <Moon className="h-2.5 w-2.5 text-cyan-300" />
                ) : (
                  <Sun className="h-2.5 w-2.5 text-amber-300" />
                )}
                {tod.clockLabel} ({tod.phase})
              </span>
            </div>
          </div>
        </div>

        {/* Speed Controls */}
        <div className="iron-inset flex items-center gap-0.5 rounded-md p-0.5">
          {SPEEDS.map((s) => {
            const active = speed === s.value
            return (
              <button
                key={s.value}
                id={`speed-btn-${s.value}`}
                type="button"
                onClick={() => onSetSpeed(s.value)}
                className={`flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'bg-amber-500/90 text-[#181209] shadow-[0_0_8px_rgba(245,158,11,0.45)]'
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
          title="Instantly simulate 10 in-game days"
          className="iron-btn flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-cyan-200"
        >
          <FastForward className="h-3 w-3 text-cyan-400" />
          +10d
        </button>

        {/* Dynamic Weather Selector (3.11) */}
        <select
          id="weather-selector"
          aria-label="Weather control"
          value={state.settings.weatherOverride}
          onChange={(e) => onChangeWeather(e.target.value as WeatherId | 'auto')}
          title="Dynamic Weather (Auto cycles naturally, or pick a storm manually)"
          className="rounded-md border border-[#b68737]/40 bg-[#10161d] px-2 py-1 text-[11px] font-semibold text-cyan-200 focus:border-amber-400 focus:outline-none"
        >
          <option value="auto">
            {WEATHER_TABLE.find((w) => w.id === state.weather)?.icon} Auto ({state.weather.replace('_', ' ')})
          </option>
          {WEATHER_TABLE.map((w) => (
            <option key={w.id} value={w.id}>
              {w.icon} {w.name}
            </option>
          ))}
        </select>
      </div>

      {/* Resource Telemetry + Phase 3 Utility Toggles */}
      <div className="flex flex-wrap items-center gap-1.5">
        {/* Cash */}
        <div className="iron-inset flex items-center gap-1.5 rounded-md px-2 py-1">
          <Coins className="h-3.5 w-3.5 text-amber-400" />
          <div className="leading-tight">
            <div className="font-mono-gauge text-[11px] font-bold text-amber-100">
              ${state.cash.toLocaleString()}
            </div>
            <div
              className={`font-mono-gauge text-[9px] ${
                econ.netCash >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {econ.netCash >= 0 ? `+$${econ.netCash}/d` : `-$${Math.abs(econ.netCash)}/d`}
            </div>
          </div>
        </div>

        {/* Research Points */}
        <div className="iron-inset flex items-center gap-1.5 rounded-md px-2 py-1">
          <FlaskConical className="h-3.5 w-3.5 text-cyan-400" />
          <div className="leading-tight">
            <div className="font-mono-gauge text-[11px] font-bold text-cyan-100">
              {state.researchPoints} RP
            </div>
            <div className="font-mono-gauge text-[9px] text-cyan-400/90">
              +{econ.researchIncome}/d
            </div>
          </div>
        </div>

        {/* Cores & Salvage */}
        <div
          className="iron-inset flex items-center gap-2 rounded-md px-2 py-1 text-[10px]"
          title="Soil Cores (+25% growth) & Clockwork Salvage (for Automaton crafting)"
        >
          <span className="flex items-center gap-0.5 font-mono-gauge font-bold text-emerald-200">
            <Sprout className="h-3.5 w-3.5 text-emerald-400" />
            {state.soilCores}
          </span>
          <span className="flex items-center gap-0.5 font-mono-gauge font-bold text-amber-200">
            <Cog className="h-3.5 w-3.5 text-amber-400" />
            {state.salvage}
          </span>
        </div>

        {/* Threat Level */}
        <div
          className={`flex items-center gap-1 rounded-md border px-2 py-1 ${threatColor}`}
          title={`Threat ${econ.threatLevel}% · Dread ${econ.leakedDreadTotal}`}
        >
          {econ.activeLockdown || econ.activeBreaches > 0 ? (
            <ShieldAlert className="h-3.5 w-3.5 animate-pulse" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5" />
          )}
          <span className="font-mono-gauge text-[10px] font-bold">
            {econ.threatLabel} {econ.threatLevel}%
          </span>
        </div>

        {/* Christmas Decorations Toggle (3.6) */}
        <button
          id="toggle-christmas-btn"
          type="button"
          onClick={onToggleChristmas}
          title={
            state.settings.christmasEnabled
              ? 'Holiday Decorations ON (Santa visits active!)'
              : 'Toggle Christmas / Holiday Decorations & Santa Visits'
          }
          className={`flex items-center gap-1 rounded-md border px-2 py-1.5 text-[11px] font-semibold transition ${
            state.settings.christmasEnabled
              ? 'border-emerald-400 bg-emerald-950/70 text-emerald-200 shadow-[0_0_10px_rgba(34,197,94,0.35)]'
              : 'iron-btn text-[#c8baa1]'
          }`}
        >
          <TreePine className="h-3.5 w-3.5 text-emerald-400" />
          <span className="hidden 2xl:inline">Holiday</span>
        </button>

        {/* Rival Broadcasts Monitor (3.18) */}
        <button
          id="open-broadcasts-btn"
          type="button"
          onClick={onOpenBroadcasts}
          title="Rival Zoo Video Broadcasts & Standings"
          className="iron-btn relative flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium text-cyan-200"
        >
          <Tv className="h-3.5 w-3.5 text-cyan-400" />
          <span className="hidden 2xl:inline">Rivals</span>
          {state.unreadBroadcasts > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 font-mono-gauge text-[9px] font-bold text-white">
              {state.unreadBroadcasts}
            </span>
          )}
        </button>

        {/* In-Game Help / Manual (3.10) */}
        <button
          id="open-manual-btn"
          type="button"
          onClick={onOpenManual}
          title="Open Searchable In-Game Manual & Help"
          className="iron-btn flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium text-[#d8cab1]"
        >
          <HelpCircle className="h-3.5 w-3.5 text-amber-400" />
          <span className="hidden xl:inline">Manual</span>
        </button>

        {/* Settings (Tile Packs, Sarcastic Mode, Dev Editor, UE5 Tables, Reset) */}
        <button
          id="open-settings-btn"
          type="button"
          onClick={onOpenSettings}
          title="Settings, Tile Packs, Sarcastic Mode & Dev Creature Editor"
          className="iron-btn flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium text-[#d8cab1]"
        >
          <Settings className="h-3.5 w-3.5 text-amber-300" />
        </button>

        {/* Fullscreen Toggle (3.1) */}
        <button
          id="fullscreen-toggle-btn"
          type="button"
          onClick={toggleFullscreen}
          title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Enter Fullscreen'}
          className="iron-btn flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium text-amber-200"
        >
          {isFullscreen ? (
            <Minimize2 className="h-3.5 w-3.5" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" />
          )}
        </button>
      </div>
    </header>
  )
}
