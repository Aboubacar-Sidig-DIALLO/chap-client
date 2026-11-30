"use client"

import { useEffect, useRef } from "react"
import { EXPIRY_FINAL_MS } from "../lib/expiry"

const DISSOLVE_KEYFRAMES: Keyframe[] = [
  { opacity: 1, filter: "blur(0)" },
  { opacity: 0.35, filter: "blur(0.6px)" },
]

/**
 * Sa dernière minute, le message se dissout sous les yeux, jusqu'à
 * disparaître à `endsAt`. L'animation est calée sur l'échéance à l'instant où
 * elle est connue (délai négatif : déjà dans sa dernière minute, elle reprend
 * en cours de route) et repart si l'échéance change ; `null` : pas
 * d'échéance (il attend d'être vu), rien ne se dissout.
 */
export function useDissolve<T extends HTMLElement>(endsAt: string | null) {
  const ref = useRef<T>(null)

  useEffect(() => {
    const element = ref.current
    if (!element || !endsAt) return

    const animation = element.animate(DISSOLVE_KEYFRAMES, {
      duration: EXPIRY_FINAL_MS,
      delay: Date.parse(endsAt) - EXPIRY_FINAL_MS - Date.now(),
      easing: "linear",
      fill: "forwards",
    })
    return () => animation.cancel()
  }, [endsAt])

  return ref
}
