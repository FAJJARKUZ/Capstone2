import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { ROLES, ROLE_LABELS } from '../../config/roles'
import * as deploymentsApi from '../../lib/api/deployments'
import * as requestTrackingApi from '../../lib/api/requestTracking'
import { Card, CardTitle } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'

export function ForwardedDeploymentsPortal() {
  const { role } = useAuth()

  const [deployments, setDeployments] = useState([])
  const [loading, setLoading] = useState(true)
  const [requestTrackingItems, setRequestTrackingItems] = useState([])
  const [requestsLoading, setRequestsLoading] = useState(true)
  const [error, setError] = useState('')
  const [reviewingId, setReviewingId] = useState(null)
  const [requestReviewingId, setRequestReviewingId] = useState(null)

  const statusBadgeClass = {
    forwarded: 'bg-indigo-100 text-indigo-800',
    approved: 'bg-green-100 text-green-800',
    declined: 'bg-red-100 text-red-800',
  }

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await deploymentsApi.fetchDeployments()
      // Filter to show forwarded, approved, and declined deployments
      const relevant = data.filter(d => ['forwarded', 'approved', 'declined'].includes(d.status))
      setDeployments(relevant || [])
    } catch (e) {
      setError(e.message)
      setDeployments([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const loadRequests = useCallback(async () => {
    setRequestsLoading(true)
    try {
      const data = await requestTrackingApi.fetchForwardedRequestTracking()
      setRequestTrackingItems(data || [])
    } catch (e) {
      setError(e.message)
      setRequestTrackingItems([])
    } finally {
      setRequestsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadRequests()
  }, [loadRequests])

  function getReviewerLabel(role) {
    if (!role) return null
    return ROLE_LABELS[role] || role
  }

  function getDecisionLabel(status, reviewedByRole) {
    if (!reviewedByRole || status === 'forwarded') return null
    const action = status === 'approved' ? 'Approved' : 'Declined'
    return `${action} by ${getReviewerLabel(reviewedByRole)}`
  }

  async function handleReview(id, status, notes = '') {
    setError('')
    setReviewingId(id)
    try {
      await deploymentsApi.reviewForwardedDeployment(id, status, notes, role)
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setReviewingId(null)
    }
  }

  async function handleReviewRequestTracking(id, status) {
    setError('')
    setRequestReviewingId(id)
    try {
      await requestTrackingApi.reviewRequestTracking(id, status, role)
      await loadRequests()
    } catch (e) {
      setError(e.message)
    } finally {
      setRequestReviewingId(null)
    }
  }

  function printDeployment(deployment) {
    if (deployment.asset_name === 'Requisition Slip') {
      // Print requisition slip
      const html = `
        <html><head><title>Forwarded Requisition Slip</title><style>
        body { font-family: Arial, sans-serif; margin: 24px; color: #111827; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        th, td { border: 1px solid #d1d5db; padding: 8px; text-align: left; font-size: 12px; }
        </style></head><body>
        <h2>FORWARDED REQUISITION SLIP</h2>
        <p>Forwarded: ${deployment.forwarded_at ? new Date(deployment.forwarded_at).toLocaleString() : ''}</p>
        <p>Forwarded to: ${escapeHtml(deployment.forwarded_to || '')}</p>
        ${deployment.status !== 'forwarded' && deployment.reviewed_by_role ? `<p>${escapeHtml(getDecisionLabel(deployment.status, deployment.reviewed_by_role))}</p>` : ''}
        <p>${escapeHtml(deployment.notes || '')}</p>
        </body></html>
      `
      const w = window.open('', '_blank')
      w.document.write(html)
      w.document.close()
      w.print()
      return
    }
    // Original deployment print
    const rows = Array.isArray(deployment.rows) ? deployment.rows : []
    const rowsHtml = rows
      .map(
        (r) =>
          `<tr><td>${r.no ?? ''}</td><td>${escapeHtml(r.item || '')}</td><td>${escapeHtml(r.category || '')}</td><td>${escapeHtml(r.serial_no || '')}</td><td>${escapeHtml(r.remarks || '')}</td></tr>`
      )
      .join('')
    const html = `
      <html><head><title>Forwarded Deployment</title><style>
      body { font-family: Arial, sans-serif; margin: 24px; color: #111827; }
      table { width: 100%; border-collapse: collapse; margin-top: 12px; }
      th, td { border: 1px solid #d1d5db; padding: 8px; text-align: left; font-size: 12px; }
      </style></head><body>
      <h2>FORWARDED DEPLOYMENT FORM</h2>
      <p>ASSET NAME: ${escapeHtml(deployment.asset_name || '')}</p>
      <p>DEPARTMENT: ${escapeHtml(deployment.department || '')}</p>
      <p>NOTES: ${escapeHtml(deployment.notes || '')}</p>
      <p>Forwarded: ${deployment.forwarded_at ? new Date(deployment.forwarded_at).toLocaleString() : ''}</p>
      <p>Forwarded to: ${escapeHtml(deployment.forwarded_to || '')}</p>
      ${rowsHtml ? `
      <table><thead><tr><th>No.</th><th>Item</th><th>Category</th><th>Serial No.</th><th>Remarks</th></tr></thead><tbody>${rowsHtml}</tbody></table>
      ` : ''}
      </body></html>
    `
    const w = window.open('', '_blank')
    w.document.write(html)
    w.document.close()
    w.print()
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-school-700">Forwarded, Approved & Rejected Deployments</h1>
      <p className="text-gray-600">
        Review forwarded deployment forms and requisition slips, and view approved/rejected items.
      </p>

      {error && (
        <div className="rounded-xl bg-red-50 text-red-600 p-4 text-sm">{error}</div>
      )}

      {loading ? (
        <p className="text-gray-600">Loading...</p>
      ) : deployments.length === 0 ? (
        <p className="text-gray-600">No forwarded deployments to review.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {deployments.map((d) => (
            <Card key={d.id} className="overflow-hidden">
              <div className="p-5 flex flex-col gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <div className="text-sm font-semibold text-gray-900">{d.asset_name ?? '—'}</div>
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${statusBadgeClass[d.status] || 'bg-gray-100 text-gray-800'}`}>
                      {d.status?.toUpperCase()}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500 mt-1">Department: {d.department ?? '—'}</div>
                  <div className="text-xs text-gray-500">Forwarded: {d.forwarded_at ? new Date(d.forwarded_at).toLocaleDateString() : '—'}</div>
                  {d.status !== 'forwarded' && d.reviewed_by_role && (
                    <div className="text-xs text-gray-500">{getDecisionLabel(d.status, d.reviewed_by_role)}</div>
                  )}
                  {d.asset_name === 'Requisition Slip' && (
                    <div className="text-xs text-blue-600 font-medium mt-1">Requisition Slip</div>
                  )}
                </div>

                {d.notes && (
                  <div className="text-xs text-gray-600 bg-gray-50 p-2 rounded">
                    {d.notes}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 mt-2">
                  <Button
                    size="sm"
                    onClick={() => printDeployment(d)}
                    className="text-xs"
                  >
                    View/Print
                  </Button>
                  {d.status === 'forwarded' ? (
                    <>
                      <Button
                        size="sm"
                        onClick={() => handleReview(d.id, 'approved')}
                        disabled={reviewingId === d.id}
                        className="bg-green-600 hover:bg-green-700 text-xs"
                      >
                        {reviewingId === d.id ? 'Approving...' : 'Approve'}
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => handleReview(d.id, 'declined')}
                        disabled={reviewingId === d.id}
                        className="bg-red-600 hover:bg-red-700 text-xs"
                      >
                        {reviewingId === d.id ? 'Declining...' : 'Decline'}
                      </Button>
                    </>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-1 text-xs font-semibold text-gray-700">
                      Decision made
                    </span>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <div className="pt-6 border-t border-gray-200">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-school-700">Forwarded Request Tracking</h2>
            <p className="text-gray-600">Review request-tracking forms forwarded to Accounting and Bookstore.</p>
          </div>
        </div>

        {requestsLoading ? (
          <p className="text-gray-600 mt-4">Loading forwarded request tracking...</p>
        ) : requestTrackingItems.length === 0 ? (
          <p className="text-gray-600 mt-4">No forwarded request tracking forms to review.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 mt-4">
            {requestTrackingItems.map((req) => (
              <Card key={req.id} className="overflow-hidden">
                <div className="p-5 flex flex-col gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="text-sm font-semibold text-gray-900">{req.name || '—'}</div>
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${statusBadgeClass[req.status] || 'bg-gray-100 text-gray-800'}`}>
                        {req.status?.toUpperCase()}
                      </span>
                    </div>
                    <div className="text-xs text-gray-500 mt-1">Department: {req.department || '—'}</div>
                    <div className="text-xs text-gray-500">Item: {req.item_requested || '—'}</div>
                    <div className="text-xs text-gray-500">Qty: {req.quantity ?? '—'}</div>
                    <div className="text-xs text-gray-500">Forwarded: {req.forwarded_at ? new Date(req.forwarded_at).toLocaleDateString() : '—'}</div>
                    {req.status !== 'pending' && req.reviewed_by_role && (
                      <div className="text-xs text-gray-500">{getDecisionLabel(req.status, req.reviewed_by_role)}</div>
                    )}
                  </div>

                  <div className="grid gap-1 text-xs text-gray-700">
                    <div>Status: {req.status}</div>
                    <div>Purchasing: {req.purchasing_status}</div>
                    <div>Received: {req.received_status}</div>
                    <div>Deployed: {req.deployed_status}</div>
                  </div>

                  <div className="flex flex-wrap gap-2 mt-2">
                    <Button size="sm" className="text-xs" onClick={() => alert('Request details:\n' + JSON.stringify(req, null, 2))}>
                      View Details
                    </Button>
                    {req.status === 'pending' ? (
                      <>
                        <Button
                          size="sm"
                          onClick={() => handleReviewRequestTracking(req.id, 'approved')}
                          disabled={requestReviewingId === req.id}
                          className="bg-green-600 hover:bg-green-700 text-xs"
                        >
                          {requestReviewingId === req.id ? 'Approving...' : 'Approve'}
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => handleReviewRequestTracking(req.id, 'declined')}
                          disabled={requestReviewingId === req.id}
                          className="bg-red-600 hover:bg-red-700 text-xs"
                        >
                          {requestReviewingId === req.id ? 'Declining...' : 'Decline'}
                        </Button>
                      </>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-1 text-xs font-semibold text-gray-700">
                        Decision made
                      </span>
                    )}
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

function escapeHtml(text) {
  const div = document.createElement('div')
  div.textContent = text
  return div.innerHTML
}