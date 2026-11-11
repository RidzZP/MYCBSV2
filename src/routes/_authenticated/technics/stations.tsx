import { createFileRoute } from '@tanstack/react-router'
import { Stations } from '@/features/technics/stations'

export const Route = createFileRoute('/_authenticated/technics/stations')({
  component: Stations,
})
