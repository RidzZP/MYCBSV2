import { createFileRoute } from '@tanstack/react-router'
import { MasterParts } from '@/features/technics/parts'

export const Route = createFileRoute('/_authenticated/technics/parts')({
  component: MasterParts,
})
