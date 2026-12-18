import React from 'react'

export type VacuumTone = 'amber' | 'cyan' | 'emerald' | 'crimson'

interface VacuumTubeBarProps {
  value: number
  max?: number
  tone: VacuumTone
  label?: string
  rightText?: string
  showTicks?: boolean
  heightClass?: string
}

const FILL_CLASS: Record<VacuumTone, string> = {
  amber: 'vacuum-fill-amber',
  cyan: 'vacuum-fill-cyan',
  emerald: 'vacuum-fill-emerald',
  crimson: 'vacuum-fill-crimson',
}

export const VacuumTubeBar: React.FC<VacuumTubeBarProps> = ({
  value,
  max = 100,
  tone,
  label,
  rightText,
  showTicks = true,
  heightClass = 'h-3.5',
}) => {
  const pct = Math.max(0, Math.min(100, (value / max) * 100))

  return (
    <div className="w-full">
      {(label || rightText) && (
        <div className="mb-1 flex items-center justify-between text-[11px]">
          {label && <span className="font-medium tracking-wide text-[#cbbda4]">{label}</span>}
          {rightText && (
            <span className="font-mono-gauge font-semibold text-[#f3e8d2]">{rightText}</span>
          )}
        </div>
      )}
      <div className={`vacuum-tube ${heightClass}`}>
        <div
          className={`h-full rounded-full transition-[width] duration-200 ${FILL_CLASS[tone]}`}
          style={{ width: `${pct}%` }}
        />
        {showTicks && <div className="vacuum-tube-ticks" />}
      </div>
    </div>
  )
}
