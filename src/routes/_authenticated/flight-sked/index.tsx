import z from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { FlightSked } from '@/features/flight-sked/flight-sked'

const searchSchema = z.object({
  view: z.enum(['day', 'week']).optional().catch(undefined),
  periodeDate: z.string().optional().catch(undefined),
  version: z.string().optional().catch(undefined),
})

export const Route = createFileRoute('/_authenticated/flight-sked/')({
  validateSearch: searchSchema,
  component: FlightSkedPage,
})

function FlightSkedPage() {
  const { view, periodeDate, version } = Route.useSearch()
  return (
    <FlightSked
      key={`${view}-${periodeDate}-${version}`}
      initialView={view ?? (periodeDate ? 'week' : undefined)}
      initialPeriod={periodeDate}
      initialVersion={version}
    />
  )
}
