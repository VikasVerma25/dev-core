// Which variant of an image runs, and does it start? Checked against recordings (model.test.ts).
export type Arch = 'amd64' | 'arm64'
export interface Setup {
  host: Arch
  imageHas: Arch[] // platforms in the image (one = single-platform image)
  requested: Arch | null // docker run --platform
  emulation: boolean // QEMU binfmt handlers registered on the host
}
export interface Outcome { picked: Arch | null; ok: boolean; output: string; why: string }

export function runImage(s: Setup): Outcome {
  const want = s.requested ?? s.host
  // With one platform only, Docker runs it anyway (with a warning) if no platform was requested.
  const picked = s.imageHas.includes(want) ? want : s.requested === null && s.imageHas.length === 1 ? s.imageHas[0] : null
  if (!picked)
    return { picked, ok: false, output: `no matching manifest for linux/${want}`, why: 'The image has no variant for that platform, so there is nothing to pull. (Simulated.)' }
  const warn = picked !== s.host && s.requested === null ? `WARNING: The requested image's platform (linux/${picked}) does not match the detected host platform\n` : ''
  if (picked === s.host) return { picked, ok: true, output: 'hello from tally', why: s.imageHas.length > 1 ? 'A multi-platform image: the engine picked the variant for this host.' : 'The image matches the host CPU.' }
  if (s.emulation) return { picked, ok: true, output: `${warn}hello from tally`, why: 'Emulation (QEMU via binfmt_misc) translates the foreign instructions. It works, much slower. (Simulated: the sandbox has no emulation.)' }
  return { picked, ok: false, output: `${warn}exec /bin/cat: exec format error`, why: `The CPU cannot execute ${picked} machine code, and no emulator is registered. The kernel rejects the file format.` }
}

// A build step that executes a program (RUN) has the same problem; COPY does not execute anything.
export const buildStep = (target: Arch, host: Arch, emulation: boolean, kind: 'RUN' | 'COPY') =>
  kind === 'COPY' || target === host || emulation
