import { createFileRoute } from '@tanstack/react-router'
import { DraftSked } from '@/features/flight-sked/draft-sked'

export const Route = createFileRoute('/_authenticated/flight-sked/draft')({
  component: DraftSked,
})
