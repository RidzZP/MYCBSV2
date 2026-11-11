import { createFileRoute } from '@tanstack/react-router'
import { Partners } from '@/features/commercial/partners'

export const Route = createFileRoute('/_authenticated/references/partners')({
  component: Partners,
})
