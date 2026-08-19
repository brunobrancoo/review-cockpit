import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DATA_DIR = path.join(ROOT, 'data')
const REVIEW_FILE = path.join(DATA_DIR, 'review.json')
const ACTIVITY_FILE = path.join(DATA_DIR, 'activity.jsonl')

async function ensureData() {
  await fs.mkdir(DATA_DIR, { recursive: true })
  try {
    await fs.access(REVIEW_FILE)
  } catch {
    const seed = {
      title: 'Nenhum review carregado',
      prUrl: '',
      threads: [],
    }
    await fs.writeFile(REVIEW_FILE, JSON.stringify(seed, null, 2))
  }
}

export async function readReview() {
  await ensureData()
  const raw = await fs.readFile(REVIEW_FILE, 'utf8')
  return JSON.parse(raw)
}

export async function writeReview(review) {
  await ensureData()
  await fs.writeFile(REVIEW_FILE, JSON.stringify(review, null, 2))
}

export async function getThread(threadId) {
  const review = await readReview()
  return review.threads.find((t) => t.id === threadId) || null
}

// Replace the suggested comment of a thread (used when an agent rewrites it).
export async function applyComment(threadId, comment) {
  const review = await readReview()
  const thread = review.threads.find((t) => t.id === threadId)
  if (!thread) return null
  thread.comment = comment
  await writeReview(review)
  return thread
}

// Replace the code snippet of a thread (used when the author asks the agent to
// annotate the code inline).
export async function applyCode(threadId, code) {
  const review = await readReview()
  const thread = review.threads.find((t) => t.id === threadId)
  if (!thread) return null
  thread.code = code
  await writeReview(review)
  return thread
}

// Drop a thread from the review (author disagreed with the finding). Removes it
// from the cockpit only; a comment already posted to the PR is untouched.
export async function removeThread(threadId) {
  const review = await readReview()
  const before = review.threads.length
  review.threads = review.threads.filter((t) => t.id !== threadId)
  if (review.threads.length === before) return false
  await writeReview(review)
  return true
}

// Append one line to the activity log. This is the channel the mother session
// (the one that produced the review) watches to stay in sync with what the
// user is doing on the page.
export async function logActivity(event) {
  await ensureData()
  const line = JSON.stringify({ ts: new Date().toISOString(), ...event }) + '\n'
  await fs.appendFile(ACTIVITY_FILE, line)
}

export async function readActivity() {
  await ensureData()
  try {
    const raw = await fs.readFile(ACTIVITY_FILE, 'utf8')
    return raw
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l))
  } catch {
    return []
  }
}
