import { format, parseISO } from 'date-fns'
import { durationText, minutesBetween, timePart } from '../data/logic'
import { tripCost, tripKm } from '../data/monitor'
import { type DailyReport, type Driver, type Unit } from '../data/types'

const esc = (s: string) =>
  s.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!
  )
const rp = (n: number) => (n ? n.toLocaleString('id-ID') : '')

/**
 * Driver Daily Report: one paper form per report (legacy pdfMake A4
 * landscape), rendered as printable HTML. Returns false if the pop-up is blocked.
 */
export function printDailyReports(
  reports: DailyReport[],
  drivers: Driver[],
  units: Unit[],
  start: string,
  end: string
) {
  const pages = reports
    .map((r) => {
      const d = drivers.find((x) => x.id === r.driverId)
      const u = units.find((x) => x.id === r.unitId)
      const kms = r.trips.flatMap((t) => [t.kmStart, t.kmEnd])
      const totalKm = kms.length ? Math.max(...kms) - Math.min(...kms) : 0
      const sum = (k: 'fuel' | 'toll' | 'parking' | 'other') =>
        r.trips.reduce((s, t) => s + t[k], 0)
      const rows = r.trips
        .map(
          (t, i) =>
            `<tr><td>${i + 1}</td><td>${esc(t.tripName)}</td><td>${timePart(t.departedAt)}</td><td>${timePart(t.arrivedAt)}</td><td>${t.kmStart}</td><td>${t.kmEnd}</td><td>${tripKm(t)}</td><td>${rp(t.fuel)}</td><td>${rp(t.toll)}</td><td>${rp(t.parking)}</td><td>${rp(t.other)}</td><td>${esc(t.address)}</td><td>${esc(t.remarks)}</td></tr>`
        )
        .join('')
      const filler = Array.from(
        { length: Math.max(0, 12 - r.trips.length) },
        () => `<tr>${'<td>&nbsp;</td>'.repeat(13)}</tr>`
      ).join('')
      return `<section>
<h2>LAPORAN HARIAN DRIVER</h2>
<table class="head"><tr><td>Nama Driver</td><td>: ${esc(d?.driverName ?? '-')}</td><td>Tanggal</td><td>: ${format(parseISO(r.reportDate), 'dd MMM yyyy')}</td></tr>
<tr><td>No. Polisi</td><td>: ${esc(u?.plateNumber ?? '-')}</td><td>Jam Masuk / Pulang</td><td>: ${r.inAt ? timePart(r.inAt) : '-'} / ${r.outAt ? timePart(r.outAt) : '-'}${r.inAt && r.outAt ? ` (${durationText(minutesBetween(r.inAt, r.outAt))})` : ''}</td></tr>
<tr><td>Status</td><td>: ${r.status}</td><td>Alasan Lembur</td><td>: ${esc(r.overtimeReason || '-')}</td></tr></table>
<table class="grid"><thead><tr><th>No</th><th>Crew / Tujuan</th><th>Berangkat</th><th>Tiba</th><th>KM Awal</th><th>KM Akhir</th><th>Jarak</th><th>BBM</th><th>Tol</th><th>Parkir</th><th>Lain</th><th>Alamat</th><th>Ket.</th></tr></thead>
<tbody>${rows}${filler}</tbody>
<tfoot><tr><th colspan="6">TOTAL</th><th>${totalKm}</th><th>${rp(sum('fuel'))}</th><th>${rp(sum('toll'))}</th><th>${rp(sum('parking'))}</th><th>${rp(sum('other'))}</th><th colspan="2">Total biaya: ${rp(r.trips.reduce((s, t) => s + tripCost(t), 0))}</th></tr></tfoot></table>
<table class="sign"><tr><td>Driver<br/><br/><br/>${esc(d?.driverName ?? '')}</td><td>Dispatcher<br/><br/><br/>${r.status === 'APPROVED' ? esc(r.reviewedBy ?? '') : ''}</td></tr></table>
</section>`
    })
    .join('')
  const w = window.open('', '_blank')
  if (!w) return false
  w.document
    .write(`<!doctype html><html><head><title>DriverDailyReport_${start}_${end}</title>
<style>@page{size:A4 landscape;margin:12mm}body{font-family:Arial,sans-serif;font-size:11px}section{page-break-after:always}h2{text-align:center;margin:0 0 8px}
table{border-collapse:collapse;width:100%}.head td{padding:2px 4px}.grid{margin-top:8px}.grid th,.grid td{border:1px solid #555;padding:3px;text-align:left}
.grid thead th,.grid tfoot th{background:#e5e5e5}.sign{margin-top:16px}.sign td{width:50%;text-align:center;vertical-align:top;height:70px}</style></head>
<body>${pages}<script>window.onload=function(){window.print()}</script></body></html>`)
  w.document.close()
  return true
}
