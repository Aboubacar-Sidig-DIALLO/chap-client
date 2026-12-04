/**
 * Les annonces parlées avant les vocaux (« Tom, toujours dans le groupe Rando »),
 * dans la file d'écoute de l'accueil et le mode podcast, avec la synthèse
 * vocale du navigateur. Sans synthèse vocale, ou si elle se tait, l'écoute
 * continue simplement sans annonce.
 *
 * La voix la plus naturelle de l'appareil est choisie (voir `rankVoice`). Les
 * plus réalistes de certains navigateurs (« Natural » de Microsoft Edge,
 * « Google français » de Chrome) sont calculées par leur éditeur : le texte
 * annoncé — un prénom, un nom de groupe — lui est alors transmis par le
 * navigateur. À qualité égale, une voix de l'appareil passe avant.
 */

/** Au-delà, on n'attend plus la fin de la phrase (certains navigateurs ne la signalent jamais). */
const MIN_TIMEOUT_MS = 3000
const TIMEOUT_MS_PER_CHAR = 130
/** Chrome livre ses voix un peu après le chargement : on ne les attend pas plus longtemps. */
const VOICES_TIMEOUT_MS = 1500
/** Un débit posé, celui de quelqu'un qui présente : plus rapide, la voix paraît pressée et mécanique. */
const SPEECH_RATE = 0.98
/**
 * Une respiration entre deux phrases, comme quelqu'un qui parle : sans elle,
 * la synthèse enchaîne tout d'un trait, et c'est ce qui sonne le plus « robot ».
 */
const SENTENCE_BREATH_MS = 180

export function canSpeak() {
  return typeof window !== "undefined" && "speechSynthesis" in window
}

/** Ce qui distingue une voix réaliste d'une voix de synthèse ancienne, d'après son nom. */
const QUALITY_MARKERS: [RegExp, number][] = [
  [/premium/i, 7],
  [/natural|neural/i, 7],
  [/enhanced|amélioré/i, 5],
  [/google/i, 4],
  [/online|network|réseau/i, 2],
  [/compact/i, -3],
  // Les anciennes voix de Windows (« Microsoft Hortense Desktop ») : très mécaniques.
  [/desktop/i, -3],
  [/espeak|e-speak/i, -6],
]

/**
 * La note d'une voix française : sa qualité (« Premium », « Natural »…),
 * l'accent de l'utilisateur (fr-FR, fr-CA, fr-BE…), puis, à égalité, une
 * voix de l'appareil (plus rapide, et rien ne quitte le navigateur).
 */
export function rankVoice(voice: SpeechSynthesisVoice, preferredLang: string) {
  const label = `${voice.name} ${voice.voiceURI}`
  const quality = QUALITY_MARKERS.reduce((score, [marker, points]) => (marker.test(label) ? score + points : score), 0)
  const lang = voice.lang.replace("_", "-").toLowerCase()
  const accent = lang === preferredLang ? 3 : lang === "fr-fr" ? 2 : 0
  return quality + accent + (voice.localService ? 1 : 0)
}

/** L'accent à privilégier : celui de l'appareil s'il est francophone, sinon celui de France. */
function preferredLang() {
  const lang = navigator.language.toLowerCase()
  return lang.startsWith("fr-") ? lang : "fr-fr"
}

let chosenVoice: Promise<SpeechSynthesisVoice | null> | null = null
let isWatchingVoices = false

/** Les voix de l'appareil, attendues un instant si le navigateur ne les a pas encore livrées. */
function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  const synthesis = window.speechSynthesis
  const voices = synthesis.getVoices()
  if (voices.length > 0) return Promise.resolve(voices)

  return new Promise((resolve) => {
    const timeout = setTimeout(() => resolve(synthesis.getVoices()), VOICES_TIMEOUT_MS)
    synthesis.addEventListener(
      "voiceschanged",
      () => {
        clearTimeout(timeout)
        resolve(synthesis.getVoices())
      },
      { once: true }
    )
  })
}

