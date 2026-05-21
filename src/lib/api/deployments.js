import { supabase } from '../supabase'

export async function fetchDeployments() {
  const { data, error } = await supabase
    .from('deployments')
    .select('id, serial_number, asset_name, department, notes, inventory_item_id, letter_url, deployed_date, created_at, updated_at, forwarded_at, forwarded_to, status, reviewed_by, reviewed_by_role, reviewed_at, review_notes')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function createDeployment(deployment) {
  const { data, error } = await supabase
    .from('deployments')
    .insert([deployment])
    .select('id, serial_number, asset_name, department, notes, inventory_item_id, letter_url, deployed_date, created_at, updated_at, forwarded_at, forwarded_to, status, reviewed_by, reviewed_by_role, reviewed_at, review_notes')
    .single()
  if (error) throw error
  return data
}

export async function updateDeployment(id, updates) {
  const { data, error } = await supabase
    .from('deployments')
    .update(updates)
    .eq('id', id)
    .select('id, serial_number, asset_name, department, notes, inventory_item_id, letter_url, deployed_date, created_at, updated_at, forwarded_at, forwarded_to, status, reviewed_by, reviewed_by_role, reviewed_at, review_notes')
    .single()
  if (error) throw error
  return data
}

export async function uploadDeploymentLetter(id, file) {
  const path = `deployment-letters/${id}/${file.name}`
  const { error: uploadError } = await supabase.storage
    .from('documents')
    .upload(path, file, { upsert: true })
  if (uploadError) throw uploadError
  const { data: urlData } = supabase.storage.from('documents').getPublicUrl(path)
  await supabase
    .from('deployments')
    .update({ letter_url: urlData.publicUrl })
    .eq('id', id)
}

export async function deleteDeployment(id) {
  const { error } = await supabase.from('deployments').delete().eq('id', id)
  if (error) throw error
}

export async function forwardDeploymentToAccounting(deployment) {
  const created = await createDeployment({
    ...deployment,
    forwarded_at: new Date().toISOString(),
    forwarded_to: 'Accounting & Bookstore',
    status: 'forwarded'
  })
  return created
}

export async function forwardRequisitionToAccounting(requisition) {
  const total = requisition.items.reduce((sum, i) => sum + (i.quantity || 0) * (i.unit_price || 0), 0)
  const notes = `Requisition Slip - Company: ${requisition.company || ''}, Department: ${requisition.department || ''}, Date: ${requisition.date || ''}, Requested by: ${requisition.requested_by || ''}, Approved by: ${requisition.approved_by || ''}, Items: ${requisition.items.map(i => `${i.quantity || 0} x ${i.description || ''} @ ${i.unit_price || 0}`).join(', ')}, Total: ${total}`
  const created = await createDeployment({
    asset_name: 'Requisition Slip',
    department: requisition.department || '',
    notes,
    forwarded_at: new Date().toISOString(),
    forwarded_to: 'Accounting & Bookstore',
    status: 'forwarded'
  })
  return created
}

export async function reviewForwardedDeployment(id, status, reviewNotes = '', reviewedRole = null) {
  const { data: userData } = await supabase.auth.getUser()
  const { data, error } = await supabase
    .from('deployments')
    .update({
      status,
      reviewed_at: new Date().toISOString(),
      reviewed_by: userData?.user?.id,
      reviewed_by_role: reviewedRole,
      review_notes: reviewNotes
    })
    .eq('id', id)
    .select('id, serial_number, asset_name, department, notes, inventory_item_id, letter_url, deployed_date, created_at, updated_at, forwarded_at, forwarded_to, status, reviewed_by, reviewed_by_role, reviewed_at, review_notes')
    .single()
  if (error) throw error
  return data
}
