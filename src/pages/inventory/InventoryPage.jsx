import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import * as inventoryApi from '../../lib/api/inventory'
import { BarcodeScanner } from '../../components/BarcodeScanner'
import { Highlight } from '../../components/ui/Highlight'
import { ComputerAssetForm } from '../../components/ComputerAssetForm'
import { PrinterScannerAssetForm } from '../../components/PrinterScannerAssetForm'
import { UpsAvrAssetForm } from '../../components/UpsAvrAssetForm'
import {
  DEPARTMENTS,
  ASSET_TYPES,
  ASSET_TYPE_FIELDS,
  ALL_ASSET_COLUMNS,
  buildControlNumberMap,
} from '../../lib/inventoryAssetConfig'

const SCANNABLE_FIELDS = [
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

function normalizeAssetType(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .toLowerCase()
}

export function InventoryPage() {
  const { dept } = useParams()
  const navigate = useNavigate()
  const [activeDept, setActiveDept] = useState(dept || null)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [serialNumberSearch, setSerialNumberSearch] = useState('')
  const [assetTypeFilter, setAssetTypeFilter] = useState('')
  const [assetUserFilter, setAssetUserFilter] = useState('')
  const [purchaseDateFilter, setPurchaseDateFilter] = useState('')
  const [modal, setModal] = useState(null) // 'add' | { id } | null
  const [form, setForm] = useState({})
  const [assetType, setAssetType] = useState('COMPUTER')
  const [scanningField, setScanningField] = useState(null) // field key being scanned

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await inventoryApi.fetchInventoryItems(activeDept ? { department: activeDept } : {})
      setItems(data || [])
    } catch (e) {
      setError(e.message)
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [activeDept])

  useEffect(() => {
    setActiveDept(dept || null)
  }, [dept])

  useEffect(() => {
    load()
  }, [load])

  function openAdd() {
    const defaultDepartment = activeDept || DEPARTMENTS[0] || ''
    const newForm = { asset_type: assetType, department: defaultDepartment, item: '' }
    const fields = ASSET_TYPE_FIELDS[assetType]
    fields.forEach((col) => {
      const key = col.toLowerCase().replace(/ /g, '_')
      if (key !== 'department') {
        newForm[key] = ''
      }
    })
    setForm(newForm)
    setModal('add')
  }

  function openEdit(item) {
    setModal({ id: item.id })
    setAssetType(item.asset_type || 'COMPUTER')
    const editForm = { asset_type: item.asset_type || 'COMPUTER', item: item.item || '' }
    const fields = ASSET_TYPE_FIELDS[item.asset_type || 'COMPUTER']
    fields.forEach((col) => {
      const key = col.toLowerCase().replace(/ /g, '_')
      editForm[key] = item[key] ?? ''
    })
    setForm(editForm)
  }

  function handleScan(fieldKey) {
    return (value) => {
      setForm((f) => ({ ...f, [fieldKey]: value }))
      setScanningField(null)
    }
  }

  async function handleSave() {
    setError('')
    try {
      const fields = ASSET_TYPE_FIELDS[assetType]
      const payload = {
        asset_type: assetType,
        item: form.item || '',
      }
      fields.forEach((col) => {
        const key = col.toLowerCase().replace(/ /g, '_')
        if (key === 'department') {
          payload[key] = form[key] || activeDept || DEPARTMENTS[0] || ''
        } else {
          payload[key] = form[key] ?? ''
        }
      })

      if (modal === 'add') {
        const created = await inventoryApi.createInventoryItem(payload)
        setModal(null)
        setItems((prev) => [created, ...prev])
      } else if (modal?.id) {
        const updated = await inventoryApi.updateInventoryItem(modal.id, payload)
        setModal(null)
        setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)))
      }
    } catch (e) {
      setError(e.message)
    }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this asset?')) return
    setError('')
    try {
      await inventoryApi.deleteInventoryItem(id)
      setModal(null)
      load()
    } catch (e) {
      setError(e.message)
    }
  }

  const filteredItems = items.filter((item) => {
    const term = searchQuery.trim().toLowerCase()
    const serial = serialNumberSearch.trim().toLowerCase()
    const itemType = String(item.asset_type || '').trim().toUpperCase()
    const filterType = String(assetTypeFilter || '').trim().toUpperCase()
    
    if (filterType && itemType !== filterType) {
      return false
    }
    if (assetUserFilter && !String(item.asset_user ?? '').toLowerCase().includes(assetUserFilter.trim().toLowerCase())) {
      return false
    }
    if (purchaseDateFilter && String(item.dop ?? '') !== purchaseDateFilter) {
      return false
    }
    if (serial) {
      // Search across all specified fields for serial number search
      const searchFields = [
        'asset_user', 'category', 'mouse', 'keyboard', 'processor', 'motherboard', 
        'ram', 'hard_drive', 'graphic_card', 'operating_system', 'os_licenses',
        'color_of_case', 'power_supply', 'location', 'dop', 'remarks', 'printer',
        'brand', 'model', 'serial_number', 'user', 'data_port'
      ]
      
      const matchesSerialSearch = searchFields.some(field => 
        String(item[field] ?? '').toLowerCase().includes(serial)
      )
      
      if (!matchesSerialSearch) {
        return false
      }
    }
    if (term) {
      return (item.asset_type || 'COMPUTER').toLowerCase().includes(term) ||
             ALL_ASSET_COLUMNS.some((col) => {
               const key = col.toLowerCase().replace(/ /g, '_')
               return String(item[key] ?? '').toLowerCase().includes(term)
             }) || String(item.department ?? '').toLowerCase().includes(term)
    }
    return true
  })
  const controlNumberById = buildControlNumberMap(items)

  function printInventory() {
    const cols = ['CONTROL NO', 'ASSET TYPE', ...ALL_ASSET_COLUMNS]
    const printContent = `
      <html>
        <head>
          <title>Asset Inventory</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; color: #111827; }
            h1 { text-align: center; color: #0f766e; font-weight: bold; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th { background-color: #d1fae5; color: #064e3b; padding: 8px; text-align: left; border: 1px solid #e5e7eb; }
            td { padding: 8px; border: 1px solid #e5e7eb; color: #374151; font-size: 12px; }
          </style>
        </head>
        <body>
          <h1>Asset Inventory</h1>
          <p>Filters: ${assetTypeFilter || 'All types'} | ${assetUserFilter || 'All users'} | ${purchaseDateFilter || 'All dates'}</p>
          <table>
            <thead>
              <tr>${cols.map((col) => `<th>${col}</th>`).join('')}</tr>
            </thead>
            <tbody>
              ${filteredItems.map((item) => `<tr>${cols.map((col) => {
                if (col === 'CONTROL NO') {
                  return `<td>${controlNumberById[item.id] ?? '—'}</td>`
                }
                const key = col === 'ASSET TYPE' ? 'asset_type' : col.toLowerCase().replace(/ /g, '_')
                return `<td>${item[key] ?? '—'}</td>`
              }).join('')}</tr>`).join('')}
            </tbody>
          </table>
        </body>
      </html>
    `
    const w = window.open('', '_blank')
    w.document.write(printContent)
    w.document.close()
    w.print()
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between max-w-7xl mx-auto">
          <div className="flex items-center gap-3">
            <span className="text-school-600 font-bold text-lg">{ }</span>
            <h1 className="text-gray-900 text-xl font-semibold">
              {activeDept ? `Assets for ${activeDept}` : 'Asset Inventory'}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {activeDept && (
              <button
                onClick={() => navigate('/inventory')}
                className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded text-sm transition-all"
              >
                ← Back to All Assets
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="p-6 max-w-7xl mx-auto">
        {error && (
          <div className="mb-6 bg-red-50 border border-red-300 text-red-800 p-3 rounded text-sm">
            <span className="text-red-600 font-semibold">Error:</span> {error}
          </div>
        )}

<div className="mb-6 grid gap-3 md:grid-cols-[1fr_320px]">
            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className="block text-xs text-gray-700 font-medium mb-2">Filter by Asset Type</label>
                <select
                  value={assetTypeFilter}
                  onChange={(e) => setAssetTypeFilter(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-gray-300 rounded text-sm focus:outline-none focus:border-school-500 focus:ring-school-100"
                >
                  <option value="">All Types</option>
                  {ASSET_TYPES.map((type) => (
                    <option key={type} value={type}>{type.replace('_', ' & ')}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-700 font-medium mb-2">Filter by Asset User</label>
                <input
                  value={assetUserFilter}
                  onChange={(e) => setAssetUserFilter(e.target.value)}
                  placeholder="Asset user"
                  className="w-full px-3 py-2 bg-white border border-gray-300 rounded text-sm focus:outline-none focus:border-school-500 focus:ring-school-100"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-700 font-medium mb-2">Filter by DOP (Date of Purchase)</label>
                <input
                  type="date"
                  value={purchaseDateFilter}
                  onChange={(e) => setPurchaseDateFilter(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-gray-300 rounded text-sm focus:outline-none focus:border-school-500 focus:ring-school-100"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-700 font-medium mb-2">Search Assets</label>
                <input
                  value={serialNumberSearch}
                  onChange={(e) => setSerialNumberSearch(e.target.value)}
                  placeholder="Search by serial, name, brand, model, user, location, etc."
                  className="w-full px-3 py-2 bg-white border border-gray-300 rounded text-sm focus:outline-none focus:border-school-500 focus:ring-school-100"
                />
              </div>
            </div>
            <div className="flex flex-col justify-end gap-2 sm:items-end">
              <div className="flex items-center gap-2">
                {activeDept && (
                  <button
                    onClick={() => navigate('/inventory')}
                    className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded text-sm transition-all"
                  >
                    ← Back to All Assets
                  </button>
                )}
                <button
                  onClick={() => {
                    setSearchQuery('')
                    setSerialNumberSearch('')
                    setAssetTypeFilter('')
                    setAssetUserFilter('')
                    setPurchaseDateFilter('')
                  }}
                  className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-900 rounded text-sm transition-all"
                >
                  Reset Filters
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={printInventory}
                  className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded text-sm transition-all"
                >
                  Print
                </button>
                <button
                  onClick={openAdd}
                  className="px-4 py-2 bg-school-600 hover:bg-school-700 text-white rounded text-sm transition-all"
                >
                  + Add Asset
                </button>
              </div>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
          <div className="bg-gray-50 px-4 py-3 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <h2 className="text-sm font-semibold text-gray-900">
              {activeDept ? `Assets for ${activeDept}` : 'All Assets'}
            </h2>
            <p className="text-xs text-gray-500">Showing {filteredItems.length} of {items.length} item{items.length === 1 ? '' : 's'}</p>
          </div>
          
          {loading ? (
            <div className="p-4 text-gray-500 text-sm">
              <span className="inline-block animate-spin">⟳</span> Loading...
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="p-4 text-gray-500 text-sm">
              No assets found
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-gray-100 border-b border-gray-200">
                    <th className="px-3 py-2 text-left text-gray-900 font-semibold border-r border-gray-200">
                      CONTROL NO
                    </th>
                    <th className="px-3 py-2 text-left text-gray-900 font-semibold border-r border-gray-200">
                      ASSET TYPE
                    </th>
                    {ALL_ASSET_COLUMNS.map((col) => (
                      <th key={col} className="px-3 py-2 text-left text-gray-900 font-semibold border-r border-gray-200">
                        {col}
                      </th>
                    ))}
                    <th className="px-3 py-2 text-left text-gray-900 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                                          {filteredItems.map((item) => (
                                            <tr key={item.id} className="relative overflow-visible border-b border-gray-200 hover:bg-gray-50 transition-colors">
                      <td className="px-3 py-2 text-gray-700 border-r border-gray-200 whitespace-nowrap">
                        {controlNumberById[item.id] ?? '—'}
                      </td>
                      <td className="px-3 py-2 text-gray-700 border-r border-gray-200">
                        {item.asset_type || 'COMPUTER'}
                      </td>
                      {ALL_ASSET_COLUMNS.map((col) => {
                        const key = col.toLowerCase().replace(/ /g, '_')
                        const value = item[key] ?? '—'
                        const isDisposed = item.disposed_components && item.disposed_components.includes(key)
                        if (col === 'DEPARTMENT') {
                          return (
                            <td key={key} className="px-3 py-2 text-gray-700 border-r border-gray-200">
                              <Link
                                to={`/inventory/department/${encodeURIComponent(value)}`}
                                className="text-blue-600 hover:text-blue-800 underline"
                              >
                                <Highlight text={value} query={searchQuery} />
                              </Link>
                            </td>
                          )
                        }
                        return (
                          <td key={key} className="px-3 py-2 text-gray-700 border-r border-gray-200">
                            <div className="flex items-center gap-2">
                              <Highlight text={value} query={searchQuery} />
                              {isDisposed ? (
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                                  DISPOSED
                                </span>
                              ) : null}
                            </div>
                          </td>
                        )
                      })}
                      <td className="px-3 py-2 text-center">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => openEdit(item)}
                            aria-label="Edit asset"
                            className="inline-flex items-center gap-2 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs rounded transition-colors font-medium"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536M9 11l6-6L20 8l-6 6M7 17h10" />
                            </svg>
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(item.id)}
                            aria-label="Delete asset"
                            className="inline-flex items-center gap-2 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs rounded transition-colors font-medium"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          

        </div>
      </div>

      {/* Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
          <div className="bg-white border border-gray-200 rounded-lg shadow-2xl max-w-4xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-gray-900">
                {modal === 'add' ? 'Add New Asset' : 'Edit Asset'}
              </h2>
              <button
                onClick={() => setModal(null)}
                className="text-gray-400 hover:text-gray-600 text-xl font-bold"
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            {/* Asset Type Selection */}
            <div className="mb-6">
              <label className="block text-sm text-gray-700 font-medium mb-2">
                ASSET TYPE
              </label>
              <select
                value={assetType}
                onChange={(e) => {
                  const newType = e.target.value
                  setAssetType(newType)
                  // Reset form when changing asset type
                  const defaultDepartment = activeDept || DEPARTMENTS[0] || ''
                  const newForm = { asset_type: newType, department: defaultDepartment, quantity: 1, item: '' }
                  const fields = ASSET_TYPE_FIELDS[newType]
                  fields.forEach((col) => {
                    const key = col.toLowerCase().replace(/ /g, '_')
                    if (key === 'department') return
                    if (key === 'quantity') {
                      newForm[key] = 1
                    } else {
                      newForm[key] = ''
                    }
                  })
                  setForm(newForm)
                }}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              >
                {ASSET_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type.replace('_', ' & ')}
                  </option>
                ))}
              </select>
            </div>
            
            {/* Top Section: Department, Asset User, and Item */}
            <div className="space-y-3 grid grid-cols-3 gap-3 mb-6 pb-4 border-b border-gray-300">
              {ASSET_TYPE_FIELDS[assetType].map((col) => {
                if (col !== 'DEPARTMENT' && col !== 'ASSET_USER') return null
                
                const key = col.toLowerCase().replace(/ /g, '_')
                if (col === 'DEPARTMENT') {
                  return (
                    <div key={col}>
                      <label className="block text-xs text-gray-700 font-medium mb-2">
                        {col}
                      </label>
                      <select
                        value={form[key] || ''}
                        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                        className="w-full px-3 py-2 bg-gray-50 border border-gray-300 text-gray-900 text-xs rounded focus:outline-none focus:border-school-500 focus:ring-1 focus:ring-school-500"
                      >
                        <option value="">Select Department</option>
                        {DEPARTMENTS.map((dept) => (
                          <option key={dept} value={dept}>{dept}</option>
                        ))}
                      </select>
                    </div>
                  )
                }
                return (
                  <div key={col}>
                    <label className="block text-xs text-gray-700 font-medium mb-2">
                      {col}
                    </label>
                    <input
                      type="text"
                      value={form[key] || ''}
                      onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                      placeholder={col}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-300 text-gray-900 text-xs rounded focus:outline-none focus:border-school-500 focus:ring-1 focus:ring-school-500"
                    />
                  </div>
                )
              })}
              {/* ITEM field */}
              <div>
                <label className="block text-xs text-gray-700 font-medium mb-2">
                  ITEM
                </label>
                <input
                  type="text"
                  value={form.item || ''}
                  onChange={(e) => setForm((f) => ({ ...f, item: e.target.value }))}
                  placeholder="Item name/description"
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-300 text-gray-900 text-xs rounded focus:outline-none focus:border-school-500 focus:ring-1 focus:ring-school-500"
                />
              </div>
            </div>

            {/* ITEM Section - Separate and Highlighted */}
            <div className="mb-8 p-5 border-4 border-school-600 rounded-xl bg-gradient-to-br from-school-50 to-school-100 shadow-md">
              <div className="flex items-center gap-3 mb-5 pb-3 border-b-2 border-school-300">
                <span className="inline-flex items-center justify-center w-8 h-8 bg-school-600 text-white rounded-full font-bold text-sm">
                  ◆
                </span>
                <h3 className="text-lg font-bold text-school-800">ITEM DETAILS</h3>
              </div>
              
              <div className="space-y-3 grid grid-cols-2 gap-4">
                {ASSET_TYPE_FIELDS[assetType].map((col) => {
                  if (col === 'DEPARTMENT' || col === 'ASSET_USER') return null
                  if (!['CATEGORY', 'SERIAL_NUMBER', 'REMARKS'].includes(col)) return null
                  
                  const key = col.toLowerCase().replace(/ /g, '_')
                  const isScannable = SCANNABLE_FIELDS.includes(col)
                  
                  if (col === 'REMARKS') {
                    return (
                      <div key={col} className="col-span-2">
                        <label className="block text-xs text-gray-800 font-bold mb-2 uppercase tracking-wide">
                          {col}
                          {isScannable && (
                            <button
                              type="button"
                              onClick={() => setScanningField(key)}
                              className="ml-2 text-school-700 hover:text-school-800 text-xs font-normal"
                              title="Scan barcode"
                            >
                              📷 Scan
                            </button>
                          )}
                        </label>
                        <textarea
                          value={form[key] || ''}
                          onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                          placeholder={col}
                          rows={3}
                          className="w-full px-3 py-2 bg-white border-2 border-school-200 text-gray-900 text-xs rounded focus:outline-none focus:border-school-600 focus:ring-2 focus:ring-school-200"
                        />
                      </div>
                    )
                  }
                  
                  return (
                    <div key={col}>
                      <label className="block text-xs text-gray-800 font-bold mb-2 uppercase tracking-wide">
                        {col}
                        {isScannable && (
                          <button
                            type="button"
                            onClick={() => setScanningField(key)}
                            className="ml-2 text-school-700 hover:text-school-800 text-xs font-normal"
                            title="Scan barcode"
                          >
                            📷 Scan
                          </button>
                        )}
                      </label>
                      <input
                        type="text"
                        value={form[key] || ''}
                        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                        placeholder={col}
                        className="w-full px-3 py-2 bg-white border-2 border-school-200 text-gray-900 text-xs font-semibold rounded focus:outline-none focus:border-school-600 focus:ring-2 focus:ring-school-200"
                      />
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Components Section - Separate */}
            <div className="mt-8 pt-6 border-t-4 border-gray-300">
              <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-8 h-8 bg-gray-600 text-white rounded-full font-bold text-sm">
                  ◇
                </span>
                COMPONENTS & SPECIFICATIONS
              </h3>

              <div className="space-y-3 grid grid-cols-2 gap-3">
                {ASSET_TYPE_FIELDS[assetType].map((col) => {
                  if ([
                    'DEPARTMENT',
                    'ASSET_USER',
                    'CATEGORY',
                    'SERIAL_NUMBER',
                    'REMARKS',
                  ].includes(col)) {
                    return null
                  }

                  const key = col.toLowerCase().replace(/ /g, '_')
                  const isScannable = SCANNABLE_FIELDS.includes(col)

                  if (col === 'DOP' || col === 'PURCHASE_DATE') {
                    return (
                      <div key={col}>
                        <label className="block text-xs text-gray-700 font-medium mb-2">
                          {col}
                          {isScannable && (
                            <button
                              type="button"
                              onClick={() => setScanningField(key)}
                              className="ml-2 text-school-600 hover:text-school-700 text-xs font-normal"
                              title="Scan barcode"
                            >
                              📷 Scan
                            </button>
                          )}
                        </label>
                        <input
                          type="date"
                          value={form[key] || ''}
                          onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                          className="w-full px-3 py-2 bg-gray-50 border border-gray-300 text-gray-900 text-xs rounded focus:outline-none focus:border-school-500 focus:ring-1 focus:ring-school-500"
                        />
                      </div>
                    )
                  }

                  return (
                    <div key={col}>
                      <label className="block text-xs text-gray-700 font-medium mb-2">
                        {col}
                        {isScannable && (
                          <button
                            type="button"
                            onClick={() => setScanningField(key)}
                            className="ml-2 text-school-600 hover:text-school-700 text-xs font-normal"
                            title="Scan barcode"
                          >
                            📷 Scan
                          </button>
                        )}
                      </label>
                      <input
                        type={key === 'quantity' ? 'number' : 'text'}
                        min={key === 'quantity' ? 0 : undefined}
                        value={form[key] || ''}
                        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                        placeholder={col}
                        className="w-full px-3 py-2 bg-gray-50 border border-gray-300 text-gray-900 text-xs rounded focus:outline-none focus:border-school-500 focus:ring-1 focus:ring-school-500"
                      />
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="flex gap-3 justify-end pt-4">
              <button
                onClick={() => setModal(null)}
                className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-900 rounded text-sm transition-all"
              >
                Cancel
              </button>
              {modal?.id && (
                <button
                  onClick={() => handleDelete(modal.id)}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded text-sm transition-all"
                >
                  Delete
                </button>
              )}
              <button
                onClick={handleSave}
                className="px-4 py-2 bg-school-600 hover:bg-school-700 text-white rounded text-sm transition-all"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Barcode Scanner Modal */}
      {scanningField && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <BarcodeScanner
            onScan={handleScan(scanningField)}
            onClose={() => setScanningField(null)}
          />
        </div>
      )}
    </div>
  );
}
