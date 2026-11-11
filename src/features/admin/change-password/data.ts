import { create } from 'zustand'

/**
 * Mock of StaffList.EncryptedPassword for the signed-in user. The real API
 * hashes with SHA-512 server side; here the demo password is "demo1234".
 */
type AccountStore = {
  password: string
  check: (value: string) => boolean
  set: (value: string) => void
}

export const useAccountStore = create<AccountStore>()((set, get) => ({
  password: 'demo1234',
  check: (value) => get().password === value,
  set: (value) => set({ password: value }),
}))

/** Legacy strength score: length ≥ 8, lower, upper, digit, symbol (0–5). */
export function strengthOf(password: string) {
  return [/.{8,}/, /[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) =>
    r.test(password)
  ).length
}
