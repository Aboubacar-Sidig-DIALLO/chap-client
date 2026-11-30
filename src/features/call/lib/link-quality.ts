/**
 * La qualité d'une liaison d'appel, mesurée par le navigateur (`getStats`) :
 * ce qu'on entend vraiment de l'autre (le son « rebouché » quand des paquets
 * manquent, les pertes, la gigue) et le temps d'aller-retour. Fonctions et
 * classe pures, sans React ni WebRTC : faciles à tester.
 */

/** Tous les combien la liaison est mesurée. */
export const QUALITY_INTERVAL_MS = 2000

/** Au-delà de ces seuils, la voix hache ou arrive en retard. */
const THRESHOLDS = {
  /** Part du son reconstitué par le navigateur faute de paquets : la voix « hache ». */
  concealment: 0.06,
  /** Part des paquets audio perdus. */
  loss: 0.05,
  /** Gigue (s) : les paquets arrivent par à-coups. */
  jitter: 0.08,
  /** Aller-retour (s) : on se coupe la parole. */
  roundTrip: 0.5,
}

/** Mesures faibles d'affilée avant de le dire, bonnes d'affilée avant de l'oublier : pas de clignotement. */
const WEAK_AFTER = 2
const GOOD_AFTER = 3

/** Compteurs cumulés d'une mesure : la suivante s'en sert pour ne voir que l'écart. */
export interface LinkCounters {
  packetsReceived: number
  packetsLost: number
  totalSamplesReceived: number
  concealedSamples: number
}

/** Ce qu'on a observé sur la dernière période. */
export interface LinkSample {
  counters: LinkCounters
  /** Part de son reconstitué, de 0 à 1 ; `null` sans son reçu sur la période. */
  concealment: number | null
  /** Part de paquets perdus, de 0 à 1 ; `null` sans paquets sur la période. */
  loss: number | null
  /** Secondes ; `null` si inconnues. */
  jitter: number | null
  roundTrip: number | null
}

const ZERO: LinkCounters = { packetsReceived: 0, packetsLost: 0, totalSamplesReceived: 0, concealedSamples: 0 }

function ratio(part: number, total: number) {
  return total > 0 ? Math.min(Math.max(part / total, 0), 1) : null
}

/** Lit un rapport `getStats` : le son reçu, et la paire de candidats en service. */
export function readLinkSample(report: RTCStatsReport, previous: LinkCounters | null): LinkSample {
  let counters = ZERO
  let jitter: number | null = null
  let roundTrip: number | null = null

  report.forEach((stat) => {
    if (stat.type === "inbound-rtp" && stat.kind === "audio") {
      counters = {
        packetsReceived: stat.packetsReceived ?? 0,
        packetsLost: stat.packetsLost ?? 0,
        totalSamplesReceived: stat.totalSamplesReceived ?? 0,
        concealedSamples: stat.concealedSamples ?? 0,
      }
      jitter = stat.jitter ?? null
    }
    if (stat.type === "candidate-pair" && stat.nominated && stat.state === "succeeded") {
      roundTrip = stat.currentRoundTripTime ?? null
    }
  })

  const before = previous ?? ZERO
  const received = counters.packetsReceived - before.packetsReceived
  const lost = counters.packetsLost - before.packetsLost
  return {
    counters,
    concealment: ratio(
      counters.concealedSamples - before.concealedSamples,
      counters.totalSamplesReceived - before.totalSamplesReceived
    ),
    loss: ratio(lost, received + lost),
    jitter,
    roundTrip,
  }
}

/** La liaison est faible sur cette période. */
export function isWeakSample({ concealment, loss, jitter, roundTrip }: LinkSample) {
  return (
    (concealment ?? 0) > THRESHOLDS.concealment ||
    (loss ?? 0) > THRESHOLDS.loss ||
    (jitter ?? 0) > THRESHOLDS.jitter ||
    (roundTrip ?? 0) > THRESHOLDS.roundTrip
  )
}

/**
 * La qualité d'une liaison dans la durée : « faible » après quelques mesures
 * faibles d'affilée, de nouveau « bonne » après quelques mesures bonnes.
 */
export class LinkQuality {
  private counters: LinkCounters | null = null
  private streak = 0
  isWeak = false

  /** Ajoute une mesure ; `true` si l'état (faible ou non) vient de changer. */
  record(report: RTCStatsReport) {
    const sample = readLinkSample(report, this.counters)
    // La première mesure ne sert que de point de départ.
    const isFirst = this.counters === null
    this.counters = sample.counters
    if (isFirst) return false
    return this.observe(isWeakSample(sample))
  }

  /** Ajoute un constat (liaison coupée : faible d'emblée) ; `true` si l'état change. */
  observe(isWeak: boolean) {
    this.streak = isWeak === this.isWeak ? 0 : this.streak + 1
    if (this.streak < (isWeak ? WEAK_AFTER : GOOD_AFTER)) return false
    this.isWeak = isWeak
    this.streak = 0
    return true
  }
}
