import { createContext, useContext } from 'react'
import type { ModuleMeta, UnitMeta } from '../shell/types'

// Provided by the Shell around a unit page so engine blocks (RungRail) can show where the unit sits. Optional.
export const UnitContext = createContext<{ mod: ModuleMeta; unit: UnitMeta } | null>(null)
export const useUnitContext = () => useContext(UnitContext)
