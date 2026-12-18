// CFS bandwidth control (--cpus): each 100 ms period the container may use quota = cpus x 100 ms of CPU time, spread
// over any number of cores. A burst of parallel work burns the quota quickly, then every thread waits for the next
// period. Wall time therefore depends on where in the period the burst starts (its phase).
// Simplifications: 0.1 ms steps, quota available all at once at each period start (the kernel hands it out in slices),
// workers never wait for a free core (the host had spare cores in the recordings).
export const PERIOD = 100 // ms, Docker's default --cpu-period

export interface Burst { workers: number; cpuMs: number } // each worker needs cpuMs of CPU

export interface Step { t: number; running: number; throttled: boolean }

export function burst(cpus: number | null, b: Burst, phase = 0): { wall: number; timeline: Step[] } {
  const STEPS = 10 // per ms; integer steps keep period boundaries exact
  const quota = cpus === null ? Infinity : cpus * PERIOD * STEPS // in worker-steps per period
  let left = b.workers * b.cpuMs * STEPS // worker-steps of CPU still needed (all workers have equal work)
  let used = 0
  let k = 0
  const timeline: Step[] = []
  while (left > 0) {
    if ((phase * STEPS + k) % (PERIOD * STEPS) === 0) used = 0 // a new period starts
    const can = Math.min(b.workers, quota - used, left)
    used += can
    left -= can
    timeline.push({ t: k / STEPS, running: can > 0 ? b.workers : 0, throttled: can <= 0 })
    k++
  }
  return { wall: k / STEPS, timeline }
}

// Wall times over every possible start phase (the bursts in the recordings start at arbitrary points in the period).
export function spread(cpus: number | null, b: Burst) {
  const walls = Array.from({ length: PERIOD }, (_, p) => burst(cpus, b, p).wall).sort((x, y) => x - y)
  return { p50: walls[Math.floor(walls.length / 2)], max: walls[walls.length - 1], min: walls[0] }
}

// Average CPU use if one such burst happens every `everyMs`.
export const averageCpus = (b: Burst, everyMs: number) => (b.workers * b.cpuMs) / everyMs
