import { createFileRoute } from '@tanstack/react-router'
import { Partners } from '@/features/commercial/partners'

export const Route = createFileRoute('/_authenticated/commercial/partners')({
  component: Partners,
})
