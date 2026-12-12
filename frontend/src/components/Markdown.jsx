import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkBreaks from 'remark-breaks'

// Each renderer drops react-markdown's internal `node` prop before touching the DOM.
const el = (Tag, cls) => ({ node, ...props }) => <Tag className={cls} {...props} />

const components = {
  h1: el('h3', 'mt-3 mb-1 text-base font-bold'),
  h2: el('h3', 'mt-3 mb-1 text-base font-bold'),
  h3: el('h4', 'mt-3 mb-1 font-semibold'),
  h4: el('h4', 'mt-2 mb-1 font-semibold'),
  p: el('p', 'my-2 leading-relaxed'),
  ul: el('ul', 'my-2 list-disc space-y-1 pl-5'),
  ol: el('ol', 'my-2 list-decimal space-y-1 pl-5'),
  li: el('li', ''),
  strong: el('strong', 'font-semibold text-slate-100'),
  blockquote: el('blockquote', 'my-2 border-l-4 border-slate-600 pl-3 text-slate-300'),
  hr: () => <hr className="my-3 border-slate-700" />,
  a: ({ node, ...props }) => (
    <a className="text-sky-400 underline" target="_blank" rel="noopener noreferrer" {...props} />
  ),
  pre: el('pre', 'my-2 overflow-x-auto rounded bg-slate-950 p-3 text-xs [&>code]:bg-transparent [&>code]:p-0'),
  code: el('code', 'rounded bg-slate-700 px-1 py-0.5 font-mono text-[0.85em]'),
  table: ({ node, ...props }) => (
    <div className="my-2 overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs" {...props} />
    </div>
  ),
  th: el('th', 'border border-slate-600 bg-slate-700 px-2 py-1 font-semibold'),
  td: el('td', 'border border-slate-700 px-2 py-1 align-top'),
}

// breaks=true keeps single line breaks (used for lesson text, which is plain text with "-" and "1." lists)
export default function Markdown({ children, breaks = false }) {
  return (
    <div className="break-words">
      <ReactMarkdown remarkPlugins={breaks ? [remarkGfm, remarkBreaks] : [remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  )
}
