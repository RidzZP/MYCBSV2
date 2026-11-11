import { createFileRoute } from '@tanstack/react-router'
import { MonthlyReport } from '@/features/flight-ops/monthly-report'

export const Route = createFileRoute(
  '/_authenticated/flight-ops/monthly-report'
)({
  component: MonthlyReport,
})
