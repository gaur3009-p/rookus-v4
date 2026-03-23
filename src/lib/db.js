/**
 * Rookus DB — localStorage wrapper.
 * getList() ALWAYS returns an array, never null.
 */

const NS = 'rookus_'

function safeParseArray(raw) {
  if (raw === null || raw === undefined) return []
  try {
    const parsed = JSON.parse(raw)
    // Guard: JSON.parse("null") === null, JSON.parse("false") === false
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function safeParseOne(raw) {
  if (raw === null || raw === undefined) return null
  try { return JSON.parse(raw) } catch { return null }
}

const DB = {
  get: (key) => safeParseOne(localStorage.getItem(NS + key)),

  set: (key, val) => {
    try { localStorage.setItem(NS + key, JSON.stringify(val)) } catch {}
  },

  // Always returns [] — never null, never undefined
  getList: (key) => safeParseArray(localStorage.getItem(NS + key)),

  push: (key, item) => {
    const list   = DB.getList(key)
    const record = {
      ...item,
      id:           Date.now().toString(36) + Math.random().toString(36).slice(2),
      created_date: new Date().toISOString(),
    }
    list.unshift(record)
    DB.set(key, list)
    return record
  },

  update: (key, id, updates) => {
    const list = DB.getList(key)
    const idx  = list.findIndex(i => i.id === id)
    if (idx !== -1) { list[idx] = { ...list[idx], ...updates }; DB.set(key, list) }
  },

  delete: (key, id) => {
    DB.set(key, DB.getList(key).filter(i => i.id !== id))
  },
}

export default DB
