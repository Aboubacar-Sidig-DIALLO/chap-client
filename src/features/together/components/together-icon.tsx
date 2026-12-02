import { cn } from "@/lib/utils"

interface TogetherIconProps {
  size?: number
  className?: string
}

/**
 * Écouter ensemble : stack casque + duo (badge).
 * Distinct du casque seul (« Écouter » avant d'envoyer un vocal).
 */
export function TogetherIcon({ size = 18, className }: TogetherIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      className={cn("shrink-0", className)}
    >
      {/* Casque — légèrement décalé pour laisser place au badge */}
      <g transform="translate(-1.1 -1.4) scale(0.9)">
        <path
          d="M6 14a6 6 0 0 1 12 0"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path
          d="M6 14v3.25c0 1.1.9 2 2 2h1"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M18 14v3.25c0 1.1-.9 2-2 2h-1"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Badge duo — coin bas-droit */}
      <circle cx="17.25" cy="17.25" r="5.35" fill="var(--background)" />
      <circle cx="17.25" cy="17.25" r="5.35" stroke="currentColor" strokeWidth="1.35" />
      {/* Têtes */}
      <circle cx="15.55" cy="16.05" r="1.05" fill="currentColor" />
      <circle cx="18.55" cy="16.05" r="1.05" fill="currentColor" />
      {/* Épaules */}
      <path
        d="M13.85 19.35c.35-1.05 1.05-1.55 1.7-1.55h.95c.3 0 .55.1.75.3"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <path
        d="M20.65 19.35c-.35-1.05-1.05-1.55-1.7-1.55h-.95c-.3 0-.55.1-.75.3"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
    </svg>
  )
}
