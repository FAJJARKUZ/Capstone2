export function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function Highlight({ text, query }) {
  if (!query || !text) return String(text ?? '')

  const stringValue = String(text)
  const normalizedQuery = String(query).trim()
  if (!normalizedQuery) return stringValue

  const regex = new RegExp(`(${escapeRegExp(normalizedQuery)})`, 'gi')
  const parts = stringValue.split(regex)
  const lowerQuery = normalizedQuery.toLowerCase()

  return parts.map((part, index) =>
    part.toLowerCase() === lowerQuery ? (
      <mark key={index} className="bg-yellow-200 text-yellow-900 rounded-sm px-0.5">
        {part}
      </mark>
    ) : (
      part
    )
  )
}
