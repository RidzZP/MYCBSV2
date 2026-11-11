import { createFileRoute } from '@tanstack/react-router'
import { ChangePassword } from '@/features/admin/change-password'

export const Route = createFileRoute('/_authenticated/admin/change-password')({
  component: ChangePassword,
})
