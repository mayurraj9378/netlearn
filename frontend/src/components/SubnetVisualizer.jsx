import { useMemo, useState } from 'react'
import { calcSubnet, maskFromPrefix, parseIPv4, splitSubnet, toBinary } from '../visuals/subnet'

const inputCls = 'rounded bg-slate-800 px-3 py-2 font-mono text-sm outline-none focus:ring-1 focus:ring-sky-500'

function BitRow({ label, value, prefix, mode }) {
  const bits = toBinary(value)
  return (
    <div className="mb-2">
      <div className="mb-1 text-xs text-slate-400">{label}</div>
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {[0, 1, 2, 3].map((o) => (
          <div key={o} className="flex">
            {bits.slice(o * 8, o * 8 + 8).split('').map((b, j) => {
              const i = o * 8 + j
              const isNet = i < prefix
              const cls = mode === 'mask'
                ? (isNet ? 'bg-sky-700' : 'bg-slate-800 text-slate-500')
                : (isNet ? 'bg-sky-800' : 'bg-amber-700')
              return <span key={i} className={`flex h-6 w-4 items-center justify-center font-mono text-xs sm:w-5 ${cls}`}>{b}</span>
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

function Row({ k, v, hint }) {
  return (
    <tr className="border-b border-slate-800">
      <td className="py-1 pr-4 text-slate-400">{k}</td>
      <td className="py-1 font-mono text-slate-100">{v}</td>
      <td className="py-1 pl-4 text-xs text-slate-500">{hint}</td>
    </tr>
  )
}

export default function SubnetVisualizer() {
  const [ip, setIp] = useState('192.168.10.0')
  const [prefix, setPrefix] = useState(24)
  const [newPrefix, setNewPrefix] = useState(26)

  const valid = parseIPv4(ip) !== null
  const info = useMemo(() => (valid ? calcSubnet(ip, prefix) : null), [ip, prefix, valid])
  const splitPrefix = Math.min(Math.max(newPrefix, prefix + 1), 32)
  const split = useMemo(() => (valid && prefix < 32 ? splitSubnet(ip, prefix, splitPrefix, 16) : null), [ip, prefix, splitPrefix, valid])
  const fmt = (n) => n.toLocaleString('en-US')

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950 p-4">
      <h4 className="mb-3 font-semibold">Subnet visualizer</h4>

      <div className="mb-4 flex flex-wrap items-end gap-4">
        <label className="text-xs text-slate-400">IP address
          <input value={ip} onChange={(e) => setIp(e.target.value)} spellCheck="false"
            className={`${inputCls} mt-1 block w-44 ${valid ? '' : 'ring-1 ring-red-500'}`} />
        </label>
        <label className="text-xs text-slate-400">Prefix length (CIDR)
          <div className="mt-1 flex items-center gap-2">
            <span className="font-mono text-slate-500">/</span>
            <input type="number" min="0" max="32" value={prefix}
              onChange={(e) => setPrefix(Math.max(0, Math.min(32, Number(e.target.value) || 0)))}
              className={`${inputCls} w-20`} />
          </div>
        </label>
        <input type="range" min="0" max="32" value={prefix} onChange={(e) => setPrefix(Number(e.target.value))}
          className="w-40 accent-sky-500" aria-label="Prefix length" />
      </div>

      {!info && <p className="text-sm text-red-400">Enter a valid IPv4 address, for example 192.168.10.0</p>}

      {info && (
        <>
          <BitRow label="IP address (blue = network bits, orange = host bits)" value={info.address} prefix={prefix} mode="ip" />
          <BitRow label={`Subnet mask /${prefix}`} value={maskFromPrefix(prefix)} prefix={prefix} mode="mask" />
          <BitRow label="Network address" value={info.network} prefix={prefix} mode="ip" />

          <table className="mt-3 w-full text-sm">
            <tbody>
              <Row k="Network address" v={info.text.network} hint="host bits all 0" />
              <Row k="Broadcast address" v={info.text.broadcast} hint="host bits all 1" />
              <Row k="Subnet mask" v={info.text.mask} />
              <Row k="Wildcard mask" v={info.text.wildcard} hint="inverse of the mask" />
              <Row k="First usable host" v={info.text.first} />
              <Row k="Last usable host" v={info.text.last} />
              <Row k="Total addresses" v={fmt(info.total)} hint={`2^${32 - prefix}`} />
              <Row k="Usable hosts" v={fmt(info.usable)}
                hint={prefix <= 30 ? 'total minus network and broadcast' : prefix === 31 ? 'point-to-point link (RFC 3021)' : 'single host'} />
              <Row k="Address type" v={info.text.type} />
            </tbody>
          </table>

          {prefix < 32 && split && (
            <div className="mt-5">
              <div className="mb-2 flex flex-wrap items-center gap-3 text-sm">
                <span className="text-slate-400">Split into smaller subnets of /</span>
                <select value={splitPrefix} onChange={(e) => setNewPrefix(Number(e.target.value))}
                  className="rounded bg-slate-800 px-2 py-1 font-mono">
                  {Array.from({ length: Math.min(32, prefix + 8) - prefix }, (_, i) => prefix + 1 + i).map((p) => (
                    <option key={p} value={p}>/{p}</option>
                  ))}
                </select>
                <span className="text-slate-300">
                  gives <b>{fmt(split.count)}</b> subnets of {fmt(split.subnets[0].usable)} usable hosts each
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs">
                  <thead className="text-slate-500">
                    <tr><th className="py-1 pr-4">#</th><th className="pr-4">Network</th><th className="pr-4">First - last usable</th><th>Broadcast</th></tr>
                  </thead>
                  <tbody>
                    {split.subnets.map((s, i) => (
                      <tr key={s.network} className="border-t border-slate-800">
                        <td className="py-1 pr-4 text-slate-500">{i + 1}</td>
                        <td className="pr-4 text-slate-100">{s.text.network}/{s.prefix}</td>
                        <td className="pr-4 text-slate-300">{s.text.first} - {s.text.last}</td>
                        <td className="text-slate-300">{s.text.broadcast}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {split.count > split.subnets.length && (
                <p className="mt-1 text-xs text-slate-500">Showing the first {split.subnets.length} of {fmt(split.count)} subnets.</p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}
