import { useState } from 'react'
import { Button } from './ui/Button'
import { BarcodeScanner } from './BarcodeScanner'
import {
  DEPARTMENTS,
  ASSET_TYPE_FIELDS,
  SCANNABLE_FIELDS,
} from '../lib/inventoryAssetConfig'

export function ComputerAssetForm({ form, setForm, assetType, scanningField, setScanningField, onScan }) {
  const computerFields = ASSET_TYPE_FIELDS.COMPUTER

  return (
    <div className="space-y-6">
      {/* Asset Type Header */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="text-lg font-semibold text-blue-800 flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-8 h-8 bg-blue-600 text-white rounded-full font-bold text-sm">
            💻
          </span>
          COMPUTER ASSET FORM
        </h3>
        <p className="text-blue-700 text-sm mt-1">
          Complete computer system specifications and components
        </p>
      </div>

      {/* Top Section: Department, Asset User, Category, and Item */}
      <div className="space-y-3 grid grid-cols-2 gap-3 mb-6 pb-4 border-b border-gray-300">
        {computerFields.slice(0, 3).map((col) => {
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
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-300 text-gray-900 text-xs rounded focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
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
                className="w-full px-3 py-2 bg-gray-50 border border-gray-300 text-gray-900 text-xs rounded focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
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
            className="w-full px-3 py-2 bg-gray-50 border border-gray-300 text-gray-900 text-xs rounded focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Components & Specifications Section */}
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
        <h4 className="text-md font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-6 h-6 bg-gray-600 text-white rounded-full font-bold text-xs">
            ⚙️
          </span>
          COMPONENTS & SPECIFICATIONS
        </h4>

        <div className="space-y-3 grid grid-cols-2 gap-3">
          {computerFields.slice(3).map((col) => {
            const key = col.toLowerCase().replace(/ /g, '_')
            const isScannable = SCANNABLE_FIELDS.includes(col)

            if (col === 'DOP') {
              return (
                <div key={col}>
                  <label className="block text-xs text-gray-700 font-medium mb-2">
                    {col}
                    {isScannable && (
                      <button
                        type="button"
                        onClick={() => setScanningField(key)}
                        className="ml-2 text-blue-600 hover:text-blue-700 text-xs font-normal"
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
                    className="w-full px-3 py-2 bg-white border border-gray-300 text-gray-900 text-xs rounded focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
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
                      className="ml-2 text-blue-600 hover:text-blue-700 text-xs font-normal"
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
                  className="w-full px-3 py-2 bg-white border border-gray-300 text-gray-900 text-xs rounded focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
              </div>
            )
          })}
        </div>
      </div>

      {/* Barcode Scanner Modal */}
      {scanningField && (
        <BarcodeScanner
          onScan={(value) => onScan(scanningField, value)}
          onClose={() => setScanningField(null)}
        />
      )}
    </div>
  )
}