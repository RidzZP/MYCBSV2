import { createFileRoute } from '@tanstack/react-router'
import { DelayCodes } from '@/features/references/delay-codes'

export const Route = createFileRoute('/_authenticated/references/delay-codes')({
  component: DelayCodes,
})
