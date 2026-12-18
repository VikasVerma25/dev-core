// Which base image fits Tally? Facts per image as recorded (model.test.ts checks them against the recordings).
export interface Base {
  ref: string
  sizeMB: number
  shell: boolean
  packageManager: 'apt-get' | 'apk' | 'none'
  packages: number | null
  libc: 'glibc' | 'musl' | 'none'
  python: string | null // version the image provides, null = none
}

export const BASES: Base[] = [
  { ref: 'python:3.12', sizeMB: 1640, shell: true, packageManager: 'apt-get', packages: 469, libc: 'glibc', python: '3.12' },
  { ref: 'python:3.12-slim', sizeMB: 179, shell: true, packageManager: 'apt-get', packages: 87, libc: 'glibc', python: '3.12' },
  { ref: 'python:3.12-alpine', sizeMB: 74.9, shell: true, packageManager: 'apk', packages: 38, libc: 'musl', python: '3.12' },
  { ref: 'gcr.io/distroless/python3-debian12', sizeMB: 80.3, shell: false, packageManager: 'none', packages: null, libc: 'glibc', python: '3.11' },
  { ref: 'ubuntu:24.04', sizeMB: 119, shell: true, packageManager: 'apt-get', packages: 92, libc: 'glibc', python: null },
  { ref: 'scratch (+ one static binary)', sizeMB: 1.99, shell: false, packageManager: 'none', packages: 0, libc: 'none', python: null },
]

export interface Needs {
  python312: boolean // Tally pins Python 3.12
  manylinuxWheels: boolean // dependencies ship glibc (manylinux) wheels only, e.g. some C-extension packages
  shellForDebugging: boolean // operators want docker exec -it … sh
}

export function check(b: Base, n: Needs): string[] {
  const why: string[] = []
  if (!b.python) why.push('no Python: you would have to install it yourself')
  else if (n.python312 && b.python !== '3.12') why.push(`provides Python ${b.python}, not 3.12`)
  if (n.manylinuxWheels && b.libc === 'musl') why.push('musl libc: manylinux wheels do not install, so packages build from source (or fail)')
  if (n.shellForDebugging && !b.shell) why.push('no shell to docker exec into (use a debug variant or an ephemeral debug container)')
  return why
}

export const fits = (b: Base, n: Needs) => check(b, n).length === 0
