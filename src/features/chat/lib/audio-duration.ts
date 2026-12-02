/**
 * Les webm produits par `MediaRecorder` (Chrome) n'annoncent pas leur durée
 * (`Infinity`), ce qui empêche de s'y déplacer. Se placer « au bout » force le
 * navigateur à la calculer ; on revient ensuite là où l'on était (le début,
 * ou le moment déjà demandé, ex. « écouter à 0:42 » depuis une réponse).
 */
export function ensureKnownDuration(audio: HTMLAudioElement, onKnown: () => void) {
  if (Number.isFinite(audio.duration)) return onKnown()

  const resumeAt = audio.currentTime
  const handleDurationChange = () => {
    if (!Number.isFinite(audio.duration)) return
    audio.removeEventListener("durationchange", handleDurationChange)
    audio.currentTime = resumeAt
    onKnown()
  }
  audio.addEventListener("durationchange", handleDurationChange)
  audio.currentTime = Number.MAX_SAFE_INTEGER
}
