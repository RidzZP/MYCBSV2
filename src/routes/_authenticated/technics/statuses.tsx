import { createFileRoute } from '@tanstack/react-router'
import { Statuses } from '@/features/technics/statuses'

export const Route = createFileRoute('/_authenticated/technics/statuses')({
  component: Statuses,
})
