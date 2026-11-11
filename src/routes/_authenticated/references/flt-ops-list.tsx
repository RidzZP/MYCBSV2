import { createFileRoute } from '@tanstack/react-router'
import { FltOpsList } from '@/features/references/flt-ops-list'

export const Route = createFileRoute('/_authenticated/references/flt-ops-list')(
  {
    component: FltOpsList,
  }
)
