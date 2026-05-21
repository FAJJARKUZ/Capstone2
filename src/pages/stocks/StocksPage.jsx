import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { Card, CardTitle } from '../../components/ui/Card'
import * as stocksApi from '../../lib/api/stocks'
import * as inventoryApi from '../../lib/api/inventory'

const STOCK_AVAILABILITY_OPTIONS = [
  { value: '', label: 'Set stock…' },
  { value: 'in_stock', label: 'In stock' },
  { value: 'low_stock', label: 'Low stock' },
  { value: 'out_of_stock', label: 'Out of stock' },
]

function stockAvailabilityLabel(value) {
  if (!value) return '—'
  const o = STOCK_AVAILABILITY_OPTIONS.find((x) => x.value === value)
  return o?.label ?? value
}

function requestStatusBadge(requestStatus, legacyAvailability) {
  const s = requestStatus || legacyAvailability
  if (s === 'approved' || legacyAvailability === 'approved') {
    return <span className="inline-flex px-2 py-1 rounded-lg text-xs font-medium bg-green-100 text-green-800">Approved</span>
  }
  if (s === 'declined' || s === 'rejected' || legacyAvailability === 'declined') {
    return <span className="inline-flex px-2 py-1 rounded-lg text-xs font-medium bg-red-100 text-red-800">Declined</span>
  }
  return <span className="inline-flex px-2 py-1 rounded-lg text-xs font-medium bg-amber-100 text-amber-800">Pending</span>
}

