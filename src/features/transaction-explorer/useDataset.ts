import { useEffect, useRef, useState } from 'react'
import { createDatasetManager } from '../../datasets/datasetManager.ts'
import type { DatasetManager } from '../../datasets/datasetManager.ts'
import { defaultSeed, generationVersion } from '../../datasets/types.ts'
import type { DatasetConfig, DatasetLoadResult } from '../../datasets/types.ts'

export function useDataset(size: DatasetConfig['size'], revision: number, enabled = true) {
  const manager = useRef<DatasetManager | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [completion, setCompletion] = useState<{
    size: DatasetConfig['size']; revision: number; attempt: number; result: DatasetLoadResult
  } | null>(null)

  useEffect(() => {
    // StrictMode cleanup disposes this instance; replay creates a fresh owner.
    const owner = createDatasetManager()
    manager.current = owner
    return () => { owner.dispose(); manager.current = null }
  }, [])

  useEffect(() => {
    if (!enabled) return
    const owner = manager.current!
    let current = true
    void owner.load({ version: generationVersion, seed: defaultSeed, size }).then(result => {
      if (current && result.status !== 'cancelled') setCompletion({ size, revision, attempt, result })
    })
    return () => { current = false; owner.cancel() }
  }, [size, revision, attempt, enabled])

  // Hide old records immediately, before the new request effect runs.
  const result = completion?.size === size && completion.revision === revision && completion.attempt === attempt ? completion.result : null
  return { result, retry: () => setAttempt(value => value + 1) }
}
