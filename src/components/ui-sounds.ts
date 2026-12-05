export type UiSound =
  | "fold"
  | "unfold"
  | "drop"
  | "tick"
  | "pop"
  | "success"
  | "error"
  | "ring"
  | "chime"
  | "ending"
  | "pip"
  | "handoff"
  | "done"
  /** Message texte (ou autre non vocal) reçu hors conversation : plink doux. */
  | "message"
  /** Message vocal reçu hors conversation : note plus chaude, distincte du texte. */
  | "voice-note";

/** Durée du carillon (`chime`), pour enchaîner après lui sans le couvrir. */
export const CHIME_DURATION_MS = 620;

/** Durée de la tonalité de passage d'un vocal au suivant (`handoff`). */
export const HANDOFF_DURATION_MS = 380;

let context: AudioContext | null = null;
let noise: AudioBuffer | null = null;
/** Sortie dédiée à la sonnerie : on peut la couper net quand l’appel cesse. */
let ringBus: GainNode | null = null;

function audio() {
  if (typeof window === "undefined") return null;
  if (!context) {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    context = new Ctx();
  }
  if (context.state === "suspended") void context.resume().catch(() => {});
  return context;
}

function noiseBuffer(ctx: AudioContext) {
  if (noise && noise.sampleRate === ctx.sampleRate) return noise;
  noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return noise;
}

/** A burst of filtered noise. */
function burst(ctx: AudioContext, out: AudioNode, at: number, length: number, { type = "bandpass", from = 2000, to = from, q = 0.9, level = 0.5 }: { type?: BiquadFilterType; from?: number; to?: number; q?: number; level?: number }) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), at + length);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + Math.min(0.012, length / 3));
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  src.connect(filter).connect(gain).connect(out);
  src.start(at, Math.random() * 0.3, length + 0.02);
}

/** A tone that glides from one pitch to another. */
function tone(ctx: AudioContext, out: AudioNode, at: number, length: number, { type = "sine", from, to = from, level = 0.4 }: { type?: OscillatorType; from: number; to?: number; level?: number }) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + length);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

