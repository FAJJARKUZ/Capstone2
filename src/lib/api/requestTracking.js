import { supabase } from '../supabase'

const REQUEST_TRACKING_TABLE = 'request_tracking'

export async function fetchRequestTracking() {
  const { data, error } = await supabase
    .from(REQUEST_TRACKING_TABLE)
    .select('id, name, department, date_requested, item_requested, quantity, status, purchasing_status, received_status, deployed_status, forwarded_to, forwarded_at, reviewed_by, reviewed_by_role, reviewed_at, reviewed_notes, created_at, updated_at')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function createRequestTracking(request) {
  const { data, error } = await supabase
    .from(REQUEST_TRACKING_TABLE)
    .insert([request])
    .select('id, name, department, date_requested, item_requested, quantity, status, purchasing_status, received_status, deployed_status, forwarded_to, forwarded_at, created_at, updated_at')
    .single()
  if (error) throw error
  return data
}

export async function updateRequestTracking(id, updates) {
  const { data, error } = await supabase
    .from(REQUEST_TRACKING_TABLE)
    .update(updates)
    .eq('id', id)
    .select('id, name, department, date_requested, item_requested, quantity, status, purchasing_status, received_status, deployed_status, forwarded_to, forwarded_at, created_at, updated_at')
    .single()
  if (error) throw error
  return data
}

export async function forwardRequestTracking(id, department = 'Accounting & Bookstore') {
  const { data, error } = await supabase
    .from(REQUEST_TRACKING_TABLE)
    .update({ forwarded_at: new Date().toISOString(), forwarded_to: department })
    .eq('id', id)
    .select('id, name, department, date_requested, item_requested, quantity, status, purchasing_status, received_status, deployed_status, forwarded_to, forwarded_at, reviewed_by, reviewed_by_role, reviewed_at, reviewed_notes, created_at, updated_at')
    .single()
  if (error) throw error
  return data
}

export async function deleteRequestTracking(id) {
  const { error } = await supabase
    .from(REQUEST_TRACKING_TABLE)
    .delete()
    .eq('id', id)
  if (error) throw error
}

export async function fetchForwardedRequestTracking() {
  const { data, error } = await supabase
    .from(REQUEST_TRACKING_TABLE)
    .select('id, name, department, date_requested, item_requested, quantity, status, purchasing_status, received_status, deployed_status, forwarded_to, forwarded_at, reviewed_by, reviewed_by_role, reviewed_at, reviewed_notes, created_at, updated_at')
    .not('forwarded_to', 'is', null)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function reviewRequestTracking(id, status, reviewedRole = null) {
  const { data: userData } = await supabase.auth.getUser()
  const { data, error } = await supabase
    .from(REQUEST_TRACKING_TABLE)
    .update({
      status,
      reviewed_at: new Date().toISOString(),
      reviewed_by: userData?.user?.id,
      reviewed_by_role: reviewedRole
    })
    .eq('id', id)
    .select('id, name, department, date_requested, item_requested, quantity, status, purchasing_status, received_status, deployed_status, forwarded_to, forwarded_at, reviewed_by, reviewed_by_role, reviewed_at, reviewed_notes, created_at, updated_at')
    .single()
  if (error) throw error
  return data
}
