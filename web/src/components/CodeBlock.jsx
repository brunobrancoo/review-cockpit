import React, { useEffect, useState } from 'react'
import { tokenize } from '../highlighter.js'

// Renders a code snippet with syntax highlighting and real line numbers.
// Lines within [highlightStart, highlightEnd] (absolute file line numbers) get
// the "target" band so the reviewed lines stand out from the surrounding ±10.
export default function CodeBlock({ code, language, startLine = 1, highlightStart, highlightEnd }) {
  const [lines, setLines] = useState(null)

  useEffect(() => {
    let alive = true
    tokenize(code.replace(/\n$/, ''), language).then((t) => alive && setLines(t))
    return () => {
      alive = false
    }
  }, [code, language])

  if (!lines) return <pre className="code code--loading">carregando…</pre>

  return (
    <div className="code">
      {lines.map((tokens, i) => {
        const lineNo = startLine + i
        const target =
          highlightStart != null && lineNo >= highlightStart && lineNo <= highlightEnd
        return (
          <div key={i} className={'code__line' + (target ? ' code__line--target' : '')}>
            <span className="code__gutter">{lineNo}</span>
            <span className="code__text">
              {tokens.map((tk, j) => (
                <span key={j} style={{ color: tk.color }}>
                  {tk.content}
                </span>
              ))}
            </span>
          </div>
        )
      })}
    </div>
  )
}
