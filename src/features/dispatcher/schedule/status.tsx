import { Pill } from '../components/shared'

/** DRAFT amber, READY blue, COMPLETED green, DELETED/CANCELLED red. */
export function StatusPill({ status }: { status: string }) {
  const v = status.toUpperCase()
  const tone =
    v === 'READY'
      ? 'info'
      : v === 'COMPLETED'
        ? 'success'
        : v === 'CANCELLED' || v === 'DELETED'
          ? 'danger'
          : 'warning'
  return <Pill tone={tone}>{v}</Pill>
}
