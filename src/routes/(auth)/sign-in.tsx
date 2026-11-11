import { z } from 'zod'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { getAccessSnapshot } from '@/features/access/data/store'
import { SignIn } from '@/features/auth/sign-in'

const searchSchema = z.object({
  redirect: z.string().optional(),
})

export const Route = createFileRoute('/(auth)/sign-in')({
  beforeLoad: () => {
    if (getAccessSnapshot().user) throw redirect({ to: '/workspaces' })
  },
  component: SignIn,
  validateSearch: searchSchema,
})
