import { Fragment, useState, useEffect, useMemo, useCallback } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { ROLES } from '../../config/roles'
import * as inventoryApi from '../../lib/api/inventory'
import * as deploymentsApi from '../../lib/api/deployments'
import { Button } from '../../components/ui/Button'
import { BarcodeScanner } from '../../components/BarcodeScanner'
import { AccountingDeploymentPortal } from './AccountingDeploymentPortal'
import { ForwardedDeploymentsPortal } from './ForwardedDeploymentsPortal'
import {
  DEPARTMENTS,
  ASSET_TYPES,
  ASSET_TYPE_FIELDS,
  buildControlNumberMap,
  colToKey,
  getDisposableFieldKeys,
} from '../../lib/inventoryAssetConfig'

export function AssetDeploymentPage() {
  const { role } = useAuth()

  // Early return for Accounting/Bookstore users - they see forwarded deployments portal
  if (role === ROLES.ACCOUNTING || role === ROLES.BOOKSTORE) {
    return <ForwardedDeploymentsPortal />
  }

  // Admin-only hooks and logic below
  const canEdit = role === 'ADMIN'
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [forwarding, setForwarding] = useState(false)
  const [activeDepartment, setActiveDepartment] = useState('')
  const [deployModal, setDeployModal] = useState(null)
  /** Per inventory row: which field keys are selected for disposal */
  const [disposeSelection, setDisposeSelection] = useState({})
  const [disposeRemarks, setDisposeRemarks] = useState({})
  const [scanningRowIndex, setScanningRowIndex] = useState(null)
  const [assetSearchQuery, setAssetSearchQuery] = useState('')
  const [formData, setFormData] = useState({
    document_name: '',
    document_no: '',
    department: '',
    date: new Date().toISOString().slice(0, 10),
    recipient_name: '',
    rows: [{ no: 1, item: '', category: '', serial_no: '', remarks: '' }],
    received_by: '',
    noted_by: '',
  })

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await inventoryApi.fetchInventoryItems({}, undefined, [])
      setItems(data || [])
    } catch (e) {
      setError(e.message)
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const onFocus = () => {
      console.log('🔄 Page focused - syncing inventory...')
      load()
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [load])

  const mergedDepartments = useMemo(() => {
    const fromItems = items.map((i) => i.department).filter(Boolean)
    return [...new Set([...DEPARTMENTS, ...fromItems])].sort()
  }, [items])

  const departments = useMemo(() => Array.from(new Set(items.map((i) => i.department).filter(Boolean))).sort(), [items])
  const filteredActiveItems = useMemo(() => {
    let filtered = items.filter((i) => i.department === activeDepartment)
    
    if (assetSearchQuery.trim()) {
      const query = assetSearchQuery.trim().toLowerCase()
      filtered = filtered.filter((item) => {
        const serial = String(item.serial_number || '').trim().toLowerCase()
        const user = String(item.asset_user || '').trim().toLowerCase()
        const type = String(item.asset_type || '').trim().toLowerCase()
        const category = String(item.category || '').trim().toLowerCase()
        
        return (
          serial.includes(query) ||
          user.includes(query) ||
          type.includes(query) ||
          category.includes(query)
        )
      })
    }
    
    return filtered
  }, [items, activeDepartment, assetSearchQuery])
  const controlNumberById = useMemo(() => buildControlNumberMap(items), [items])

  function openDeployModal(item, mode = 'DEPLOY') {
    const at = item.asset_type || 'COMPUTER'
    const fields = {}
    ;(ASSET_TYPE_FIELDS[at] || ASSET_TYPE_FIELDS.COMPUTER).forEach((col) => {
      const k = colToKey(col)
      fields[k] = item[k] ?? ''
    })
    setDeployModal({ mode, id: item.id, asset_type: at, fields })
  }

  function setDeployField(key, value) {
    setDeployModal((m) => (m ? { ...m, fields: { ...m.fields, [key]: value } } : m))
  }

  function setDeployAssetType(newType) {
    setDeployModal((m) => {
      if (!m) return m
      const nextFields = {}
      ;(ASSET_TYPE_FIELDS[newType] || []).forEach((col) => {
        const k = colToKey(col)
        if (k === 'department') nextFields[k] = m.fields.department ?? ''
        else if (k === 'asset_user') nextFields[k] = m.fields.asset_user ?? ''
        else nextFields[k] = m.fields[k] ?? ''
      })
      return { ...m, asset_type: newType, fields: nextFields }
    })
  }

  async function saveDeploy() {
    if (!deployModal) return
    setError('')
    try {
      const { id, asset_type, fields } = deployModal
      const payload = { asset_type }
      ;(ASSET_TYPE_FIELDS[asset_type] || ASSET_TYPE_FIELDS.COMPUTER).forEach((col) => {
        const k = colToKey(col)
        payload[k] = fields[k] ?? ''
      })
      await inventoryApi.updateInventoryItem(id, payload)
      setDeployModal(null)
      load()
    } catch (e) {
      setError(e.message)
    }
  }

  async function confirmDispose(itemId, selectedComponents, remarks = '') {
    if (!selectedComponents?.length) return
    setError('')
    try {
      await inventoryApi.disposeInventoryItem(itemId, selectedComponents, remarks)
      setDisposeSelection((s) => {
        const next = { ...s }
        delete next[itemId]
        return next
      })
      setDisposeRemarks((s) => {
        const next = { ...s }
        delete next[itemId]
        return next
      })
      load()
    } catch (e) {
      setError(e.message)
    }
  }

  function toggleDisposeKey(itemId, key) {
    setDisposeSelection((s) => {
      const cur = new Set(s[itemId] || [])
      if (cur.has(key)) cur.delete(key)
      else cur.add(key)
      return { ...s, [itemId]: [...cur] }
    })
  }

  function fillPrintFormFromItem(item) {
    const type = item.asset_type || 'COMPUTER'
    const rows = []
    ;(ASSET_TYPE_FIELDS[type] || []).forEach((col) => {
      const k = colToKey(col)
      if (k === 'department' || k === 'asset_user') return
      const val = item[k]
      if (val === undefined || val === null || String(val).trim() === '') return
      rows.push({
        no: rows.length + 1,
        item: col.replace(/_/g, ' '),
        category: type.replace(/_/g, ' '),
        serial_no: String(val),
        remarks: '',
      })
    })
    setFormData((f) => ({
      ...f,
      department: item.department || f.department,
      recipient_name: item.asset_user || f.recipient_name,
      rows: rows.length ? rows : [{ no: 1, item: '', category: '', serial_no: '', remarks: '' }],
    }))
  }

  function printDeploymentForm() {
    const rows = formData.rows
      .map((row) => `<tr><td>${row.no}</td><td>${row.item}</td><td>${row.category}</td><td>${row.serial_no}</td><td>${row.remarks}</td></tr>`)
      .join('')
    const html = `
      <html><head><title>Deployment Form</title><style>
      body { font-family: Arial, sans-serif; margin: 24px; color: #111827; }
      table { width: 100%; border-collapse: collapse; margin-top: 12px; }
      th, td { border: 1px solid #d1d5db; padding: 8px; text-align: left; font-size: 12px; }
      </style></head><body>
      <h2>DEPLOYMENT FORM</h2>
      <p>DOCUMENT NAME: ${formData.document_name} &nbsp;&nbsp; DOCUMENT NO.: ${formData.document_no}</p>
      <p>DEPARTMENT: ${formData.department} &nbsp;&nbsp; DATE: ${formData.date}</p>
      <p>Mr/Ms. ${formData.recipient_name}</p>
      <p>Dear Ma'am/Sir:</p>
      <p>This is to acknowledge that you have received the following item/s from MIS.</p>
      <table><thead><tr><th>No.</th><th>Item</th><th>Category</th><th>Serial No.</th><th>Remarks</th></tr></thead><tbody>${rows}</tbody></table>
      <p style="margin-top:24px;">Received by: ${formData.received_by || '_____________________'}</p>
      <p>Noted by: ${formData.noted_by || '_____________________'}</p>
      <p>MIS Technical Support</p>
      <p style="margin-top:24px;">Recommending Approval:</p>
      <p>MIS - HEAD</p>
      </body></html>
    `
    const w = window.open('', '_blank')
    w.document.write(html)
    w.document.close()
    w.print()
  }

  async function forwardDeploymentForm() {
    setError('')
    
    // Basic validation
    if (!formData.document_name.trim()) {
      setError('Document name is required')
      return
    }
    if (!formData.department) {
      setError('Department is required')
      return
    }
    
    setForwarding(true)
    try {
      await deploymentsApi.forwardDeploymentToAccounting({
        asset_name: formData.document_name,
        department: formData.department,
        notes: `Document No: ${formData.document_no}, Recipient: ${formData.recipient_name}, Date: ${formData.date}`
      })
      alert('Deployment form forwarded to Accounting and Bookstore departments')
      // Reset form
      setFormData({
        document_name: '',
        document_no: '',
        department: '',
        date: new Date().toISOString().slice(0, 10),
        recipient_name: '',
        rows: [{ no: 1, item: '', category: '', serial_no: '', remarks: '' }],
        received_by: '',
        noted_by: '',
      })
    } catch (e) {
      setError(e.message)
    } finally {
      setForwarding(false)
    }
  }

  function handleSerialNumberScan(rowIndex) {
    return (scannedValue) => {
      console.log('🔍 Scanning row', rowIndex)
      console.log('📦 Scanned value:', scannedValue)
      console.log('📊 Total inventory items:', items.length)
      
      if (items.length === 0) {
        alert('No inventory items loaded. Please refresh the page.')
        setScanningRowIndex(null)
        return
      }
      
      // Clean the scanned value
      const cleanValue = String(scannedValue || '').trim()
      const searchLower = cleanValue.toLowerCase()
      
      console.log('🔎 Searching for:', searchLower)
      
      // Find exact or partial match
      let found = items.find(item => {
        const serial = String(item.serial_number || '').trim().toLowerCase()
        return serial === searchLower || serial.includes(searchLower)
      })
      
      if (found) {
        console.log('✅ Match found:', found.serial_number, found.asset_user)
        const category = found.category || found.asset_type?.replace(/_/g, ' ') || ''
        const remarks = found.remarks || ''
        
        setFormData(prev => ({
          ...prev,
          rows: prev.rows.map((r, i) => 
            i === rowIndex 
              ? {
                  ...r,
                  serial_no: cleanValue,
                  item: found.asset_user || '',
                  category: category,
                  remarks: remarks
                }
              : r
          )
        }))
        
        alert(`✓ Serial: ${cleanValue}\n✓ Item: ${found.asset_user}\n✓ Category: ${category}`)
      } else {
        console.log('❌ No match found')
        console.log('Available serials:', items.map(i => i.serial_number).slice(0, 5))
        
        setFormData(prev => ({
          ...prev,
          rows: prev.rows.map((r, i) => 
            i === rowIndex ? { ...r, serial_no: cleanValue } : r
          )
        }))
        
        alert(`Serial not found: ${cleanValue}\n\nEnter Category and Remarks manually.`)
      }
      
      setScanningRowIndex(null)
    }
  }

  function getMatchingItems(query) {
    const searchTerm = String(query || '').trim().toLowerCase()
    if (!searchTerm) return []
    
    return items.filter((item) => {
      const serial = String(item.serial_number || '').trim().toLowerCase()
      const user = String(item.asset_user || '').trim().toLowerCase()
      const type = String(item.asset_type || '').trim().toLowerCase()
      const category = String(item.category || '').trim().toLowerCase()
      
      return (
        serial.includes(searchTerm) ||
        user.includes(searchTerm) ||
        type.includes(searchTerm) ||
        category.includes(searchTerm)
      )
    }).slice(0, 10)
  }

  function selectInventoryItem(rowIndex, inventoryItem) {
    const category = inventoryItem.category || inventoryItem.asset_type?.replace(/_/g, ' ') || ''
    const remarks = inventoryItem.remarks || ''
    
    setFormData(prev => ({
      ...prev,
      rows: prev.rows.map((r, i) => 
        i === rowIndex 
          ? {
              ...r,
              serial_no: inventoryItem.serial_number || '',
              item: inventoryItem.asset_user || '',
              category: category,
              remarks: remarks
            }
          : r
      )
    }))
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-school-700">Asset Deployment</h1>
        <button
          type="button"
          onClick={() => {
            console.log('🔄 Manual inventory sync...')
            load()
          }}
          className="px-3 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm flex items-center gap-2"
          title="Sync inventory"
        >
          🔄 Sync Inventory
        </button>
      </div>
      <p className="text-gray-600">
        Data matches Inventory (including control numbers). Switch back from Inventory and this page refreshes when the window gains focus. Click "Sync Inventory" to manually refresh.
      </p>
      <div className="flex items-center gap-3 flex-wrap">
        <select value={activeDepartment} onChange={(e) => setActiveDepartment(e.target.value)} className="px-3 py-2 border rounded">
          <option value="">Select Department</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {error && <div className="rounded-xl bg-red-50 text-red-600 p-4 text-sm">{error}</div>}

      <div className="rounded-xl bg-white border border-gray-200 p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold">All Assets list</h2>
          <input
            type="text"
            value={assetSearchQuery}
            onChange={(e) => setAssetSearchQuery(e.target.value)}
            placeholder="Search by serial number, asset user, type, or category..."
            className="px-3 py-2 border rounded text-sm w-80"
          />
        </div>
        {loading ? (
          <p className="text-gray-600">Loading...</p>
        ) : activeDepartment ? (
          filteredActiveItems.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="text-left py-2 px-2">Control No.</th>
                    <th className="text-left py-2 px-2">Asset user</th>
                    <th className="text-left py-2 px-2">Asset type</th>
                    <th className="text-left py-2 px-2">Serial No.</th>
                    <th className="text-left py-2 px-2">Category</th>
                    <th className="text-left py-2 px-2">Disposed</th>
                    <th className="text-left py-2 px-2">Deployment form</th>
                    {canEdit && <th className="text-left py-2 px-2">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredActiveItems.map((item) => {
                    const type = item.asset_type || 'COMPUTER'
                    const disposableKeys = getDisposableFieldKeys(type)
                    const selected = disposeSelection[item.id] || []
                    const disposed = item.disposed_components || []
                    return (
                      <Fragment key={item.id}>
                        <tr className="border-b border-gray-100 align-top">
                          <td className="py-2 px-2 whitespace-nowrap font-medium">{controlNumberById[item.id] ?? '—'}</td>
                          <td className="py-2 px-2">{item.asset_user || '—'}</td>
                          <td className="py-2 px-2">{type}</td>
                          <td className="py-2 px-2">{item.serial_number || '—'}</td>
                          <td className="py-2 px-2">{item.category || '—'}</td>
                          <td className="py-2 px-2 text-xs text-gray-600 max-w-[140px]">
                            {disposed.length ? disposed.map((k) => k.replace(/_/g, ' ')).join(', ') : '—'}
                          </td>
                          <td className="py-2 px-2">
                            <button
                              type="button"
                              className="text-school-600 hover:underline text-xs"
                              onClick={() => fillPrintFormFromItem(item)}
                            >
                              Fill deployment form below
                            </button>
                          </td>
                          {canEdit && (
                            <td className="py-2 px-2">
                              <div className="flex flex-wrap gap-1">
                                <button
                                  type="button"
                                  className="px-2 py-1 bg-school-600 text-white rounded text-xs"
                                  onClick={() => openDeployModal(item, 'DEPLOY')}
                                >
                                  DEPLOY
                                </button>
                                <button
                                  type="button"
                                  className="px-2 py-1 bg-blue-600 text-white rounded text-xs"
                                  onClick={() => openDeployModal(item, 'REDEPLOY')}
                                >
                                  REDEPLOY
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                        <tr className="border-b border-gray-200 bg-gray-50/80">
                          <td colSpan={canEdit ? 6 : 5} className="py-3 px-2">
                            <p className="text-xs font-semibold text-gray-700 mb-2">Dispose components (same fields as inventory) — tick then confirm</p>
                            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                              {disposableKeys.map((key) => {
                                const label = key.replace(/_/g, ' ').toUpperCase()
                                const val = item[key] ?? ''
                                const isDisposed = disposed.includes(key)
                                const isChecked = selected.includes(key)
                                return (
                                  <label
                                    key={key}
                                    className={`flex items-start gap-2 text-xs rounded border p-2 ${
                                      isDisposed ? 'border-red-200 bg-red-50/50' : 'border-gray-200 bg-white'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      className="mt-0.5 shrink-0"
                                      disabled={!canEdit || isDisposed}
                                      checked={isDisposed || isChecked}
                                      onChange={() => !isDisposed && canEdit && toggleDisposeKey(item.id, key)}
                                    />
                                    <span>
                                      <span className="font-medium text-gray-800">{label}</span>
                                      <span className="block text-gray-600 truncate" title={String(val)}>
                                        {String(val).trim() ? val : '—'}
                                      </span>
                                      {isDisposed ? <span className="text-red-600 font-medium"> DISPOSED</span> : null}
                                    </span>
                                  </label>
                                )
                              })}
                            </div>
                            {canEdit && (
                              <div className="mt-3 flex flex-col sm:flex-row sm:items-end gap-2">
                                <div className="flex-1">
                                  <label className="text-xs text-gray-600">Remarks (optional)</label>
                                  <input
                                    className="w-full mt-1 px-2 py-1.5 border rounded text-xs"
                                    value={disposeRemarks[item.id] || ''}
                                    onChange={(e) => setDisposeRemarks((r) => ({ ...r, [item.id]: e.target.value }))}
                                    placeholder="Remarks for this disposal"
                                  />
                                </div>
                                <button
                                  type="button"
                                  disabled={!selected.length}
                                  className="px-3 py-2 bg-red-600 disabled:bg-gray-300 text-white rounded text-xs shrink-0"
                                  onClick={() => confirmDispose(item.id, selected, disposeRemarks[item.id] || '')}
                                >
                                  Confirm dispose
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-gray-600">
              {assetSearchQuery ? `No assets found matching "${assetSearchQuery}".` : 'No assets in this department.'}
            </p>
          )
        ) : (
          <p className="text-gray-600">Select a department first.</p>
        )}
      </div>

      {deployModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
          <div className="rounded-2xl bg-white shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 animate-fade-in">
            <h2 className="text-lg font-semibold mb-4">{deployModal.mode} — edit all inventory fields</h2>
            <div className="mb-4">
              <label className="block text-xs text-gray-600 mb-1">ASSET TYPE</label>
              <select
                value={deployModal.asset_type}
                onChange={(e) => setDeployAssetType(e.target.value)}
                className="w-full px-3 py-2 border rounded text-sm"
              >
                {ASSET_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.replace('_', ' & ')}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(ASSET_TYPE_FIELDS[deployModal.asset_type] || ASSET_TYPE_FIELDS.COMPUTER).map((col) => {
                const key = colToKey(col)
                const v = deployModal.fields[key] ?? ''
                if (col === 'DEPARTMENT') {
                  return (
                    <div key={key}>
                      <label className="block text-xs text-gray-600 mb-1">{col}</label>
                      <select
                        value={v}
                        onChange={(e) => setDeployField(key, e.target.value)}
                        className="w-full px-3 py-2 border rounded text-sm"
                      >
                        <option value="">Select…</option>
                        {mergedDepartments.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                  )
                }
                if (col === 'DOP' || col === 'PURCHASE_DATE') {
                  return (
                    <div key={key}>
                      <label className="block text-xs text-gray-600 mb-1">{col}</label>
                      <input
                        type="date"
                        value={v}
                        onChange={(e) => setDeployField(key, e.target.value)}
                        className="w-full px-3 py-2 border rounded text-sm"
                      />
                    </div>
                  )
                }
                return (
                  <div key={key} className={col === 'REMARKS' ? 'sm:col-span-2' : ''}>
                    <label className="block text-xs text-gray-600 mb-1">{col}</label>
                    {col === 'REMARKS' ? (
                      <textarea
                        value={v}
                        onChange={(e) => setDeployField(key, e.target.value)}
                        rows={2}
                        className="w-full px-3 py-2 border rounded text-sm"
                      />
                    ) : (
                      <input
                        value={v}
                        onChange={(e) => setDeployField(key, e.target.value)}
                        className="w-full px-3 py-2 border rounded text-sm"
                      />
                    )}
                  </div>
                )
              })}
            </div>
            <div className="mt-6 flex gap-3 justify-end">
              <button type="button" className="px-3 py-2 border rounded" onClick={() => setDeployModal(null)}>
                Cancel
              </button>
              <button type="button" className="px-3 py-2 bg-school-600 text-white rounded" onClick={saveDeploy}>
                Save to inventory
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-xl bg-white border border-gray-200 p-4">
        <h2 className="font-semibold mb-3">DEPLOYMENT FORM</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
          <input
            placeholder="DOCUMENT NAME"
            value={formData.document_name}
            onChange={(e) => setFormData((f) => ({ ...f, document_name: e.target.value }))}
            className="px-3 py-2 border rounded"
          />
          <input
            placeholder="DOCUMENT NO."
            value={formData.document_no}
            onChange={(e) => setFormData((f) => ({ ...f, document_no: e.target.value }))}
            className="px-3 py-2 border rounded"
          />
          <input
            placeholder="DEPARTMENT"
            value={formData.department}
            onChange={(e) => setFormData((f) => ({ ...f, department: e.target.value }))}
            className="px-3 py-2 border rounded"
          />
          <input type="date" value={formData.date} onChange={(e) => setFormData((f) => ({ ...f, date: e.target.value }))} className="px-3 py-2 border rounded" />
          <input
            placeholder="Mr/Ms."
            value={formData.recipient_name}
            onChange={(e) => setFormData((f) => ({ ...f, recipient_name: e.target.value }))}
            className="px-3 py-2 border rounded md:col-span-2"
          />
        </div>
        <p className="text-sm mb-2">This is to acknowledge that you have received the following item/s from MIS.</p>
        <div className="overflow-x-auto mb-3">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="text-left py-2">No.</th>
                <th className="text-left py-2">Item</th>
                <th className="text-left py-2">Category</th>
                <th className="text-left py-2">Serial No.</th>
                <th className="text-left py-2">Remarks</th>
              </tr>
            </thead>
            <tbody>
              {formData.rows.map((row, idx) => (
                <tr key={idx} className="border-b border-gray-100">
                  <td>
                    <input
                      value={row.no}
                      onChange={(e) => setFormData((f) => ({ ...f, rows: f.rows.map((r, i) => (i === idx ? { ...r, no: e.target.value } : r)) }))}
                      className="w-14 px-2 py-1 border rounded"
                    />
                  </td>
                  <td>
                    <input
                      value={row.item}
                      onChange={(e) => setFormData((f) => ({ ...f, rows: f.rows.map((r, i) => (i === idx ? { ...r, item: e.target.value } : r)) }))}
                      className="w-full px-2 py-1 border rounded"
                    />
                  </td>
                  <td>
                    <input
                      value={row.category}
                      onChange={(e) => setFormData((f) => ({ ...f, rows: f.rows.map((r, i) => (i === idx ? { ...r, category: e.target.value } : r)) }))}
                      className="w-full px-2 py-1 border rounded"
                    />
                  </td>
                  <td>
                    <div className="relative flex items-center gap-1">
                      <input
                        value={row.serial_no}
                        onChange={(e) => {
                          const value = e.target.value
                          setFormData((f) => ({ 
                            ...f, 
                            rows: f.rows.map((r, i) => (i === idx ? { ...r, serial_no: value } : r)) 
                          }))
                          
                          // Auto-fill Item, Category, and Remarks from inventory
                          if (value.trim()) {
                            const searchValue = value.trim().toLowerCase()
                            const found = items.find((item) => {
                              const searchFields = [
                                item.serial_number,
                                item.asset_user, 
                                item.item,
                                item.brand,
                                item.model,
                                item.user,
                                item.printer,
                                item.operating_system
                              ].filter(Boolean) // Remove null/undefined values
                              
                              return searchFields.some(fieldValue => 
                                String(fieldValue).toLowerCase().includes(searchValue)
                              )
                            })
                            
                            if (found) {
                              console.log('🔍 Auto-fill found item:', found)
                              
                              // Get item name - prefer item field, fallback to asset_user
                              const itemName = found.item || found.asset_user || ''
                              
                              // Get category - prefer category field, fallback to asset_type formatted
                              const category = found.category || found.asset_type?.replace(/_/g, ' ') || ''
                              
                              // Get remarks
                              const remarks = found.remarks || ''
                              
                              console.log('📝 Auto-filling:', { itemName, category, remarks })
                              
                              setFormData((f) => ({
                                ...f,
                                rows: f.rows.map((r, i) => 
                                  i === idx 
                                    ? {
                                        ...r,
                                        serial_no: value,
                                        item: itemName,
                                        category: category,
                                        remarks: remarks
                                      }
                                    : r
                                )
                              }))
                              
                              // Optional: Show confirmation
                              if (itemName) {
                                console.log(`✅ Auto-filled: Item="${itemName}", Category="${category}", Remarks="${remarks}"`)
                              }
                            } else {
                              console.log('❌ No matching item found for:', searchValue)
                            }
                          }
                        }}
                        placeholder="Serial number"
                        className="flex-1 px-2 py-1 border rounded text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          console.log('📷 Scan button clicked for row', idx)
                          setScanningRowIndex(idx)
                        }}
                        className="px-2 py-1 bg-school-600 text-white rounded text-sm hover:bg-school-700"
                        title="Scan barcode"
                      >
                        📷
                      </button>
                    </div>
                  </td>
                  <td>
                    <input
                      value={row.remarks}
                      onChange={(e) => setFormData((f) => ({ ...f, rows: f.rows.map((r, i) => (i === idx ? { ...r, remarks: e.target.value } : r)) }))}
                      className="w-full px-2 py-1 border rounded"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
          <input
            placeholder="Received by"
            value={formData.received_by}
            onChange={(e) => setFormData((f) => ({ ...f, received_by: e.target.value }))}
            className="px-3 py-2 border rounded"
          />
          <input
            placeholder="Noted by"
            value={formData.noted_by}
            onChange={(e) => setFormData((f) => ({ ...f, noted_by: e.target.value }))}
            className="px-3 py-2 border rounded"
          />
        </div>
        <button
          type="button"
          className="px-3 py-2 border rounded text-sm mr-2"
          onClick={() =>
            setFormData((f) => ({
              ...f,
              rows: [...f.rows, { no: f.rows.length + 1, item: '', category: '', serial_no: '', remarks: '' }],
            }))
          }
        >
          + Add Row
        </button>
        <button type="button" className="px-3 py-2 bg-school-600 text-white rounded text-sm" onClick={printDeploymentForm}>
          Print
        </button>
        {canEdit && (
          <Button onClick={forwardDeploymentForm} disabled={forwarding}>
            {forwarding ? 'Forwarding...' : 'Forward to Accounting & Bookstore'}
          </Button>
        )}
      </div>

      {/* Barcode Scanner Modal for Deployment Form */}
      {scanningRowIndex !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div>
            <BarcodeScanner
              onScan={handleSerialNumberScan(scanningRowIndex)}
              onClose={() => setScanningRowIndex(null)}
            />
          </div>
        </div>
      )}
    </div>
  )
}
