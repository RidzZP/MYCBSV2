import JsBarcode from 'jsbarcode'
import {
  formatAwb,
  normalizeAwb,
  validateAwb,
} from '@/features/commercial/data/awb'
import {
  type AwbLabelFormValues,
  type AwbLabelItem,
  type FormErrors,
} from './types'

export function validateAwbLabelForm(values: AwbLabelFormValues): FormErrors {
  const errors: FormErrors = {}

  // AWB validation
  const normalized = normalizeAwb(values.awbNumber || '')
  if (!normalized) {
    errors.awbNumber = 'AWB Number is required (e.g. 585-12345678)'
  } else {
    const issue = validateAwb(normalized)
    if (issue === 'length') {
      errors.awbNumber =
        'Invalid format! AWB must be 11 digits (e.g. 585-12345678)'
    } else if (issue === 'checkDigit') {
      errors.awbNumber = 'Invalid AWB Digit (Modulo 7 mismatch)'
    }
  }

  // Origin & Destination
  const origin = (values.origin || '').trim()
  if (!origin) {
    errors.origin = 'Origin is required'
  } else if (!/^[A-Za-z]{3}$/.test(origin)) {
    errors.origin = 'Origin must be 3 letters (e.g. CGK)'
  }

  const destination = (values.destination || '').trim()
  if (!destination) {
    errors.destination = 'Destination is required'
  } else if (!/^[A-Za-z]{3}$/.test(destination)) {
    errors.destination = 'Destination must be 3 letters (e.g. SIN)'
  }

  // Total Cargo (MAWB Pcs)
  const pcs = Number(values.totalPieces)
  if (!values.totalPieces && values.totalPieces !== 0) {
    errors.totalPieces = 'Total cargo is required'
  } else if (Number.isNaN(pcs) || pcs < 1 || pcs > 999) {
    errors.totalPieces = 'Total cargo must be between 1 to 999'
  }

  // Copies
  const start = Number(values.startCopy)
  const total = Number(values.totalCopies)

  if (!values.startCopy) {
    errors.startCopy = 'Start copy is required'
  } else if (Number.isNaN(start) || start < 1) {
    errors.startCopy = 'Start copy must be at least 1'
  }

  if (!values.totalCopies) {
    errors.totalCopies = 'Total copies is required'
  } else if (Number.isNaN(total) || total < 1) {
    errors.totalCopies = 'Total copies must be at least 1'
  } else if (total > 20) {
    errors.totalCopies = 'Total copies cannot exceed 20'
  } else if (!Number.isNaN(start) && total < start) {
    errors.totalCopies =
      'Total copies must be greater than or equal to Start Copy'
  }

  return errors
}

/** Generates clean SVG markup for a Code 128 barcode */
export function generateBarcodeSvg(value: string): string {
  try {
    const svgNode = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'svg'
    )
    JsBarcode(svgNode, formatAwb(value), {
      format: 'CODE128',
      width: 2,
      height: 60,
      displayValue: false,
      margin: 0,
    })
    return new XMLSerializer().serializeToString(svgNode)
  } catch (err) {
    console.error('Barcode generation error:', err)
    return ''
  }
}

/** Prepares array of printable label items based on validated values */
export function buildLabelItems(values: AwbLabelFormValues): AwbLabelItem[] {
  const start = Math.max(1, Number(values.startCopy) || 1)
  const total = Math.max(start, Number(values.totalCopies) || 1)
  const formattedAwb = formatAwb(values.awbNumber)
  const barcodeSvg = generateBarcodeSvg(formattedAwb)

  const items: AwbLabelItem[] = []
  for (let i = start; i <= total; i++) {
    items.push({
      awbNumber: formattedAwb,
      origin: (values.origin || '').trim().toUpperCase(),
      destination: (values.destination || '').trim().toUpperCase(),
      totalPieces: values.totalPieces,
      startCopy: i,
      endCopy: total,
      remarks: (values.remarks || '').trim(),
      barcodeSvg,
    })
  }
  return items
}

