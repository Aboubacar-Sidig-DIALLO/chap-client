"use client"

import { useEffect, useEffectEvent, useState } from "react"
import { APP_NAME } from "./config"

/** Pas d'un « reculer / avancer » sans précision du système (bouton ±10 s). */
const DEFAULT_SEEK_OFFSET_S = 10

/** L'icône de l'application, quand la piste n'a pas d'image à elle. */
const APP_ARTWORK: MediaImage[] = [
  { src: "/apple-icon", sizes: "180x180", type: "image/png" },
  { src: "/icon", sizes: "512x512", type: "image/png" },
]

/** Ce que l'écran verrouillé, la montre ou la voiture affichent. */
export interface MediaTrack {
  /** Ligne principale : « Vocal de Léa · Rando ». */
  title: string
  /** Ligne secondaire : « Vocal 2 sur 7 », ou le nom de l'application. */
  artist?: string
  /** Image carrée (photo de l'auteur) ; l'icône de l'application sinon. */
  artworkUrl?: string
}

/** Où en est la lecture, pour la barre de progression de l'écran verrouillé. */
export interface MediaPosition {
  durationMs: number
  positionMs: number
  rate: number
}

/** Les commandes à distance (écran verrouillé, casque, montre, voiture). */
export interface MediaControls {
  play: () => void
  pause: () => void
  /** Se place à `ms` du début. */
  seekTo: (ms: number) => void
  /** Piste suivante ; `undefined` : pas de suivante, le bouton est désactivé. */
  next?: () => void
  stop: () => void
  /** Position actuelle, lue à la demande ; `null` tant qu'elle est inconnue. */
  getPosition: () => MediaPosition | null
}

interface UseMediaSessionOptions {
  /** La piste en cours ; `null` : rien à afficher, la session est libérée. */
  track: MediaTrack | null
  isPlaying: boolean
  controls: MediaControls
}

/**
 * Un seul lecteur à la fois tient l'écran verrouillé : celui qui libère la
 * session n'efface pas ce qu'un autre vient d'y mettre.
 */
let owner: symbol | null = null

function isSupported() {
  return typeof navigator !== "undefined" && "mediaSession" in navigator
}

/** Pose (ou retire) une commande ; ignorée par un navigateur qui ne la connaît pas. */
function setAction(action: MediaSessionAction, handler: MediaSessionActionHandler | null) {
  try {
    navigator.mediaSession.setActionHandler(action, handler)
  } catch {
    // Commande non prise en charge : le bouton n'apparaît simplement pas.
  }
}

const ACTIONS: MediaSessionAction[] = [
  "play",
  "pause",
  "stop",
  "seekto",
  "seekbackward",
  "seekforward",
  "previoustrack",
  "nexttrack",
]

/** Écrit la barre de progression ; une position incohérente est ignorée. */
function writePosition(position: MediaPosition | null) {
  try {
    if (!position || position.durationMs <= 0) {
      navigator.mediaSession.setPositionState()
      return
    }
    const duration = position.durationMs / 1000
    navigator.mediaSession.setPositionState({
      duration,
      position: Math.min(Math.max(position.positionMs / 1000, 0), duration),
      playbackRate: position.rate,
    })
  } catch {
    // Non pris en charge (ancien navigateur) : pas de barre, les commandes restent.
  }
}

/**
 * Pilotage depuis l'écran verrouillé et les boutons du casque (Media Session) :
 * la piste en cours (« Vocal de Léa · Rando »), sa pochette, sa progression,
 * et ses commandes — lecture, pause, suivant, retour au début, ±10 s.
 *
 * Les boutons d'un casque Bluetooth arrivent par le même chemin : un appui
 * met en pause ou relance, deux passent au suivant, trois reviennent au début.
 */
