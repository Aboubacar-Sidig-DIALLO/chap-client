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

/** Un appareil qu'on tient en main (écran tactile, sans souris) : il se porte à l'oreille. */
function isHandheld() {
  return window.matchMedia("(pointer: coarse) and (hover: none)").matches
}

const EARPIECE_LABEL = /earpiece|receiver|écouteur|ecouteur|combiné|handset/i
const SPEAKER_LABEL = /speaker|haut-parleur|haut parleur/i

/** Ce dont on a besoin d'un `<audio>` ; `setSinkId` manque sur certains navigateurs (Safari iOS). */
interface SinkableAudio {
  volume: number
  sinkId?: string
  setSinkId?: (sinkId: string) => Promise<void>
}

interface AudioOutputs {
  speaker: string | null
  earpiece: string | null
}

/** Sorties audio repérées par leur nom (connus une fois le micro autorisé). */
async function findOutputs(): Promise<AudioOutputs> {
  const outputs: AudioOutputs = { speaker: null, earpiece: null }
  if (!navigator.mediaDevices?.enumerateDevices) return outputs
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

/**
 * Oriente le son d'un participant vers le haut-parleur ou l'écouteur. Ne
 * rejette jamais : au pire, le son reste sur la sortie par défaut. `signal` :
 * un choix plus récent l'emporte, celui-ci s'abandonne.
 */
export async function routeCallAudio(element: HTMLAudioElement, isSpeakerOn: boolean, signal?: AbortSignal) {
  const audio: SinkableAudio = element
  const { speaker, earpiece } = audio.setSinkId ? await findOutputs() : { speaker: null, earpiece: null }
  if (signal?.aborted) return
  const sinkId = isSpeakerOn ? (speaker ?? "") : (earpiece ?? "")

  if (audio.setSinkId && audio.sinkId !== sinkId) {
    try {
      await audio.setSinkId(sinkId)
    } catch {
      // Sortie refusée ou débranchée : on garde l'actuelle.
    }
  }
  // Écouteur introuvable : le volume baissé en tient lieu.
  audio.volume = isSpeakerOn || earpiece || !isHandheld() ? 1 : EARPIECE_VOLUME
}
