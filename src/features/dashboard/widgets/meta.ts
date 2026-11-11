/**
 * Dashboard widget catalog (metadata only — no components, so the access
 * store / Access Management can import it without pulling in widget code).
 */

export type WidgetKind = 'kpi' | 'chart' | 'list'
/** sm = 1 grid column, md = 2 grid columns */
export type WidgetSize = 'sm' | 'md'

export type WidgetMeta = {
  id: string
  title: string
  department: WidgetDepartment
  kind: WidgetKind
  size: WidgetSize
  /** Menu URLs the data comes from (drives the default private policy). */
  sourceMenus: string[]
  /** Shown on a fresh dashboard when the card has no custom defaults. */
  defaultOn?: boolean
  /** Public by default (every card may pick it). */
  defaultPublic?: boolean
}

export const widgetDepartments = [
  'Flight Sked',
  'Commercial',
  'Flight Ops',
  'Dispatcher',
  'Technics',
  'HR & Library',
  'Administration',
] as const
export type WidgetDepartment = (typeof widgetDepartments)[number]

const W = (
  id: string,
  title: string,
  department: WidgetDepartment,
  kind: WidgetKind,
  sourceMenus: string[],
  extra: Partial<WidgetMeta> = {}
): WidgetMeta => ({
  id,
  title,
  department,
  kind,
  size: kind === 'kpi' ? 'sm' : 'md',
  sourceMenus,
  ...extra,
})

