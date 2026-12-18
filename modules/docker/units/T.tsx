import type { ReactNode } from 'react'
import { Term } from '../../../src/engine/Term'
import { glossary, type TermId } from '../glossary'

// Docker term, looked up by id so a typo is a type error.
export function T({ id, children }: { id: TermId; children?: ReactNode }) {
  return <Term entry={glossary[id]} href={`#/docker/glossary/${id}`}>{children}</Term>
}
