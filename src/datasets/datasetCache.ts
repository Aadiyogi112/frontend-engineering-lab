import { datasetKey } from './types.ts'
import type { Dataset, DatasetConfig } from './types.ts'

export function createDatasetCache() {
  const entries = new Map<string, Dataset>()
  return {
    get(identity: DatasetConfig): Dataset | undefined {
      const key = datasetKey(identity)
      const dataset = entries.get(key)
      if (dataset) {
        entries.delete(key)
        entries.set(key, dataset)
      }
      return dataset
    },
    set(dataset: Dataset) {
      const key = datasetKey(dataset.identity)
      entries.delete(key)
      entries.set(key, dataset)
      if (entries.size > 2) {
        const oldest = entries.keys().next().value
        if (oldest !== undefined) entries.delete(oldest)
      }
    },
    clear() { entries.clear() },
  }
}
