import { useEffect, useMemo, useState } from 'react'

const W = 720
const H = 320
const NODE_W = 124
const NODE_H = 66
const LEG_MS = 900      // time one packet needs to cross one link (at 1x speed)
const PAUSE_MS = 1700   // pause after a step before auto-play moves on
const SPEEDS = [0.5, 1, 2]
const COLORS = { req: '#38bdf8', resp: '#34d399', info: '#fbbf24' }

// where a packet leaves / enters a node box, so it travels edge to edge
function edge(from, to) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const s = Math.min((NODE_W / 2) / (Math.abs(dx) || 1e-9), (NODE_H / 2) / (Math.abs(dy) || 1e-9))
  return { x: from.x + dx * s, y: from.y + dy * s }
}


// pick a spot for a packet label (above, below, right or left of the dot) that does not overlap any device box
function placeLabel(x, y, text, nodes) {
  const w = text.length * 6.6 + 6
  const h = 14
  const options = [
    { x, y: y - 16, anchor: 'middle' },
    { x, y: y + 28, anchor: 'middle' },
    { x: x + 14, y: y + 4, anchor: 'start' },
    { x: x - 14, y: y + 4, anchor: 'end' },
  ]
  for (const o of options) {
    const l = o.anchor === 'middle' ? o.x - w / 2 : o.anchor === 'start' ? o.x : o.x - w
    const box = { l, r: l + w, t: o.y - h + 2, b: o.y + 3 }
    const hitsNode = nodes.some((n) =>
      box.r > n.x - NODE_W / 2 - 2 && box.l < n.x + NODE_W / 2 + 2 &&
      box.b > n.y - NODE_H / 2 - 2 && box.t < n.y + NODE_H / 2 + 2)
    const inside = box.l > 2 && box.r < W - 2 && box.t > 2 && box.b < H - 2
    if (!hitsNode && inside) return o
  }
  return options[0]
}

const btn = 'rounded bg-slate-800 px-3 py-1 text-sm hover:bg-slate-700 disabled:opacity-40 disabled:hover:bg-slate-800'

