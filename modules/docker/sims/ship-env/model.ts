// "Works on my machine": what each machine ends up running, depending on how Tally's environment is shipped.
// Laptop and container outcomes are recorded (model.test.ts); the VM row is described from the docs, not recorded.
export type Ship = 'instructions' | 'vm' | 'image'
export type Machine = 'alice' | 'bob' | 'ci'

export const MACHINES: Record<Machine, { label: string; python: string }> = {
  alice: { label: "Alice's laptop", python: '3.12' },
  bob: { label: "Bob's laptop", python: '3.7' },
  ci: { label: 'CI runner', python: '3.12' },
}

export const SHIPS: Record<Ship, { label: string; how: string }> = {
  instructions: { label: 'A README: "install Python, pip install -r requirements.txt"', how: 'Each machine uses whatever Python it has.' },
  vm: { label: 'A virtual machine image', how: 'Everyone boots the same guest OS with Python inside.' },
  image: { label: 'A container image built once in CI', how: 'Everyone runs the same image; Python and packages are inside it.' },
}

export interface Result { python: string; installs: boolean; evidence: 'recorded' | 'docs' }

const satisfies = (python: string) => Number(python.split('.')[1]) >= 8 // flask 3.0.3 requires Python >=3.8

export function run(ship: Ship, m: Machine): Result {
  if (ship === 'instructions') return { python: MACHINES[m].python, installs: satisfies(MACHINES[m].python), evidence: 'recorded' }
  return { python: '3.12', installs: true, evidence: ship === 'image' ? 'recorded' : 'docs' }
}
