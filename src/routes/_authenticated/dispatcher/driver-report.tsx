import { createFileRoute } from '@tanstack/react-router'
import { DriverReport } from '@/features/dispatcher/driver-report'

export const Route = createFileRoute(
  '/_authenticated/dispatcher/driver-report'
)({
  component: DriverReport,
})