export function useMediaSession({ track, isPlaying, controls }: UseMediaSessionOptions) {
  const [token] = useState(() => Symbol("media-session"))
  const hasTrack = track !== null
  const hasNext = controls.next !== undefined

  // Toujours les commandes du dernier rendu, sans reposer les gestionnaires.
  const latest = useEffectEvent(() => controls)
  const syncPosition = useEffectEvent(() => {
    if (owner === token) writePosition(controls.getPosition())
  })

  // Les commandes : posées tant qu'une piste est là, retirées ensuite.
  useEffect(() => {
    if (!hasTrack || !isSupported()) return
    owner = token

    function seekBy(deltaMs: number) {
      const position = latest().getPosition()
      if (!position) return
      latest().seekTo(Math.min(Math.max(position.positionMs + deltaMs, 0), position.durationMs))
      syncPosition()
    }

    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", () => latest().play()],
      ["pause", () => latest().pause()],
      ["stop", () => latest().stop()],
      ["seekbackward", (details) => seekBy(-(details.seekOffset ?? DEFAULT_SEEK_OFFSET_S) * 1000)],
      ["seekforward", (details) => seekBy((details.seekOffset ?? DEFAULT_SEEK_OFFSET_S) * 1000)],
      [
        "seekto",
        (details) => {
          if (details.seekTime === undefined) return
          latest().seekTo(details.seekTime * 1000)
          syncPosition()
        },
      ],
      // « Précédent » réécoute le vocal depuis le début, comme sur un lecteur de musique.
      [
        "previoustrack",
        () => {
          latest().seekTo(0)
          syncPosition()
        },
      ],
    ]
    for (const [action, handler] of handlers) setAction(action, handler)

    return () => {
      if (owner !== token) return
      owner = null
      navigator.mediaSession.metadata = null
      navigator.mediaSession.playbackState = "none"
      writePosition(null)
      for (const action of ACTIONS) setAction(action, null)
    }
  }, [hasTrack, token])

  // « Suivant » n'existe que s'il y a une suite : sinon, le bouton est grisé.
  useEffect(() => {
    if (!hasTrack || !isSupported() || owner !== token) return
    setAction("nexttrack", hasNext ? () => latest().next?.() : null)
  }, [hasTrack, hasNext, token])

  // Ce qui s'affiche : titre, sous-titre, pochette.
  const title = track?.title
  const artist = track?.artist ?? APP_NAME
  const artworkUrl = track?.artworkUrl
  useEffect(() => {
    if (title === undefined || !isSupported() || owner !== token) return
    navigator.mediaSession.metadata = new MediaMetadata({
      title,
      artist,
      album: APP_NAME,
      artwork: artworkUrl ? [{ src: artworkUrl }, ...APP_ARTWORK] : APP_ARTWORK,
    })
  }, [title, artist, artworkUrl, token])

  // Lecture ou pause : le bouton de l'écran verrouillé suit, la barre se recale.
  useEffect(() => {
    if (!hasTrack || !isSupported() || owner !== token) return
    navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused"
    syncPosition()
  }, [hasTrack, isPlaying, title, token])

  // L'écran se verrouille (ou l'app passe en arrière-plan) : la barre part de la position exacte,
  // même après un déplacement fait à l'écran entre-temps.
  useEffect(() => {
    if (!hasTrack || !isSupported()) return
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") syncPosition()
    }
    document.addEventListener("visibilitychange", onVisibilityChange)
    return () => document.removeEventListener("visibilitychange", onVisibilityChange)
  }, [hasTrack])
}

/**
 * Le titre d'un vocal sur l'écran verrouillé : « Vocal de Léa · Rando » dans
 * un groupe, « Vocal de Léa » entre amis — « Vocal d'Inès » devant une voyelle.
 */
export function voiceTrackTitle(authorName: string, groupName?: string | null) {
  const name = authorName.trim()
  const from = /^[aeiouyàâäéèêëîïôöûüù]/i.test(name) ? `Vocal d'${name}` : `Vocal de ${name}`
  return groupName ? `${from} · ${groupName}` : from
}
