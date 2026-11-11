import { createFileRoute } from '@tanstack/react-router'
import { StationAccess } from '@/features/technics/station-access'

export const Route = createFileRoute('/_authenticated/technics/station-access')(
  {
    component: StationAccess,
  }
)
