import { createFileRoute } from '@tanstack/react-router'
import { PostRevenue } from '@/features/commercial/post-revenue'

export const Route = createFileRoute('/_authenticated/commercial/post-revenue')(
  {
    component: PostRevenue,
  }
)
