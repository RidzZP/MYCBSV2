import { createFileRoute } from '@tanstack/react-router'
import { Inventory } from '@/features/technics/inventory'

export const Route = createFileRoute('/_authenticated/technics/inventory')({
  component: Inventory,
})
