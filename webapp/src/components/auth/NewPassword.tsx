import * as React from "react"
import { Field } from "@blesser/ui"
import { newPasswordError } from "./password"
import { PasswordInput } from "@blesser/ui/controls"

/** The length rule shows once typing starts and goes when it's met. */
export const NewPassword = React.forwardRef<
  HTMLInputElement,
  { label: string; value: string; onChange: (value: string) => void; showError: boolean; autoFocus?: boolean }
>(({ label, value, onChange, showError, autoFocus }, ref) => {
  const [left, setLeft] = React.useState(false)
  const problem = newPasswordError(value)
  const isError = showError || (left && value !== "")
  return (
    <Field label={label} error={isError ? problem : undefined} hint={value ? problem : undefined}>
      <PasswordInput
        ref={ref}
        autoComplete="new-password"
        required
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => setLeft(true)}
      />
    </Field>
  )
})
NewPassword.displayName = "NewPassword"