export default function PacketFlow({ flow, initialStep = 0, onReport }) {
  const [idx, setIdx] = useState(initialStep)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [t, setT] = useState(0) // ms since the current step started

  const nodes = useMemo(() => Object.fromEntries(flow.nodes.map((n) => [n.id, n])), [flow])
  const last = flow.steps.length - 1
  const step = flow.steps[idx]
  const legs = step.legs || []
  const legMs = LEG_MS / speed
  const total = legs.length === 0 ? 0 : step.parallel ? legMs : legs.length * legMs
  const done = t >= total

  // animate the packets of the current step
  useEffect(() => {
    let raf
    const start = performance.now()
    setT(0)
    const tick = (now) => {
      const e = Math.min(now - start, total)
      setT(e)
      if (e < total) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [idx, speed, total])

  // auto-play: move to the next step after the animation and a short pause
  useEffect(() => {
    if (!playing) return
    const id = setTimeout(() => {
      if (idx < last) setIdx((i) => i + 1)
      else setPlaying(false)
    }, total + PAUSE_MS / speed)
    return () => clearTimeout(id)
  }, [playing, idx, speed, total, last])

  // node status text: show a step's changes only after its packets have arrived
  const statuses = useMemo(() => {
    const upTo = done ? idx : idx - 1
    const s = {}
    for (let i = 0; i <= upTo; i++) Object.assign(s, flow.steps[i].status || {})
    return s
  }, [flow, idx, done])

  const active = new Set([...(step.focus || []), ...legs.flat()])
  const color = COLORS[step.tone] || COLORS.req

  const go = (i) => { setPlaying(false); setIdx(Math.max(0, Math.min(last, i))) }
  const play = () => { if (idx >= last) setIdx(0); setPlaying(true) }

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h4 className="mr-auto font-semibold">{flow.title}</h4>
        <button className={btn} onClick={() => go(0)} aria-label="Restart">⏮</button>
        <button className={btn} onClick={() => go(idx - 1)} disabled={idx === 0} aria-label="Previous step">◀</button>
        {playing
          ? <button className={`${btn} w-20`} onClick={() => setPlaying(false)}>Pause</button>
          : <button className={`${btn} w-20 !bg-sky-700 hover:!bg-sky-600`} onClick={play}>Play</button>}
        <button className={btn} onClick={() => go(idx + 1)} disabled={idx === last} aria-label="Next step">▶</button>
        <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="rounded bg-slate-800 px-2 py-1 text-sm" aria-label="Speed">
          {SPEEDS.map((s) => <option key={s} value={s}>{s}x</option>)}
        </select>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg bg-slate-900" role="img" aria-label={flow.title} fontFamily="ui-sans-serif, system-ui, sans-serif">
        <defs>
          <marker id="pf-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0L10 5L0 10z" fill={color} />
          </marker>
        </defs>

        {flow.links.map(([a, b]) => {
          const p = edge(nodes[a], nodes[b]); const q = edge(nodes[b], nodes[a])
          return <line key={a + b} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="#334155" strokeWidth="2" />
        })}

        {legs.map(([a, b], i) => {
          const p = edge(nodes[a], nodes[b]); const q = edge(nodes[b], nodes[a])
          return <line key={`leg${idx}-${i}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={color} strokeWidth="2" strokeDasharray="6 5" markerEnd="url(#pf-arrow)" opacity="0.8" />
        })}

        {flow.nodes.map((n) => {
          const on = active.has(n.id)
          return (
            <g key={n.id}>
              <rect x={n.x - NODE_W / 2} y={n.y - NODE_H / 2} width={NODE_W} height={NODE_H} rx="10"
                fill="#0f172a" stroke={on ? color : '#475569'} strokeWidth={on ? 3 : 1.5} />
              <text x={n.x} y={n.y - 12} textAnchor="middle" fontSize="13" fontWeight="700" fill="#f1f5f9">{n.label}</text>
              {n.sub && <text x={n.x} y={n.y + 5} textAnchor="middle" fontSize="11" fill="#cbd5e1">{n.sub}</text>}
              {n.sub2 && <text x={n.x} y={n.y + 20} textAnchor="middle" fontSize="10" fill="#94a3b8">{n.sub2}</text>}
              {statuses[n.id] && (
                <text x={n.x} y={n.y + NODE_H / 2 + 16} textAnchor="middle" fontSize="11" fontWeight="600" fill="#fcd34d">{statuses[n.id]}</text>
              )}
            </g>
          )
        })}

        {legs.map(([a, b], i) => {
          const delay = step.parallel ? 0 : i * legMs
          const local = Math.max(0, Math.min(1, (t - delay) / legMs))
          const finishedMiddleLeg = !step.parallel && i < legs.length - 1 && local >= 1
          if (t < delay || finishedMiddleLeg) return null
          const p = edge(nodes[a], nodes[b]); const q = edge(nodes[b], nodes[a])
          const x = p.x + (q.x - p.x) * local
          const y = p.y + (q.y - p.y) * local
          const pos = step.tag ? placeLabel(x, y, step.tag, flow.nodes) : null
          return (
            <g key={`dot${idx}-${i}`}>
              <circle cx={x} cy={y} r="8" fill={color} stroke="#0f172a" strokeWidth="2" />
              {step.tag && (
                <>
                  {/* dark outline first, then the white text on top (works in every browser) */}
                  <text x={pos.x} y={pos.y} textAnchor={pos.anchor} fontSize="11" fontWeight="700" fill="none"
                    stroke="#0f172a" strokeWidth="4" strokeLinejoin="round">{step.tag}</text>
                  <text x={pos.x} y={pos.y} textAnchor={pos.anchor} fontSize="11" fontWeight="700" fill="#f8fafc">{step.tag}</text>
                </>
              )}
            </g>
          )
        })}
      </svg>

      <div className="mt-3 flex flex-wrap gap-1">
        {flow.steps.map((s, i) => (
          <button key={i} onClick={() => go(i)} title={s.title}
            className={`h-7 w-7 rounded-full text-xs font-semibold ${
              i === idx ? 'bg-sky-600 text-white' : i < idx ? 'bg-slate-700 text-slate-200' : 'bg-slate-800 text-slate-400'}`}>
            {i + 1}
          </button>
        ))}
      </div>

      <div className="mt-3 rounded-lg bg-slate-900 p-3">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-xs uppercase tracking-wide text-slate-500">Step {idx + 1} of {flow.steps.length}</span>
          {onReport && (
            <button onClick={() => onReport(idx + 1, step.title)} className="text-xs text-slate-500 hover:text-sky-300">
              ⚑ Report this step
            </button>
          )}
        </div>
        <h5 className="mb-1 font-semibold" style={{ color }}>{step.title}</h5>
        <p className="mb-3 text-sm leading-relaxed text-slate-300">{step.summary}</p>
        {step.fields && (
          <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 font-mono text-xs">
            {Object.entries(step.fields).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-slate-500">{k}</dt>
                <dd className="break-all text-slate-200">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {flow.note && <p className="mt-2 text-xs text-slate-500">{flow.note}</p>}
    </div>
  )
}
