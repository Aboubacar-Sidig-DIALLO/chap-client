"use client"

import { useEffect, useEffectEvent, useRef, useState } from "react"
import { AlertCircleIcon, LockIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { AnimatePresence, LayoutGroup, motion } from "motion/react"
import { ScrollFade } from "@animate-ui/react/primitives/effects/scroll-fade"
import {
  blur,
  ReducedMotionConfig,
  scale,
  spring,
  transition,
  useTempoTransition,
} from "@animate-ui/react/utils/motion"
import { AnimateIcon } from "@animate-ui/react/icons"
import { ArrowUp02 } from "@/components/animate-ui/icons/hugeicons/arrow-up-02"
import { Attachment01 } from "@/components/animate-ui/icons/hugeicons/attachment-01"
import { Camera } from "@/components/animate-ui/icons/hugeicons/camera"
import { Clock01 } from "@/components/animate-ui/icons/hugeicons/clock-01"
import { Mic } from "@/components/animate-ui/icons/hugeicons/mic"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { useReviewBeforeSend } from "@/features/profile/hooks/use-review-before-send"
import { useSchedule } from "@/features/scheduled/components/schedule-provider"
import { ScheduleStack } from "@/features/scheduled/components/schedule-stack"
import { useSimpleMode } from "@/features/simple-mode/hooks/use-simple-mode"
import { TogetherIcon } from "@/features/together/components/together-icon"
import { useTogether } from "@/features/together/components/together-provider"
import { cn } from "@/lib/utils"
import type { AttachmentDrafts } from "../hooks/use-attachment-drafts"
import { useElementHeight } from "@/hooks/use-element-height"
import { useIsTouchDevice, useMediaQuery } from "../hooks/use-media-query"
import { useMentionAutocomplete, useMentionMembers } from "../hooks/use-mention-autocomplete"
import { useFieldLayout } from "../hooks/use-field-layout"
import { useSayItInstead } from "../hooks/use-say-it-instead"
import { COMPOSER_LAYOUT_IDS } from "../lib/composer-layout"
import { mentionedMembers } from "../lib/mentions"
import { insertAtCursor } from "../lib/text-insert"
import { VIEW_ONCE_MODES, viewOnceKindOfFile, viewOnceModeOf, type ViewOnceMode } from "../lib/view-once"
import type { Attachment, SendOptions } from "../types"
import { AttachmentDraftList } from "./attachment-draft-list"
import { ComposerOptions } from "./composer-options"
import { EmojiPickerButton } from "./emoji-picker-button"
import { useReply } from "./reply-provider"
import { ReplyDraftBar } from "./reply-quote"
import { SayItInsteadNudge, WrittenAsideBar } from "./say-it-instead"
import { ArmedSendOptions, type SendOption } from "./send-options"
import { SelfieDialog } from "./selfie-dialog"
import { MentionSuggestions } from "./mention-suggestions"
import { ViewOnceIcon } from "./view-once-icon"
import { VoiceDock } from "./voice-dock"
import { VoiceDockAttachDesktop, VoiceDockTrailingDesktop } from "./voice-dock-actions-desktop"

/** Cibles tactiles de 40 px sur mobile, plus compactes à la souris. */
const ICON_BUTTON_CLASS = "size-10 sm:size-9"

/**
 * Boutons secondaires : à côté de l'orbe, des pastilles de 44 px (comme le
 * clavier) ; dans le champ de saisie, discrets.
 */
function buttonClass(from: ComposerView) {
  return from === "voice"
    ? "size-11 rounded-full bg-muted text-foreground hover:bg-muted/70 sm:size-10"
    : cn(ICON_BUTTON_CLASS, "rounded-full text-muted-foreground hover:bg-muted hover:text-foreground")
}

/** Le mode affiché : l'orbe vocal ou la saisie au clavier. */
type ComposerView = "voice" | "text"

/** Un message à faire partir (la vue unique sépare le texte des pièces jointes). */
interface OutgoingPart {
  content: string
  files: Attachment[]
  options: SendOptions
}

interface ChatComposerProps {
  /** La conversation (`conversationKey`) : un vocal non envoyé y est gardé quand on la quitte. */
  draftKey: string
  onSend: (content: string, attachments: Attachment[], options?: SendOptions) => void
  /** Complète son dernier vocal (version complète déjà envoyée) ; renvoie l'erreur, ou `null`. */
  onExtendVoice?: (messageId: string, attachment: Attachment) => Promise<string | null>
  onTyping?: () => void
  /** Prévient les autres participants qu'un vocal s'enregistre. */
  onRecordingChange?: (isRecording: boolean) => void
  /** Pièces jointes en cours, gérées par le parent (qui accepte aussi le glisser-déposer). */
  attachments: AttachmentDrafts
  disabled?: boolean
  /**
   * Ce que l'utilisateur ne peut pas envoyer dans ce groupe, avec la raison
   * en clair : l'écrit (texte, fichiers, selfie) ou les vocaux.
   */
  restrictions?: { write: string | null; voice: string | null }
  /**
   * Rien ne passe, mais vous pouvez le défaire (débloquer un ami,
   * déverrouiller votre groupe) : le geste, à la place de la saisie.
   */
  restrictedAction?: { label: string; onClick: () => void }
}

const NO_RESTRICTIONS = { write: null, voice: null }

/**
 * Compositeur « la voix d'abord » : au repos, le dock vocal et son orbe ; le
 * clavier s'ouvre à la demande et rend la main à la voix dès qu'il n'y a plus
 * rien à envoyer.
 *
 * Le passage d'un mode à l'autre est une seule transformation, sans saut : la
 * hauteur suit en douceur, le fond de la barre apparaît en fondu, l'orbe se
 * rétracte en bouton d'envoi et les boutons de pièce jointe glissent à leur
 * nouvelle place.
 *
 * Mode simplifié : la voix (un orbe plus grand) et le clavier, rien d'autre.
 * Pièces jointes, selfie, vue unique, « important » et envoi programmé
 * s'effacent, tout comme les raccourcis clavier en consigne.
 */
export function ChatComposer({
  draftKey,
  onSend,
  onExtendVoice,
  onTyping,
  onRecordingChange,
  attachments,
  disabled,
  restrictions = NO_RESTRICTIONS,
  restrictedAction,
}: ChatComposerProps) {
  const [value, setValue] = useState("")
  /** Incrémenté à chaque envoi (clic ou Entrée) pour faire s'envoler la flèche. */
  const [sentCount, setSentCount] = useState(0)
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false)
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false)
  /** Options d'envoi ouvertes, et depuis quel mode (saisie ou orbe) : on y revient à la fermeture. */
  const [optionsOpenFrom, setOptionsOpenFrom] = useState<ComposerView | null>(null)
  const [isSelfieOpen, setIsSelfieOpen] = useState(false)
  /** Vue unique armée : le prochain vocal, photo, vidéo ou fichier ne s'ouvrira qu'une fois. */
  const [isViewOnce, setIsViewOnce] = useState(false)
  /** Le prochain vocal est marqué important (désarmé une fois parti). */
  const [isImportant, setIsImportant] = useState(false)
  /** Le prochain vocal partira scellé, « à écouter ensemble » (groupes ; désarmé une fois parti). */
  const [isTogether, setIsTogether] = useState(false)
  /** Préférence du profil : en mains libres, toucher l'orbe mène à la réécoute. */
  const alwaysReview = useReviewBeforeSend()
  /** Mode simplifié : l'essentiel seulement (voir plus haut). */
  const isSimple = useSimpleMode()
  // SSR = pas desktop → pastilles classiques à côté de l'orbe (mobile-first).
  const isDesktop = useMediaQuery("(min-width: 768px)")
  // Passé en mode simplifié avec une option armée : son bouton disparaît, l'option aussi.
  if (isSimple && (isViewOnce || isImportant || isTogether)) {
    setIsViewOnce(false)
    setIsImportant(false)
    setIsTogether(false)
  }

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const isTouchDevice = useIsTouchDevice()
  const { draft: replyDraft, cancelReply } = useReply()
  const schedule = useSchedule()
  // Écouter ensemble : seulement dans un groupe (hors groupe, `useTogether()` vaut `null`).
  const canChooseTogether = useTogether() !== null && !isSimple
  // Un envoi programmé ne part pas scellé : choisir l'un renonce à l'autre.
  if (isTogether && schedule.armedAt) setIsTogether(false)
  const [contentRef, contentHeight] = useElementHeight<HTMLDivElement>()
  // En groupe : « @ » propose les membres à mentionner, dans une liste calée sur le champ.
  const mentionMembers = useMentionMembers()
  const [mentionAnchor, setMentionAnchor] = useState<HTMLElement | null>(null)
  const mention = useMentionAutocomplete({
    value,
    onValueChange: (next) => {
      setValue(next)
      onTyping?.()
      // Le nom inséré peut faire passer le texte à la ligne : on remesure une fois affiché.
      requestAnimationFrame(() => {
        if (textareaRef.current) measureField(textareaRef.current)
      })
    },
    fieldRef: textareaRef,
    members: mentionMembers,
  })
  const swap = useTempoTransition(transition.swap)
  const fade = useTempoTransition(transition.fade)
  const resize = useTempoTransition(spring.height)
  const morph = useTempoTransition(spring.morph)

  const canWrite = restrictions.write === null
  const canSendVoice = restrictions.voice === null
  // « Et si vous le disiez ? » : seulement quand la voix peut vraiment prendre le relais
  // (vocaux permis, aucun fichier joint qui retiendrait le mode texte).
  const sayIt = useSayItInstead({
    value,
    isAvailable: canSendVoice && !disabled && attachments.drafts.length === 0,
  })

  // Le champ prend toute la largeur dès que le texte ne tient plus sur une ligne.
  const fieldLayout = useFieldLayout(value)

  const hasContent = value.trim().length > 0 || attachments.attachments.length > 0
  const canSend =
    !disabled &&
    hasContent &&
    !attachments.isUploading &&
    !attachments.hasFailures &&
    !schedule.isScheduling
  const hasBanner =
    replyDraft !== null ||
    isViewOnce ||
    isImportant ||
    isTogether ||
    schedule.armedAt !== null ||
    schedule.messages.length > 0 ||
    schedule.failure !== null ||
    sayIt.aside !== null
  // Le texte prend la place de la voix tant qu'il y a quelque chose en cours d'écriture
  // (le panneau d'emojis et les options prennent le focus hors du champ : ouverts depuis la saisie,
  // ils gardent le mode texte). Une seule des deux permise : elle seule s'affiche.
  const view: ComposerView = !canSendVoice
    ? "text"
    : !canWrite
      ? "voice"
      : isKeyboardOpen ||
          isEmojiPickerOpen ||
          optionsOpenFrom === "text" ||
          value.length > 0 ||
          attachments.drafts.length > 0
        ? "text"
        : "voice"

  /** Insère l'emoji à la place du curseur (ou de la sélection), et place le curseur après. */
  function insertEmoji(emoji: string) {
    const textarea = textareaRef.current
    const inserted = insertAtCursor(value, emoji, textarea)
    if (!inserted) return

    setValue(inserted.value)
    onTyping?.()
    requestAnimationFrame(() => {
      if (!textarea) return
      textarea.setSelectionRange(inserted.caret, inserted.caret)
      measureField(textarea)
    })
  }

  /** Après chaque changement du texte : disposition du champ, et longueur pour « Le dire plutôt ? ». */
  function measureField(field: HTMLTextAreaElement) {
    fieldLayout.measure(field)
    sayIt.measure(field)
  }

  function handleEmojiPickerOpenChange(open: boolean) {
    setIsEmojiPickerOpen(open)
    // À la fermeture, le focus revient au champ : on reste en mode texte.
    if (!open) setIsKeyboardOpen(true)
  }

  /** « Le dire plutôt » : le texte passe de côté, l'orbe prend la place du champ. */
  function sayItInstead() {
    sayIt.putAside(value)
    setValue("")
    setIsKeyboardOpen(false)
  }

  /** Ouvre le clavier ; un texte mis de côté pour le dire revient dans le champ, curseur à la fin. */
  function openKeyboard() {
    const aside = sayIt.takeAside()
    setIsKeyboardOpen(true)
    if (aside === null) return

    setValue(aside)
    requestAnimationFrame(() => {
      const field = textareaRef.current
      if (!field) return
      field.setSelectionRange(aside.length, aside.length)
      measureField(field)
    })
  }

  function handleOptionsOpenChange(from: ComposerView, open: boolean) {
    setOptionsOpenFrom(open ? from : null)
    if (!open && from === "text") setIsKeyboardOpen(true)
  }

  /**
   * La vue unique porte le nom de ce qu'elle limiterait au prochain envoi :
   * l'orbe enverra un vocal (écoute) ; au clavier, les fichiers joints
   * (vue, ouverture), sinon le texte (lecture). Le nom suit en direct.
   */
  const viewOnceMode: ViewOnceMode =
    view === "voice"
      ? "listen"
      : attachments.drafts.length > 0
        ? viewOnceModeOf(attachments.drafts.map((draft) => viewOnceKindOfFile(draft.file)))
        : "read"
  const viewOnceCopy = VIEW_ONCE_MODES[viewOnceMode]

  /**
   * Les options du prochain envoi, présentées par le bouton d'options et, une
   * fois armées, en pastilles au-dessus de la saisie. Vue unique et
   * « important » s'excluent, comme vue unique et « écouter ensemble » ; un
   * vocal à écouter ensemble ne part pas programmé.
   */
  const sendOptions: SendOption[] = isSimple
    ? []
    : [
        {
          id: "view-once",
          label: viewOnceCopy.label,
          description: viewOnceCopy.hint,
          icon: <ViewOnceIcon size={18} />,
          tone: "read",
          pressed: isViewOnce,
          onPressedChange: (pressed) => {
            setIsViewOnce(pressed)
            if (!pressed) return
            setIsImportant(false)
            setIsTogether(false)
          },
        },
        {
          id: "important",
          label: "Important",
          description: "Mis en avant pour tous",
          icon: <HugeiconsIcon icon={AlertCircleIcon} size={18} strokeWidth={2} />,
          tone: "priority",
          pressed: isImportant,
          onPressedChange: (pressed) => {
            setIsImportant(pressed)
            if (pressed) setIsViewOnce(false)
          },
        },
        ...(canChooseTogether
          ? [
              {
                id: "together",
                label: "Écouter ensemble",
                description: "Votre vocal attendra que vous le lanciez pour tous",
                icon: <TogetherIcon size={18} />,
                tone: "voice",
                pressed: isTogether,
                onPressedChange: (pressed: boolean) => {
                  setIsTogether(pressed)
                  if (!pressed) return
                  setIsViewOnce(false)
                  if (schedule.armedAt) schedule.disarm()
                },
              } satisfies SendOption,
            ]
          : []),
      ]

  // Nouvelle réponse préparée : à la souris et au clavier, on l'écrit aussitôt.
  // Au doigt, la voix reste au premier plan : on maintient l'orbe pour répondre.
  const replyKey = replyDraft && `${replyDraft.message.id}:${replyDraft.atMs ?? ""}`
  const [seenReplyKey, setSeenReplyKey] = useState(replyKey)
  if (replyKey !== seenReplyKey) {
    setSeenReplyKey(replyKey)
    if (replyKey && !isTouchDevice && canWrite) setIsKeyboardOpen(true)
  }
  const focusField = useEffectEvent(() => {
    if (!isTouchDevice && canWrite) textareaRef.current?.focus()
  })
  useEffect(() => {
    if (replyKey) focusField()
  }, [replyKey])

  /**
   * Tout envoi passe par ici (texte, fichiers, vocal, selfie). Une réponse
   * en préparation part avec le premier message, puis se referme. Vue unique
   * armée : elle s'applique à tout l'envoi (le texte et les pièces jointes
   * partent alors chacun de leur côté, à vue unique), puis se désarme.
   * Envoi programmé : confié au serveur
   * pour l'heure choisie ; refusé, rien n'est perdu (`false`) et l'on peut
   * réessayer.
   */
  async function send(content: string, files: Attachment[], options: SendOptions = {}) {
    const replyTo = replyDraft
      ? {
          messageId: replyDraft.message.id,
          ...(replyDraft.atMs !== undefined && { atMs: replyDraft.atMs }),
        }
      : undefined
    const appliesViewOnce = isViewOnce && (content !== "" || files.length > 0)
    // « Important » vaut pour un texte ou un vocal, jamais pour une vue unique.
    const appliesImportant =
      isImportant && !appliesViewOnce && (content !== "" || files.some((file) => file.voice))
    const important = appliesImportant ? { important: true } : {}
    // « À écouter ensemble » vaut pour un vocal seul, envoyé tout de suite.
    const appliesTogether = isTogether && !content && files.length === 1 && Boolean(files[0].voice)
    const together = appliesTogether ? { together: true } : {}
    // Les membres dont le « @Nom » figure dans le texte (choisis dans la liste ou tapés en entier).
    const mentions = mentionedMembers(content, mentionMembers)
    const mentioned = mentions.length > 0 ? { mentions } : {}
    // Un message à vue unique est un texte ou des pièces jointes, jamais les deux : ils partent l'un après l'autre.
    const parts: OutgoingPart[] = appliesViewOnce
      ? [
          ...(content ? [{ content, files: [], options: { viewOnce: true, replyTo, ...mentioned } }] : []),
          ...(files.length > 0
            ? [{ content: "", files, options: { ...options, viewOnce: true, ...(!content && { replyTo }) } }]
            : []),
        ]
      : [{ content, files, options: { ...options, replyTo, ...important, ...together, ...mentioned } }]

    if (schedule.armedAt) {
      for (const part of parts) {
        if (!(await schedule.scheduleSend(part.content, part.files, part.options))) return false
      }
      schedule.disarm()
    } else {
      for (const part of parts) onSend(part.content, part.files, part.options)
    }

    if (replyDraft) cancelReply()
    if (appliesViewOnce) setIsViewOnce(false)
    if (appliesImportant) setIsImportant(false)
    if (appliesTogether) setIsTogether(false)
    // Le texte mis de côté a été dit : le pense-bête a fait son office.
    if (files.some((file) => file.voice)) sayIt.dropAside()
    return true
  }

  async function submit() {
    if (!canSend) return

    const content = value.trim()
    if (!(await send(content, attachments.attachments))) return
    setSentCount((count) => count + 1)
    // Ce qui a été écrit pendant la programmation reste dans le champ.
    setValue((current) => (current.trim() === content ? "" : current))
    attachments.clear()
    // On reste en mode texte pour enchaîner ; sur mobile, garder le focus évite
    // que le clavier se ferme puis se rouvre.
    setIsKeyboardOpen(true)
    textareaRef.current?.focus()
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Liste des mentions ouverte : ↑ ↓ Entrée Tab Échap lui reviennent.
    if (mention.handleKeyDown(event)) return
    // Échap abandonne la réponse en préparation (le texte reste).
    if (event.key === "Escape" && replyDraft) {
      event.preventDefault()
      cancelReply()
      return
    }
    // Au clavier physique : Entrée envoie, Maj + Entrée insère un saut de ligne.
    // Sur écran tactile (pas de touche Maj), Entrée insère un saut de ligne et
    // l'envoi se fait par le bouton, comme dans les messageries mobiles.
    // `isComposing` évite d'envoyer pendant une saisie IME (accents, emoji…).
    if (
      !isTouchDevice &&
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault()
      void submit()
    }
  }

  function handlePaste(event: React.ClipboardEvent<HTMLTextAreaElement>) {
    const { files, types } = event.clipboardData
    // Un copier depuis un traitement de texte contient aussi une image du texte :
    // dans ce cas, on garde le comportement normal (coller le texte).
    if (files.length === 0 || types.includes("text/plain")) return

    event.preventDefault()
    attachments.addFiles(files)
  }

  // Ni écrit ni vocal : à la place de la saisie, la raison.
  if (!canWrite && !canSendVoice) return <RestrictedComposer notice={restrictions.write} action={restrictedAction} />

  /**
   * Joindre un fichier ou prendre une photo : toujours en vue, d'un seul geste.
   * Présents dans les deux modes, ils glissent d'une place à l'autre (même
   * `layoutId`). Ils comptent comme de l'écrit ; absents du mode simplifié.
   * Desktop + orbe : capsule Expanding.
   */
  function attachButtons(from: ComposerView) {
    if (!canWrite || isSimple) return null

    if (from === "voice" && isDesktop) {
      return (
        <VoiceDockAttachDesktop
          disabled={disabled}
          canAddMore={attachments.canAddMore}
          morph={morph}
          onAttach={() => fileInputRef.current?.click()}
          onCamera={() => setIsSelfieOpen(true)}
        />
      )
    }

    const className = buttonClass(from)
    return (
      <motion.div layoutId={COMPOSER_LAYOUT_IDS.attachments} transition={morph} className="flex shrink-0 items-center gap-1">
        <AnimateIcon animateOnHover animateOnTap asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={disabled || !attachments.canAddMore}
            aria-label="Joindre des fichiers"
            title="Joindre des fichiers"
            onClick={() => fileInputRef.current?.click()}
            className={className}
          >
            <Attachment01 size={18} />
          </Button>
        </AnimateIcon>
        {/* Au survol (ou au toucher), l'appareil photo se déclenche avec un flash. */}
        <AnimateIcon animateOnHover="flash" animateOnTap="flash" asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={disabled}
            aria-label="Prendre une photo"
            title="Prendre une photo"
            onClick={() => setIsSelfieOpen(true)}
            className={className}
          >
            <Camera size={18} />
          </Button>
        </AnimateIcon>
      </motion.div>
    )
  }

  /**
   * Les options du prochain envoi, ouvertes depuis l'orbe ou depuis la saisie :
   * on y revient à la fermeture. Absentes du mode simplifié.
   * Desktop + orbe : capsule Expanding (Options + Écrire).
   */
  function optionsButton(from: ComposerView, areOptionsLocked = false) {
    if (isSimple) return null

    if (from === "voice" && isDesktop) {
      return (
        <VoiceDockTrailingDesktop
          disabled={disabled}
          areOptionsLocked={areOptionsLocked}
          optionsOpen={optionsOpenFrom === "voice"}
          onOptionsOpenChange={(open) => handleOptionsOpenChange("voice", open)}
          options={sendOptions}
          canWrite={canWrite}
          onOpenKeyboard={openKeyboard}
          morph={morph}
        />
      )
    }

    return (
      <motion.div layoutId={COMPOSER_LAYOUT_IDS.options} transition={morph} className="shrink-0 rounded-full">
        <ComposerOptions
          open={optionsOpenFrom === from}
          onOpenChange={(open) => handleOptionsOpenChange(from, open)}
          finalFocus={from === "text" ? textareaRef : undefined}
          options={sendOptions}
          areOptionsLocked={areOptionsLocked}
          disabled={disabled}
          className={buttonClass(from)}
        />
      </motion.div>
    )
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
      // En mode vocal, la barre se fond dans la page : l'orbe flotte au-dessus
      // (et les raccourcis de la conversation se tiennent hors de sa portée).
      data-orb-floating={view === "voice" && !hasBanner ? "" : undefined}
      // « Le dire plutôt ? » flotte au-dessus de la barre : les raccourcis de la conversation montent d'un cran.
      data-say-it={view === "text" && sayIt.isShown ? "" : undefined}
      // Au-dessus de la scène d'écoute ensemble (messages masqués) : l'orbe reste utilisable.
      className="relative z-30 isolate bg-linear-to-t from-background via-background to-background/0 px-2 pt-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-4 sm:pb-3 md:px-(--reading-gutter) md:pb-4"
    >
      {/* Unique, hors des boutons (présents en double le temps d'une transition). */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        hidden
        tabIndex={-1}
        onChange={(event) => {
          attachments.addFiles(event.target.files ?? [])
          // Permet de sélectionner à nouveau le même fichier.
          event.target.value = ""
        }}
      />
      {canWrite && !isSimple && <SelfieDialog open={isSelfieOpen} onOpenChange={setIsSelfieOpen} onSend={send} />}

      <ReducedMotionConfig>
        {/* En mode texte, la barre devient pleine et bordée : en fondu, sans saut. */}
        <motion.div
          aria-hidden
          initial={false}
          animate={{ opacity: view === "text" ? 1 : 0 }}
          transition={fade}
          className="absolute inset-0 -z-10 border-t bg-background"
        />

        {/* Un message qui s'allonge : la suggestion de le dire flotte au-dessus de la barre,
            hors de la colonne mesurée — ni le champ ni la consigne ne bougent. */}
        <SayItInsteadNudge
          isShown={view === "text" && sayIt.isShown}
          onAccept={sayItInstead}
          onDismiss={sayIt.decline}
        />

        {/* La hauteur suit le mode affiché (et le texte qui s'allonge), en douceur. Le contenu
            est ancré en bas, comme la barre elle-même : pendant que la hauteur rattrape, il
            grandit vers le haut et reste immobile, sans déborder sur la consigne du dessous. */}
        <motion.div
          initial={false}
          animate={{ height: contentHeight ?? "auto" }}
          transition={resize}
          className="flex flex-col justify-end"
        >
          <div ref={contentRef} className="relative">
            {/* Envoi programmé : messages en attente, et heure choisie pour le prochain envoi. */}
            <ScheduleStack />
            {/* Options armées (vue unique, important, ensemble) : visibles, et retirées d'un geste. */}
            <ArmedSendOptions options={sendOptions} />
            {/* La réponse en préparation, au-dessus de la saisie comme de l'orbe :
                on y répond en écrivant ou en parlant. La hauteur suit (ci-dessus). */}
            <AnimatePresence initial={false}>
              {replyDraft && (
                <motion.div
                  key="reply"
                  initial={{ opacity: 0, y: 6, filter: blur.icon }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)", transition: swap }}
                  exit={{ opacity: 0, y: 6, filter: blur.icon, transition: swap }}
                  className="pb-2"
                >
                  <ReplyDraftBar draft={replyDraft} onCancel={cancelReply} />
                </motion.div>
              )}
            </AnimatePresence>
            {/* Le texte mis de côté pour le dire : à relire en parlant, au-dessus de l'orbe. */}
            <AnimatePresence initial={false}>
              {view === "voice" && sayIt.aside !== null && (
                <motion.div
                  key="written-aside"
                  initial={{ opacity: 0, y: 6, filter: blur.icon }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)", transition: swap }}
                  exit={{ opacity: 0, y: 6, filter: blur.icon, transition: swap }}
                  className="pb-2"
                >
                  <WrittenAsideBar
                    text={sayIt.aside}
                    onResume={canWrite ? openKeyboard : undefined}
                    onDiscard={sayIt.dropAside}
                  />
                </motion.div>
              )}
            </AnimatePresence>
            {/* L'orbe déborde au-dessus du dock : de quoi ne pas couvrir les bandeaux. */}
            {view === "voice" && hasBanner && <div aria-hidden className="h-8 simple:h-12" />}
            <LayoutGroup id="composer">
              <AnimatePresence mode="popLayout" initial={false}>
                {view === "voice" ? (
                  <motion.div
                    key="voice"
                    initial={{ opacity: 0, filter: blur.icon }}
                    animate={{ opacity: 1, filter: "blur(0px)", transition: swap }}
                    exit={{ opacity: 0, filter: blur.icon, transition: swap }}
                  >
                    <VoiceDock
                      draftKey={draftKey}
                      onSend={send}
                      // Compléter son dernier vocal (le « + » sur l'orbe) : un geste de plus, réservé au mode standard.
                      onExtend={isSimple ? undefined : onExtendVoice}
                      // Un message écrit entre-temps : le dernier vocal n'est plus « le dernier ».
                      extendWindowKey={sentCount}
                      alwaysReview={alwaysReview}
                      onRecordingChange={onRecordingChange}
                      // Desktop : « Écrire » est dans la capsule Expanding à droite.
                      onOpenKeyboard={
                        canWrite && !(isDesktop && !isSimple) ? openKeyboard : undefined
                      }
                      isSimple={isSimple}
                      leading={attachButtons("voice")}
                      trailing={({ areOptionsLocked }) => optionsButton("voice", areOptionsLocked)}
                      isViewOnce={isViewOnce}
                      isImportant={isImportant}
                      isTogether={isTogether}
                      isScheduled={schedule.armedAt !== null}
                      disabled={disabled}
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key="text"
                    // Le champ se déploie légèrement depuis le bas, là où était l'orbe.
                    initial={{ opacity: 0, y: 8, filter: blur.icon }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)", transition: { ...morph, opacity: swap, filter: swap } }}
                    exit={{ opacity: 0, filter: blur.icon, transition: swap }}
                    ref={setMentionAnchor}
                    className={cn(
                      "flex flex-col rounded-3xl border bg-input/30 transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50",
                      // Message important ou vue unique armés : le champ en prend la couleur.
                      isImportant && "border-priority/50 focus-within:border-priority/70 focus-within:ring-priority/20",
                      isViewOnce && "border-dashed border-read/60 focus-within:border-read/80 focus-within:ring-read/20"
                    )}
                  >
                    <MentionSuggestions mention={mention} anchor={mentionAnchor} />
                    <AttachmentDraftList
                      drafts={attachments.drafts}
                      notice={attachments.notice}
                      onRemove={attachments.removeDraft}
                      onRetry={attachments.retryDraft}
                    />

                    {/* Sur une ligne : joindre et photo, le champ, puis options (emoji) et envoi.
                        Dès que le texte n'y tient plus, il prend toute la largeur et les
                        boutons glissent sur une rangée en dessous : pas de colonnes vides. */}
                    <div
                      className={cn(
                        "grid grid-cols-[auto_minmax(0,1fr)_auto] items-end gap-x-0.5 p-1 sm:gap-x-1 sm:p-1.5",
                        fieldLayout.isExpanded && "gap-y-0.5"
                      )}
                    >
                      <div className={cn("col-start-1", fieldLayout.isExpanded ? "row-start-2" : "row-start-1")}>
                        {attachButtons("text")}
                      </div>

                      {/* Le champ glisse à sa nouvelle place avec les boutons (même ressort) ; seule
                          sa position s'anime, jamais son échelle : le texte n'est pas déformé.
                          Long message : ses bords s'estompent au lieu d'une barre de défilement. */}
                      <motion.div
                        layout="position"
                        transition={morph}
                        className={cn(
                          "row-start-1 min-w-0",
                          fieldLayout.isExpanded ? "col-span-full" : "col-start-2 self-center"
                        )}
                      >
                        <ScrollFade asChild size={16} shrink={0} blur={0}>
                          <Textarea
                            ref={textareaRef}
                            value={value}
                            rows={1}
                            disabled={disabled}
                            autoFocus={isKeyboardOpen}
                            aria-label="Message"
                            placeholder={
                              disabled
                                ? "Connexion perdue…"
                                : isImportant
                                  ? "Message important"
                                  : isViewOnce
                                    ? "Message à lecture unique"
                                    : "Message"
                            }
                            enterKeyHint={isTouchDevice ? "enter" : "send"}
                            autoCapitalize="sentences"
                            onChange={(event) => {
                              setValue(event.target.value)
                              measureField(event.target)
                              mention.handleSelect(event)
                              onTyping?.()
                            }}
                            onSelect={mention.handleSelect}
                            {...mention.fieldProps}
                            // Quitter le champ (ailleurs que dans le compositeur) rend la main à la voix.
                            onBlur={(event) => {
                              mention.handleBlur()
                              if (!event.currentTarget.form?.contains(event.relatedTarget)) {
                                setIsKeyboardOpen(false)
                              }
                            }}
                            onKeyDown={handleKeyDown}
                            onPaste={handlePaste}
                            className="max-h-40 min-h-0 rounded-none border-0 bg-transparent px-2 py-1.5 focus-visible:ring-0 dark:bg-transparent"
                          />
                        </ScrollFade>
                      </motion.div>

                      <motion.div
                        layout="position"
                        transition={morph}
                        className={cn(
                          "col-start-3 flex items-center gap-0.5 sm:gap-1",
                          fieldLayout.isExpanded ? "row-start-2" : "row-start-1"
                        )}
                      >
                        {optionsButton("text")}
                        {/* Au doigt, le clavier du téléphone a déjà ses emojis : place au champ. */}
                        {!isTouchDevice && (
                          <EmojiPickerButton
                            open={isEmojiPickerOpen}
                            onOpenChange={handleEmojiPickerOpenChange}
                            onSelect={insertEmoji}
                            finalFocus={textareaRef}
                            disabled={disabled}
                            className={ICON_BUTTON_CLASS}
                          />
                        )}
                        <SendButton
                          hasContent={hasContent}
                          canSend={canSend}
                          disabled={disabled}
                          isUploading={attachments.isUploading || schedule.isScheduling}
                          isScheduled={schedule.armedAt !== null}
                          canSendVoice={canSendVoice}
                          sentCount={sentCount}
                          onBackToVoice={() => setIsKeyboardOpen(false)}
                        />
                      </motion.div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </LayoutGroup>
          </div>
        </motion.div>
      </ReducedMotionConfig>

      <ComposerHint
        view={view}
        showShortcuts={!isSimple}
        canMention={mentionMembers.length > 0}
        hasFailures={attachments.hasFailures}
        notice={restrictions.write ?? restrictions.voice}
      />
    </form>
  )
}

interface SendButtonProps {
  hasContent: boolean
  canSend: boolean
  disabled?: boolean
  isUploading: boolean
  /** Envoi programmé : une horloge à la place de la flèche. */
  isScheduled: boolean
  /** Sans droit aux vocaux, le bouton reste une flèche d'envoi. */
  canSendVoice: boolean
  sentCount: number
  /** Champ vide : le bouton ramène au dock vocal. */
  onBackToVoice: () => void
}

function SendButton({
  hasContent,
  canSend,
  disabled,
  isUploading,
  isScheduled,
  canSendVoice,
  sentCount,
  onBackToVoice,
}: SendButtonProps) {
  const showMic = canSendVoice && !hasContent && !isUploading
  const morph = useTempoTransition(spring.morph)

  // Même `layoutId` que l'orbe du dock vocal : l'un devient l'autre.
  return (
    <motion.div layoutId={COMPOSER_LAYOUT_IDS.primary} transition={morph} className="shrink-0 rounded-full">
      <Button
        type={showMic ? "button" : "submit"}
        size="icon"
        disabled={showMic ? disabled : !canSend}
        onClick={showMic ? onBackToVoice : undefined}
        className={ICON_BUTTON_CLASS}
        aria-label={
          showMic
            ? "Revenir au message vocal"
            : isUploading
              ? "Envoi en cours…"
              : isScheduled
                ? "Programmer le message"
                : "Envoyer le message"
        }
      >
        <SendIcon
          mode={isUploading ? "uploading" : showMic ? "mic" : isScheduled ? "schedule" : "send"}
          sentCount={sentCount}
        />
      </Button>
    </motion.div>
  )
}

/** Rien ne peut être envoyé : la raison, à la place de la saisie (et le geste pour le défaire). */
function RestrictedComposer({
  notice,
  action,
}: {
  notice: string | null
  action?: { label: string; onClick: () => void }
}) {
  return (
    <div className="border-t bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-(--reading-gutter) md:pb-4">
      <div className="flex min-h-12 items-center justify-center gap-3 rounded-3xl bg-muted py-2 pr-2 pl-4 text-sm text-muted-foreground">
        <p role="status" className="flex items-center gap-2 text-center">
          <HugeiconsIcon icon={LockIcon} size={16} strokeWidth={2} aria-hidden className="shrink-0" />
          {notice}
        </p>
        {/* Le geste qui rouvre tout, à portée de main, là où l'on voulait écrire. */}
        {action && (
          <Button size="sm" variant="outline" onClick={action.onClick} className="h-9 shrink-0 rounded-full bg-background px-3.5">
            {action.label}
          </Button>
        )}
      </div>
    </div>
  )
}

/**
 * Aide contextuelle, utile avec un clavier et une souris ; en cas d'échec ou
 * de restriction, l'explication, visible partout.
 */
function ComposerHint({
  view,
  showShortcuts,
  canMention,
  hasFailures,
  notice,
}: {
  view: ComposerView
  /** Rappel des gestes et raccourcis clavier ; masqué en mode simplifié, où l'orbe dit lui-même quoi faire. */
  showShortcuts: boolean
  /** En groupe : on rappelle qu'« @ » mentionne un membre. */
  canMention: boolean
  hasFailures: boolean
  /** Ce que vous ne pouvez pas envoyer ici, et pourquoi. */
  notice: string | null
}) {
  const swap = useTempoTransition(transition.swap)
  const kbd = "font-sans font-medium"

  // Une seule consigne à la fois, choisie par ordre d'importance. Les options armées
  // (vue unique, écouter ensemble…) ont leurs pastilles au-dessus de la saisie.
  const hint = hasFailures
    ? {
        key: "failures",
        role: "alert",
        className: "text-xs text-destructive sm:text-[11px]",
        content: "Réessayez ou retirez les fichiers en échec pour envoyer le message.",
      }
    : notice
      ? {
          key: "notice",
          role: "status",
          className: "flex items-center justify-center gap-1.5 text-xs text-muted-foreground sm:text-[11px]",
          content: (
            <>
              <HugeiconsIcon icon={LockIcon} size={12} strokeWidth={2} aria-hidden className="shrink-0" />
              {notice}
            </>
          ),
        }
      : !showShortcuts
        ? null
        : {
            key: view,
            role: undefined,
            // Utile au clavier et à la souris seulement.
            className: "hidden text-[11px] text-muted-foreground pointer-fine:block",
            content:
              view === "text" ? (
                <>
                  <kbd className={kbd}>Entrée</kbd> pour envoyer ·{" "}
                  <kbd className={kbd}>Maj + Entrée</kbd> pour un saut de ligne ·{" "}
                  {canMention && (
                    <>
                      <kbd className={kbd}>@</kbd> pour mentionner ·{" "}
                    </>
                  )}
                  glissez ou collez des fichiers pour les joindre
                </>
              ) : (
                <>
                  Maintenez le micro pour parler (en direct si quelqu&apos;un est là), relâchez pour
                  envoyer · glissez vers le haut pour verrouiller, vers la gauche pour annuler ·{" "}
                  <kbd className={kbd}>Échap</kbd> annule
                </>
              ),
          }

  return (
    // Les deux consignes partagent la même case le temps du fondu : rien ne bouge autour.
    <div className="grid px-3 text-center sm:px-4">
      <AnimatePresence initial={false}>
        {hint && (
          <motion.p
            key={hint.key}
            role={hint.role}
            initial={{ opacity: 0, filter: blur.icon }}
            animate={{ opacity: 1, filter: "blur(0px)", transition: swap }}
            exit={{ opacity: 0, filter: blur.icon, transition: swap }}
            className={cn("col-start-1 row-start-1 mt-2", hint.className)}
          >
            {hint.content}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}

interface SendIconProps {
  mode: "send" | "schedule" | "mic" | "uploading"
  sentCount: number
}

/**
 * Micro ↔ flèche d'envoi ↔ chargement, échangés sur place (Animate UI, `recipes/swap.md`).
 * À chaque envoi, la flèche s'envole puis revient par le bas (animation « out »).
 */
function SendIcon({ mode, sentCount }: SendIconProps) {
  const swap = useTempoTransition(transition.swap)

  return (
    <span className="relative inline-flex">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={mode}
          className="inline-flex"
          initial={{ opacity: 0, scale: scale.icon, filter: blur.icon }}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)", transition: swap }}
          exit={{ opacity: 0, scale: scale.icon, filter: blur.icon, transition: swap }}
        >
          {mode === "uploading" && <Spinner size={18} />}
          {mode === "mic" && <Mic size={18} animateOnHover animateOnTap />}
          {mode === "schedule" && <Clock01 size={18} animateOnHover animateOnTap />}
          {mode === "send" && (
            // Remonté à chaque envoi : l'animation « out » se rejoue.
            <ArrowUp02 key={sentCount} size={18} animate={sentCount > 0 ? "out" : false} />
          )}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}
