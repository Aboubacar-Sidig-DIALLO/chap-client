import type { ChatSocket } from "@/features/chat/lib/socket"
import { CLOCK_SAMPLES, SERVER_TIMEOUT_MS } from "./config"

interface ClockSample {
  offsetMs: number
  roundTripMs: number
}

/** Une mesure : l'heure du serveur, rapportée au milieu de l'aller-retour. */
function sample(socket: ChatSocket): Promise<ClockSample | null> {
  return new Promise((resolve) => {
    const sentAt = Date.now()
    socket.timeout(SERVER_TIMEOUT_MS).emit("time:sync", (error, serverNow) => {
      const receivedAt = Date.now()
      if (error || typeof serverNow !== "number") return resolve(null)
      resolve({ offsetMs: serverNow - (sentAt + receivedAt) / 2, roundTripMs: receivedAt - sentAt })
    })
  })
}

/**
 * Mesure l'écart entre l'horloge du serveur et celle de l'appareil (comme
 * NTP, en plus simple) : heure serveur ≈ `Date.now() + écart`. Plusieurs
 * mesures, une à la fois ; on garde celle dont l'aller-retour est le plus
 * court, la moins faussée par le réseau. `null` si le serveur ne répond pas.
 */
export async function measureClockOffset(socket: ChatSocket): Promise<number | null> {
  let best: ClockSample | null = null
  for (let index = 0; index < CLOCK_SAMPLES; index++) {
    const next = await sample(socket)
    if (next && (!best || next.roundTripMs < best.roundTripMs)) best = next
  }
  return best ? Math.round(best.offsetMs) : null
}
