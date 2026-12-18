import { docker } from '../modules/docker/module'
import type { ModuleMeta } from './shell/types'

// Module registry: adding a technology = one import here.
export const MODULES: ModuleMeta[] = [docker]
