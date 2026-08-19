import React, { useEffect, useState } from 'react'
import { getReview, deleteThread } from './api.js'
import ThreadCard from './components/ThreadCard.jsx'
import Chat from './components/Chat.jsx'

export default function App() {
  const [review, setReview] = useState(null)
  const [err, setErr] = useState(null)

  useEffect(() => {
    getReview().then(setReview).catch((e) => setErr(e.message))
  }, [])

  async function removeThread(id) {
    await deleteThread(id)
    setReview((r) => ({ ...r, threads: r.threads.filter((t) => t.id !== id) }))
  }

  if (err) return <div className="empty">erro ao carregar: {err}</div>
  if (!review) return <div className="empty">carregando review…</div>

  return (
    <div className="app">
      <header className="app__head">
        <h1>{review.title}</h1>
        {review.prUrl && (
          <a href={review.prUrl} target="_blank" rel="noreferrer">
            {review.prUrl}
          </a>
        )}
        <span className="app__count">{review.threads.length} threads</span>
      </header>

      {review.threads.length === 0 && (
        <div className="empty">
          nenhuma thread ainda. escreva o review em <code>data/review.json</code>.
        </div>
      )}

      {review.threads.map((t) => (
        <ThreadCard key={t.id} thread={t} onDelete={() => removeThread(t.id)} />
      ))}

      <section className="card card--global">
        <h3 className="panel__title">Prompt geral</h3>
        <Chat kind="general" placeholder="qualquer coisa sobre o review… (enter envia)" />
      </section>
    </div>
  )
}
