// What a container sees, given which namespaces it shares with the host (docker run --pid/--network/--uts=host).
// Each namespace hides one kind of resource, so each part of the view depends on one toggle, with one Docker
// quirk: a --network=host container keeps its own UTS namespace, but Docker sets its hostname to the host's
// (recorded on Docker 29.10.2; the docs confirm the separate UTS namespace).
export type Ns = 'pid' | 'net' | 'uts'
export type Shared = Record<Ns, boolean>
export type Side = 'container' | 'host'

export interface View {
  processes: Side
  interfaces: Side
  hostname: Side
  namespace: Record<Ns, Side> // whose namespace the container is in
}

export const view = (s: Shared): View => ({
  processes: s.pid ? 'host' : 'container',
  interfaces: s.net ? 'host' : 'container',
  hostname: s.uts || s.net ? 'host' : 'container',
  namespace: { pid: s.pid ? 'host' : 'container', net: s.net ? 'host' : 'container', uts: s.uts ? 'host' : 'container' },
})

export const flags = (s: Shared) => (['pid', 'net', 'uts'] as const).filter((n) => s[n]).map((n) => `--${n === 'net' ? 'network' : n}=host`)
