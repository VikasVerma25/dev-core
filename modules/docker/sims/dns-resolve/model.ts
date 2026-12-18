// Can one container reach another? Rules from the Docker networking docs, checked against recordings (model.test.ts).
// 'bridge' is the default bridge network (no name resolution); the others are user-defined networks.
export type Net = 'bridge' | 'devcore-net' | 'devcore-other'
export type Address = 'name' | 'alias' | 'ip'

export interface World { dbNets: Net[]; dbRunning: boolean; clientNet: Net; address: Address }
export interface Result { ok: boolean; error: string | null; why: string }

export const NETS: Net[] = ['bridge', 'devcore-net', 'devcore-other']

export function resolve({ dbNets, dbRunning, clientNet, address }: World): Result {
  const shared = dbRunning && dbNets.includes(clientNet)
  if (address === 'ip') {
    if (!dbRunning) return { ok: false, error: 'download timed out', why: 'A stopped container has no address; nothing answers. (Simulated.)' }
    return shared
      ? { ok: true, error: null, why: 'Same network: the IP is routable. But IPs are handed out at start and can change.' }
      : { ok: false, error: 'download timed out', why: 'Different networks are isolated, even by IP. Packets are dropped, so the client waits until it times out.' }
  }
  if (clientNet === 'bridge')
    return { ok: false, error: 'bad address', why: 'The default bridge network has no name resolution. Containers there only reach each other by IP.' }
  if (!dbRunning)
    return { ok: false, error: 'bad address', why: 'The name only exists while the container runs on the network. A client that starts first gets a DNS error.' }
  if (!shared)
    return { ok: false, error: 'bad address', why: "Docker's DNS (127.0.0.11) answers only for containers on the client's own networks." }
  return { ok: true, error: null, why: address === 'alias' ? 'The alias (--network-alias) resolves like the name, on that network.' : "Docker's embedded DNS at 127.0.0.11 resolves the container name to its current IP." }
}
