export const transactionStatuses = ['success', 'pending', 'failed'] as const
export const paymentMethods = ['UPI', 'card', 'bank-transfer'] as const
export const transactionTypes = ['credit', 'debit'] as const

export interface Transaction {
  readonly id: string
  /** ISO calendar date (YYYY-MM-DD), not a local-time timestamp. */
  readonly date: string
  readonly merchant: string
  readonly category: string
  readonly type: (typeof transactionTypes)[number]
  /** Non-negative integer paise. Currency is always INR. */
  readonly amount: number
  readonly status: (typeof transactionStatuses)[number]
  readonly paymentMethod: (typeof paymentMethods)[number]
}
