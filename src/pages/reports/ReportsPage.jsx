import { useState, useEffect, useMemo, useCallback } from 'react'
import { Card, CardTitle } from '../../components/ui/Card'
import * as reportsApi from '../../lib/api/reports'
import * as deploymentApi from '../../lib/api/deployments'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/** Local calendar date YYYY-MM-DD from an ISO timestamp */
function localDateKey(ts) {
  if (!ts) return null
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return null
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function monthPrefix(year, monthIndex) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`
}

function buildCalendarEvents(deployments, clearances, inventoryItems, year, monthIndex) {
  const prefix = monthPrefix(year, monthIndex)
  const byDay = {}

  const add = (dayNum, evt) => {
    if (!byDay[dayNum]) byDay[dayNum] = []
    byDay[dayNum].push(evt)
  }

  ;(deployments || []).forEach((d) => {
    const ts = d.deployed_date || d.updated_at || d.created_at
    const key = localDateKey(ts)
    if (!key || !key.startsWith(prefix)) return
    const day = Number(key.slice(8, 10))
    add(day, {
      key: `dep-${d.id}-${ts}`,
      category: 'deployment',
      title: 'Deployment',
      lines: [d.asset_name || 'Asset', d.department || '—', d.serial_number ? `#${d.serial_number}` : null].filter(Boolean),
    })
  })

  ;(clearances || []).forEach((c) => {
    const createdKey = localDateKey(c.created_at)
    if (createdKey && createdKey.startsWith(prefix)) {
      const day = Number(createdKey.slice(8, 10))
      add(day, {
        key: `clr-new-${c.id}`,
        category: 'tracking',
        title: 'Tracking: submitted',
        lines: [c.request_type || 'Request', (c.description || '').slice(0, 80) + (c.description?.length > 80 ? '…' : '')],
      })
    }

    if (c.reviewed_at && (c.status === 'approved' || c.status === 'rejected')) {
      const rk = localDateKey(c.reviewed_at)
      if (rk && rk.startsWith(prefix)) {
        const day = Number(rk.slice(8, 10))
        const done = c.status === 'approved' ? 'Approved' : 'Declined'
        add(day, {
          key: `clr-done-${c.id}`,
          category: 'done',
          title: `Tracking: ${done}`,
          lines: [c.request_type || 'Request', c.reviewed_notes ? `Note: ${String(c.reviewed_notes).slice(0, 60)}` : null].filter(Boolean),
        })
      }
    }
  })

  ;(inventoryItems || []).forEach((item) => {
    const ts = item.updated_at || item.created_at
    const key = localDateKey(ts)
    if (!key || !key.startsWith(prefix)) return
    const day = Number(key.slice(8, 10))
    const user = item.asset_user || '—'
    const dept = item.department || '—'
    const type = item.asset_type || 'COMPUTER'
    const ca = item.created_at ? new Date(item.created_at).getTime() : 0
    const ua = item.updated_at ? new Date(item.updated_at).getTime() : 0
    const title = ua - ca < 5000 ? 'Inventory: recorded' : 'Inventory: updated'
    add(day, {
      key: `inv-${item.id}-${ts}`,
      category: 'inventory',
      title,
      lines: [type.replace(/_/g, ' '), `${user} · ${dept}`],
    })
  })

  Object.keys(byDay).forEach((d) => {
    byDay[d].sort((a, b) => a.title.localeCompare(b.title))
  })

  return byDay
}

const categoryStyles = {
  deployment: 'bg-school-50 text-school-800 border-school-200',
  inventory: 'bg-blue-50 text-blue-900 border-blue-200',
  tracking: 'bg-amber-50 text-amber-900 border-amber-200',
  done: 'bg-green-50 text-green-900 border-green-200',
}

