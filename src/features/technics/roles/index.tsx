import { useMemo, useState } from 'react'
import { Lock, Plus, Save, Trash2, Users } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { CommercialPage as Page } from '@/features/commercial/components/commercial-page'
import { Field } from '../components/field'
import { type Errors, useDebouncedValue } from '../components/lib'
import { ActiveBadge, NoAccess } from '../components/ui'
import { newId } from '../data/mock'
import {
  hasRoleManager,
  permissions,
  validateRolePermissions,
} from '../data/permissions'
import { useTechnicsAccess, useTechnicsStore } from '../data/store'
import { type Role } from '../data/types'

type Draft = Omit<Role, 'isSystem'> & { isSystem: boolean }

const blank = (): Draft => ({
  id: '',
  code: '',
  name: '',
  description: '',
  isSystem: false,
  isActive: true,
  permissions: [],
})

const features = Array.from(
  new Map(permissions.map((p) => [p.featureCode, p.featureName]))
)

export function Roles() {
  const loading = useSimulatedLoading('technics-roles')
  const { can } = useTechnicsAccess()
  const roles = useTechnicsStore((s) => s.roles)
  const staffAccess = useTechnicsStore((s) => s.staffAccess)
  const update = useTechnicsStore((s) => s.update)

  const [search, setSearch] = useState('')
  const dSearch = useDebouncedValue(search).toLowerCase()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [errors, setErrors] = useState<Errors>({})
  const [deleting, setDeleting] = useState(false)

  const assignedCount = useMemo(() => {
    const m = new Map<string, number>()
    for (const a of staffAccess) m.set(a.roleId, (m.get(a.roleId) ?? 0) + 1)
    return m
  }, [staffAccess])

  const list = useMemo(
    () =>
      roles
        .filter((r) =>
          `${r.code} ${r.name} ${r.description}`.toLowerCase().includes(dSearch)
        )
        .sort(
          (a, b) =>
            Number(b.isSystem) - Number(a.isSystem) ||
            a.name.localeCompare(b.name)
        ),
    [roles, dSearch]
  )

  if (!can('TECHNICS.ROLES.VIEW'))
    return (
      <Page title='Technics Roles'>
        <NoAccess feature='Roles' />
      </Page>
    )
  const canSave =
    can('TECHNICS.ROLES.SAVE') && can('TECHNICS.ROLES.ASSIGN_PERMISSIONS')
  const canDelete = can('TECHNICS.ROLES.DELETE')

  const togglePerm = (code: string, on: boolean) =>
    draft &&
    setDraft({
      ...draft,
      permissions: on
        ? [...draft.permissions, code]
        : draft.permissions.filter((c) => c !== code),
    })

  const save = () => {
    if (!draft) return
    const code = draft.code.trim().toUpperCase()
    const name = draft.name.trim()
    const e: Errors = {}
    if (!/^[A-Z][A-Z0-9_]{1,49}$/.test(code))
      e.code =
        'Role Code must use 2-50 uppercase letters, numbers, or underscores.'
    else if (roles.some((r) => r.code === code && r.id !== draft.id))
      e.code = 'Role Code already exists.'
    if (!name || name.length > 100)
      e.name = 'Role Name is required and cannot exceed 100 characters.'
    if (draft.description.length > 500)
      e.description = 'Description cannot exceed 500 characters.'
    const original = roles.find((r) => r.id === draft.id)
    const permError = validateRolePermissions(
      original?.code ?? code,
      draft.permissions
    )
    if (permError) e.permissions = permError
    setErrors(e)
    if (Object.keys(e).length) return

    const saved: Role = {
      ...draft,
      // system roles keep their code and stay active (legacy UPDATE)
      code: original?.isSystem ? original.code : code,
      isActive: original?.isSystem ? true : draft.isActive,
      name,
      description: draft.description.trim(),
      id: draft.id || newId('RL'),
    }
    const nextRoles = draft.id
      ? roles.map((r) => (r.id === draft.id ? saved : r))
      : [...roles, saved]
    if (!hasRoleManager(nextRoles, staffAccess)) {
      setErrors({
        permissions: 'At least one active assigned role manager must remain.',
      })
      return
    }
    update(() => ({ roles: nextRoles }))
    setDraft({ ...saved })
    toast.success(`Role ${saved.code} saved`)
  }

  const remove = () => {
    if (!draft) return
    setDeleting(false)
    if (draft.isSystem) return toast.error('System roles cannot be deleted.')
    if ((assignedCount.get(draft.id) ?? 0) > 0)
      return toast.error('Role is assigned to users and cannot be deleted.')
    update((s) => ({
      roles: s.roles.map((r) =>
        r.id === draft.id ? { ...r, isActive: false } : r
      ),
    }))
    toast.success(`Role ${draft.code} deactivated`)
    setDraft(null)
  }

  const isNoAccess = draft?.code === 'NO_ACCESS'

  return (
    <Page
      title='Technics Roles'
      description='Roles bundle Technics permissions; assign them on Station Access.'
    >
      {loading ? (
        <div className='grid gap-4 lg:grid-cols-[22rem_1fr]'>
          <Skeleton className='h-[34rem]' />
          <Skeleton className='h-[34rem]' />
        </div>
      ) : (
        <div className='grid items-start gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]'>
          <Card className='gap-3 py-4'>
            <CardHeader className='flex items-center justify-between gap-2 px-4'>
              <CardTitle className='text-base'>Roles</CardTitle>
              {canSave && (
                <Button
                  variant='success'
                  size='sm'
                  onClick={() => {
                    setErrors({})
                    setDraft(blank())
                  }}
                >
                  <Plus /> New
                </Button>
              )}
            </CardHeader>
            <CardContent className='flex flex-col gap-2 px-4'>
              <Input
                placeholder='Search role...'
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <div className='flex max-h-[30rem] flex-col gap-1 overflow-y-auto'>
                {list.map((r) => (
                  <button
                    key={r.id}
                    type='button'
                    data-testid='role-item'
                    onClick={() => {
                      setErrors({})
                      setDraft({ ...r, permissions: [...r.permissions] })
                    }}
                    className={cn(
                      'flex flex-col gap-0.5 rounded-md border px-3 py-2 text-start text-sm hover:bg-muted',
                      draft?.id === r.id && 'border-primary bg-primary/10'
                    )}
                  >
                    <span className='flex items-center gap-2 font-medium'>
                      {r.isSystem && (
                        <Lock className='size-3.5 text-muted-foreground' />
                      )}
                      {r.name}
                      {!r.isActive && <ActiveBadge status='INACTIVE' />}
                    </span>
                    <span className='flex items-center gap-3 text-xs text-muted-foreground'>
                      <span className='font-mono'>{r.code}</span>
                      <span className='flex items-center gap-1'>
                        <Users className='size-3' />
                        {assignedCount.get(r.id) ?? 0}
                      </span>
                      <span>{r.permissions.length} permission(s)</span>
                    </span>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className='gap-3 py-4'>
            <CardHeader className='flex flex-wrap items-center justify-between gap-2 px-4'>
              <CardTitle className='text-base'>
                Role Permissions
                {draft && (
                  <span className='ms-2 font-normal text-muted-foreground'>
                    {draft.id ? draft.code : 'New role'}
                  </span>
                )}
              </CardTitle>
              {draft && (
                <div className='flex gap-2'>
                  {canDelete &&
                    draft.id &&
                    !draft.isSystem &&
                    draft.isActive && (
                      <Button
                        size='sm'
                        variant='destructive'
                        onClick={() => setDeleting(true)}
                      >
                        <Trash2 /> Delete
                      </Button>
                    )}
                  {canSave && (
                    <Button variant='success' size='sm' onClick={save}>
                      <Save /> Save
                    </Button>
                  )}
                </div>
              )}
            </CardHeader>
            <CardContent className='px-4'>
              {!draft ? (
                <p className='py-16 text-center text-sm text-muted-foreground'>
                  Select a role on the left, or create a new one.
                </p>
              ) : (
                <fieldset disabled={!canSave} className='flex flex-col gap-4'>
                  <div className='grid gap-3 md:grid-cols-2'>
                    <Field
                      label='Role Code'
                      required
                      htmlFor='role-code'
                      error={errors.code}
                    >
                      <Input
                        id='role-code'
                        maxLength={50}
                        placeholder='Example: STORE_KEEPER'
                        value={draft.code}
                        disabled={draft.isSystem}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            code: e.target.value.toUpperCase(),
                          })
                        }
                      />
                    </Field>
                    <Field
                      label='Role Name'
                      required
                      htmlFor='role-name'
                      error={errors.name}
                    >
                      <Input
                        id='role-name'
                        maxLength={100}
                        placeholder='Role name'
                        value={draft.name}
                        onChange={(e) =>
                          setDraft({ ...draft, name: e.target.value })
                        }
                      />
                    </Field>
                    <Field
                      label='Description'
                      htmlFor='role-desc'
                      error={errors.description}
                      className='md:col-span-2'
                    >
                      <Textarea
                        id='role-desc'
                        rows={2}
                        maxLength={500}
                        placeholder='Role description'
                        value={draft.description}
                        onChange={(e) =>
                          setDraft({ ...draft, description: e.target.value })
                        }
                      />
                    </Field>
                    <label className='flex items-center gap-2 text-sm'>
                      <Switch
                        checked={draft.isActive}
                        disabled={draft.isSystem}
                        onCheckedChange={(v) =>
                          setDraft({ ...draft, isActive: v })
                        }
                      />
                      Active
                      {draft.isSystem && (
                        <span className='text-xs text-muted-foreground'>
                          (system role: code and status are locked)
                        </span>
                      )}
                    </label>
                  </div>

                  <div className='flex flex-wrap items-center justify-between gap-2'>
                    <span className='text-sm font-semibold'>
                      Permissions{' '}
                      <span className='font-normal text-muted-foreground'>
                        ({draft.permissions.length} selected)
                      </span>
                    </span>
                    <div className='flex gap-2'>
                      <Button
                        size='sm'
                        variant='outline'
                        disabled={isNoAccess}
                        onClick={() =>
                          setDraft({
                            ...draft,
                            // All selects every action but keeps a single station scope
                            permissions: permissions
                              .map((p) => p.code)
                              .filter((c) => !c.endsWith('STATION_SCOPED')),
                          })
                        }
                      >
                        All
                      </Button>
                      <Button
                        size='sm'
                        variant='outline'
                        onClick={() => setDraft({ ...draft, permissions: [] })}
                      >
                        Clear
                      </Button>
                    </div>
                  </div>
                  {errors.permissions && (
                    <p className='text-sm text-destructive'>
                      {errors.permissions}
                    </p>
                  )}
                  {isNoAccess && (
                    <p className='text-sm text-muted-foreground'>
                      No Technics Access cannot contain permissions.
                    </p>
                  )}
                  <div className='grid gap-3 md:grid-cols-2 2xl:grid-cols-3'>
                    {features.map(([code, name]) => (
                      <div key={code} className='rounded-md border p-3'>
                        <div className='mb-2 flex items-center justify-between'>
                          <span className='text-sm font-semibold'>{name}</span>
                          <Badge variant='secondary'>
                            {
                              permissions.filter(
                                (p) =>
                                  p.featureCode === code &&
                                  draft.permissions.includes(p.code)
                              ).length
                            }
                            /
                            {
                              permissions.filter((p) => p.featureCode === code)
                                .length
                            }
                          </Badge>
                        </div>
                        <div className='grid gap-1.5'>
                          {permissions
                            .filter((p) => p.featureCode === code)
                            .map((p) => (
                              <label
                                key={p.code}
                                className='flex items-center gap-2 text-sm'
                              >
                                <Checkbox
                                  checked={draft.permissions.includes(p.code)}
                                  disabled={isNoAccess}
                                  onCheckedChange={(c) =>
                                    togglePerm(p.code, c === true)
                                  }
                                />
                                {p.actionName}
                              </label>
                            ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </fieldset>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title='Delete role'
        desc={`Delete role ${draft?.code}? It will be deactivated and can no longer be assigned.`}
        destructive
        confirmText='Delete'
        handleConfirm={remove}
      />
    </Page>
  )
}
