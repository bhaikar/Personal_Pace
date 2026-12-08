import { createContext, useContext } from 'react'
import type { Change, Data, Task } from '../data/model'
export interface Workspace {
  owner: string
  data: Data
  save: (changes: Change[], message?: string, undo?: Change[]) => Promise<void>
  edit: (task: Task) => void
  add: (parent?: string) => void
  finish: (task: Task) => void
  report: (message: string) => void
}
export const WorkspaceContext = createContext<Workspace | null>(null)
export function useWorkspace() {
  const value = useContext(WorkspaceContext)
  if (!value) throw new Error('Workspace unavailable.')
  return value
}
