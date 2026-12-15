async function req(path, options) {
  const res = await fetch(path, options)
  if (!res.ok) {
    let msg = res.statusText
    try {
      const detail = (await res.json()).detail
      if (typeof detail === 'string') msg = detail
    } catch { /* ignore */ }
    throw new Error(msg)
  }
  return res.json()
}

export const listConcepts = () => req('/api/concepts')
export const getConcept = (slug) => req(`/api/concepts/${slug}`)
export const getRelated = (slug) => req(`/api/concepts/${slug}/related`)
export const search = (q, smart = false) =>
  req(`/api/search?q=${encodeURIComponent(q)}${smart ? '&smart=true' : ''}`)
export const ask = (question, concept_slug, level) =>
  req('/api/tutor/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, concept_slug, level }),
  })
export const report = (slug, body) =>
  req(`/api/concepts/${slug}/reports`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
