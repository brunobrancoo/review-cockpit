import express from 'express'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer as createViteServer } from 'vite'
import {
  readReview,
  getThread,
  applyComment,
  applyCode,
  removeThread,
  logActivity,
  readActivity,
} from './store.js'
import { ask, parseComment, parseCode, stripCodeBlock } from './agent.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PORT = process.env.PORT ? Number(process.env.PORT) : 4332

const app = express()
app.use(express.json({ limit: '4mb' }))

app.get('/api/review', async (_req, res) => {
  res.json(await readReview())
})

app.get('/api/activity', async (_req, res) => {
  res.json(await readActivity())
})

// Remove a thread from the cockpit (author disagreed). Does not touch the PR.
app.delete('/api/thread/:id', async (req, res) => {
  const ok = await removeThread(req.params.id)
  if (!ok) return res.status(404).json({ error: 'thread not found' })
  await logActivity({ threadId: req.params.id, kind: 'delete', prompt: '', answer: 'thread removida' })
  res.json({ ok: true })
})

// Central endpoint: a box on the page sends the user's prompt here. We spawn a
// headless claude agent (non-blocking, separate from the terminal), stream the
// answer back to the box, and log it so the mother session stays in sync.
app.post('/api/message', async (req, res) => {
  const { threadId, kind, prompt } = req.body || {}
  if (!prompt || !kind) return res.status(400).json({ error: 'kind and prompt required' })
  try {
    const thread = threadId ? await getThread(threadId) : null
    const answer = await ask({ threadId, kind, prompt, thread })

    let applied = null
    let note = null
    if (kind === 'comment') {
      const parsed = parseComment(answer)
      note = parsed.note
      if (parsed.comment) applied = await applyComment(threadId, parsed.comment)
    }

    // Any box: if the author asked to annotate the code, the agent returns the
    // updated snippet in <code>. Persist it and hand it back so the card's code
    // block re-renders with the inline comments; the bubble shows prose only.
    let code = null
    let bubble = answer
    if (threadId) {
      const newCode = parseCode(answer)
      if (newCode) {
        const t = await applyCode(threadId, newCode)
        if (t) {
          code = t.code
          bubble = stripCodeBlock(answer) || 'comentei no código aqui do lado.'
        }
      }
    }

    await logActivity({ threadId, kind, prompt, answer })
    res.json({ answer: bubble, comment: applied ? applied.comment : null, note, code })
  } catch (e) {
    await logActivity({ threadId, kind, prompt, error: String(e.message || e) })
    res.status(500).json({ error: String(e.message || e) })
  }
})

const vite = await createViteServer({
  configFile: path.join(ROOT, 'vite.config.js'),
})
app.use(vite.middlewares)

// Serve the SPA shell (Vite custom mode does not do this automatically).
app.use(async (req, res, next) => {
  try {
    let html = await fs.readFile(path.join(ROOT, 'web', 'index.html'), 'utf8')
    html = await vite.transformIndexHtml(req.originalUrl, html)
    res.status(200).set('Content-Type', 'text/html').end(html)
  } catch (e) {
    vite.ssrFixStacktrace(e)
    next(e)
  }
})

app.listen(PORT, () => {
  console.log(`review-page on http://localhost:${PORT}`)
})
