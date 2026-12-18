import { docker } from '../modules/docker/module'
import type { ModuleMeta, PlannedTopic } from './shell/types'

// Module registry: adding a technology = one import here.
export const MODULES: ModuleMeta[] = [docker]

// Topics on the roadmap (plan/topics/*.md). When one ships it moves into MODULES with its own `theme`.
export const PLANNED_TOPICS: PlannedTopic[] = [
  { id: 'python', title: 'Python', track: 'Languages', motif: 'Notebook', accent: '#E8B04B', needs: [] },
  { id: 'flask-fastapi', title: 'Flask / FastAPI', track: 'Backend', motif: 'The Wire', accent: '#4FC7C0', needs: ['python'] },
  { id: 'ai-track', title: 'AI track', track: 'AI', motif: 'The Bench', accent: '#D88BE6', needs: ['python'] },
  { id: 'git-github', title: 'Git & GitHub', track: 'Infrastructure', motif: 'The Graph', accent: '#F0734A', needs: [] },
  { id: 'kubernetes', title: 'Kubernetes', track: 'Infrastructure', motif: 'Control room', accent: '#8E9BFF', needs: ['docker'] },
  { id: 'mongodb', title: 'MongoDB', track: 'Data', motif: 'The Archive', accent: '#79C88A', needs: [] },
  { id: 'elasticsearch', title: 'Elasticsearch', track: 'Data', motif: 'The Index', accent: '#E4789A', needs: [], links: ['mongodb'] },
]
