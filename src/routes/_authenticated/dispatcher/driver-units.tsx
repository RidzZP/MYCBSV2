import { createFileRoute } from '@tanstack/react-router'
import { DriverUnits } from '@/features/dispatcher/driver-units'

export const Route = createFileRoute('/_authenticated/dispatcher/driver-units')(
  {
    component: DriverUnits,
  }
)
