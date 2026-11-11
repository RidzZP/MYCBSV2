import { type Permission, type Role, type StaffAccess } from './types'

/**
 * TechnicsPermissions seed (codes used across EnggWms*.aspx / WmsDbHelper).
 * Legacy Rotables/Consumables permissions are not migrated with those pages.
 */
const p = (
  featureCode: string,
  featureName: string,
  action: string,
  actionName: string
): Permission => ({
  code: `TECHNICS.${featureCode}.${action}`,
  featureCode,
  featureName,
  actionName,
})

export const permissions: Permission[] = [
  p('INVENTORY', 'Inventory', 'VIEW', 'View inventory'),
  p('INVENTORY', 'Inventory', 'SAVE_PART', 'Add / edit part'),
  p('INVENTORY', 'Inventory', 'MANAGE_ALTERNATES', 'Manage alternate parts'),
  p('INVENTORY', 'Inventory', 'MOVE_RELOCATE', 'Request relocation'),
  p(
    'INVENTORY',
    'Inventory',
    'ACCEPT_RELOCATION',
    'Accept / reject relocation'
  ),
  p('INVENTORY', 'Inventory', 'SCRAP_EXCHANGE', 'Scrap / exchange part'),
  p(
    'INVENTORY',
    'Inventory',
    'ISSUE_CONSUMABLE',
    'Issue consumable (Parts Out)'
  ),
  p('INVENTORY', 'Inventory', 'STOCK_IN', 'Stock in (Parts In)'),
  p('INVENTORY', 'Inventory', 'ALL_STATIONS', 'All Stations'),
  p('INVENTORY', 'Inventory', 'STATION_SCOPED', 'Assigned Stations Only'),
  p('MASTER_PARTS', 'Master Parts List', 'VIEW', 'View master parts'),
  p('MASTER_PARTS', 'Master Parts List', 'SAVE', 'Save / delete master part'),
  p('PARTS_REPORT', 'Parts Report', 'VIEW', 'View parts report'),
  p('PARTS_REPORT', 'Parts Report', 'EXPORT', 'Export parts report'),
  p('STATIONS', 'Stations', 'VIEW', 'View stations'),
  p('STATIONS', 'Stations', 'CREATE_STATION', 'Create station'),
  p('STATIONS', 'Stations', 'EDIT_STATION', 'Edit station'),
  p('STATIONS', 'Stations', 'DELETE_STATION', 'Deactivate station'),
  p('STATIONS', 'Stations', 'CREATE_LOCATION', 'Create location'),
  p('STATIONS', 'Stations', 'EDIT_LOCATION', 'Edit location'),
  p('STATIONS', 'Stations', 'DELETE_LOCATION', 'Deactivate location'),
  p('STATION_ACCESS', 'Station Access', 'VIEW', 'View station access'),
  p('STATION_ACCESS', 'Station Access', 'ASSIGN_ROLE', 'Assign role'),
  p('STATION_ACCESS', 'Station Access', 'ASSIGN_STATION', 'Assign stations'),
  p('ROLES', 'Roles', 'VIEW', 'View roles'),
  p('ROLES', 'Roles', 'SAVE', 'Save role'),
  p('ROLES', 'Roles', 'ASSIGN_PERMISSIONS', 'Assign permissions'),
  p('ROLES', 'Roles', 'DELETE', 'Delete role'),
  p('STATUS_CONDITION', 'Status & Condition', 'VIEW', 'View statuses'),
  p(
    'STATUS_CONDITION',
    'Status & Condition',
    'SAVE',
    'Save status / condition'
  ),
  p(
    'STATUS_CONDITION',
    'Status & Condition',
    'DELETE',
    'Delete status / condition'
  ),
  p('VENDORS_ATA', 'Vendors & ATA', 'VIEW', 'View vendors & ATA'),
  p('VENDORS_ATA', 'Vendors & ATA', 'SAVE_VENDOR', 'Save vendor'),
  p('VENDORS_ATA', 'Vendors & ATA', 'DELETE_VENDOR', 'Deactivate vendor'),
  p('VENDORS_ATA', 'Vendors & ATA', 'SAVE_ATA', 'Save ATA chapter'),
  p('VENDORS_ATA', 'Vendors & ATA', 'DELETE_ATA', 'Delete ATA chapter'),
]

export const ALL_STATIONS = 'TECHNICS.INVENTORY.ALL_STATIONS'
export const STATION_SCOPED = 'TECHNICS.INVENTORY.STATION_SCOPED'

/** Actions that need a station scope (All Stations or Assigned Stations). */
export const stationActionCodes = [
  'TECHNICS.INVENTORY.SAVE_PART',
  'TECHNICS.INVENTORY.MANAGE_ALTERNATES',
  'TECHNICS.INVENTORY.MOVE_RELOCATE',
  'TECHNICS.INVENTORY.ACCEPT_RELOCATION',
  'TECHNICS.INVENTORY.SCRAP_EXCHANGE',
  'TECHNICS.INVENTORY.ISSUE_CONSUMABLE',
  'TECHNICS.INVENTORY.STOCK_IN',
  'TECHNICS.STATIONS.CREATE_STATION',
  'TECHNICS.STATIONS.EDIT_STATION',
  'TECHNICS.STATIONS.DELETE_STATION',
  'TECHNICS.STATIONS.CREATE_LOCATION',
  'TECHNICS.STATIONS.EDIT_LOCATION',
  'TECHNICS.STATIONS.DELETE_LOCATION',
]

/** A role holding all four of these is an "access manager". */
export const roleManagerCodes = [
  'TECHNICS.ROLES.VIEW',
  'TECHNICS.ROLES.SAVE',
  'TECHNICS.ROLES.ASSIGN_PERMISSIONS',
  'TECHNICS.STATION_ACCESS.ASSIGN_ROLE',
]

/** Validation from SaveRole (EnggWmsRoles.aspx.vb). Returns an error or null. */
export function validateRolePermissions(code: string, perms: string[]) {
  const set = new Set(perms)
  if (code === 'NO_ACCESS' && set.size > 0)
    return 'No Technics Access cannot contain permissions.'
  if (set.has(ALL_STATIONS) && set.has(STATION_SCOPED))
    return 'Choose either All Stations or Assigned Stations Only, not both.'
  if (
    stationActionCodes.some((c) => set.has(c)) &&
    !set.has(ALL_STATIONS) &&
    !set.has(STATION_SCOPED)
  )
    return 'Roles with station-based actions must select All Stations or Assigned Stations Only.'
  return null
}

/** "At least one active assigned role manager must remain." */
export function hasRoleManager(roles: Role[], access: StaffAccess[]) {
  return access.some((a) => {
    const r = roles.find((x) => x.id === a.roleId && x.isActive)
    return !!r && roleManagerCodes.every((c) => r.permissions.includes(c))
  })
}
