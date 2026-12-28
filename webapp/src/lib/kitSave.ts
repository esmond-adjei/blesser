import * as React from "react"

export type SaveState = "idle" | "saving" | "saved"

export const SaveStateContext = React.createContext<SaveState>("idle")
