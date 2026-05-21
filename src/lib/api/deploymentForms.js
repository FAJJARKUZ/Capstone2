import { supabase } from '../supabase'

const SELECT_COLUMNS =
  'id, submitted_by, document_name, document_no, department, form_date, recipient_name, rows, received_by, noted_by, status, reviewed_notes, reviewed_at, reviewed_by, created_at, updated_at'

export async function fetchDeploymentForms() {
  const { data, error } = await supabase
    .from('deployment_forms')
    .select(SELECT_COLUMNS)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function createDeploymentForm(payload) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError) throw authError
  if (!user?.id) throw new Error('You must be signed in.')

  const row = {
    submitted_by: user.id,
    document_name: payload.document_name ?? '',
    document_no: payload.document_no ?? '',
    department: payload.department ?? '',
    form_date: payload.form_date && String(payload.form_date).trim() ? payload.form_date : null,
    recipient_name: payload.recipient_name ?? '',
    rows: payload.rows ?? [],
    received_by: payload.received_by ?? '',
    noted_by: payload.noted_by ?? '',
    status: 'pending',
  }

  const { data, error } = await supabase.from('deployment_forms').insert([row]).select(SELECT_COLUMNS).single()
  if (error) throw error
  return data
}

export async function updateDeploymentFormReview(id, status, reviewedNotes = '') {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError) throw authError

  const { data, error } = await supabase
    .from('deployment_forms')
    .update({
      status,
      reviewed_notes: reviewedNotes || null,
      reviewed_at: new Date().toISOString(),
      reviewed_by: user?.id ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select(SELECT_COLUMNS)
    .single()
  if (error) throw error
  return data
}
