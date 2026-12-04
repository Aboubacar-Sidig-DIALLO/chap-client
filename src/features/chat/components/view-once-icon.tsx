"use client"

import { cn } from "@/lib/utils"

/** Le symbole de la vue unique : un « 1 » dans un cercle en pointillés, de la couleur du texte. */
export function ViewOnceIcon({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      className={cn("shrink-0", className)}
    >
      <circle
        cx="12"
        cy="12"
        r="9.25"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeDasharray="3.2 2.6"
        strokeLinecap="round"
      />
      <path
        d="M10.4 9.3 12.6 7.8v8.4"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