/**
 * La voix française la plus naturelle de l'appareil, choisie une fois (et de
 * nouveau si l'appareil en installe d'autres). `null` : la voix par défaut.
 */
function bestFrenchVoice(): Promise<SpeechSynthesisVoice | null> {
  chosenVoice ??= loadVoices().then((voices) => {
    const lang = preferredLang()
    const french = voices.filter((voice) => voice.lang.toLowerCase().startsWith("fr"))
    return [...french].sort((a, b) => rankVoice(b, lang) - rankVoice(a, lang))[0] ?? null
  })
  return chosenVoice
}

/** Prépare la voix d'avance (à l'affichage de la file) : la première annonce n'attend pas. */
export function prepareVoice() {
  if (!canSpeak()) return
  if (!isWatchingVoices) {
    isWatchingVoices = true
    // Une voix installée (ou retirée) entre-temps : on choisit de nouveau.
    window.speechSynthesis.addEventListener("voiceschanged", () => {
      chosenVoice = null
    })
  }
  void bestFrenchVoice()
}

/** « Bonjour ! Dans le groupe Rando… » → « Bonjour ! », « Dans le groupe Rando… ». */
export function splitSentences(text: string) {
  return text
    .split(/(?<=[.!?…])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
}

/**
 * Prononce `text`, phrase par phrase avec une respiration entre elles ; se
 * résout quand tout est dit, interrompu (`signal`), ou au plus tard après un
 * délai de garde par phrase. Ne rejette jamais.
 */
export async function speak(text: string, signal: AbortSignal): Promise<void> {
  if (!canSpeak() || signal.aborted) return
  const voice = await bestFrenchVoice()

  for (const [index, sentence] of splitSentences(text).entries()) {
    if (signal.aborted) return
    if (index > 0) await wait(SENTENCE_BREATH_MS, signal)
    await sayOnce(sentence, voice, signal)
  }
}

/** Prononce une phrase ; se résout quand elle est dite, interrompue, ou après le délai de garde. */
function sayOnce(text: string, voice: SpeechSynthesisVoice | null, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.resolve()
  const synthesis = window.speechSynthesis

  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.voice = voice
    utterance.lang = voice?.lang ?? "fr-FR"
    utterance.rate = SPEECH_RATE

    const timeout = setTimeout(done, Math.max(MIN_TIMEOUT_MS, text.length * TIMEOUT_MS_PER_CHAR))
    function done() {
      clearTimeout(timeout)
      signal.removeEventListener("abort", interrupt)
      resolve()
    }
    function interrupt() {
      synthesis.cancel()
      done()
    }

    utterance.onend = done
    utterance.onerror = done
    signal.addEventListener("abort", interrupt)
    // Une annonce précédente encore en cours ne doit pas retarder celle-ci.
    synthesis.cancel()
    synthesis.speak(utterance)
  })
}

/**
 * Débloque la synthèse vocale pendant un geste de l'utilisateur (Safari
 * l'exige avant toute première phrase) : une phrase vide, inaudible.
 */
export function primeSpeech() {
  if (canSpeak()) window.speechSynthesis.speak(new SpeechSynthesisUtterance(""))
}

/** Attend `ms`, ou moins si l'écoute est interrompue. */
export function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve()
    const timeout = setTimeout(resolve, ms)
    signal.addEventListener("abort", () => {
      clearTimeout(timeout)
      resolve()
    })
  })
}

const STORAGE_KEY = "chapchap:listen-queue-announce"

/** Annoncer les noms avant chaque vocal ? Oui par défaut ; choix retenu par l'appareil. */
export function readAnnouncePreference(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "off"
  } catch {
    return true
  }
}

export function storeAnnouncePreference(enabled: boolean) {
  try {
    if (enabled) localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, "off")
  } catch {
    // Stockage indisponible : le choix vaut pour la session.
  }
}
