import { createFileRoute } from '@tanstack/react-router'
import { DriverMonitor } from '@/features/dispatcher/driver-monitor'

export const Route = createFileRoute(
  '/_authenticated/dispatcher/driver-monitor'
)({
  component: DriverMonitor,
})
