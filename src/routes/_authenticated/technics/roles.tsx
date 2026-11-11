import { createFileRoute } from '@tanstack/react-router'
import { Roles } from '@/features/technics/roles'

export const Route = createFileRoute('/_authenticated/technics/roles')({
  component: Roles,
})
