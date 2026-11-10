import z from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { Bookings } from '@/features/commercial/bookings'

/** Deep link from the flight schedule: ?fltNbr=2Y 101&fltDate=10-Nov-26 */
const searchSchema = z.object({
  fltNbr: z.string().optional(),
  fltDate: z.string().optional(),
})

export const Route = createFileRoute('/_authenticated/commercial/bookings')({
  validateSearch: searchSchema,
  component: Bookings,
})
