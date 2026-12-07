import { isDatasetConfig } from '../../datasets/types.ts'
import type { DatasetConfig } from '../../datasets/types.ts'
import { paymentMethods } from './transaction.ts'
import type { Transaction } from './transaction.ts'

// Fictional merchants; selection is uniform across these fixed merchant/category pairs.
export const merchantCatalog = [
  ['Demo Green Basket', 'groceries'], ['Demo Daily Pantry', 'groceries'],
  ['Demo Copper Cafe', 'dining'], ['Demo Saffron Kitchen', 'dining'],
  ['Demo Metro Ride', 'transport'], ['Demo City Wheels', 'transport'],
  ['Demo Cloud Utilities', 'utilities'], ['Demo Bright Power', 'utilities'],
  ['Demo Paper Lantern', 'shopping'], ['Demo Indigo Market', 'shopping'],
  ['Demo Silver Screen', 'entertainment'], ['Demo Melody Club', 'entertainment'],
] as const

function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = Math.imul(state ^ (state >>> 15), state | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

export function generateTransactions(config: DatasetConfig): readonly Transaction[] {
  if (!isDatasetConfig(config)) throw new Error('Unsupported dataset version, seed, or size')
  const random = mulberry32(config.seed)
  const start = Date.UTC(2025, 0, 1)
  const records: Transaction[] = []
  for (let index = 0; index < config.size; index++) {
    const [merchant, category] = merchantCatalog[Math.floor(random() * merchantCatalog.length)]
    const date = new Date(start + Math.floor(random() * 365) * 86_400_000).toISOString().slice(0, 10)
    const type = random() < 0.5 ? 'credit' : 'debit'
    const amount = Math.floor(random() * 10_000_001)
    const statusDraw = random()
    const status = statusDraw < 0.85 ? 'success' : statusDraw < 0.95 ? 'pending' : 'failed'
    const paymentMethod = paymentMethods[Math.floor(random() * paymentMethods.length)]
    // Every hundredth record shares date and amount with its predecessor, ensuring ties.
    const previous = index % 100 === 99 ? records[index - 1] : undefined
    records.push({
      id: `TXN-${String(index + 1).padStart(6, '0')}`,
      date: previous?.date ?? date,
      merchant, category, type,
      amount: previous?.amount ?? amount,
      status, paymentMethod,
    })
  }
  return records
}
