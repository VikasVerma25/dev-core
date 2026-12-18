// Where does a secret used during a build end up? Checked against recordings (model.test.ts).
export type Method = 'arg' | 'copy-rm' | 'env' | 'secret-mount'
export type Place = 'history' | 'config' | 'layers'

export const METHODS: Record<Method, { label: string; dockerfile: string; flags: string }> = {
  arg: { label: 'ARG + --build-arg', dockerfile: 'ARG API_TOKEN\nRUN ./configure --token "$API_TOKEN"', flags: '--build-arg API_TOKEN=…' },
  'copy-rm': { label: 'COPY .env, then rm', dockerfile: 'COPY .env /app/.env\nRUN . /app/.env && ./configure && rm /app/.env', flags: '' },
  env: { label: 'ENV', dockerfile: 'ENV API_TOKEN=…', flags: '' },
  'secret-mount': { label: 'RUN --mount=type=secret', dockerfile: 'RUN --mount=type=secret,id=api_token \\\n    ./configure --token-file /run/secrets/api_token', flags: '--secret id=api_token,src=token.txt' },
}

export const PLACES: Record<Place, { label: string; cmd: string; why: string }> = {
  history: { label: 'build history', cmd: 'docker history --no-trunc', why: 'Each step\'s command line, with build-arg values filled in.' },
  config: { label: 'image config', cmd: 'docker image inspect', why: 'Env and other settings every container gets.' },
  layers: { label: 'layer files', cmd: 'docker save + tar', why: 'A later rm adds a "deleted" marker on top; the file stays in the layer below.' },
}

const LEAKS: Record<Method, Place[]> = {
  arg: ['history'],
  'copy-rm': ['layers'],
  env: ['history', 'config'],
  'secret-mount': [],
}

export const leaks = (m: Method): Place[] => LEAKS[m]
