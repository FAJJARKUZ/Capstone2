import { useAuth } from '../../contexts/AuthContext'
import { ROLE_LABELS } from '../../config/roles'
import { Card } from '../../components/ui/Card'
import { useEffect, useState } from 'react'
import * as reportsApi from '../../lib/api/reports'
import * as stocksApi from '../../lib/api/stocks'
import * as deploymentsApi from '../../lib/api/deployments'
import * as clearancesApi from '../../lib/api/clearances'

export function DashboardPage() {
  const { user, role } = useAuth()
  const name = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User'
  const [feed, setFeed] = useState([])
  const [loading, setLoading] = useState(true)

  const excludedIds = [
    'b08593ec-e5c8-4ea6-9ca2-d167d45257f4',
    '97c11194-3291-4c8b-a637-27f65a025408',
    '2becd91c-74a5-4d73-98ad-72e9dac42303',
    '4a2edd16-6343-46d2-9011-2a79958c0995',
    '331a1d32-ddb8-4e6e-bc54-091c338d8bc0',
    'fe0b445d-dc19-429b-951e-09db7c7dbede',
    'c7156fac-2fa4-4bfe-8187-66b8796c022c',
    'd504c455-c945-4b67-99c2-d02c8fba4f7d',
    '3888b00e-9642-40a8-bda3-e1328f0f6f91',
    'c3391d51-6604-47ed-af74-debaef850bd4'
  ]

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      try {
        const [inventory, restock, deployments, clearances] = await Promise.all([
          reportsApi.fetchInventoryReport(),
          stocksApi.fetchRestockList(),
          deploymentsApi.fetchDeployments(),
          clearancesApi.fetchClearances({ status: 'pending' }),
        ])

        if (cancelled) return

        const items = []

        // Inventory summary
        items.push({
          id: 'inv-summary',
          type: 'inventory',
          title: 'Inventory Overview',
          gist: `Total items: ${inventory.length}`,
          details: `Distinct records: ${inventory.length}`,
        })

        // Low stock
        const filteredRestock = restock.filter(r => !excludedIds.includes(r.id))
        items.push({
          id: 'low-stock',
          type: 'stock',
          title: 'Low Stock Alert',
          gist: `${filteredRestock.length} item(s) low on stock`,
          details: filteredRestock.slice(0, 5).map((r) => `${r.name ?? r.item_name ?? r.id} (${r.quantity ?? '—'})`).join(', '),
        })

        // Recent deployments
        const filteredDeployments = deployments.filter(d => !excludedIds.includes(d.id))
        items.push({
          id: 'deployments',
          type: 'deploy',
          title: 'Recent Deployments',
          gist: `${filteredDeployments.slice(0, 5).length} recent deployment(s)`,
          details: filteredDeployments.slice(0, 5).map((d) => `${d.receiver ?? d.assignee ?? d.id} — ${d.asset_name ?? d.item_name ?? ''}`).join('; '),
        })

        // Pending clearances
        const filteredClearances = clearances.filter(c => !excludedIds.includes(c.id))
        items.push({
          id: 'clearances',
          type: 'clearance',
          title: 'Pending Approvals',
          gist: `${filteredClearances.length} pending clearance(s)`,
          details: filteredClearances.slice(0, 5).map((c) => `${c.requester ?? c.user_email ?? c.id}`).join(', '),
        })

        setFeed(items)
      } catch (e) {
        console.error(e)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800 p-6">
      <div className="max-w-4xl mx-auto mb-6">
        <h1 className="text-3xl font-bold text-school-700 mb-2">News Feed</h1>
        <p className="text-gray-600">Overview and recent activity for your inventory system.</p>
      </div>

      <div className="max-w-4xl mx-auto">
        {loading ? (
          <p className="text-gray-600">Loading feed...</p>
        ) : (
          <div className="space-y-4">
            {feed.map((f) => (
              <Card key={f.id}>
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-school-700">{f.title}</h3>
                    <p className="text-sm text-gray-700 mt-1">{f.gist}</p>
                    {f.details && <p className="text-sm text-gray-600 mt-2">{f.details}</p>}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
