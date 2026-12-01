"use client"

import { Input } from "@/components/ui/input"
import { MAX_NAME_LENGTH } from "../lib/validation"

/** Hauteur des champs : confortable au doigt sur mobile. */
export const AUTH_FIELD_CLASS = "h-12 px-4 text-base sm:h-11"

interface AuthInputProps extends Omit<React.ComponentProps<typeof Input>, "value" | "onChange"> {
  label: string
  value: string
  onChange: (value: string) => void
}

/** Un champ libellé des pages d'inscription et de connexion. */
function AuthInput({ label, value, onChange, ...props }: AuthInputProps) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="px-1 text-sm font-medium">{label}</span>
      <Input
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={AUTH_FIELD_CLASS}
        {...props}
      />
    </label>
  )
}

type FieldProps = Omit<AuthInputProps, "label">

/** Nom ou pseudo, tel que le verront ses amis. */
export function NameInput(props: FieldProps) {
  return (
    <AuthInput
      label="Nom ou pseudo"
      maxLength={MAX_NAME_LENGTH}
      placeholder="Comment vous appelle-t-on ?"
      autoComplete="name"
      autoCapitalize="words"
      enterKeyHint="next"
      {...props}
    />
  )
}

/** Adresse email du compte. */
export function EmailInput(props: FieldProps) {
  return (
    <AuthInput
      label="Adresse email"
      type="email"
      inputMode="email"
      placeholder="vous@exemple.fr"
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      {...props}
    />
  )
}
