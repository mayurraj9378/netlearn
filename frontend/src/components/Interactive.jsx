import PacketFlow from './PacketFlow'
import SubnetVisualizer from './SubnetVisualizer'
import { FLOWS } from '../visuals/flows'

const SUBNET_LESSONS = new Set(['subnetting-cidr', 'ipv4-addressing'])

export default function Interactive({ slug }) {
  const flow = FLOWS[slug]
  const subnet = SUBNET_LESSONS.has(slug)
  if (!flow && !subnet) return null
  return (
    <section className="mb-6">
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-sky-400">Try it: interactive</h3>
      {flow && <PacketFlow key={slug} flow={flow} />}
      {subnet && <SubnetVisualizer key={slug} />}
    </section>
  )
}
