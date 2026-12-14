// These scripts only need the JSON endpoints of the Medusa v2 Admin API.
export function adminClient({ apiUrl, apiKey }) {
  const base = apiUrl.replace(/\/+$/, '')
  return async function request(method, path, body) {
    if (!path.startsWith('/admin/')) throw new Error('Expected an admin endpoint')
    const response = await fetch(base + path, {
      method,
      redirect: 'error',
      headers: {
        Authorization: `Basic ${apiKey}`,
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    })
    const text = await response.text()
    let data
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      throw new Error(`Invalid Medusa response (HTTP ${response.status})`)
    }
    if (!response.ok) {
      const error = new Error(data?.message || `Medusa HTTP ${response.status}`)
      error.response = { status: response.status, data }
      throw error
    }
    return data
  }
}
