import React from 'react'
import { getSpeciesById } from '../data'

interface SpeciesIconProps {
  speciesId: string
  className?: string
  size?: 'sm' | 'md' | 'lg'
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', { svg: string; emoji: string }> = {
  sm: { svg: 'h-4 w-4', emoji: 'text-sm leading-none' },
  md: { svg: 'h-5 w-5', emoji: 'text-lg leading-none' },
  lg: { svg: 'h-7 w-7', emoji: 'text-2xl leading-none' },
}

/**
 * Renders a custom glowing animated floating flame SVG for the Lantern Wisp
 * across all UI panels, and crisp icons for other species.
 */
export const SpeciesIcon: React.FC<SpeciesIconProps> = ({
  speciesId,
  className = '',
  size = 'md',
}) => {
  const sp = getSpeciesById(speciesId)

  if (speciesId === 'wisp_moth') {
    return (
      <span
        className={`wisp-float inline-flex items-center justify-center ${SIZE_CLASSES[size].svg} ${className}`}
        aria-label={sp.name}
        title={sp.name}
      >
        <svg viewBox="0 0 32 32" className="h-full w-full overflow-visible">
          <defs>
            <radialGradient id="wispAuraGrad" cx="50%" cy="55%" r="50%">
              <stop offset="0%" stopColor="#38f2e6" stopOpacity="0.65" />
              <stop offset="65%" stopColor="#22d3ee" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="wispOuterGrad" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor="#a5f3fc" />
              <stop offset="45%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#0891b2" />
            </linearGradient>
            <linearGradient id="wispInnerGrad" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="55%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
          {/* Soft pulsing aura */}
          <circle cx="16" cy="18" r="14" fill="url(#wispAuraGrad)" className="wisp-pulse" />
          {/* Outer cyan-teal teardrop flame */}
          <path
            d="M16 3 C21 10, 24.5 15.5, 23 21.5 C21.8 26.2, 19.2 28.5, 16 28.5 C12.8 28.5, 10.2 26.2, 9 21.5 C7.5 15.5, 11 10, 16 3 Z"
            fill="url(#wispOuterGrad)"
          />
          {/* Inner glowing amber-gold core */}
          <path
            d="M16 10.5 C18.8 14.5, 20.5 18, 19.6 22 C19 24.6, 17.6 26, 16 26 C14.4 26, 13 24.6, 12.4 22 C11.5 18, 13.2 14.5, 16 10.5 Z"
            fill="url(#wispInnerGrad)"
          />
          {/* Hot incandescent center */}
          <ellipse cx="16" cy="21.5" rx="2.3" ry="3.2" fill="#fffbeb" opacity="0.95" />
          {/* Tiny floating ember sparks */}
          <circle cx="11" cy="7.5" r="1.2" fill="#67e8f9" opacity="0.85" />
          <circle cx="21.5" cy="9.5" r="1" fill="#fde68a" opacity="0.8" />
        </svg>
      </span>
    )
  }

  return (
    <span className={`inline-flex items-center justify-center ${SIZE_CLASSES[size].emoji} ${className}`}>
      {sp.icon}
    </span>
  )
}
