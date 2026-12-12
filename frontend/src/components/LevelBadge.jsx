const COLORS = {
  beginner: 'bg-emerald-900 text-emerald-300',
  intermediate: 'bg-amber-900 text-amber-300',
  advanced: 'bg-rose-900 text-rose-300',
}

export default function LevelBadge({ level }) {
  return (
    <span className={`rounded px-2 py-0.5 text-xs font-medium ${COLORS[level] || 'bg-slate-700 text-slate-300'}`}>
      {level}
    </span>
  )
}
