import { StrictMode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  pathname: '/dashboard',
  getOnboardingStatus: vi.fn(),
  getProfile: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => ({ replace: mocks.replace }),
}))

vi.mock('@/lib/api/profile.api', () => ({
  getOnboardingStatus: () => mocks.getOnboardingStatus(),
  getProfile: () => mocks.getProfile(),
}))

import { AuthGate } from '@/components/auth/auth-gate'
import { useAuthStore } from '@/stores/auth.store'
import { useOnboardingStore } from '@/stores/onboarding.store'

describe('AuthGate', () => {
  beforeEach(() => {
    localStorage.clear()
    mocks.replace.mockReset()
    mocks.getOnboardingStatus.mockReset()
    mocks.getProfile.mockReset()
    mocks.pathname = '/dashboard'
    useAuthStore.setState({ accessToken: null, hasHydrated: true, user: { id: 'u1', email: 'one@example.com' } })
    useOnboardingStore.setState({ status: 'unknown', consent: 'unknown' } as never)
  })

  it("redirects guests to '/login'", async () => {
    render(<AuthGate mode="app">Private</AuthGate>)

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/login'))
    expect(screen.queryByText('Private')).not.toBeInTheDocument()
  })

  it("redirects incomplete users to '/onboarding/personal'", async () => {
    useAuthStore.setState({ accessToken: 'token' })
    mocks.getOnboardingStatus.mockResolvedValue({
      personal: { complete: true, completed_at: null },
      fitness: { complete: false, completed_at: null },
      nutrition: { complete: true, completed_at: null },
    })

    render(<AuthGate mode="app">Private</AuthGate>)

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/onboarding/personal'))
    expect(screen.queryByText('Private')).not.toBeInTheDocument()
  })

  it('renders children for a fully onboarded user', async () => {
    useAuthStore.setState({ accessToken: 'token' })
    mocks.getOnboardingStatus.mockResolvedValue({
      personal: { complete: true, completed_at: null },
      fitness: { complete: true, completed_at: null },
      nutrition: { complete: true, completed_at: null },
    })
    mocks.getProfile.mockResolvedValue({
      ai_consent_at: '2026-09-17T00:00:00.000Z',
      health_disclaimer_ack_at: '2026-09-17T00:00:00.000Z',
    })

    render(<AuthGate mode="app">Private</AuthGate>)

    expect(await screen.findByText('Private')).toBeInTheDocument()
  })

  it('requests onboarding status only once in Strict Mode', async () => {
    useAuthStore.setState({ accessToken: 'token' })
    mocks.getOnboardingStatus.mockResolvedValue({
      personal: { complete: true, completed_at: null },
      fitness: { complete: true, completed_at: null },
      nutrition: { complete: true, completed_at: null },
    })
    mocks.getProfile.mockResolvedValue({
      ai_consent_at: '2026-09-17T00:00:00.000Z',
      health_disclaimer_ack_at: '2026-09-17T00:00:00.000Z',
    })

    render(<StrictMode><AuthGate mode="app">Private</AuthGate></StrictMode>)

    expect(await screen.findByText('Private')).toBeInTheDocument()
    expect(mocks.getOnboardingStatus).toHaveBeenCalledTimes(1)
    expect(mocks.getProfile).toHaveBeenCalledTimes(1)
  })

  it('stores online verified consent for the signed-in account', async () => {
    useAuthStore.setState({ accessToken: 'token' })
    useOnboardingStore.setState({ status: 'complete' })
    mocks.getProfile.mockResolvedValue({ ai_consent_at: '2026-12-01', health_disclaimer_ack_at: '2026-12-01' })
    render(<AuthGate mode="app">Private</AuthGate>)
    expect(await screen.findByText('Private')).toBeInTheDocument()
    await waitFor(() => expect(localStorage.getItem('fiqr:consent:u1')).toBe('1'))
  })

  it('renders the app on a cold start with stored consent and a failing profile request', async () => {
    localStorage.setItem('fiqr:consent:u1', '1')
    useAuthStore.setState({ accessToken: 'token' })
    useOnboardingStore.setState({ status: 'complete' })
    mocks.getProfile.mockRejectedValue(new TypeError('Failed to fetch'))
    render(<AuthGate mode="app">Private</AuthGate>)
    expect(await screen.findByText('Private')).toBeInTheDocument()
    expect(mocks.replace).not.toHaveBeenCalled()
  })

  it('keeps the consent screen when offline consent belongs to a different account', async () => {
    localStorage.setItem('fiqr:consent:u2', '1')
    useAuthStore.setState({ accessToken: 'token' })
    useOnboardingStore.setState({ status: 'complete' })
    mocks.getProfile.mockRejectedValue(new TypeError('Failed to fetch'))
    render(<AuthGate mode="app">Private</AuthGate>)
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/onboarding/consent?next=%2Fdashboard'))
    expect(screen.queryByText('Private')).not.toBeInTheDocument()
  })

  it('retries the profile on online and drops stored consent when the server says it is missing', async () => {
    localStorage.setItem('fiqr:consent:u1', '1')
    useAuthStore.setState({ accessToken: 'token' })
    useOnboardingStore.setState({ status: 'complete' })
    mocks.getProfile.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce({ ai_consent_at: null, health_disclaimer_ack_at: null })
    render(<AuthGate mode="app">Private</AuthGate>)
    expect(await screen.findByText('Private')).toBeInTheDocument()
    fireEvent(window, new Event('online'))
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/onboarding/consent?next=%2Fdashboard'))
    expect(mocks.getProfile).toHaveBeenCalledTimes(2)
    await waitFor(() => expect(localStorage.getItem('fiqr:consent:u1')).toBeNull())
  })

  it("redirects fully onboarded users with missing consent to '/onboarding/consent'", async () => {
    useAuthStore.setState({ accessToken: 'token' })
    useOnboardingStore.setState({ status: 'complete', consent: 'missing' } as never)

    render(<AuthGate mode="app">Private</AuthGate>)

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/onboarding/consent?next=%2Fdashboard'))
    expect(screen.queryByText('Private')).not.toBeInTheDocument()
  })

  it('renders children for a fully onboarded user who has given consent', () => {
    useAuthStore.setState({ accessToken: 'token' })
    useOnboardingStore.setState({ status: 'complete', consent: 'given' } as never)

    render(<AuthGate mode="app">Private</AuthGate>)

    expect(screen.getByText('Private')).toBeInTheDocument()
  })
})
