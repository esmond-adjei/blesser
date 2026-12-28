const MIN = 8
const MAX = 128

export function newPasswordError(password: string): string | undefined {
  if (password.length < MIN) return `Use at least ${MIN} characters.`
  if (password.length > MAX) return `Use ${MAX} characters or fewer.`
}
