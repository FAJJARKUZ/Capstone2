import { useState, useEffect, useCallback } from 'react'
import * as trackingApi from '../../lib/api/tracking'
import * as requestTrackingApi from '../../lib/api/requestTracking'
import * as deploymentsApi from '../../lib/api/deployments'
import { Card, CardTitle } from '../../components/ui/Card'
import { Highlight } from '../../components/ui/Highlight'

const DEPARTMENTS = [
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

const ASSET_COLUMNS = [
  'ASSET_USER',
  'MOUSE',
  'KEYBOARD',
  'MAC ADDRESS',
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
]

const DEFAULT_REQUEST_FORM = {
  name: '',
  department: DEPARTMENTS[0],
  date_requested: '',
  item_requested: '',
  quantity: 1,
  status: 'pending',
  purchasing_status: 'PCXPRESS',
  received_status: 'PENDING',
  deployed_status: 'PENDING',
}

export function TrackingPage() {
  const [movements, setMovements] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [requestsLoading, setRequestsLoading] = useState(true)
  const [trackingRequests, setTrackingRequests] = useState([])
  const [error, setError] = useState('')
  const [requestForm, setRequestForm] = useState(DEFAULT_REQUEST_FORM)
  const [editingRequestId, setEditingRequestId] = useState(null)
  const [forwardingRequestId, setForwardingRequestId] = useState(null)
  const [requisition, setRequisition] = useState({
    company: '',
    department: DEPARTMENTS[0],
    date: '',
    items: [{ quantity: 1, description: '', unit_price: 0 }],
    requested_by: '',
    approved_by: '',
    forwarded_to: '',
    forwarded_at: '',
  })

  const loadMovements = useCallback(() => {
    setLoading(true)
    trackingApi
      .fetchMovements()
      .then(setMovements)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  const loadRequests = useCallback(() => {
    setRequestsLoading(true)
    requestTrackingApi
      .fetchRequestTracking()
      .then(setTrackingRequests)
      .catch((e) => setError(e.message))
      .finally(() => setRequestsLoading(false))
  }, [])

  useEffect(() => {
    let cancelled = false
    loadMovements()
    return () => { cancelled = true }
  }, [loadMovements])

  useEffect(() => {
    loadRequests()
  }, [loadRequests])

  function resetRequestForm() {
    setEditingRequestId(null)
    setRequestForm(DEFAULT_REQUEST_FORM)
  }

  function openEditRequest(request) {
    setEditingRequestId(request.id)
    setRequestForm({
      name: request.name ?? '',
      department: request.department ?? DEPARTMENTS[0],
      date_requested: request.date_requested ?? '',
      item_requested: request.item_requested ?? '',
      quantity: request.quantity ?? 1,
      status: request.status ?? 'pending',
      purchasing_status: request.purchasing_status ?? 'PCXPRESS',
      received_status: request.received_status ?? 'PENDING',
      deployed_status: request.deployed_status ?? 'PENDING',
    })
  }

  async function handleSaveRequest() {
    setError('')
    try {
      const payload = {
        ...requestForm,
        quantity: requestForm.quantity === '' || requestForm.quantity == null ? 1 : Number(requestForm.quantity),
      }
      if (editingRequestId) {
        const updated = await requestTrackingApi.updateRequestTracking(editingRequestId, payload)
        setTrackingRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
      } else {
        const created = await requestTrackingApi.createRequestTracking(payload)
        setTrackingRequests((prev) => [created, ...prev])
      }
      resetRequestForm()
    } catch (e) {
      setError(e.message)
    }
  }

  async function handleDeleteRequest(id) {
    if (!confirm('Delete this request?')) return
    setError('')
    try {
      await requestTrackingApi.deleteRequestTracking(id)
      setTrackingRequests((prev) => prev.filter((r) => r.id !== id))
      if (editingRequestId === id) resetRequestForm()
    } catch (e) {
      setError(e.message)
    }
  }

  async function handleForwardRequest(id) {
    setError('')
    setForwardingRequestId(id)
    try {
      const forwarded = await requestTrackingApi.forwardRequestTracking(id)
      setTrackingRequests((prev) => prev.map((r) => (r.id === id ? forwarded : r)))
      alert('Request tracking forwarded to Accounting & Bookstore')
    } catch (e) {
      setError(e.message)
    } finally {
      setForwardingRequestId(null)
    }
  }

  async function handleForwardRequisition() {
    setError('')
    try {
      await deploymentsApi.forwardRequisitionToAccounting(requisition)
      setRequisition((prev) => ({
        ...prev,
        forwarded_to: 'Accounting & Bookstore',
        forwarded_at: new Date().toLocaleString(),
      }))
      alert('Requisition slip forwarded to Accounting & Bookstore')
    } catch (e) {
      setError(e.message)
    }
  }

  function handleRequisitionFieldChange(key, value) {
    setRequisition((prev) => ({ ...prev, [key]: value }))
  }

  function updateRequisitionItem(index, key, value) {
    setRequisition((prev) => ({
      ...prev,
      items: prev.items.map((item, idx) =>
        idx === index ? { ...item, [key]: key === 'quantity' || key === 'unit_price' ? Number(value || 0) : value } : item
      ),
    }))
  }

  function addRequisitionRow() {
    setRequisition((prev) => ({
      ...prev,
      items: [...prev.items, { quantity: 1, description: '', unit_price: 0 }],
    }))
  }

  function removeRequisitionRow(index) {
    setRequisition((prev) => ({
      ...prev,
      items: prev.items.filter((_, idx) => idx !== index),
    }))
  }

  const requisitionTotal = requisition.items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unit_price) || 0),
    0
  )

  function printRequestTracking() {
    try {
      const cols = ['Name', 'Department', 'Date', 'Item', 'Qty', 'Status', 'Purchasing', 'Received', 'Deployed']
      const printContent = `
      <html>
        <head>
          <title>Request Tracking</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; color: #111827; }
            h1 { text-align: center; color: #0f766e; font-weight: bold; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th { background-color: #d1fae5; color: #064e3b; padding: 8px; text-align: left; border: 1px solid #e5e7eb; }
            td { padding: 8px; border: 1px solid #e5e7eb; color: #374151; font-size: 12px; }
          </style>
        </head>
        <body>
          <h1>Request Tracking</h1>
          <table>
            <thead>
              <tr>${cols.map((col) => `<th>${col}</th>`).join('')}</tr>
            </thead>
            <tbody>
              ${trackingRequests
                .map((request) => {
                  const keyMap = {
                    Name: 'name',
                    Department: 'department',
                    Date: 'date_requested',
                    Item: 'item_requested',
                    Qty: 'quantity',
                    Status: 'status',
                    Purchasing: 'purchasing_status',
                    Received: 'received_status',
                    Deployed: 'deployed_status',
                  }
                  return `<tr>${cols
                    .map((col) => {
                      const key = keyMap[col]
                      return `<td>${request[key] ?? '—'}</td>`
                    })
                    .join('')}</tr>`
                })
                .join('')}
            </tbody>
          </table>
        </body>
      </html>
      `
      const w = window.open('', '_blank')
      w.document.write(printContent)
      w.document.close()
      w.print()
    } catch (e) {
      alert('Unable to print request tracking: ' + e.message)
    }
  }

  function printSingleRequest(request) {
    try {
      const printContent = `
      <html>
        <head>
          <title>Request Tracking - ${request.name}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; color: #111827; }
            h1 { text-align: center; color: #0f766e; font-weight: bold; }
            .field { margin-bottom: 10px; }
            .field span { font-weight: 600; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th { background-color: #d1fae5; color: #064e3b; padding: 8px; text-align: left; border: 1px solid #e5e7eb; }
            td { padding: 8px; border: 1px solid #e5e7eb; color: #374151; }
          </style>
        </head>
        <body>
          <h1>Request Tracking Details</h1>
          <div class="field"><span>Name:</span> ${request.name || '—'}</div>
          <div class="field"><span>Department:</span> ${request.department || '—'}</div>
          <div class="field"><span>Date Requested:</span> ${request.date_requested || '—'}</div>
          <div class="field"><span>Item:</span> ${request.item_requested || '—'}</div>
          <div class="field"><span>Quantity:</span> ${request.quantity || 0}</div>
          <div class="field"><span>Status:</span> ${request.status || '—'}</div>
          <div class="field"><span>Purchasing Status:</span> ${request.purchasing_status || '—'}</div>
          <div class="field"><span>Received Status:</span> ${request.received_status || '—'}</div>
          <div class="field"><span>Deployed Status:</span> ${request.deployed_status || '—'}</div>
        </body>
      </html>
      `
      const w = window.open('', '_blank')
      w.document.write(printContent)
      w.document.close()
      w.print()
    } catch (e) {
      alert('Unable to print request: ' + e.message)
    }
  }

  function printRequisitionSlip() {
    try {
      const printContent = `
      <html>
        <head>
          <title>Requisition Slip</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; color: #111827; }
            h1 { text-align: center; color: #0f4d7a; font-weight: bold; }
            .section { margin-bottom: 20px; }
            .field { margin-bottom: 10px; }
            .field span { font-weight: 600; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th { background-color: #e2e8f0; color: #0f172a; padding: 8px; text-align: left; border: 1px solid #cbd5e1; }
            td { padding: 8px; border: 1px solid #cbd5e1; color: #334155; font-size: 12px; }
            .total { font-weight: 700; }
          </style>
        </head>
        <body>
          <h1>Requisition Slip</h1>
          <div class="section">
            <div class="field"><span>Company:</span> ${requisition.company || '—'}</div>
            <div class="field"><span>Department:</span> ${requisition.department || '—'}</div>
            <div class="field"><span>Date:</span> ${requisition.date || '—'}</div>
            ${requisition.forwarded_to ? `<div class="field"><span>Forwarded to:</span> ${requisition.forwarded_to}</div><div class="field"><span>Forwarded at:</span> ${requisition.forwarded_at || '—'}</div>` : ''}
          </div>
          <table>
            <thead>
              <tr>
                <th>Quantity</th>
                <th>Description</th>
                <th>Unit Price</th>
                <th>Total amount</th>
              </tr>
            </thead>
            <tbody>
              ${requisition.items
                .map((item) =>
                  `<tr>
                    <td>${item.quantity || 0}</td>
                    <td>${item.description || '—'}</td>
                    <td>${item.unit_price || 0}</td>
                    <td>${(Number(item.quantity) || 0) * (Number(item.unit_price) || 0)}</td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>
          <div class="section total"><span>Total amount:</span> ${requisitionTotal}</div>
          <div class="section">
            <div class="field"><span>Requested by:</span> ${requisition.requested_by || '—'}</div>
            <div class="field"><span>Approved by:</span> ${requisition.approved_by || '—'}</div>
          </div>
        </body>
      </html>
      `
      const w = window.open('', '_blank')
      w.document.write(printContent)
      w.document.close()
      w.print()
    } catch (e) {
      alert('Unable to print requisition slip: ' + e.message)
    }
  }

  const searchTerm = searchQuery.trim().toLowerCase()
  const filteredMovements = movements.filter((m) => {
    if (!searchTerm) return true
    return [m.asset_user, m.item_id, m.movement_type, m.notes]
      .some((value) => String(value ?? '').toLowerCase().includes(searchTerm))
  })

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-3xl font-bold text-school-700 mb-2">Asset Tracking</h1>
              <p className="text-gray-600">Inventory asset tracking and request management.</p>
            </div>
            <div className="flex items-center gap-2">
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tracking..."
                className="w-72 px-3 py-2 border border-gray-300 rounded text-sm focus:border-school-500 focus:ring-school-100 focus:outline-none"
              />
              {searchQuery && (
                <button type="button" onClick={() => setSearchQuery('')} className="text-gray-600 hover:text-gray-800 text-sm">
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 p-3 rounded text-sm">
            <span className="font-semibold">Error:</span> {error}
          </div>
        )}

        <Card className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <CardTitle className="mb-0">Request Tracking</CardTitle>
            <div className="flex gap-2">
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name or department..."
                className="w-80 px-3 py-2 border border-gray-300 rounded text-sm focus:border-school-500 focus:ring-school-100 focus:outline-none"
              />
              <button
                type="button"
                onClick={printRequestTracking}
                className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded text-sm transition-colors"
              >
                Print All
              </button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 mt-4">
            <div>
              <label className="block text-xs text-gray-700 font-medium mb-2">Name</label>
              <input
                value={requestForm.name}
                onChange={(e) => setRequestForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:border-school-500"
                placeholder="Name"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-700 font-medium mb-2">Department</label>
              <select
                value={requestForm.department}
                onChange={(e) => setRequestForm((f) => ({ ...f, department: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:border-school-500"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-700 font-medium mb-2">Date Requested</label>
              <input
                type="date"
                value={requestForm.date_requested}
                onChange={(e) => setRequestForm((f) => ({ ...f, date_requested: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:border-school-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-700 font-medium mb-2">Item Requested</label>
              <input
                value={requestForm.item_requested}
                onChange={(e) => setRequestForm((f) => ({ ...f, item_requested: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:border-school-500"
                placeholder="Item requested"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-700 font-medium mb-2">Quantity</label>
              <input
                type="number"
                min={1}
                value={requestForm.quantity}
                onChange={(e) => setRequestForm((f) => ({ ...f, quantity: Number(e.target.value || 1) }))}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:border-school-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-700 font-medium mb-2">Status</label>
              <select
                value={requestForm.status}
                onChange={(e) => setRequestForm((f) => ({ ...f, status: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:border-school-500"
              >
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="declined">Declined</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-700 font-medium mb-2">Purchasing</label>
              <select
                value={requestForm.purchasing_status}
                onChange={(e) => setRequestForm((f) => ({ ...f, purchasing_status: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:border-school-500"
              >
                <option value="PCXPRESS">PCXPRESS</option>
                <option value="APPROVED">APPROVED</option>
                <option value="DECLINED">DECLINED</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-700 font-medium mb-2">Received</label>
              <select
                value={requestForm.received_status}
                onChange={(e) => setRequestForm((f) => ({ ...f, received_status: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:border-school-500"
              >
                <option value="PENDING">PENDING</option>
                <option value="DONE">DONE</option>
                <option value="DECLINED">DECLINED</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-700 font-medium mb-2">Deployed</label>
              <select
                value={requestForm.deployed_status}
                onChange={(e) => setRequestForm((f) => ({ ...f, deployed_status: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:border-school-500"
              >
                <option value="PENDING">PENDING</option>
                <option value="DONE">DONE</option>
              </select>
            </div>
          </div>
          <div className="mt-4 flex justify-end gap-3">
            {editingRequestId && (
              <button
                type="button"
                onClick={resetRequestForm}
                className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-900 rounded text-sm"
              >
                Cancel Edit
              </button>
            )}
            <button
              type="button"
              onClick={handleSaveRequest}
              className="px-4 py-2 bg-school-600 hover:bg-school-700 text-white rounded text-sm"
            >
              {editingRequestId ? 'Save Request' : 'Submit Request'}
            </button>
          </div>
          <div className="mt-6 overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-school-50 border-b border-gray-200">
                  <th className="px-3 py-2 text-left font-semibold text-school-700">Name</th>
                  <th className="px-3 py-2 text-left font-semibold text-school-700">Department</th>
                  <th className="px-3 py-2 text-left font-semibold text-school-700">Date</th>
                  <th className="px-3 py-2 text-left font-semibold text-school-700">Item</th>
                  <th className="px-3 py-2 text-left font-semibold text-school-700">Qty</th>
                  <th className="px-3 py-2 text-left font-semibold text-school-700">Status</th>
                  <th className="px-3 py-2 text-left font-semibold text-school-700">Purchasing</th>
                  <th className="px-3 py-2 text-left font-semibold text-school-700">Received</th>
                  <th className="px-3 py-2 text-left font-semibold text-school-700">Deployed</th>
                <th className="px-3 py-2 text-left font-semibold text-school-700">Forwarded</th>
                <th className="px-3 py-2 text-left font-semibold text-school-700">Actions</th>
                </tr>
              </thead>
              <tbody>
                {requestsLoading ? (
                  <tr><td colSpan={11} className="p-6 text-center text-gray-500">Loading requests...</td></tr>
                ) : trackingRequests.length === 0 ? (
                  <tr><td colSpan={11} className="p-6 text-center text-gray-500">No requests yet.</td></tr>
                ) : (
                  trackingRequests
                    .filter((request) => {
                      const term = searchQuery.trim().toLowerCase()
                      if (!term) return true
                      return (
                        String(request.name || '').toLowerCase().includes(term) ||
                        String(request.department || '').toLowerCase().includes(term)
                      )
                    })
                    .map((request) => (
                      <tr key={request.id} className="border-b border-gray-200 hover:bg-school-50 transition-colors">
                        <td className="px-3 py-2 text-gray-700"><Highlight text={request.name || ''} query={searchQuery} /></td>
                        <td className="px-3 py-2 text-gray-700"><Highlight text={request.department || ''} query={searchQuery} /></td>
                        <td className="px-3 py-2 text-gray-700">{request.date_requested}</td>
                        <td className="px-3 py-2 text-gray-700">{request.item_requested}</td>
                        <td className="px-3 py-2 text-gray-700">{request.quantity}</td>
                        <td className="px-3 py-2 text-gray-700">{request.status}</td>
                        <td className="px-3 py-2 text-gray-700">{request.purchasing_status}</td>
                        <td className="px-3 py-2 text-gray-700">{request.received_status}</td>
                        <td className="px-3 py-2 text-gray-700">{request.deployed_status}</td>
                        <td className="px-3 py-2 text-gray-700">{request.forwarded_to || '—'}</td>
                        <td className="px-3 py-2 text-gray-700">
                          <div className="flex flex-col gap-2">
                            <div className="flex gap-2 flex-wrap">
                              <button
                                type="button"
                                onClick={() => openEditRequest(request)}
                                className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => printSingleRequest(request)}
                                className="px-3 py-1 bg-gray-600 hover:bg-gray-700 text-white rounded text-xs"
                              >
                                Print
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteRequest(request.id)}
                                className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs"
                              >
                                Delete
                              </button>
                            </div>
                            {!request.forwarded_to ? (
                              <button
                                type="button"
                                onClick={() => handleForwardRequest(request.id)}
                                disabled={forwardingRequestId === request.id}
                                className="px-3 py-1 bg-school-600 hover:bg-school-700 text-white rounded text-xs"
                              >
                                {forwardingRequestId === request.id ? 'Forwarding…' : 'Forward to Accounting & Bookstore'}
                              </button>
                            ) : (
                              <div className="rounded-full bg-green-100 px-2 py-1 text-xs font-semibold text-green-800">Forwarded</div>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Assets List - full table with Add New Asset */}
        <Card className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <CardTitle className="mb-0">Requisition Slip</CardTitle>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={printRequisitionSlip}
                className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded text-sm transition-colors"
              >
                Print Slip
              </button>
              <button
                type="button"
                onClick={handleForwardRequisition}
                className="px-4 py-2 bg-school-600 hover:bg-school-700 text-white rounded text-sm transition-colors"
              >
                Forward to Accounting & Bookstore
              </button>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3 mb-4">
            <div>
              <label className="block text-xs text-gray-700 font-medium mb-2">Company</label>
              <input
                type="text"
                value={requisition.company}
                onChange={(e) => handleRequisitionFieldChange('company', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 bg-white text-gray-900 rounded text-sm focus:outline-none focus:border-school-500 focus:ring-1 focus:ring-school-200"
                placeholder="Company"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-700 font-medium mb-2">Department</label>
              <select
                value={requisition.department}
                onChange={(e) => handleRequisitionFieldChange('department', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 bg-white text-gray-900 rounded text-sm focus:outline-none focus:border-school-500 focus:ring-1 focus:ring-school-200"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-700 font-medium mb-2">Date</label>
              <input
                type="date"
                value={requisition.date}
                onChange={(e) => handleRequisitionFieldChange('date', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 bg-white text-gray-900 rounded text-sm focus:outline-none focus:border-school-500 focus:ring-1 focus:ring-school-200"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-school-50 border-b border-gray-200">
                  <th className="px-3 py-2 text-left font-semibold text-school-700">Quantity</th>
                  <th className="px-3 py-2 text-left font-semibold text-school-700">Description</th>
                  <th className="px-3 py-2 text-left font-semibold text-school-700">Unit Price</th>
                  <th className="px-3 py-2 text-left font-semibold text-school-700">Total amount</th>
                  <th className="px-3 py-2 text-left font-semibold text-school-700">Actions</th>
                </tr>
              </thead>
              <tbody>
                {requisition.items.map((item, index) => (
                  <tr key={index} className="border-b border-gray-200 hover:bg-school-50 transition-colors">
                    <td className="px-3 py-2 text-gray-700">
                      <input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) => updateRequisitionItem(index, 'quantity', e.target.value)}
                        className="w-full px-2 py-1 border border-gray-300 bg-white text-gray-900 rounded text-sm focus:outline-none focus:border-school-500 focus:ring-1 focus:ring-school-200 cursor-text"
                      />
                    </td>
                    <td className="px-3 py-2 text-gray-700">
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) => updateRequisitionItem(index, 'description', e.target.value)}
                        className="w-full px-2 py-1 border border-gray-300 bg-white text-gray-900 rounded text-sm focus:outline-none focus:border-school-500 focus:ring-1 focus:ring-school-200 cursor-text"
                        placeholder="Description"
                      />
                    </td>
                    <td className="px-3 py-2 text-gray-700">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={item.unit_price}
                        onChange={(e) => updateRequisitionItem(index, 'unit_price', e.target.value)}
                        className="w-full px-2 py-1 border border-gray-300 bg-white text-gray-900 rounded text-sm focus:outline-none focus:border-school-500 focus:ring-1 focus:ring-school-200 cursor-text"
                        placeholder="Unit price"
                      />
                    </td>
                    <td className="px-3 py-2 text-gray-700">{(Number(item.quantity) || 0) * (Number(item.unit_price) || 0)}</td>
                    <td className="px-3 py-2 text-gray-700">
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => printSingleRequisitionSlip(index)}
                          className="px-2 py-1 bg-gray-600 hover:bg-gray-700 text-white rounded text-xs"
                        >
                          Print
                        </button>
                        <button
                          type="button"
                          onClick={() => removeRequisitionRow(index)}
                          className="px-2 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs"
                        >
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={addRequisitionRow}
              className="px-4 py-2 bg-school-600 hover:bg-school-700 text-white rounded text-sm"
            >
              Add Row
            </button>
            <div className="text-right text-sm font-semibold text-gray-800">Total amount: {requisitionTotal}</div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 mt-6">
            <div>
              <label className="block text-xs text-gray-700 font-medium mb-2">Requested by</label>
              <input
                type="text"
                value={requisition.requested_by}
                onChange={(e) => handleRequisitionFieldChange('requested_by', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 bg-white text-gray-900 rounded text-sm focus:outline-none focus:border-school-500 focus:ring-1 focus:ring-school-200"
                placeholder="Requested by"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-700 font-medium mb-2">Approved by</label>
              <input
                type="text"
                value={requisition.approved_by}
                onChange={(e) => handleRequisitionFieldChange('approved_by', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 bg-white text-gray-900 rounded text-sm focus:outline-none focus:border-school-500 focus:ring-1 focus:ring-school-200"
                placeholder="Approved by"
              />
            </div>
          </div>
          {requisition.forwarded_to && (
            <div className="mt-4 rounded-lg border border-school-200 bg-school-50 p-4 text-sm text-school-700">
              Forwarded to <strong>{requisition.forwarded_to}</strong> at {requisition.forwarded_at}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
