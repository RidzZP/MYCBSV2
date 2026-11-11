import { createFileRoute } from '@tanstack/react-router'
import { DispatcherSettings } from '@/features/dispatcher/settings'

export const Route = createFileRoute('/_authenticated/dispatcher/settings')({
  component: DispatcherSettings,
})
