import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, type RenderResult } from 'vitest-browser-react'
import { type Locator, userEvent } from 'vitest/browser'
import { useAccessStore } from '@/features/access/data/store'
import { UserAuthForm } from './user-auth-form'

const FORM_MESSAGES = {
  usernameEmpty: 'Masukkan username.',
  passwordEmpty: 'Masukkan kata sandi.',
  invalid: 'Username atau kata sandi salah.',
} as const

const navigate = vi.fn()
const setUserMock = vi.fn()
const setAccessTokenMock = vi.fn()

vi.mock('@/stores/auth-store', () => ({
  useAuthStore: () => ({
    auth: {
      setUser: setUserMock,
      setAccessToken: setAccessTokenMock,
    },
  }),
}))

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    useNavigate: () => navigate,
    Link: ({ children, to }: { children?: React.ReactNode; to: string }) => (
      <a href={to}>{children}</a>
    ),
  }
})

vi.mock('@/lib/utils', async (orig) => ({
  ...(await orig()),
  sleep: vi.fn(() => Promise.resolve()),
}))

describe('UserAuthForm', () => {
  let screen: RenderResult
  let usernameInput: Locator
  let passwordInput: Locator
  let signInButton: Locator

  beforeEach(async () => {
    vi.clearAllMocks()
    useAccessStore.getState().logout()
    screen = await render(<UserAuthForm />)
    usernameInput = screen.getByRole('textbox', { name: /^Username$/i })
    passwordInput = screen.getByLabelText(/^Kata sandi$/i)
    signInButton = screen.getByRole('button', { name: /^Masuk$/i })
  })

  it('asks for the username, then the password', async () => {
    await userEvent.click(signInButton)
    await expect
      .element(screen.getByText(FORM_MESSAGES.usernameEmpty))
      .toBeInTheDocument()

    await userEvent.fill(usernameInput, 'master')
    await userEvent.click(signInButton)
    await expect
      .element(screen.getByText(FORM_MESSAGES.passwordEmpty))
      .toBeInTheDocument()
  })

  it('rejects wrong credentials', async () => {
    await userEvent.fill(usernameInput, 'master')
    await userEvent.fill(passwordInput, 'wrong')
    await userEvent.click(signInButton)

    await expect
      .element(screen.getByText(FORM_MESSAGES.invalid))
      .toBeInTheDocument()
    expect(setUserMock).not.toHaveBeenCalled()
    expect(useAccessStore.getState().session.userId).toBeNull()
  })

  it('signs in the master account and opens the card picker', async () => {
    await userEvent.fill(usernameInput, 'master')
    await userEvent.fill(passwordInput, 'master123')
    await userEvent.click(signInButton)

    await vi.waitFor(() => expect(setUserMock).toHaveBeenCalledOnce())
    expect(setAccessTokenMock).toHaveBeenCalledWith('mock-access-token')
    expect(useAccessStore.getState().session.userId).toBe('u-master')
    await vi.waitFor(() =>
      expect(navigate).toHaveBeenCalledWith({
        to: '/workspaces',
        replace: true,
      })
    )
  })
})
