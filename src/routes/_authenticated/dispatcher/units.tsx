import { createFileRoute } from '@tanstack/react-router'
import { MasterUnits } from '@/features/dispatcher/units'

export const Route = createFileRoute('/_authenticated/dispatcher/units')({
  component: MasterUnits,
})
