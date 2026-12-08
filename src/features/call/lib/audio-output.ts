/**
 * Sortie du son de l'appel : haut-parleur, ou écouteur (à l'oreille).
 *
 * Quand le navigateur sait choisir la sortie (`setSinkId`) et que l'appareil
 * expose son écouteur, le son y bascule vraiment. Sinon, faute de pouvoir
 * changer de sortie, le mode écouteur baisse le volume sur un téléphone :
 * assez pour l'oreille, sans déranger autour. Sur ordinateur (sans écouteur),
 * le son reste plein : casque ou enceintes, c'est déjà le choix de chacun.
 */

/** Volume du mode écouteur quand l'appareil ne permet pas de choisir la sortie. */
const EARPIECE_VOLUME = 0.3

/** Où sort le son de l'appel : la sortie (`""` : celle par défaut) et son volume plein. */
export interface CallOutput {
  sinkId: string
  volume: number
}

/** Un appareil qu'on tient en main (écran tactile, sans souris) : il se porte à l'oreille. */
function isHandheld() {
  return window.matchMedia("(pointer: coarse) and (hover: none)").matches
}

const EARPIECE_LABEL = /earpiece|receiver|écouteur|ecouteur|combiné|handset/i
const SPEAKER_LABEL = /speaker|haut-parleur|haut parleur/i

/** Ce dont on a besoin d'un `<audio>` ou d'un contexte audio ; `setSinkId` manque sur certains navigateurs (Safari iOS). */
interface SinkableAudio {
  sinkId?: unknown
  setSinkId?: (sinkId: string) => Promise<void>
}

const canChooseOutput = () =>
  typeof HTMLMediaElement !== "undefined" && "setSinkId" in HTMLMediaElement.prototype

/** Sorties audio repérées par leur nom (connus une fois le micro autorisé). */
async function findOutputs() {
  const outputs = { speaker: null as string | null, earpiece: null as string | null }
  if (!canChooseOutput() || !navigator.mediaDevices?.enumerateDevices) return outputs
  try {
    const devices = await navigator.mediaDevices.enumerateDevices()
    for (const device of devices) {
      if (device.kind !== "audiooutput" || !device.deviceId) continue
      if (!outputs.earpiece && EARPIECE_LABEL.test(device.label)) outputs.earpiece = device.deviceId
      else if (!outputs.speaker && SPEAKER_LABEL.test(device.label)) outputs.speaker = device.deviceId
    }
  } catch {
    // Liste inaccessible : la sortie par défaut convient.
  }
  return outputs
}

/** La sortie de l'appel, haut-parleur ou écouteur. Ne rejette jamais. */
export async function resolveCallOutput(isSpeakerOn: boolean): Promise<CallOutput> {
  const { speaker, earpiece } = await findOutputs()
  return {
    sinkId: isSpeakerOn ? (speaker ?? "") : (earpiece ?? ""),
    // Écouteur introuvable : le volume baissé en tient lieu.
    volume: isSpeakerOn || earpiece || !isHandheld() ? 1 : EARPIECE_VOLUME,
  }
}

/**
 * Fait sortir le son sur `sinkId` : un `<audio>`, ou un contexte audio (qui
 * porte alors le son des lecteurs branchés sur lui). Ne rejette jamais : au
 * pire, il garde sa sortie.
 */
export async function applySink(target: HTMLMediaElement | AudioContext, sinkId: string) {
  // Les types du DOM ne connaissent pas encore `setSinkId` partout (contexte audio).
  const audio = target as SinkableAudio
  if (!audio.setSinkId || audio.sinkId === sinkId) return
  try {
    await audio.setSinkId(sinkId)
  } catch {
    // Sortie refusée ou débranchée : on garde l'actuelle.
  }
}

/** Pas du fondu : assez fin pour être inaudible. */
const FADE_STEP_MS = 20

/**
 * Amène le volume de `element` à `target` en douceur (`durationMs`), sans à-coup
 * audible. Renvoie de quoi interrompre le fondu (un nouveau prend le relais).
 * Réglé sur l'horloge, pas sur l'affichage : onglet caché ou écran verrouillé,
 * le fondu aboutit quand même. Sans effet là où le volume est imposé par le
 * système (Safari iOS).
 */
export function fadeVolume(element: HTMLMediaElement, target: number, durationMs: number) {
  const from = element.volume
  const to = Math.min(Math.max(target, 0), 1)
  const start = performance.now()
  let timer: ReturnType<typeof setTimeout> | undefined

  function step() {
    const progress = durationMs > 0 ? Math.min((performance.now() - start) / durationMs, 1) : 1
    // Courbe douce : vite au début, posée à l'arrivée.
    element.volume = from + (to - from) * (1 - (1 - progress) ** 3)
    if (progress < 1) timer = setTimeout(step, FADE_STEP_MS)
  }
  if (from !== to) step()
  return () => clearTimeout(timer)
}
