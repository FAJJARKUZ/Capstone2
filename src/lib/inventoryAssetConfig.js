/** Shared inventory / deployment field definitions and stable control numbers. */

export const DEPARTMENTS = [
  'FINANCE DEPARTMENT',
  'ACCOUNTING DEPARTMENT',
  'REGISTRAR DEPARTMENT',
  'HR DEPARTMENT',
  'CLINIC DEPARTMENT',
  'VFAS DEPARTMENT',
  'ORC / SPORTSCENTER DEPARTMENT',
  'MARKETING / LINKAGES DEPARTMENT',
  'OLIVARIAN ECHO OFFICE',
  'QUALITY ASSURANCE DEPARTMENT',
  'SECURITY DEPARTMENT',
  'NURSING DEPARTMENT',
  'PT / RT DEPARTMENT',
  'MASSCOM / PSYCHOLOGY DEPARTMENT',
  'CRIMINOLOGY AND DPA DEPARTMENT',
  'TESDA DEPARTMENT',
  'THRM DEPARTMENT',
  'EDUC DEPARTMENT',
  'OSA / SSG DEPARTMENT',
  'GRADUATE SCHOOL DEPARTMENT',
  'BUSINESS / ACCOUNTANCY / CUSTOM DEPARTMENT',
  'LABORATORY CUSTODIAN',
  'RESEARCH',
  'GUIDANCE DEPARTMENT',
  'CARE GIVING',
  'PE DEPARTMENT',
  'CORNER STORE',
  'AURELIOS PRINTING PRESS DEPARTMENT',
  'PEAC OFFICE',
  'CANTEEN',
  'IMS',
  'EXECUTIVE DEAN OFFICE',
  'PROPERTY CUSTODIAN / MOTOR POOL',
  'BOOKSTORE / SUPPLIES',
]

export const ASSET_TYPES = ['COMPUTER', 'PRINTER_SCANNER', 'UPS_AVR']

export const ASSET_TYPE_FIELDS = {
  COMPUTER: [
    'DEPARTMENT',
    'ASSET_USER',
    'CATEGORY',
    'MOUSE',
    'KEYBOARD',
    'PROCESSOR',
    'MOTHERBOARD',
    'RAM',
    'HARD DRIVE',
    'GRAPHIC CARD',
    'OPERATING SYSTEM',
    'OS LICENSES',
    'COLOR OF CASE',
    'POWER SUPPLY',
    'LOCATION',
    'DOP',
    'REMARKS',
  ],
  PRINTER_SCANNER: [
    'DEPARTMENT',
    'ASSET_USER',
    'CATEGORY',
    'PRINTER',
    'BRAND',
    'MODEL',
    'SERIAL_NUMBER',
    'LOCATION',
    'PURCHASE_DATE',
    'REMARKS',
  ],
  UPS_AVR: [
    'DEPARTMENT',
    'ASSET_USER',
    'CATEGORY',
    'BRAND',
    'MODEL',
    'SERIAL_NUMBER',
    'DATA_PORT',
    'PURCHASE_DATE',
    'REMARKS',
  ],
}

export const SCANNABLE_FIELDS = [
  'MOUSE',
  'KEYBOARD',
  'PROCESSOR',
  'MOTHERBOARD',
  'RAM',
  'HARD DRIVE',
  'GRAPHIC CARD',
  'OPERATING SYSTEM',
  'OS LICENSES',
  'COLOR OF CASE',
  'POWER SUPPLY',
  'LOCATION',
  'DOP',
  'PRINTER',
  'SERIAL_NUMBER',
  'BRAND',
  'MODEL',
  'USER',
  'DATA_PORT',
  'PURCHASE_DATE',
  'CATEGORY',
]

export const ALL_ASSET_COLUMNS = [
  'DEPARTMENT',
  'ASSET_USER',
  'CATEGORY',
  'MOUSE',
  'KEYBOARD',
  'PROCESSOR',
  'MOTHERBOARD',
  'RAM',
  'HARD DRIVE',
  'GRAPHIC CARD',
  'OPERATING SYSTEM',
  'OS LICENSES',
  'COLOR OF CASE',
  'POWER SUPPLY',
  'LOCATION',
  'DOP',
  'REMARKS',
  'PRINTER',
  'BRAND',
  'MODEL',
  'SERIAL_NUMBER',
  'USER',
  'DATA_PORT',
  'PURCHASE_DATE',
]

export function colToKey(col) {
  return String(col).toLowerCase().replace(/ /g, '_')
}

/** Keys that can be disposed (same component list as inventory form, excluding identity fields). */
export function getDisposableFieldKeys(assetType) {
  const t = assetType || 'COMPUTER'
  const fields = ASSET_TYPE_FIELDS[t] || ASSET_TYPE_FIELDS.COMPUTER
  return fields.map(colToKey).filter((k) => k !== 'department' && k !== 'asset_user')
}

/**
 * Stable control numbers: same department + asset_user sequence does not change when filters change.
 * Uses a global sort so Inventory and Asset Deployment always match.
 */
export function buildControlNumberMap(allItems) {
  const sorted = [...(allItems || [])].sort((a, b) => {
    const da = String(a.department || '').localeCompare(String(b.department || ''))
    if (da !== 0) return da
    const ua = String(a.asset_user || '').localeCompare(String(b.asset_user || ''))
    if (ua !== 0) return ua
    const ta = String(a.created_at || '')
    const tb = String(b.created_at || '')
    if (ta !== tb) return ta.localeCompare(tb)
    return String(a.id).localeCompare(String(b.id))
  })
  const counters = {}
  const map = {}
  sorted.forEach((item) => {
    const dept = String(item.department || '').trim().toUpperCase()
    const user = String(item.asset_user || 'UNASSIGNED').trim().toUpperCase()
    const group = `${dept}::${user}`
    counters[group] = (counters[group] || 0) + 1
    const cleanUser = String(item.asset_user || 'USER').replace(/\s+/g, '')
    const serial = String(counters[group]).padStart(3, '0')
    map[item.id] = `${cleanUser}${serial}`
  })
  return map
}
