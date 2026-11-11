import { adminWidgets } from './admin'
import { commercialWidgets } from './commercial'
import { companyWidgets } from './company'
import { dispatcherWidgets } from './dispatcher'
import { flightOpsWidgets } from './flight-ops'
import { flightSkedWidgets } from './flight-sked'
import { technicsWidgets } from './technics'
import { type WidgetComponents } from './types'

export const widgetComponents: WidgetComponents = {
  ...flightSkedWidgets,
  ...commercialWidgets,
  ...flightOpsWidgets,
  ...dispatcherWidgets,
  ...technicsWidgets,
  ...companyWidgets,
  ...adminWidgets,
}
