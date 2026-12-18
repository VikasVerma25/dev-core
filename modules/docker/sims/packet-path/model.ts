// Can a request reach the app? Rules from the Docker docs (port publishing, bridge networks) and checked against
// recordings on Docker 29.10.2 (model.test.ts). Bridge network, default nat gateway mode, Docker 28.0+.
export type Publish = 'none' | 'all' | 'loopback' | 'random' // -p 8000:8000, -p 127.0.0.1:8000:8000, --expose + -P
export type Bind = 'any' | 'loopback' // app listens on 0.0.0.0 or on 127.0.0.1 inside the container
export type Client = 'host-localhost' | 'host-network-ip' | 'host-container-ip' | 'container-localhost' | 'container-host-gateway'

export type Hop = 'client' | 'host port' | 'bridge' | 'container eth0' | 'app socket'
export interface Result { ok: boolean; stoppedAt: Hop | null; error: string | null; why: string }

export const CLIENTS: Record<Client, string> = {
  'host-localhost': 'the host, via localhost',
  'host-network-ip': "the host's network address (what other machines use)",
  'host-container-ip': "the host, via the container's bridge IP",
  'container-localhost': 'another container, via localhost',
  'container-host-gateway': 'another container, via host.docker.internal',
}

export function reach(publish: Publish, bind: Bind, client: Client): Result {
  if (client === 'container-localhost')
    return { ok: false, stoppedAt: 'client', error: 'Connection refused', why: 'localhost in a container is that container\'s own network namespace. Nothing listens there.' }
  if (client === 'host-container-ip') {
    if (bind === 'loopback') return { ok: false, stoppedAt: 'container eth0', error: 'Connection refused', why: 'The app only listens on the container\'s loopback, not on its bridge address.' }
    return { ok: true, stoppedAt: null, error: null, why: 'On Linux, the Docker host can reach any port of a container on a bridge network directly, published or not. Other machines cannot.' }
  }
  if (publish === 'none')
    return { ok: false, stoppedAt: 'host port', error: 'Connection refused', why: 'Nothing is published, so nothing listens on that host port. EXPOSE alone publishes nothing.' }
  if (publish === 'loopback' && client !== 'host-localhost')
    return { ok: false, stoppedAt: 'host port', error: 'Connection refused', why: 'Published on 127.0.0.1 only: reachable from the host itself, not via its network address or from containers.' }
  if (bind === 'loopback')
    return { ok: false, stoppedAt: 'app socket', error: 'Connection reset by peer', why: 'The host port forwards to the container\'s bridge address, but the app listens only on 127.0.0.1 inside. The connection arrives and is dropped.' }
  return { ok: true, stoppedAt: null, error: null, why: publish === 'random' ? '-P picked a random host port for the exposed port; docker port shows which.' : 'Published on the host port and forwarded to the app.' }
}
