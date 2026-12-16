import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  updateProfile: vi.fn(),
  toastError: vi.fn(),
  generatePlans: vi.fn(),
  haptic: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
  useSearchParams: () => new URLSearchParams('failed=1'),
}))

vi.mock('@/lib/api/plans.api', () => ({ generatePlans: mocks.generatePlans }))
vi.mock('@/lib/platform/app', () => ({ haptic: mocks.haptic }))

vi.mock('@/lib/api/profile.api', () => ({
  updateProfile: (data: unknown) => mocks.updateProfile(data),
}))

vi.mock('sonner', () => ({
  toast: { error: mocks.toastError },
}))

import ConsentPage from '@/app/onboarding/consent/page'
import GeneratingPage from '@/app/onboarding/generating/page'
import ReviewPage from '@/app/onboarding/review/page'
import { useOnboardingStore } from '@/stores/onboarding.store'

it.each(['rejection', 'success false'])('goes straight to the failure screen without ticks or success haptics on generation %s', async (failure) => {
  mocks.push.mockClear()
  mocks.haptic.mockClear()
  if (failure === 'rejection') mocks.generatePlans.mockRejectedValueOnce(new Error('offline'))
  else mocks.generatePlans.mockResolvedValueOnce({ success: false, plans: [] })
  const { unmount } = render(<GeneratingPage />)
  await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/onboarding/review?failed=1'))
  expect(screen.getAllByText('in progress')).toHaveLength(4)
  expect(mocks.haptic).not.toHaveBeenCalledWith('success')
  unmount()
  render(<ReviewPage />)
  expect(screen.getByText('Geo could not finish your plan')).toBeInTheDocument()
})

describe('ConsentPage', () => {
  beforeEach(() => {
    mocks.push.mockReset()
    mocks.updateProfile.mockReset()
    mocks.toastError.mockReset()
    useOnboardingStore.setState({ consent: 'unknown' } as never)
  })

  it('keeps the continue button disabled until both acknowledgements are checked', () => {
    render(<ConsentPage />)

    const button = screen.getByRole('button', { name: 'I agree' })
    const boxes = screen.getAllByRole('checkbox')

    expect(button).toBeDisabled()
    fireEvent.click(boxes[0])
    expect(button).toBeDisabled()
    fireEvent.click(boxes[1])
    expect(button).toBeEnabled()
  })

  it('saves both acknowledgements and continues to plan generation', async () => {
    mocks.updateProfile.mockResolvedValue({})
    render(<ConsentPage />)

    screen.getAllByRole('checkbox').forEach((box) => fireEvent.click(box))
    fireEvent.click(screen.getByRole('button', { name: 'I agree' }))

    await waitFor(() => {
      expect(mocks.updateProfile).toHaveBeenCalledWith({
        ai_consent: true,
        health_disclaimer_ack: true,
      })
    })
    expect(useOnboardingStore.getState().consent).toBe('given')
    expect(mocks.push).toHaveBeenCalledWith('/onboarding/generating')
  })

  it('returns an existing user to the page they came from, never off-site', async () => {
    mocks.updateProfile.mockResolvedValue({})
    for (const [search, target] of [['?next=%2Fplans', '/plans'], ['?next=%2F%2Fevil.com', '/onboarding/generating']]) {
      mocks.push.mockReset()
      window.history.replaceState(null, '', `/onboarding/consent${search}`)
      const { unmount } = render(<ConsentPage />)
      screen.getAllByRole('checkbox').forEach((box) => fireEvent.click(box))
      fireEvent.click(screen.getByRole('button', { name: 'I agree' }))
      await waitFor(() => expect(mocks.push).toHaveBeenCalledWith(target))
      unmount()
    }
    window.history.replaceState(null, '', '/')
  })
})
