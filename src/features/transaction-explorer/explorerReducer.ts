import type { DatasetConfig } from '../../datasets/types.ts'
import { defaultSelections } from '../../domain/transactions/processTransactions.ts'
import type { TransactionSelections } from '../../domain/transactions/processTransactions.ts'

export interface ExplorerState {
  readonly size: DatasetConfig['size']
  readonly mode: 'normal' | 'optimized' | 'compare'
  readonly datasetRevision: number
  readonly selections: TransactionSelections
  readonly pendingSize: DatasetConfig['size'] | null
  readonly pendingMode: 'normal' | null
}
export const initialExplorerState: ExplorerState = {
  size: 10000, datasetRevision: 0, mode: 'normal', selections: defaultSelections, pendingSize: null, pendingMode: null,
}
export type ExplorerAction =
  | { type: 'request-mode'; mode: ExplorerState['mode'] }
  | { type: 'request-dataset'; size: DatasetConfig['size'] }
  | { type: 'confirm-dataset' | 'cancel-dataset' | 'reset' }
  | { type: 'select'; selections: Partial<TransactionSelections> }

export function explorerReducer(state: ExplorerState, action: ExplorerAction): ExplorerState {
  switch (action.type) {
    case 'request-mode':
      if (action.mode === state.mode) return state
      return action.mode === 'normal' && state.size !== 10000
        ? { ...state, pendingMode: 'normal', pendingSize: state.size }
        : { ...state, mode: action.mode, pendingMode: null, pendingSize: null }
    case 'request-dataset':
      if (action.size === state.size) return state
      return state.mode !== 'normal' || action.size === 10000
        ? { ...state, size: action.size, datasetRevision: state.datasetRevision + 1, pendingSize: null }
        : { ...state, pendingSize: action.size }
    case 'confirm-dataset':
      return state.pendingSize === null ? state : { ...state, size: state.pendingSize, mode: state.pendingMode ?? state.mode, datasetRevision: state.datasetRevision + (state.pendingSize === state.size ? 0 : 1), pendingSize: null, pendingMode: null }
    case 'cancel-dataset': return { ...state, pendingSize: null, pendingMode: null }
    case 'select': return { ...state, selections: { ...state.selections, ...action.selections } }
    case 'reset': return { ...state, selections: defaultSelections }
  }
}
