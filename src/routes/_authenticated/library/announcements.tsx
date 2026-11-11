import { createFileRoute } from '@tanstack/react-router'
import { Announcements } from '@/features/library/announcements'

export const Route = createFileRoute('/_authenticated/library/announcements')({
  component: Announcements,
})
