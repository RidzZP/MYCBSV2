import { createFileRoute } from '@tanstack/react-router'
import { EDor } from '@/features/flight-ops/e-dor'

export const Route = createFileRoute('/_authenticated/flight-ops/e-dor')({
  component: EDor,
})
