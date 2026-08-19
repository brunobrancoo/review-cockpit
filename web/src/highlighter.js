import { createHighlighter } from 'shiki'

let hlPromise = null

const LANGS = [
  'typescript', 'javascript', 'tsx', 'jsx', 'python', 'go', 'rust', 'java',
  'json', 'yaml', 'bash', 'sql', 'html', 'css', 'vue', 'markdown', 'php', 'ruby',
]

function getHighlighter() {
  if (!hlPromise) {
    hlPromise = createHighlighter({
      themes: ['github-dark'],
      langs: LANGS,
    })
  }
  return hlPromise
}

// Returns an array of lines; each line is an array of {content, color} tokens.
// Falls back to plain text if the language is unknown.
export async function tokenize(code, language) {
  try {
    const hl = await getHighlighter()
    if (!hl.getLoadedLanguages().includes(language)) throw new Error('unloaded')
    const { tokens } = hl.codeToTokens(code, { lang: language, theme: 'github-dark' })
    return tokens
  } catch {
    // Unknown language: render as plain, still line-by-line.
    return code.split('\n').map((line) => [{ content: line, color: '#c9d1d9' }])
  }
}
