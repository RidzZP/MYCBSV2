import { createFileRoute } from '@tanstack/react-router'
import { CpdReport } from '@/features/flight-ops/cpd'

export const Route = createFileRoute('/_authenticated/flight-ops/cpd')({
  component: CpdReport,
})
