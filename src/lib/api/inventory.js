import { supabase } from '../supabase'

const INVENTORY_SELECT_COLUMNS = [
  'id',
  'department',
  'asset_user',
  'asset_type',
  'category',
  'monitor',
  'mouse',
  'keyboard',
  'processor',
  'motherboard',
  'ram',
  'hard_drive',
  'graphic_card',
  'operating_system',
  'os_licenses',
  'color_of_case',
  'power_supply',
  'location',
  'dop',
  'remarks',
  'brand',
  'model',
  'serial_number',
  'user',
  'data_port',
  'purchase_date',
  'created_at',
  'updated_at',
  'disposed_components',
  'disposed_component_values',
]

function defaultInventoryItem(item = {}) {
  return {
    ...item,
    asset_type: item.asset_type || 'COMPUTER',
    monitor: item.monitor ?? '',
    status: item.status || 'ACTIVE',
    disposed_components: item.disposed_components || [],
    disposed_component_values: item.disposed_component_values || {},
  }
}

function getMissingColumn(error) {
  const message = String(error?.message || '')
  const lowerMessage = message.toLowerCase()
  const unquotedMatch = lowerMessage.match(/column inventory_items\.([a-z0-9_]+)/)
  if (unquotedMatch) return unquotedMatch[1]

  const quotedMatch = message.match(/column "([a-z0-9_]+)" of relation "inventory_items"/i)
  return quotedMatch?.[1]
}

function sanitizePayload(payload, missingColumns = []) {
  const sanitized = { ...payload }
  missingColumns.forEach((column) => delete sanitized[column])
  return sanitized
}

function filterColumns(columns, removedColumns = []) {
  return columns.filter((column) => !removedColumns.includes(column))
}

export async function fetchInventoryItems(filters = {}, columns = INVENTORY_SELECT_COLUMNS, removedColumns = []) {
  const { includeDisposed = false, ...queryFilters } = filters
  let data
  let error

  try {
    let query = supabase.from('inventory_items').select(filterColumns(columns, removedColumns).join(','))

    Object.entries(queryFilters).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') return
      query = query.eq(key, value)
    })

    if (!includeDisposed && queryFilters.status === undefined) {
      query = query.neq('status', 'DISPOSED')
    }

    const response = await query.order('created_at', { ascending: false })
    data = response.data
    error = response.error
  } catch (err) {
    error = err
  }

  if (error) {
    const missingColumn = getMissingColumn(error)
    if (missingColumn && !removedColumns.includes(missingColumn)) {
      return fetchInventoryItems(filters, columns, [...removedColumns, missingColumn])
    }
    throw error
  }

  return (data ?? []).map(defaultInventoryItem)
}

export async function createInventoryItem(item, columns = INVENTORY_SELECT_COLUMNS, removedColumns = []) {
  const payload = sanitizePayload(item, removedColumns)
  let data
  let error

  try {
    const response = await supabase
      .from('inventory_items')
      .insert([payload])
      .select(filterColumns(columns, removedColumns).join(','))
      .single()
    data = response.data
    error = response.error
  } catch (err) {
    error = err
  }

  if (error) {
    const missingColumn = getMissingColumn(error)
    if (missingColumn && !removedColumns.includes(missingColumn)) {
      return createInventoryItem(item, columns, [...removedColumns, missingColumn])
    }
    throw error
  }

  return defaultInventoryItem(data)
}

export async function updateInventoryItem(id, updates, columns = INVENTORY_SELECT_COLUMNS, removedColumns = []) {
  const payload = sanitizePayload(updates, removedColumns)
  let data
  let error

  try {
    const response = await supabase
      .from('inventory_items')
      .update(payload)
      .eq('id', id)
      .select(filterColumns(columns, removedColumns).join(','))
      .single()
    data = response.data
    error = response.error
  } catch (err) {
    error = err
  }

  if (error) {
    const missingColumn = getMissingColumn(error)
    if (missingColumn && !removedColumns.includes(missingColumn)) {
      return updateInventoryItem(id, updates, columns, [...removedColumns, missingColumn])
    }
    throw error
  }

  return defaultInventoryItem(data)
}

export async function deleteInventoryItem(id) {
  const { error } = await supabase.from('inventory_items').delete().eq('id', id)
  if (error) throw error
}

export async function disposeInventoryItem(id, components = [], remarks = '') {
  const current = await fetchInventoryItems({ id }, INVENTORY_SELECT_COLUMNS)
  const item = current?.[0]
  if (!item) {
    throw new Error('Inventory item not found.')
  }

  if (!components.length) {
    return updateInventoryItem(id, { status: 'DISPOSED', remarks: remarks || undefined })
  }

  const existingDisposed = Array.isArray(item.disposed_components) ? item.disposed_components : []
  const existingValues = item.disposed_component_values && typeof item.disposed_component_values === 'object'
    ? item.disposed_component_values
    : {}

  const mergedDisposed = Array.from(new Set([...existingDisposed, ...components]))
  const nextValues = { ...existingValues }
  const clearPayload = {}

  components.forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(item, key) && !Object.prototype.hasOwnProperty.call(nextValues, key)) {
      nextValues[key] = item[key]
    }
    clearPayload[key] = ''
  })

  return updateInventoryItem(id, {
    ...clearPayload,
    disposed_components: mergedDisposed,
    disposed_component_values: nextValues,
    remarks: remarks || undefined,
  })
}

export async function retainInventoryItem(id) {
  const current = await fetchInventoryItems({ id }, INVENTORY_SELECT_COLUMNS)
  const item = current?.[0]
  if (!item) {
    throw new Error('Inventory item not found.')
  }

  const restoreValues = item.disposed_component_values && typeof item.disposed_component_values === 'object'
    ? item.disposed_component_values
    : {}

  return updateInventoryItem(id, {
    ...restoreValues,
    disposed_components: [],
    disposed_component_values: {},
  })
}

export async function retainInventoryItemComponents(id, components = []) {
  if (!components.length) {
    return retainInventoryItem(id)
  }

  const current = await fetchInventoryItems({ id }, INVENTORY_SELECT_COLUMNS)
  const item = current?.[0]
  if (!item) {
    throw new Error('Inventory item not found.')
  }

  const existingDisposed = Array.isArray(item.disposed_components) ? item.disposed_components : []
  const existingValues = item.disposed_component_values && typeof item.disposed_component_values === 'object'
    ? item.disposed_component_values
    : {}

  const remainingDisposed = existingDisposed.filter((key) => !components.includes(key))
  const restoredPayload = {}
  const remainingValues = { ...existingValues }

  components.forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(existingValues, key)) {
      restoredPayload[key] = existingValues[key]
      delete remainingValues[key]
    }
  })

  return updateInventoryItem(id, {
    ...restoredPayload,
    disposed_components: remainingDisposed,
    disposed_component_values: remainingValues,
  })
}