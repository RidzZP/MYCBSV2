import z from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { ShipmentRevenue } from '@/features/commercial/shipment-revenue'

/** Deep link: ?fltNbr=2Y 101&fltDate=10-Nov-26 */
const searchSchema = z.object({
  fltNbr: z.string().optional(),
  fltDate: z.string().optional(),
})

export const Route = createFileRoute(
  '/_authenticated/commercial/shipment-revenue'
)({
  validateSearch: searchSchema,
  component: ShipmentRevenue,
})
