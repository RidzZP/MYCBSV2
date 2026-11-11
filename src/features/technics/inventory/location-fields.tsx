import { Field } from '../components/field'
import { SearchSelect } from '../components/ui'
import { useTechnicsStore } from '../data/store'
import { type Station } from '../data/types'

export type Loc = {
  stationId: string
  mainLocationId: string
  subLocationId: string
}

/** Station › Main Location › Sub Location cascading selects (active only). */
export function LocationFields({
  idPrefix,
  value,
  onChange,
  stations,
  lockStation,
  errors = {},
  className,
}: {
  idPrefix: string
  value: Loc
  onChange: (loc: Loc) => void
  /** stations the user may act on */
  stations: Station[]
  lockStation?: boolean
  errors?: Partial<Record<keyof Loc, string>>
  className?: string
}) {
  const mains = useTechnicsStore((s) => s.mainLocations)
  const subs = useTechnicsStore((s) => s.subLocations)
  const mainOptions = mains
    .filter((m) => m.stationId === value.stationId && m.status === 'ACTIVE')
    .map((m) => ({ value: m.id, label: m.name }))
  const subOptions = subs
    .filter(
      (b) => b.mainLocationId === value.mainLocationId && b.status === 'ACTIVE'
    )
    .map((b) => ({ value: b.id, label: b.name }))

  return (
    <div className={className ?? 'grid gap-3 sm:grid-cols-3'}>
      <Field
        label='Station Name'
        required
        htmlFor={`${idPrefix}-station`}
        error={errors.stationId}
      >
        <SearchSelect
          id={`${idPrefix}-station`}
          value={value.stationId}
          disabled={lockStation}
          placeholder='-- Select Station --'
          onChange={(stationId) =>
            onChange({ stationId, mainLocationId: '', subLocationId: '' })
          }
          options={stations.map((s) => ({
            value: s.id,
            label: s.name,
            hint: s.remarks,
          }))}
        />
      </Field>
      <Field
        label='Main Location'
        required
        htmlFor={`${idPrefix}-main`}
        error={errors.mainLocationId}
      >
        <SearchSelect
          id={`${idPrefix}-main`}
          value={value.mainLocationId}
          disabled={!value.stationId}
          placeholder={
            value.stationId
              ? '-- Select Main Location --'
              : 'Select Station First'
          }
          onChange={(mainLocationId) =>
            onChange({ ...value, mainLocationId, subLocationId: '' })
          }
          options={mainOptions}
        />
      </Field>
      <Field
        label='Sub Location'
        htmlFor={`${idPrefix}-sub`}
        error={errors.subLocationId}
      >
        <SearchSelect
          id={`${idPrefix}-sub`}
          value={value.subLocationId}
          disabled={!value.mainLocationId}
          allLabel={value.mainLocationId ? '(none)' : undefined}
          placeholder={
            value.mainLocationId
              ? '-- Select Sub Location --'
              : 'Select Main Location First'
          }
          onChange={(subLocationId) => onChange({ ...value, subLocationId })}
          options={subOptions}
        />
      </Field>
    </div>
  )
}
