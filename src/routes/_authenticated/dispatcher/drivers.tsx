import { createFileRoute } from '@tanstack/react-router'
import { MasterDrivers } from '@/features/dispatcher/drivers'

export const Route = createFileRoute('/_authenticated/dispatcher/drivers')({
  component: MasterDrivers,
})
