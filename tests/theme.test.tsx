import { afterEach, expect, jest, test } from '@jest/globals'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ThemeSelector from '../src/components/layout/ThemeSelector.tsx'
import ThemeProvider from '../src/theme/ThemeProvider.tsx'
import { themeStorageKey } from '../src/theme/theme.ts'

const matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, 'matchMedia')

afterEach(() => {
  jest.restoreAllMocks()
  localStorage.clear()
  delete document.documentElement.dataset.theme
  document.documentElement.style.removeProperty('color-scheme')
  if (matchMediaDescriptor) Object.defineProperty(window, 'matchMedia', matchMediaDescriptor)
  else Reflect.deleteProperty(window, 'matchMedia')
})

test('follows system changes, honors explicit choices and restores a saved choice', async () => {
  const media = Object.assign(new EventTarget(), { matches: false })
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => media })
  const user = userEvent.setup()
  const selector = <ThemeProvider><ThemeSelector /></ThemeProvider>
  const view = render(selector)
  const root = document.documentElement
  expect(screen.getByRole('button', { name: 'System', pressed: true })).toBeInTheDocument()
  expect(root).toHaveAttribute('data-theme', 'light')

  act(() => {
    media.matches = true
    media.dispatchEvent(new Event('change'))
  })
  expect(root).toHaveAttribute('data-theme', 'dark')

  await user.click(screen.getByRole('button', { name: 'Light' }))
  expect(root).toHaveAttribute('data-theme', 'light')
  expect(localStorage.getItem(themeStorageKey)).toBe('light')
  view.unmount()
  render(selector)
  expect(screen.getByRole('button', { name: 'Light', pressed: true })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'System' }))
  expect(root).toHaveAttribute('data-theme', 'dark')
})

test('applies an explicit selection for this session when storage is unavailable', async () => {
  jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('Storage unavailable') })
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage unavailable') })
  const user = userEvent.setup()
  render(<ThemeProvider><ThemeSelector /></ThemeProvider>)
  await user.tab()
  await user.tab()
  await user.tab()
  expect(screen.getByRole('button', { name: 'Dark' })).toHaveFocus()
  await user.keyboard(' ')
  expect(screen.getByRole('button', { name: 'Dark', pressed: true })).toBeInTheDocument()
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  expect(screen.getByText('Preference applies to this session only.')).toBeInTheDocument()
})