export const widgetCatalog: WidgetMeta[] = [
  // ---------------------------------------------------------- Flight Sked
  W(
    'fs-flights-today',
    'Flights Today',
    'Flight Sked',
    'kpi',
    ['/flight-sked'],
    {
      defaultOn: true,
      defaultPublic: true,
    }
  ),
  W('fs-otp', 'On-Time Performance', 'Flight Sked', 'kpi', ['/flight-sked'], {
    defaultOn: true,
    defaultPublic: true,
  }),
  W('fs-delay-codes', 'Delay by Code', 'Flight Sked', 'chart', [
    '/flight-sked',
    '/flight-sked/flight-following',
  ]),
  W('fs-pag-utilization', 'PAG Utilization', 'Flight Sked', 'chart', [
    '/flight-sked',
  ]),
  W('fs-pending-requests', 'Pending Flight Requests', 'Flight Sked', 'list', [
    '/flight-sked/request',
  ]),
  W('fs-draft-status', 'Draft Sked', 'Flight Sked', 'kpi', [
    '/flight-sked/draft',
  ]),

  // ----------------------------------------------------------- Commercial
  W(
    'co-bookings-summary',
    'Bookings Summary',
    'Commercial',
    'kpi',
    ['/commercial/bookings'],
    { defaultOn: true }
  ),
  W('co-booked-weight', 'Booked Weight & Volume', 'Commercial', 'kpi', [
    '/commercial/bookings',
  ]),
  W(
    'co-revenue',
    'Shipment Revenue',
    'Commercial',
    'chart',
    ['/commercial/shipment-revenue', '/commercial/post-revenue'],
    { defaultOn: true }
  ),
  W('co-top-customers', 'Top Customers', 'Commercial', 'chart', [
    '/commercial/bookings',
  ]),
  W('co-allotment-usage', 'Allotment Usage', 'Commercial', 'list', [
    '/commercial/allotments',
  ]),
  W('co-orphan-bookings', 'Orphan Bookings', 'Commercial', 'kpi', [
    '/commercial/orphan-bookings',
  ]),
  W('co-awb-stock', 'AWB Stock', 'Commercial', 'kpi', [
    '/commercial/generate-awb',
  ]),
  W('co-awb-pipeline', 'AWB Status Pipeline', 'Commercial', 'chart', [
    '/commercial/awb-status',
  ]),
  W('co-partner-docs-expiring', 'Partner Docs Expiring', 'Commercial', 'list', [
    '/commercial/partners',
    '/references/partners',
  ]),

  // ----------------------------------------------------------- Flight Ops
  W(
    'fo-movement-status',
    'Movement Status',
    'Flight Ops',
    'kpi',
    ['/flight-ops/flt-movement'],
    { defaultOn: true }
  ),
  W('fo-block-hours', 'Block & Flight Hours', 'Flight Ops', 'chart', [
    '/flight-ops/flt-movement',
  ]),
  W('fo-fuel-summary', 'Fuel Summary', 'Flight Ops', 'kpi', [
    '/flight-ops/flt-movement',
  ]),
  W('fo-eodr-approval', 'eODR Approval', 'Flight Ops', 'kpi', [
    '/flight-ops/e-odr',
  ]),
  W('fo-missing-eodr', 'Missing eODR', 'Flight Ops', 'kpi', [
    '/flight-ops/missing-eodr',
  ]),
  W('fo-cpd-payment', 'CPD Payment', 'Flight Ops', 'kpi', ['/flight-ops/cpd']),
  W('fo-mvt-log', 'MVT Message Log', 'Flight Ops', 'list', [
    '/flight-ops/flt-movement-text',
  ]),

  // ----------------------------------------------------------- Dispatcher
  W(
    'dp-pickups-today',
    'Pickups Today',
    'Dispatcher',
    'kpi',
    ['/dispatcher/schedule'],
    { defaultOn: true }
  ),
  W('dp-transport-mode', 'Transport Mode', 'Dispatcher', 'chart', [
    '/dispatcher/schedule',
  ]),
  W('dp-unit-availability', 'Unit Availability', 'Dispatcher', 'kpi', [
    '/dispatcher/units',
  ]),
  W('dp-driver-duty', 'Driver Duty Hours', 'Dispatcher', 'list', [
    '/dispatcher/driver-monitor',
  ]),
  W('dp-license-expiring', 'Driver License Expiring', 'Dispatcher', 'list', [
    '/dispatcher/drivers',
  ]),

  // ------------------------------------------------------------- Technics
  W('tc-inventory-type', 'Inventory by Type', 'Technics', 'kpi', [
    '/technics/inventory',
  ]),
  W('tc-low-stock', 'Low Stock', 'Technics', 'list', ['/technics/inventory'], {
    defaultOn: true,
  }),
  W('tc-expiring-calibration', 'Expiry & Calibration Due', 'Technics', 'list', [
    '/technics/inventory',
  ]),
  W('tc-installed-aircraft', 'Installed on Aircraft', 'Technics', 'chart', [
    '/technics/inventory',
  ]),
  W('tc-pending-relocation', 'Pending Relocation', 'Technics', 'kpi', [
    '/technics/inventory',
  ]),
  W('tc-inventory-value', 'Inventory Value', 'Technics', 'kpi', [
    '/technics/inventory',
  ]),

  // --------------------------------------------------------- HR & Library
  W('hr-headcount', 'Headcount', 'HR & Library', 'chart', ['/hr/staff']),
  W(
    'hr-employee-docs-expiring',
    'Employee Docs Expiring',
    'HR & Library',
    'list',
    ['/hr/staff'],
    { defaultOn: true }
  ),
  W('hr-legal-docs', 'Legal Documents', 'HR & Library', 'kpi', [
    '/hr/legal-documents',
  ]),
  W(
    'lib-announcements',
    'Announcements',
    'HR & Library',
    'list',
    ['/library/announcements'],
    { defaultPublic: true }
  ),
  W('lib-wa-delivery', 'WhatsApp Delivery', 'HR & Library', 'kpi', [
    '/library/announcements',
  ]),

  // ------------------------------------------------------- Administration
  W(
    'ad-users-cards',
    'Users & Cards',
    'Administration',
    'kpi',
    ['/admin/access-management'],
    { defaultOn: true }
  ),
]

export const widgetById = (id: string) => widgetCatalog.find((w) => w.id === id)
