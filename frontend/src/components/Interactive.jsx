import PacketFlow from './PacketFlow'
import SubnetVisualizer from './SubnetVisualizer'
import { FLOWS } from '../visuals/flows'

const SUBNET_LESSONS = new Set(['subnetting-cidr', 'ipv4-addressing'])

export default function Interactive({ slug, onReport }) {
  const flow = FLOWS[slug]
  const subnet = SUBNET_LESSONS.has(slug)
  if (!flow && !subnet) return null
  return (
    <section className="mb-6">
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-sky-400">Try it: interactive</h3>
      {flow && (
        <PacketFlow
          key={slug}
          flow={flow}
          onReport={(n, stepTitle) =>
            onReport?.({ section: 'animation', step: n, context: `${flow.title}, step ${n}: ${stepTitle}` })}
        />
      )}
      {subnet && (
        <>
          <SubnetVisualizer key={`${slug}-subnet`} />
          <button onClick={() => onReport?.({ section: 'subnet-tool' })}
            className="mt-1 text-xs text-slate-500 hover:text-sky-300">⚑ Report a problem with the subnet tool</button>
        </>
      )}
    </section>
  )
}