const escapeHtml = (s: string | number) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[c]};`
  )

/** Triggers dedicated popup print layout matching legacy AWBLabel.aspx */
export function printAwbLabels(labels: AwbLabelItem[]) {
  if (!labels.length) return

  const logoUrl = '/images/MYINDOlogo.jpg'

  const labelsHtml = labels
    .map(
      (item) => `
      <div class="label-card">
        <div class="header-logo">
          <img src="${logoUrl}" alt="MYINDO Logo" onerror="this.style.display='none'" />
        </div>
        <div class="barcode-container">
          ${item.barcodeSvg}
        </div>
        <div class="section">
          <div class="title">MASTER AIRWAYBILL.</div>
          <div class="data-awb">${escapeHtml(item.awbNumber)}</div>
        </div>
        <div class="section row-split">
          <div>
            <div class="title">ORIGIN</div>
            <div class="data-detail">${escapeHtml(item.origin)}</div>
          </div>
          <div>
            <div class="title">DESTINATION</div>
            <div class="data-detail">${escapeHtml(item.destination)}</div>
          </div>
          <div>
            <div class="title">MAWB PCS</div>
            <div class="data-detail">${escapeHtml(item.totalPieces)}</div>
          </div>
        </div>
        <div class="section remarks-box">
          <div class="title">REMARKS</div>
          <div class="remarks-content">${escapeHtml(item.remarks)}</div>
        </div>
        <div class="section footer-copy">
          copy ${escapeHtml(item.startCopy)} of ${escapeHtml(item.endCopy)}
        </div>
      </div>
    `
    )
    .join('')

  const printHtml = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Print AWB Labels — ${escapeHtml(labels[0].awbNumber)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: Arial, Helvetica, sans-serif;
      margin: 12px;
      padding: 0;
      color: #000;
      background: #fff;
    }
    .labels-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 16px;
      page-break-inside: auto;
    }
    .label-card {
      border: 2px solid #000;
      padding: 12px;
      page-break-inside: avoid;
      break-inside: avoid;
      display: flex;
      flex-direction: column;
      background: #fff;
    }
    .header-logo {
      text-align: center;
      margin-bottom: 8px;
    }
    .header-logo img {
      max-width: 220px;
      max-height: 48px;
      object-fit: contain;
    }
    .barcode-container {
      display: flex;
      justify-content: center;
      align-items: center;
      margin: 6px 0 10px 0;
    }
    .barcode-container svg {
      max-width: 100%;
      height: 60px;
    }
    .section {
      border-top: 1.5px solid #000;
      padding: 6px 0;
    }
    .title {
      font-size: 11px;
      font-weight: bold;
      letter-spacing: 0.5px;
      color: #111;
    }
    .data-awb {
      font-size: 26px;
      font-weight: 900;
      text-align: center;
      letter-spacing: 1.5px;
      margin: 4px 0;
    }
    .row-split {
      display: flex;
      justify-content: space-between;
      text-align: center;
      padding: 8px 12px;
    }
    .data-detail {
      font-size: 20px;
      font-weight: bold;
      margin-top: 2px;
    }
    .remarks-box {
      min-height: 60px;
      padding: 6px 0;
    }
    .remarks-content {
      font-size: 13px;
      white-space: pre-wrap;
      word-break: break-word;
      margin-top: 3px;
    }
    .footer-copy {
      text-align: right;
      font-size: 11px;
      font-style: italic;
      padding-top: 4px;
    }
    @media print {
      body { margin: 0; padding: 8px; }
      .labels-grid { gap: 12px; }
      @page { margin: 10mm; size: A4 portrait; }
    }
  </style>
</head>
<body>
  <div class="labels-grid">
    ${labelsHtml}
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() {
        window.print();
      }, 250);
    };
  </script>
</body>
</html>`

  const printWindow = window.open('', '_blank')
  if (!printWindow) return
  printWindow.document.write(printHtml)
  printWindow.document.close()
}
