import { supabase } from '../supabase'

export async function fetchStockRequests() {
  const { data, error } = await supabase
    .from('stock_requests')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function fetchRestockList() {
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
  const { data, error } = await supabase
    .from('inventory_items')
    .select('*')
    .not('id', 'in', `(${excludedIds.join(',')})`)
    .or('quantity.lte.5,quantity.is.null')
    .order('quantity', { ascending: true })
  if (error) throw error
  return data ?? []
}

export async function updateItemAvailability(itemId, available) {
  const { data, error } = await supabase
    .from('stock_requests')
    .update({ availability: available })
    .eq('id', itemId)
    .select()
    .single()
  if (error) throw error
  return data
}

/** Partial update (e.g. Bookstore supplier: stock_availability, request_status). */
export async function updateStockRequest(id, updates) {
  const { data, error } = await supabase
    .from('stock_requests')
    .update(updates)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function createStockRequest({ item_name, quantity, availability = 'pending', request_status = 'pending', stock_availability = null }) {
  const extended = {
    item_name,
    quantity: quantity ?? 1,
    availability,
    request_status,
    stock_availability,
  }
  let { data, error } = await supabase.from('stock_requests').insert([extended]).select().single()
  if (error && /column/i.test(String(error.message || ''))) {
    const fallback = { item_name, quantity: quantity ?? 1, availability }
    const retry = await supabase.from('stock_requests').insert([fallback]).select().single()
    data = retry.data
    error = retry.error
  }
  if (error) throw error
  return data
}

export async function forwardRequestToAccounting(id, department = 'Accounting & Bookstore') {
  const { data, error } = await supabase
    .from('stock_requests')
    .update({ 
      forwarded_at: new Date().toISOString(),
      forwarded_to: department,
      request_status: 'forwarded'
    })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}