export function ReportsPage() {
  const [currentDate, setCurrentDate] = useState(() => new Date())
  const [deployments, setDeployments] = useState([])
  const [clearances, setClearances] = useState([])
  const [inventoryItems, setInventoryItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError('')
    const results = await Promise.allSettled([
      deploymentApi.fetchDeployments(),
      reportsApi.fetchClearanceReport(),
      reportsApi.fetchInventoryReport(),
    ])
    const [depRes, clrRes, invRes] = results
    if (depRes.status === 'fulfilled') setDeployments(depRes.value || [])
    else setDeployments([])
    if (clrRes.status === 'fulfilled') setClearances(clrRes.value || [])
    else setClearances([])
    if (invRes.status === 'fulfilled') setInventoryItems(invRes.value || [])
    else setInventoryItems([])

    const errs = results.filter((r) => r.status === 'rejected').map((r) => r.reason?.message || 'Error')
    if (errs.length === results.length) {
      setError(errs[0] || 'Could not load reports.')
    } else if (errs.length) {
      setError(`Some data could not load: ${errs.join(' ')}`)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const year = currentDate.getFullYear()
  const monthIndex = currentDate.getMonth()

  const eventsByDay = useMemo(
    () => buildCalendarEvents(deployments, clearances, inventoryItems, year, monthIndex),
    [deployments, clearances, inventoryItems, year, monthIndex]
  )

  const getDaysInMonth = (date) => new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  const getFirstDayOfMonth = (date) => new Date(date.getFullYear(), date.getMonth(), 1).getDay()

  const daysInMonth = getDaysInMonth(currentDate)
  const firstDayOfMonth = getFirstDayOfMonth(currentDate)
  const days = []

  for (let i = 0; i < firstDayOfMonth; i++) {
    days.push(null)
  }
  for (let i = 1; i <= daysInMonth; i++) {
    days.push(i)
  }

  const today = new Date()
  const isToday = (day) =>
    day &&
    today.getFullYear() === year &&
    today.getMonth() === monthIndex &&
    today.getDate() === day

  const getEventsForDay = (day) => {
    if (!day) return []
    return eventsByDay[day] || []
  }

  const prevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))
  const nextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))
  const goToday = () => setCurrentDate(new Date())

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-school-700">Reports</h1>
      <p className="text-gray-600">
        Calendar shows activity for the selected month: deployments, inventory changes (updated or newly recorded), tracking submissions, and completed approvals or declines (dated when finished).
      </p>

      <Card>
        <CardTitle className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={prevMonth}
              className="px-3 py-2 bg-gray-200 hover:bg-gray-300 text-gray-900 rounded text-sm transition-all"
            >
              ← Prev
            </button>
            <h2 className="text-lg font-semibold min-w-[200px] text-center">
              {MONTHS[currentDate.getMonth()]} {currentDate.getFullYear()}
            </h2>
            <button
              type="button"
              onClick={nextMonth}
              className="px-3 py-2 bg-gray-200 hover:bg-gray-300 text-gray-900 rounded text-sm transition-all"
            >
              Next →
            </button>
            <button
              type="button"
              onClick={goToday}
              className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded text-sm border border-gray-200"
            >
              Today
            </button>
          </div>
          <button
            type="button"
            onClick={loadAll}
            className="px-4 py-2 bg-school-600 hover:bg-school-700 text-white rounded text-sm transition-all"
          >
            Refresh
          </button>
        </CardTitle>

        <div className="flex flex-wrap gap-4 mb-4 text-xs">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded border bg-school-50 border-school-200" /> Deployment
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded border bg-blue-50 border-blue-200" /> Inventory
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded border bg-amber-50 border-amber-200" /> Tracking submitted
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded border bg-green-50 border-green-200" /> Tracking done
          </span>
        </div>

        {error && (
          <div className="mb-4 bg-amber-50 border border-amber-200 text-amber-900 p-3 rounded text-sm">{error}</div>
        )}

        {loading ? (
          <div className="p-8 text-center text-gray-500">Loading calendar…</div>
        ) : (
          <div className="grid grid-cols-7 gap-2">
            {DAYS.map((day) => (
              <div key={day} className="p-2 text-center font-semibold text-sm text-gray-700 bg-gray-50 rounded">
                {day}
              </div>
            ))}

            {days.map((day, idx) => {
              const events = day ? getEventsForDay(day) : []
              const todayCell = isToday(day)
              return (
                <div
                  key={idx}
                  className={`min-h-[160px] p-2 border rounded text-left ${
                    day
                      ? todayCell
                        ? 'bg-school-50/40 border-school-300 ring-1 ring-school-200'
                        : 'bg-white border-gray-200 hover:bg-gray-50 transition-colors'
                      : 'bg-gray-50 border-transparent'
                  }`}
                >
                  {day && (
                    <>
                      <div className={`font-bold text-sm mb-1 ${todayCell ? 'text-school-800' : 'text-gray-900'}`}>
                        {day}
                        {todayCell && <span className="ml-1 text-[10px] font-normal text-school-600">Today</span>}
                      </div>
                      <div className="space-y-1 max-h-[120px] overflow-y-auto">
                        {events.length === 0 ? (
                          <p className="text-xs text-gray-400">—</p>
                        ) : (
                          events.map((evt) => (
                            <div
                              key={evt.key}
                              className={`text-[11px] leading-tight p-1.5 rounded border break-words ${categoryStyles[evt.category] || 'bg-gray-50 border-gray-200'}`}
                            >
                              <div className="font-semibold">{evt.title}</div>
                              {evt.lines.map((line, i) => (
                                <div key={i} className="opacity-90 truncate" title={line}>
                                  {line}
                                </div>
                              ))}
                            </div>
                          ))
                        )}
                      </div>
                    </>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </Card>
    </div>
  )
}
