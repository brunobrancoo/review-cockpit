export async function getReview() {
  const r = await fetch('/api/review')
  if (!r.ok) throw new Error('failed to load review')
  return r.json()
}

export async function deleteThread(threadId) {
  const r = await fetch(`/api/thread/${threadId}`, { method: 'DELETE' })
  if (!r.ok) throw new Error('failed to delete thread')
  return r.json()
}

// Sends the user's prompt for a given box to the backend, which spawns a
// headless agent. Resolves with { answer, comment }. Non-blocking on the UI:
// callers keep the promise and render a pending state meanwhile.
export async function sendMessage({ threadId, kind, prompt }) {
  const r = await fetch('/api/message', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ threadId, kind, prompt }),
  })
  const data = await r.json()
  if (!r.ok) throw new Error(data.error || 'agent error')
  return data
}
