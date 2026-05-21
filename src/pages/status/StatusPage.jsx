import { useState, useEffect } from 'react'
import { Card, CardTitle } from '../../components/ui/Card'
import { Highlight } from '../../components/ui/Highlight'
import { Select } from '../../components/ui/Select'
import * as clearancesApi from '../../lib/api/clearances'

const STATUS_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
]

export function StatusPage() {
  const [statusFilter, setStatusFilter] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [clearances, setClearances] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const filteredClearances = clearances.filter((c) => {
    const term = searchQuery.trim().toLowerCase()
    if (!term) return true
    return [c.request_type, c.description, c.status]
      .some((value) => String(value ?? '').toLowerCase().includes(term))
  })

  useEffect(() => {
    const loadData = async () => {
      setLoading(true)
      setError('')
      try {
        const data = await clearancesApi.fetchClearances({ status: statusFilter || undefined })
        setClearances(data)
      } catch (e) {
        setError(e.message)
        setClearances([])
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [statusFilter])

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-school-700">Status</h1>
      <p className="text-gray-600">Track approval and clearance statuses.</p>

      <Card>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <Select
            label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={STATUS_OPTIONS}
            className="max-w-xs"
          />
          <div className="flex items-center gap-2">
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search statuses..."
              className="w-64 px-3 py-2 border border-gray-300 rounded text-sm focus:border-school-500 focus:ring-school-100 focus:outline-none"
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery('')} className="text-gray-600 hover:text-gray-800 text-sm">
                Clear
              </button>
            )}
          </div>
        </div>
      </Card>

      {error && (
        <div className="rounded-xl bg-red-50 text-red-600 p-4 text-sm">{error}</div>
      )}

      <Card>
        <CardTitle>Clearance status</CardTitle>
        {loading ? (
          <p className="text-gray-600">Loading...</p>
        ) : clearances.length === 0 ? (
          <p className="text-gray-600">No records.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-gray-600">
                  <th className="pb-3 pr-4">Type</th>
                  <th className="pb-3 pr-4">Description</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 pr-4">Reviewed</th>
                </tr>
              </thead>
              <tbody>
                {filteredClearances.map((c) => (
                  <tr key={c.id} className="border-b border-gray-100">
                    <td className="py-3 pr-4"><Highlight text={c.request_type ?? '—'} query={searchQuery} /></td>
                    <td className="py-3 pr-4"><Highlight text={c.description ?? '—'} query={searchQuery} /></td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex px-2 py-1 rounded-lg text-xs font-medium ${
                          c.status === 'approved'
                            ? 'bg-green-100 text-green-800'
                            : c.status === 'rejected'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      {c.reviewed_at ? new Date(c.reviewed_at).toLocaleString() : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
