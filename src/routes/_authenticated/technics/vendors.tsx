import { createFileRoute } from '@tanstack/react-router'
import { Vendors } from '@/features/technics/vendors'

export const Route = createFileRoute('/_authenticated/technics/vendors')({
  component: Vendors,
})
