import { afterEach, expect, jest, test } from '@jest/globals'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { GenerateRequest } from '../src/datasets/types.ts'
import { generateTransactions } from '../src/domain/transactions/generateTransactions.ts'
import TransactionExplorer from '../src/features/transaction-explorer/TransactionExplorer.tsx'

// Keep request ordering under test control while using the real manager and hook.
class ControlledWorker extends EventTarget {
  static requests: ControlledWorker[] = []
  request!: GenerateRequest
  terminate = jest.fn()

  postMessage(request: GenerateRequest) {
    this.request = request
    ControlledWorker.requests.push(this)
  }

  complete() {
    this.dispatchEvent(new MessageEvent('message', {
      data: { ...this.request, type: 'success', records: generateTransactions(this.request.identity), generationMs: 0 },
    }))
  }
}

const workerDescriptor = Object.getOwnPropertyDescriptor(window, 'Worker')

afterEach(() => {
  ControlledWorker.requests.length = 0
  if (workerDescriptor) Object.defineProperty(window, 'Worker', workerDescriptor)
  else Reflect.deleteProperty(window, 'Worker')
})

test('announces preparation and worker errors, then retries and displays results', async () => {
  Object.defineProperty(window, 'Worker', { configurable: true, value: ControlledWorker })
  const user = userEvent.setup()
  render(<TransactionExplorer />)
  expect(screen.getByText(/Preparing 10,000 transactions\./).closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true')

  const search = screen.getByRole('searchbox', { name: /search merchant or transaction id/i })
  await user.click(search)
  await user.paste('  txn-000001  ')

  const [failed] = ControlledWorker.requests
  await act(async () => { failed.dispatchEvent(new Event('error')) })
  expect(screen.getByRole('alert')).toHaveTextContent('Unable to prepare 10,000 transactions')
  expect(failed.terminate).toHaveBeenCalledTimes(1)
  expect(screen.queryByRole('table')).toBeNull()

  await user.click(screen.getByRole('button', { name: 'Retry preparation' }))
  expect(screen.queryByRole('alert')).toBeNull()
  await act(async () => { ControlledWorker.requests[1].complete() })
  expect(within(screen.getByRole('table')).getByRole('cell', { name: 'TXN-000001' })).toBeInTheDocument()
  expect(screen.getByRole('table').closest('[aria-busy]')).toHaveAttribute('aria-busy', 'false')
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Matching 1 of 10,000 transactions'))
})

test('keeps an obsolete dataset completion out of the explorer and disposes the pending worker', async () => {
  Object.defineProperty(window, 'Worker', { configurable: true, value: ControlledWorker })
  const user = userEvent.setup()
  const { unmount } = render(<TransactionExplorer />)
  await user.click(screen.getByRole('radio', { name: 'optimized' }))
  await user.selectOptions(screen.getByRole('combobox', { name: 'Dataset' }), '50000')

  const [obsolete, current] = ControlledWorker.requests
  expect(obsolete.terminate).toHaveBeenCalledTimes(1)
  await act(async () => { obsolete.complete() })
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByText(/Preparing 50,000 transactions\./)).toBeInTheDocument()
  expect(screen.queryByRole('table')).toBeNull()

  unmount()
  expect(current.terminate).toHaveBeenCalledTimes(1)
})
