import { type ZodType } from 'zod'

/** Runs a zod schema and returns the first message per field ({} = valid). */
export function fieldErrors<T>(schema: ZodType<T>, value: unknown) {
  const res = schema.safeParse(value)
  const errors: Record<string, string> = {}
  if (!res.success)
    for (const issue of res.error.issues) {
      const key = String(issue.path[0] ?? '_')
      errors[key] ??= issue.message
    }
  return errors
}

export const isEmail = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)
