import React, { useState } from 'react'
import CodeBlock from './CodeBlock.jsx'
import Chat from './Chat.jsx'

// A titled panel that collapses on click. The explanation and the suggested
// comment each grow with chat iterations, so the author can fold the ones they
// are done with. Open by default.
function Panel({ title, children }) {
  const [open, setOpen] = useState(true)
  return (
    <div className={'panel' + (open ? '' : ' panel--collapsed')}>
      <button
        type="button"
        className="panel__title panel__toggle"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="panel__chevron">{open ? '▾' : '▸'}</span>
        {title}
      </button>
      {open && <div className="panel__content">{children}</div>}
    </div>
  )
}

export default function ThreadCard({ thread, onDelete }) {
  const [comment, setComment] = useState(thread.comment || '')
  const [code, setCode] = useState(thread.code || '')

  function handleDelete() {
    if (window.confirm('excluir este comentário do cockpit?')) onDelete?.()
  }

  return (
    <section className="card">
      <header className="card__head">
        <span className="card__file">{thread.file}</span>
        {thread.highlightStart != null && (
          <span className="card__lines">
            L{thread.highlightStart}
            {thread.highlightEnd !== thread.highlightStart ? `–${thread.highlightEnd}` : ''}
          </span>
        )}
        <button
          type="button"
          className="card__delete"
          aria-label="excluir comentário"
          title="excluir comentário"
          onClick={handleDelete}
        >
          ×
        </button>
      </header>

      <CodeBlock
        code={code}
        language={thread.language}
        startLine={thread.startLine}
        highlightStart={thread.highlightStart}
        highlightEnd={thread.highlightEnd}
      />

      <Panel title="Por que esse comentário">
        <p className="panel__body">{thread.explanation}</p>
        <Chat
          threadId={thread.id}
          kind="explanation"
          placeholder="pergunta, discorda, quer entender, comenta no código… (enter envia)"
          onCode={setCode}
        />
      </Panel>

      <Panel title="Comentário sugerido">
        <pre className="comment">{comment}</pre>
        <Chat
          threadId={thread.id}
          kind="comment"
          placeholder="mais humano, mais curto, muda o tom… (enter reescreve)"
          onComment={setComment}
          onCode={setCode}
        />
      </Panel>
    </section>
  )
}
