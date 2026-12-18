// Can the process in the container write to the mounted folder? Plain Unix permission rules on numeric IDs, as the
// kernel applies them (no user-namespace remapping, Docker's default). Checked against recordings (model.test.ts).
export interface Mount {
  kind: 'bind' | 'volume' // a new named volume takes its owner from the image's directory (uid 1000 in the recording)
  ownerUid: number // host folder owner (bind mounts only)
  mode: '755' | '775' | '777'
  user: number // uid the container runs as (USER or --user)
  readOnly: boolean
}
export interface Access { ok: boolean; error: string | null; why: string }

export const IMAGE_DIR_UID = 1000

export function write(m: Mount): Access {
  if (m.readOnly) return { ok: false, error: 'Read-only file system', why: 'Mounted with :ro. Not even root can write; that is the point.' }
  const owner = m.kind === 'volume' ? IMAGE_DIR_UID : m.ownerUid
  const mode = m.kind === 'volume' ? '755' : m.mode
  if (m.user === 0) return { ok: true, error: null, why: 'uid 0 (root) bypasses file permissions. The new file is owned by uid 0 on the host too.' }
  if (m.user === owner)
    return { ok: true, error: null, why: m.kind === 'volume' ? 'The empty volume copied the image directory, including its owner (uid 1000), on first use.' : `The folder's owner is uid ${owner}, the same number the container runs as.` }
  if (mode === '777') return { ok: true, error: null, why: 'Mode 777 lets anyone write. It works, but so can every other user and container on the host.' }
  if (mode === '775') return { ok: false, error: 'Permission denied', why: `775 allows the owner and the folder's group. uid ${m.user} is neither (unless its group matches; the lab assumes not).` }
  return { ok: false, error: 'Permission denied', why: `The folder belongs to uid ${owner}, mode ${mode}: only the owner may write. The kernel compares numbers; the name "worker" inside means nothing on the host.` }
}
