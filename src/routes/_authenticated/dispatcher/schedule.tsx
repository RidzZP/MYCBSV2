import { createFileRoute } from '@tanstack/react-router'
import { DispatcherSchedule } from '@/features/dispatcher/schedule'

export const Route = createFileRoute('/_authenticated/dispatcher/schedule')({
  component: DispatcherSchedule,
})
