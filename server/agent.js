import { spawn } from 'node:child_process'

// One conversation per (threadId, kind). We keep the claude session id so
// follow-up prompts in the same box resume the same headless agent, preserving
// context without ever touching the user's live terminal session.
const sessions = new Map()

const AGENT_TIMEOUT_MS = 180_000

// Hard override injected into every headless call. The user's global CLAUDE.md
// carries a canonical PR-comment example (the cls/PATCH one); without this the
// agent latched onto that example and emitted it verbatim, ignoring the actual
// thread. This anchors the agent to ONLY transform the comment we hand it.
const SYSTEM_OVERRIDE =
  'Você reescreve UM comentário de code review específico. ' +
  'Trabalhe SOMENTE com o comentário atual e o trecho de código fornecidos na mensagem. ' +
  'NUNCA reproduza exemplos de comentários vindos de instruções, memória ou CLAUDE.md ' +
  '(ex.: exemplos sobre cls, PATCH, lastContext, estoque) — são de outros PRs e não têm relação com esta tarefa. ' +
  'Se o pedido do autor não fizer sentido para o comentário atual, mantenha o texto atual e explique na nota. ' +
  'O comentário reescrito deve continuar falando do MESMO assunto do comentário atual.'

function runClaude(prompt, resumeId) {
  return new Promise((resolve, reject) => {
    const args = [
      '-p',
      prompt,
      '--output-format',
      'json',
      '--append-system-prompt',
      SYSTEM_OVERRIDE,
    ]
    if (resumeId) args.push('--resume', resumeId)

    const child = spawn('claude', args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      reject(new Error('agent timeout'))
    }, AGENT_TIMEOUT_MS)

    child.stdout.on('data', (d) => (out += d))
    child.stderr.on('data', (d) => (err += d))
    child.on('error', (e) => {
      clearTimeout(timer)
      reject(e)
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code !== 0) return reject(new Error(err || `claude exited ${code}`))
      try {
        const parsed = JSON.parse(out)
        resolve({ result: parsed.result ?? '', sessionId: parsed.session_id })
      } catch (e) {
        reject(new Error('bad agent output: ' + out.slice(0, 500)))
      }
    })
  })
}

function preamble(kind, thread) {
  const code = thread
    ? `Arquivo: ${thread.file} (linhas ${thread.startLine}+)\n\`\`\`${thread.language || ''}\n${thread.code}\n\`\`\``
    : ''
  const base = thread
    ? `Contexto do trecho em revisão:\n${code}\n\nMinha explicação de por que o comentário importa:\n"""${thread.explanation || ''}"""\n\nComentário sugerido atual:\n"""${thread.comment || ''}"""\n`
    : ''

  if (kind === 'explanation') {
    return `Você é o mesmo revisor que escreveu a explicação abaixo. O autor (dono do PR) está conversando com você sobre ela: pode pedir esclarecimento, discordar ou querer aprender. Responda direto, defenda ou ceda com honestidade técnica. NÃO reescreva o comentário aqui, só discuta.\n\nSe (e SOMENTE se) o autor pedir para anotar/comentar/marcar no código, devolva o trecho ATUAL com comentários inline adicionados, dentro de <code>...</code>. Regras do <code>: reproduza o snippet inteiro na mesma linguagem, sem cercas markdown por dentro; NÃO acrescente nem remova linhas (preserve a contagem pra numeração/highlight não deslocar) — prefira comentário no fim da linha existente; comente só onde ajuda. Fora do <code>, escreva sua prosa normal. Se o autor não pediu para mexer no código, não emita <code>.\n\n${base}`
  }
  if (kind === 'comment') {
    return `Você é o revisor. O autor quer ajustar o COMENTÁRIO sugerido (tom, clareza, soar mais humano). Considere a instrução dele e devolva o comentário reescrito. Responda em duas partes exatas:\n<comment>\n(o comentário final, pronto pra colar no PR)\n</comment>\n<note>\n(1 linha curta sobre o que mudou)\n</note>\n\n${base}`
  }
  return `Você é o revisor deste PR. O autor está te mandando um prompt geral sobre o review. Responda direto.\n${base}`
}

export async function ask({ threadId, kind, prompt, thread }) {
  const key = `${threadId || 'global'}:${kind}`
  const resumeId = sessions.get(key)

  // On the first turn we send the full preamble. On resume the session already
  // holds the context, but for a comment rewrite we re-anchor the CURRENT text
  // every turn so the agent can never drift onto an unrelated example.
  let full
  if (!resumeId) {
    full = `${preamble(kind, thread)}\n\n---\nAutor: ${prompt}`
  } else if (kind === 'comment' && thread) {
    full = `Comentário atual (reescreva SOMENTE este texto, mesmo assunto):\n"""${thread.comment || ''}"""\n\n---\nAutor: ${prompt}`
  } else if (kind === 'explanation' && thread) {
    // Re-anchor the CURRENT snippet so any annotation builds on the live code
    // (it may have been updated by a previous <code> reply), not a stale copy.
    full = `Trecho atual (se for anotar, parta EXATAMENTE deste, mesmas linhas):\n\`\`\`${thread.language || ''}\n${thread.code}\n\`\`\`\n\n---\nAutor: ${prompt}`
  } else {
    full = prompt
  }

  const { result, sessionId } = await runClaude(full, resumeId)
  if (sessionId) sessions.set(key, sessionId)
  return result
}

// Pull the rewritten comment out of a kind=comment answer.
export function parseComment(answer) {
  const c = answer.match(/<comment>\s*([\s\S]*?)\s*<\/comment>/)
  const n = answer.match(/<note>\s*([\s\S]*?)\s*<\/note>/)
  return { comment: c ? c[1].trim() : null, note: n ? n[1].trim() : null }
}

// Pull an updated code snippet out of an answer (author asked to annotate the
// code). Strips an accidental ```lang ... ``` fence the agent may wrap inside.
export function parseCode(answer) {
  const m = answer.match(/<code>([\s\S]*?)<\/code>/)
  if (!m) return null
  // Strip only surrounding blank lines; NEVER touch leading spaces of the first
  // line or the snippet's indentation would collapse.
  let code = m[1].replace(/^\n+/, '').replace(/\s+$/, '')
  const fenced = code.match(/^```[^\n]*\n([\s\S]*?)\n```\s*$/)
  if (fenced) code = fenced[1]
  return code
}

// Strip a <code>...</code> block out of the prose shown in the chat bubble, so
// the full snippet isn't dumped twice (it already re-renders in the card).
export function stripCodeBlock(answer) {
  return answer.replace(/<code>[\s\S]*?<\/code>/g, '').replace(/\n{3,}/g, '\n\n').trim()
}