export function StocksPage() {
  const { role } = useAuth()
  const isBookstore = role === 'BOOKSTORE'
  const isAdmin = role === 'ADMIN'

  const [requests, setRequests] = useState([])
  const [disposedItems, setDisposedItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [reqs, disposed] = await Promise.all([
        stocksApi.fetchStockRequests().catch(() => []),
        isAdmin
          ? inventoryApi
              .fetchInventoryItems({ includeDisposed: true })
              .then((items) => items.filter((item) => item.disposed_components && item.disposed_components.length > 0))
              .catch(() => [])
          : Promise.resolve([]),
      ])
      setRequests(reqs)
      setDisposedItems(disposed)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [isAdmin])

  useEffect(() => {
    load()
  }, [load])

  async function handleRetainItem(id, component) {
    setError('')
    try {
      await inventoryApi.retainInventoryItemComponents(id, [component])
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  async function handleSupplierStockChange(id, stock_availability) {
    setError('')
    try {
      await stocksApi.updateStockRequest(id, { stock_availability: stock_availability || null })
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  async function handleSupplierDecision(id, decision) {
    setError('')
    try {
      await stocksApi.updateStockRequest(id, {
        request_status: decision,
        availability: decision === 'approved' ? 'approved' : 'declined',
      })
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-school-700">Stocks</h1>
      <p className="text-gray-600">
        {isBookstore
          ? 'Supplier view: set stock availability and approve or decline MIS equipment requests.'
          : 'Monitor equipment requests and disposed assets.'}
      </p>

      {error && (
        <div className="rounded-xl bg-red-50 text-red-600 p-4 text-sm">{error}</div>
      )}

      {isBookstore && (
        <Card>
          <CardTitle>Supplier — MIS equipment requests</CardTitle>
          <p className="text-sm text-gray-600 mb-4">
            For each request from the Administrator, indicate whether you have stock, then approve or decline the request.
          </p>
          {loading ? (
            <p className="text-gray-600">Loading...</p>
          ) : requests.length === 0 ? (
            <p className="text-gray-600">No requests yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-gray-600">
                    <th className="pb-3 pr-4">Item</th>
                    <th className="pb-3 pr-4">Qty</th>
                    <th className="pb-3 pr-4">Stock at supplier</th>
                    <th className="pb-3 pr-4">Decision</th>
                    <th className="pb-3 pr-4">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((r) => {
                    const rs = r.request_status
                    const pending = !rs || rs === 'pending'
                    return (
                      <tr key={r.id} className="border-b border-gray-100">
                        <td className="py-3 pr-4 font-medium">{r.item_name ?? '—'}</td>
                        <td className="py-3 pr-4">{r.quantity ?? '—'}</td>
                        <td className="py-3 pr-4">
                          <div className="flex flex-col gap-1">
                            <span className="text-xs text-gray-500">{stockAvailabilityLabel(r.stock_availability)}</span>
                            {pending && (
                              <select
                                className="max-w-[180px] px-2 py-1.5 border border-gray-200 rounded text-xs"
                                value={r.stock_availability ?? ''}
                                onChange={(e) => handleSupplierStockChange(r.id, e.target.value)}
                              >
                                {STOCK_AVAILABILITY_OPTIONS.map((o) => (
                                  <option key={o.value || 'unset'} value={o.value}>
                                    {o.label}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        </td>
                        <td className="py-3 pr-4">{requestStatusBadge(rs, r.availability)}</td>
                        <td className="py-3 pr-4">
                          {pending ? (
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                className="px-2 py-1 bg-green-600 hover:bg-green-700 text-white rounded text-xs"
                                onClick={() => handleSupplierDecision(r.id, 'approved')}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                className="px-2 py-1 bg-gray-700 hover:bg-gray-800 text-white rounded text-xs"
                                onClick={() => handleSupplierDecision(r.id, 'declined')}
                              >
                                Decline
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-gray-500">—</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {isAdmin && (
        <Card>
          <CardTitle>Equipment &amp; supply requests</CardTitle>
          <p className="text-sm text-gray-600 mb-3">
            Requests created from <strong>Shop</strong> appear here. Bookstore updates stock and approves or declines.
          </p>
          {loading ? (
            <p className="text-gray-600">Loading...</p>
          ) : requests.length === 0 ? (
            <p className="text-gray-600">No supply requests.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-gray-600">
                    <th className="pb-3 pr-4">Item</th>
                    <th className="pb-3 pr-4">Quantity</th>
                    <th className="pb-3 pr-4">Supplier stock</th>
                    <th className="pb-3 pr-4">Decision</th>
                    <th className="pb-3 pr-4">Legacy status</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((r) => (
                    <tr key={r.id} className="border-b border-gray-100">
                      <td className="py-3 pr-4">{r.item_name ?? r.id}</td>
                      <td className="py-3 pr-4">{r.quantity ?? '—'}</td>
                      <td className="py-3 pr-4">{stockAvailabilityLabel(r.stock_availability)}</td>
                      <td className="py-3 pr-4">{requestStatusBadge(r.request_status, r.availability)}</td>
                      <td className="py-3 pr-4">{r.availability ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {isAdmin && (
        <Card>
          <CardTitle>Disposed items</CardTitle>
          {loading ? (
            <p className="text-gray-600">Loading...</p>
          ) : disposedItems.length === 0 ? (
            <p className="text-gray-600">No disposed items.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-gray-600">
                    <th className="pb-3 pr-4">Component</th>
                    <th className="pb-3 pr-4">Asset user</th>
                    <th className="pb-3 pr-4">Department</th>
                    <th className="pb-3 pr-4">Asset type</th>
                    <th className="pb-3 pr-4">Disposed date</th>
                    <th className="pb-3 pr-4">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {disposedItems
                    .flatMap((item) =>
                      item.disposed_components.map((component) => ({
                        id: `${item.id}-${component}`,
                        component,
                        item,
                        disposed_at: item.updated_at,
                      }))
                    )
                    .map((disposedComponent) => (
                      <tr key={disposedComponent.id} className="border-b border-gray-100">
                        <td className="py-3 pr-4">{disposedComponent.component.replaceAll('_', ' ').toUpperCase()}</td>
                        <td className="py-3 pr-4">{disposedComponent.item.asset_user || '—'}</td>
                        <td className="py-3 pr-4">{disposedComponent.item.department}</td>
                        <td className="py-3 pr-4">{disposedComponent.item.asset_type || 'COMPUTER'}</td>
                        <td className="py-3 pr-4">
                          {disposedComponent.disposed_at ? new Date(disposedComponent.disposed_at).toLocaleDateString() : '—'}
                        </td>
                        <td className="py-3 pr-4">
                          <button
                            type="button"
                            onClick={() => handleRetainItem(disposedComponent.item.id, disposedComponent.component)}
                            className="px-2 py-1 bg-school-600 hover:bg-school-700 text-white rounded text-xs"
                          >
                            RETAIN
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  )
}
