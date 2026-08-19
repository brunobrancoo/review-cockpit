import React, { useState } from 'react'
import { sendMessage } from '../api.js'

// A conversation box wired to one headless agent (threadId + kind). Submitting
// does not block the UI: it fires the request and shows a pending bubble until
// the agent answers. Follow-ups resume the same agent server-side.
export default function Chat({ threadId, kind, placeholder, onComment, onCode }) {
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit() {
    const prompt = text.trim()
    if (!prompt || busy) return
    setText('')
    setBusy(true)
    setMessages((m) => [...m, { role: 'user', text: prompt }, { role: 'agent', text: '', pending: true }])
    try {
      const data = await sendMessage({ threadId, kind, prompt })
      // For a comment rewrite the answer is a <comment>/<note> blob; the box
      // above already shows the new comment, so here we only echo the note.
      const bubble =
        kind === 'comment'
          ? data.note || (data.comment ? 'comentário atualizado' : stripTags(data.answer))
          : data.answer
      setMessages((m) => replaceLast(m, { role: 'agent', text: bubble }))
      if (data.comment && onComment) onComment(data.comment)
      if (data.code && onCode) onCode(data.code)
    } catch (e) {
      setMessages((m) => replaceLast(m, { role: 'agent', text: 'erro: ' + e.message, error: true }))
    } finally {
      setBusy(false)
    }
  }

  function onKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  return (
    <div className="chat">
      {messages.length > 0 && (
        <div className="chat__log">
          {messages.map((m, i) => (
            <div key={i} className={`bubble bubble--${m.role}${m.error ? ' bubble--error' : ''}`}>
              {m.pending ? <span className="dots">pensando…</span> : m.text}
            </div>
          ))}
        </div>
      )}
      <textarea
        className="chat__input"
        rows={2}
        value={text}
        placeholder={placeholder}
        disabled={busy}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKey}
      />
    </div>
  )
}

function replaceLast(list, item) {
  const copy = list.slice()
  copy[copy.length - 1] = item
  return copy
}

// Last-resort cleanup if the answer wasn't parsed into comment/note server-side.
function stripTags(text) {
  return (text || '').replace(/<\/?(comment|note)>/g, '').trim()
}
