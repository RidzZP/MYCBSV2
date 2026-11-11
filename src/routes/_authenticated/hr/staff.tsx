import { createFileRoute } from '@tanstack/react-router'
import { StaffList } from '@/features/hr/staff'

export const Route = createFileRoute('/_authenticated/hr/staff')({
  component: StaffList,
})
