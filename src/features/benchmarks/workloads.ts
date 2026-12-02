import { defaultSelections } from '../../domain/transactions/processTransactions.ts'
import type { RunConfig, Implementation } from './types.ts'

export function validateConfig(config: RunConfig) {
  if (![10000, 50000, 100000].includes(config.size)) throw new Error('Choose 10K, 50K or 100K.')
  if (!['mount', 'search', 'sort', 'filter'].includes(config.workload)) throw new Error('Unknown workload.')
  if (!['date', 'amount'].includes(config.sortField) || !['asc', 'desc'].includes(config.sortDirection)) throw new Error('Invalid sort workload.')
  if (!Number.isInteger(config.repetitions) || config.repetitions < 1 || config.repetitions > 10) throw new Error('Measured repetitions must be an integer from 1 to 10.')
  if (!Number.isInteger(config.warmups) || config.warmups < 0 || config.warmups > 3) throw new Error('Warm-ups must be an integer from 0 to 3.')
  if (config.workload === 'search' && !config.query.trim()) throw new Error('Enter a non-empty merchant or ID query.')
}
export function workloadSelections(config: RunConfig) {
  const initial = { ...defaultSelections, statuses: [], types: [] }
  const target = config.workload === 'search' ? { ...initial, query: config.query }
    : config.workload === 'sort' ? { ...initial, sortField: config.sortField, sortDirection: config.sortDirection }
    : config.workload === 'filter' ? { ...initial, statuses: ['success' as const], types: ['debit' as const] }
    : initial
  return { initial, target }
}
export function attemptPlan(config: RunConfig) {
  validateConfig(config)
  return Array.from({ length: config.warmups + config.repetitions }, (_, index) => {
    const implementations: Implementation[] = index % 2 === 0 ? ['normal', 'optimized'] : ['optimized', 'normal']
    return implementations.map(implementation => ({ implementation, iteration: index < config.warmups ? index + 1 : index - config.warmups + 1, warmup: index < config.warmups }))
  }).flat().map((attempt, index) => ({ ...attempt, order: index + 1 }))
}