/** Plays one sound. `volume` is 0 to 1; the default sits quietly under an interface. */
export function playSound(name: UiSound, volume = 0.5) {
  const ctx = audio();
  if (!ctx) return;
  const out = ctx.createGain();
  out.gain.value = Math.max(0, Math.min(1, volume)) * 0.5;
  out.connect(ctx.destination);
  const t = ctx.currentTime + 0.005;
  switch (name) {
    case "fold":
      burst(ctx, out, t, 0.05, { type: "highpass", from: 2600, q: 0.7, level: 0.45 });
      burst(ctx, out, t + 0.07, 0.07, { type: "bandpass", from: 3200, to: 1800, q: 1.2, level: 0.35 });
      break;
    case "unfold":
      burst(ctx, out, t, 0.16, { type: "bandpass", from: 900, to: 2800, q: 0.8, level: 0.3 });
      break;
    case "drop":
      tone(ctx, out, t, 0.12, { from: 180, to: 70, level: 0.55 });
      burst(ctx, out, t, 0.03, { type: "lowpass", from: 1200, q: 0.5, level: 0.2 });
      break;
    case "tick":
      tone(ctx, out, t, 0.025, { type: "triangle", from: 1900, to: 1500, level: 0.25 });
      break;
    case "pop":
      tone(ctx, out, t, 0.06, { from: 620, to: 980, level: 0.3 });
      break;
    case "success":
      tone(ctx, out, t, 0.11, { from: 660, level: 0.22 });
      tone(ctx, out, t + 0.09, 0.16, { from: 990, level: 0.22 });
      break;
    case "ring": {
      // Deux notes douces, répétées tant que ça sonne ; bus dédié pour couper net.
      if (!ringBus) {
        ringBus = ctx.createGain();
        ringBus.connect(ctx.destination);
      }
      ringBus.gain.setValueAtTime(Math.max(0, Math.min(1, volume)) * 0.5, ctx.currentTime);
      tone(ctx, ringBus, t, 0.22, { from: 784, level: 0.24 });
      tone(ctx, ringBus, t + 0.2, 0.32, { from: 1047, level: 0.2 });
      break;
    }
    case "error":
      tone(ctx, out, t, 0.12, { type: "triangle", from: 330, level: 0.25 });
      tone(ctx, out, t + 0.1, 0.18, { type: "triangle", from: 247, level: 0.25 });
      break;
    case "chime":
      // « Ding-dong » de passage, façon annonce en gare : deux notes qui résonnent
      // (une octave au-dessus les rend claires), sans rien de strident.
      tone(ctx, out, t, 0.45, { from: 880, level: 0.5 });
      tone(ctx, out, t, 0.3, { from: 1760, level: 0.12 });
      tone(ctx, out, t + 0.16, 0.45, { from: 659, level: 0.5 });
      tone(ctx, out, t + 0.16, 0.3, { from: 1318, level: 0.1 });
      break;
    case "ending":
      // « Bientôt la fin » : trois notes de cloche qui descendent (sol, mi, do),
      // comme un rideau qui tombe — clair au-dessus des voix, jamais alarmant.
      [784, 659, 523].forEach((pitch, index) => {
        const at = t + index * 0.17;
        tone(ctx, out, at, 0.42, { from: pitch, level: 0.36 });
        tone(ctx, out, at, 0.22, { from: pitch * 2, level: 0.07 });
      });
      break;
    case "handoff":
      // « Et ensuite… » : deux notes rondes qui montent (mi, la), plus légères que le
      // carillon — on reste dans la même conversation, la voix suivante arrive.
      tone(ctx, out, t, 0.16, { from: 659, level: 0.3 });
      tone(ctx, out, t + 0.11, 0.26, { from: 880, level: 0.3 });
      tone(ctx, out, t + 0.11, 0.18, { from: 1760, level: 0.05 });
      break;
    case "done":
      // « C'est tout » : la réponse à `handoff`. Trois notes qui redescendent et se
      // posent (la, mi, la grave), la dernière plus longue — l'écoute est finie.
      tone(ctx, out, t, 0.18, { from: 880, level: 0.26 });
      tone(ctx, out, t + 0.13, 0.2, { from: 659, level: 0.26 });
      tone(ctx, out, t + 0.26, 0.5, { from: 440, level: 0.3 });
      tone(ctx, out, t + 0.26, 0.3, { from: 880, level: 0.05 });
      break;
    case "pip":
      // Top bref, façon signal horaire : le compte à rebours des dernières secondes.
      tone(ctx, out, t, 0.09, { from: 1000, level: 0.26 });
      break;
    case "message":
      // Message texte : deux plinks aériens qui montent (mi, sol), courts et
      // doux — on sait qu'on a écrit, sans sursauter.
      tone(ctx, out, t, 0.07, { from: 659, level: 0.2 });
      tone(ctx, out, t + 0.08, 0.11, { from: 784, level: 0.18 });
      tone(ctx, out, t + 0.08, 0.08, { from: 1568, level: 0.04 });
      break;
    case "voice-note":
      // Message vocal : deux notes plus chaudes et un peu plus longues (sol, do),
      // qui « respirent » — clairement autre chose qu'un texte, jamais strident.
      tone(ctx, out, t, 0.14, { type: "triangle", from: 392, level: 0.22 });
      tone(ctx, out, t + 0.12, 0.22, { type: "triangle", from: 523, level: 0.2 });
      tone(ctx, out, t + 0.12, 0.14, { from: 1046, level: 0.05 });
      break;
  }
  window.setTimeout(() => out.disconnect(), CHIME_DURATION_MS + 300);
}

/** Coupe immédiatement la sonnerie en cours (raccrochage de l’appelant, refus…). */
export function stopRingSound() {
  if (!ringBus || !context) return;
  const now = context.currentTime;
  ringBus.gain.cancelScheduledValues(now);
  ringBus.gain.setValueAtTime(0.0001, now);
  const bus = ringBus;
  ringBus = null;
  window.setTimeout(() => bus.disconnect(), 50);
}
