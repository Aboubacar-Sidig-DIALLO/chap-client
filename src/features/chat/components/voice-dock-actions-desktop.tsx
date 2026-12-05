"use client"

import { KeyboardIcon, SlidersHorizontalIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { motion, type Transition } from "motion/react"
import { Attachment01 } from "@/components/animate-ui/icons/hugeicons/attachment-01"
import { Camera } from "@/components/animate-ui/icons/hugeicons/camera"
import {
  ExpandingButtonGroup,
  type ExpandingButtonItem,
} from "@/components/expanding-button-group"
import { useSchedule } from "@/features/scheduled/components/schedule-provider"
import { COMPOSER_LAYOUT_IDS } from "../lib/composer-layout"
import { ComposerOptions } from "./composer-options"
import type { SendOption } from "./send-options"

const CAPSULE_CLASS =
  "bg-card shadow-[inset_0_0_0_1px_var(--border)]"

interface VoiceDockAttachDesktopProps {
  disabled?: boolean
  canAddMore: boolean
  morph: Transition
  onAttach: () => void
  onCamera: () => void
}

/**
 * Desktop : Joindre + Photo en capsule Expanding, à gauche de l'orbe.
 */
export function VoiceDockAttachDesktop({
  disabled,
  canAddMore,
  morph,
  onAttach,
  onCamera,
}: VoiceDockAttachDesktopProps) {
  const items: ExpandingButtonItem[] = [
    {
      id: "attach",
      label: "Joindre",
      icon: <Attachment01 size={18} />,
      disabled: disabled || !canAddMore,
      onClick: onAttach,
    },
    {
      id: "camera",
      label: "Prendre une photo",
      icon: <Camera size={18} />,
      disabled,
      onClick: onCamera,
    },
  ]

  return (
    <motion.div layoutId={COMPOSER_LAYOUT_IDS.attachments} transition={morph} className="shrink-0">
      <ExpandingButtonGroup items={items} size="lg" label="Pièces jointes" className={CAPSULE_CLASS} />
    </motion.div>
  )
}

interface VoiceDockTrailingDesktopProps {
  disabled?: boolean
  areOptionsLocked: boolean
  optionsOpen: boolean
  onOptionsOpenChange: (open: boolean) => void
  options: SendOption[]
  canWrite: boolean
  onOpenKeyboard: () => void
  morph: Transition
}

/**
 * Desktop : Options + Écrire en capsule Expanding, à droite de l'orbe.
 */
export function VoiceDockTrailingDesktop({
  disabled,
  areOptionsLocked,
  optionsOpen,
  onOptionsOpenChange,
  options,
  canWrite,
  onOpenKeyboard,
  morph,
}: VoiceDockTrailingDesktopProps) {
  const schedule = useSchedule()
  const armedCount = options.filter((option) => option.pressed).length + (schedule.armedAt ? 1 : 0)

  const items: ExpandingButtonItem[] = [
    {
      id: "options",
      label: armedCount > 0 ? `Options d'envoi · ${armedCount}` : "Options d'envoi",
      icon: <HugeiconsIcon icon={SlidersHorizontalIcon} strokeWidth={2} />,
      disabled: disabled || areOptionsLocked,
      onClick: () => onOptionsOpenChange(true),
    },
    ...(canWrite
      ? [
          {
            id: "keyboard",
            label: "Écrire un message",
            icon: <HugeiconsIcon icon={KeyboardIcon} strokeWidth={2} />,
            disabled,
            onClick: onOpenKeyboard,
          },
        ]
      : []),
  ]

  return (
    <>
      <motion.div layoutId={COMPOSER_LAYOUT_IDS.options} transition={morph} className="relative shrink-0">
        <ExpandingButtonGroup items={items} size="lg" label="Actions du message" className={CAPSULE_CLASS} />
        {armedCount > 0 ? (
          <span
            aria-hidden
            className="absolute -top-0.5 -right-0.5 grid size-4.5 place-items-center rounded-full bg-foreground text-[10px] leading-none font-semibold text-background ring-2 ring-background"
          >
            {armedCount}
          </span>
        ) : null}
      </motion.div>
      <ComposerOptions
        open={optionsOpen}
        onOpenChange={onOptionsOpenChange}
        options={options}
        areOptionsLocked={areOptionsLocked}
        disabled={disabled}
        hideTrigger
      />
    </>
  )
}
