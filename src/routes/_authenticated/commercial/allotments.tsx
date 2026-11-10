import { createFileRoute } from '@tanstack/react-router'
import { Allotments } from '@/features/commercial/allotments'

export const Route = createFileRoute('/_authenticated/commercial/allotments')({
  component: Allotments,
})
