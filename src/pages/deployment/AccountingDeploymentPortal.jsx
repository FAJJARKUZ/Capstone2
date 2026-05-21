import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { ROLES } from '../../config/roles'
import * as deploymentFormsApi from '../../lib/api/deploymentForms'

function emptyFormState() {
  return {
    document_name: '',
    document_no: '',
    department: '',
    date: new Date().toISOString().slice(0, 10),
    recipient_name: '',
    rows: [{ no: 1, item: '', category: '', serial_no: '', remarks: '' }],
    received_by: '',
    noted_by: '',
  }
}

export function AccountingDeploymentPortal() {
  const { role } = useAuth()
  const isAccounting = role === ROLES.ACCOUNTING

  const [forms, setForms] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [formData, setFormData] = useState(emptyFormState)
  const [viewModal, setViewModal] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await deploymentFormsApi.fetchDeploymentForms()
      setForms(data || [])
    } catch (e) {
      setError(e.message || 'Could not load deployment forms. Run the database migration if this is a new setup.')
      setForms([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function handleSubmit() {
    setSubmitting(true)
    setError('')
    try {
      await deploymentFormsApi.createDeploymentForm({
        document_name: formData.document_name,
        document_no: formData.document_no,
        department: formData.department,
        form_date: formData.date,
        recipient_name: formData.recipient_name,
        rows: formData.rows,
        received_by: formData.received_by,
        noted_by: formData.noted_by,
      })
      setFormData(emptyFormState())
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function quickDecision(id, status) {
    setError('')
    try {
      await deploymentFormsApi.updateDeploymentFormReview(id, status, '')
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  function printForm(row) {
    const rowsHtml = (Array.isArray(row.rows) ? row.rows : [])
      .map(
        (r) =>
          `<tr><td>${r.no ?? ''}</td><td>${escapeHtml(r.item)}</td><td>${escapeHtml(r.category)}</td><td>${escapeHtml(r.serial_no)}</td><td>${escapeHtml(r.remarks)}</td></tr>`
      )
      .join('')
    const html = `
      <html><head><title>Deployment Form</title><style>
      body { font-family: Arial, sans-serif; margin: 24px; color: #111827; }
      table { width: 100%; border-collapse: collapse; margin-top: 12px; }
      th, td { border: 1px solid #d1d5db; padding: 8px; text-align: left; font-size: 12px; }
      </style></head><body>
      <h2>DEPLOYMENT FORM</h2>
      <p>DOCUMENT NAME: ${escapeHtml(row.document_name)} &nbsp;&nbsp; DOCUMENT NO.: ${escapeHtml(row.document_no)}</p>
      <p>DEPARTMENT: ${escapeHtml(row.department)} &nbsp;&nbsp; DATE: ${row.form_date ?? ''}</p>
      <p>Mr/Ms. ${escapeHtml(row.recipient_name)}</p>
      <p>Dear Ma'am/Sir:</p>
      <p>This is to acknowledge that you have received the following item/s from MIS.</p>
      <table><thead><tr><th>No.</th><th>Item</th><th>Category</th><th>Serial No.</th><th>Remarks</th></tr></thead><tbody>${rowsHtml}</tbody></table>
      <p style="margin-top:24px;">Received by: ${escapeHtml(row.received_by) || '_____________________'}</p>
      <p>Noted by: ${escapeHtml(row.noted_by) || '_____________________'}</p>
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

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-school-700">Asset Deployment</h1>
      <p className="text-gray-600">
        {isAccounting ? (
          <>
            Fill out the deployment form and click <strong>Submit</strong>. Accounting and Bookstore will see your submissions below and can <strong>Approve</strong> or{' '}
            <strong>Decline</strong> each one.
          </>
        ) : (
          <>
            You can view every deployment form <strong>Accounting</strong> has submitted. Use <strong>Approve</strong> or <strong>Decline</strong> on pending forms.
          </>
        )}
      </p>

      {error && <div className="rounded-xl bg-red-50 text-red-700 p-4 text-sm">{error}</div>}

      {isAccounting && (
        <div className="rounded-xl bg-white border border-gray-200 p-4">
          <h2 className="font-semibold mb-3">New deployment form</h2>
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
            <input
              type="date"
              value={formData.date}
              onChange={(e) => setFormData((f) => ({ ...f, date: e.target.value }))}
              className="px-3 py-2 border rounded"
            />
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
                        onChange={(e) =>
                          setFormData((f) => ({
                            ...f,
                            rows: f.rows.map((r, i) => (i === idx ? { ...r, no: e.target.value } : r)),
                          }))
                        }
                        className="w-14 px-2 py-1 border rounded"
                      />
                    </td>
                    <td>
                      <input
                        value={row.item}
                        onChange={(e) =>
                          setFormData((f) => ({
                            ...f,
                            rows: f.rows.map((r, i) => (i === idx ? { ...r, item: e.target.value } : r)),
                          }))
                        }
                        className="w-full px-2 py-1 border rounded"
                      />
                    </td>
                    <td>
                      <input
                        value={row.category}
                        onChange={(e) =>
                          setFormData((f) => ({
                            ...f,
                            rows: f.rows.map((r, i) => (i === idx ? { ...r, category: e.target.value } : r)),
                          }))
                        }
                        className="w-full px-2 py-1 border rounded"
                      />
                    </td>
                    <td>
                      <input
                        value={row.serial_no}
                        onChange={(e) =>
                          setFormData((f) => ({
                            ...f,
                            rows: f.rows.map((r, i) => (i === idx ? { ...r, serial_no: e.target.value } : r)),
                          }))
                        }
                        className="w-full px-2 py-1 border rounded"
                      />
                    </td>
                    <td>
                      <input
                        value={row.remarks}
                        onChange={(e) =>
                          setFormData((f) => ({
                            ...f,
                            rows: f.rows.map((r, i) => (i === idx ? { ...r, remarks: e.target.value } : r)),
                          }))
                        }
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
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="px-3 py-2 border rounded text-sm"
              onClick={() =>
                setFormData((f) => ({
                  ...f,
                  rows: [...f.rows, { no: f.rows.length + 1, item: '', category: '', serial_no: '', remarks: '' }],
                }))
              }
            >
              + Add row
            </button>
            <button
              type="button"
              disabled={submitting}
              className="px-4 py-2 bg-school-600 hover:bg-school-700 disabled:bg-gray-300 text-white rounded text-sm"
              onClick={handleSubmit}
            >
              {submitting ? 'Submitting…' : 'Submit'}
            </button>
          </div>
        </div>
      )}

      <div className="rounded-xl bg-white border border-gray-200 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="font-semibold">Submitted deployment forms (Accounting)</h2>
          <button type="button" onClick={load} className="px-3 py-1.5 text-sm border rounded hover:bg-gray-50">
            Refresh
          </button>
        </div>
        {loading ? (
          <p className="text-gray-600 text-sm">Loading…</p>
        ) : forms.length === 0 ? (
          <p className="text-gray-600 text-sm">No forms submitted yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-gray-600">
                  <th className="pb-2 pr-3">Document</th>
                  <th className="pb-2 pr-3">Department</th>
                  <th className="pb-2 pr-3">Date</th>
                  <th className="pb-2 pr-3">Recipient</th>
                  <th className="pb-2 pr-3">Status</th>
                  <th className="pb-2 pr-3">Submitted</th>
                  <th className="pb-2 pl-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {forms.map((f) => (
                  <tr key={f.id} className="border-b border-gray-100">
                    <td className="py-2 pr-3">
                      <div className="font-medium">{f.document_name || '—'}</div>
                      <div className="text-xs text-gray-500">{f.document_no || ''}</div>
                    </td>
                    <td className="py-2 pr-3">{f.department || '—'}</td>
                    <td className="py-2 pr-3">{f.form_date || '—'}</td>
                    <td className="py-2 pr-3">{f.recipient_name || '—'}</td>
                    <td className="py-2 pr-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                          f.status === 'approved'
                            ? 'bg-green-100 text-green-800'
                            : f.status === 'rejected'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {f.status}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-xs text-gray-600">
                      {f.created_at ? new Date(f.created_at).toLocaleString() : '—'}
                    </td>
                    <td className="py-2 pl-3">
                      <div className="flex flex-wrap gap-1">
                        <button type="button" className="text-school-600 hover:underline text-xs" onClick={() => setViewModal(f)}>
                          View
                        </button>
                        <button type="button" className="text-gray-700 hover:underline text-xs" onClick={() => printForm(f)}>
                          Print
                        </button>
                        {f.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              className="text-green-700 hover:underline text-xs font-medium"
                              onClick={() => quickDecision(f.id, 'approved')}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className="text-red-700 hover:underline text-xs font-medium"
                              onClick={() => quickDecision(f.id, 'rejected')}
                            >
                              Decline
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {viewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6">
            <h3 className="text-lg font-semibold mb-3">Deployment form</h3>
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-gray-500">Document name</dt>
                <dd>{viewModal.document_name || '—'}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Document no.</dt>
                <dd>{viewModal.document_no || '—'}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Department</dt>
                <dd>{viewModal.department || '—'}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Date</dt>
                <dd>{viewModal.form_date || '—'}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Recipient</dt>
                <dd>{viewModal.recipient_name || '—'}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Items</dt>
                <dd className="mt-1">
                  <table className="w-full text-xs border">
                    <thead>
                      <tr className="bg-gray-50">
                        <th className="p-1 text-left">No.</th>
                        <th className="p-1 text-left">Item</th>
                        <th className="p-1 text-left">Category</th>
                        <th className="p-1 text-left">Serial</th>
                        <th className="p-1 text-left">Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(Array.isArray(viewModal.rows) ? viewModal.rows : []).map((r, i) => (
                        <tr key={i} className="border-t">
                          <td className="p-1">{r.no}</td>
                          <td className="p-1">{r.item}</td>
                          <td className="p-1">{r.category}</td>
                          <td className="p-1">{r.serial_no}</td>
                          <td className="p-1">{r.remarks}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Received by / Noted by</dt>
                <dd>
                  {viewModal.received_by || '—'} / {viewModal.noted_by || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Decision</dt>
                <dd className="capitalize">{viewModal.status}</dd>
              </div>
              {viewModal.reviewed_notes && (
                <div>
                  <dt className="text-gray-500">Review notes</dt>
                  <dd>{viewModal.reviewed_notes}</dd>
                </div>
              )}
            </dl>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" className="px-3 py-2 border rounded text-sm" onClick={() => setViewModal(null)}>
                Close
              </button>
              {viewModal.status === 'pending' && (
                <>
                  <button
                    type="button"
                    className="px-3 py-2 bg-green-600 text-white rounded text-sm"
                    onClick={() => {
                      quickDecision(viewModal.id, 'approved')
                      setViewModal(null)
                    }}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    className="px-3 py-2 bg-red-600 text-white rounded text-sm"
                    onClick={() => {
                      quickDecision(viewModal.id, 'rejected')
                      setViewModal(null)
                    }}
                  >
                    Decline
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function escapeHtml(s) {
  if (s == null) return ''
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
