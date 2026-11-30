import type { DatasetConfig } from '../../datasets/types.ts'
import { defaultSelections } from '../../domain/transactions/processTransactions.ts'
import type { TransactionSelections } from '../../domain/transactions/processTransactions.ts'

export interface ExplorerState {
  readonly size: DatasetConfig['size']
  readonly mode: 'normal'
  readonly datasetRevision: number
  readonly selections: TransactionSelections
  readonly pendingSize: DatasetConfig['size'] | null
}
export const initialExplorerState: ExplorerState = {
  size: 10000, datasetRevision: 0, mode: 'normal', selections: defaultSelections, pendingSize: null,
}
export type ExplorerAction =
  | { type: 'request-dataset'; size: DatasetConfig['size'] }
  | { type: 'confirm-dataset' | 'cancel-dataset' | 'reset' }
  | { type: 'select'; selections: Partial<TransactionSelections> }

export function explorerReducer(state: ExplorerState, action: ExplorerAction): ExplorerState {
  switch (action.type) {
    case 'request-dataset':
      if (action.size === state.size) return state
      return action.size === 10000
        ? { ...state, size: action.size, datasetRevision: state.datasetRevision + 1, pendingSize: null }
        : { ...state, pendingSize: action.size }
    case 'confirm-dataset':
      return state.pendingSize === null ? state : { ...state, size: state.pendingSize, datasetRevision: state.datasetRevision + 1, pendingSize: null }
    case 'cancel-dataset': return { ...state, pendingSize: null }
    case 'select': return { ...state, selections: { ...state.selections, ...action.selections } }
    case 'reset': return { ...state, selections: defaultSelections }
  }
}
