import { createFileRoute } from '@tanstack/react-router'
import { EOdr } from '@/features/flight-ops/e-odr'

export const Route = createFileRoute('/_authenticated/flight-ops/e-odr')({
  component: EOdr,
})
