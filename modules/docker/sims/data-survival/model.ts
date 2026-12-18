// Does data written inside a container survive? Rules from the Docker storage docs, checked against recordings.
export type Store = 'layer' | 'named' | 'anonymous' | 'bind' | 'tmpfs'
export type Event = 'restart' | 'rm' | 'rm-v' | 'new-container'

export const STORES: Record<Store, { label: string; flag: string }> = {
  layer: { label: 'the container itself (writable layer)', flag: '' },
  named: { label: 'a named volume', flag: '-v devcore-data:/data ' },
  anonymous: { label: 'an anonymous volume (VOLUME in the image)', flag: '' },
  bind: { label: 'a bind mount (host folder)', flag: '-v /srv/tally:/data ' },
  tmpfs: { label: 'a tmpfs mount (memory)', flag: '--tmpfs /data ' },
}
export const EVENTS: Record<Event, string> = {
  restart: 'docker stop + docker start',
  rm: 'docker rm',
  'rm-v': 'docker rm -v',
  'new-container': 'a new container from the same image',
}

export interface Fate { kept: boolean; where: string; why: string }

export function fate(store: Store, event: Event): Fate {
  switch (store) {
    case 'tmpfs':
      return { kept: false, where: 'host memory (may be swapped)', why: 'A tmpfs mount is removed when the container stops. Use it for scratch data and secrets you never want on disk.' }
    case 'layer':
      return event === 'restart'
        ? { kept: true, where: 'the container\'s writable layer', why: 'Stopping keeps the container and its layer. docker diff lists what changed.' }
        : { kept: false, where: 'the container\'s writable layer', why: 'The layer belongs to one container. It is deleted with it, and a new container starts from the image again.' }
    case 'anonymous':
      if (event === 'restart') return { kept: true, where: '/var/lib/docker/volumes/<random id>', why: 'The volume stays mounted on the same container.' }
      if (event === 'rm') return { kept: true, where: '/var/lib/docker/volumes/<random id>', why: 'Left behind, but nameless: a new container gets a fresh anonymous volume, so the data is orphaned and only uses disk.' }
      if (event === 'rm-v') return { kept: false, where: 'removed', why: 'docker rm -v (and run --rm) remove the container\'s anonymous volumes.' }
      return { kept: false, where: '/var/lib/docker/volumes/<random id>', why: 'Each new container gets its own new anonymous volume, filled from the image. The old data is not there.' }
    case 'named':
      return { kept: true, where: '/var/lib/docker/volumes/devcore-data/_data', why: 'A named volume is independent of containers. docker rm -v does not remove named volumes; mount it again by name.' }
    case 'bind':
      return { kept: true, where: '/srv/tally on the host', why: 'The data is a host folder. Docker never deletes it; you manage it (and its permissions) yourself.' }
  }
}
