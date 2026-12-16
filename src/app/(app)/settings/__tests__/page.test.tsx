import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  healthName: null as 'Apple Health' | 'Health Connect' | null,
  native: false,
  subscribed: false,
  getSettings: vi.fn(),
  getProfile: vi.fn(),
  getPlans: vi.fn(),
  updateSettings: vi.fn(),
  registerPush: vi.fn(),
  toastError: vi.fn(),
  getProfileMemories: vi.fn(),
  forgetMemory: vi.fn(),
}))

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: mocks.toastError }) }))
vi.mock('@/lib/platform/notifications', () => ({ registerPush: mocks.registerPush }))
vi.mock('@/contexts/geo-screen-context', () => ({ useSetGeoScreen: () => {} }))
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => false }))
vi.mock('@/stores/auth.store', () => ({
  useAuthStore: (selector: (state: { user: { id: string; email: string } }) => unknown) => selector({ user: { id: 'u1', email: 'user@example.com' } }),
}))
vi.mock('@/lib/api/settings.api', () => ({
  getSettings: (...args: unknown[]) => mocks.getSettings(...args),
  updateSettings: (...args: unknown[]) => mocks.updateSettings(...args),
}))
vi.mock('@/lib/api/profile.api', () => ({
  getProfile: (...args: unknown[]) => mocks.getProfile(...args),
  updateProfile: vi.fn(),
}))
vi.mock('@/lib/api/plans.api', () => ({ getPlans: (...args: unknown[]) => mocks.getPlans(...args) }))
vi.mock('@/lib/api/memories.api', () => ({
  getProfileMemories: (...args: unknown[]) => mocks.getProfileMemories(...args),
  forgetMemory: (...args: unknown[]) => mocks.forgetMemory(...args),
}))
vi.mock('@/lib/api/account.api', () => ({ downloadExport: vi.fn() }))
vi.mock('@/lib/api/auth.api', () => ({ logout: vi.fn() }))
vi.mock('@/lib/platform', () => ({ isNative: () => mocks.native }))
vi.mock('@/lib/platform/health', () => ({
  healthLabel: () => mocks.healthName,
  isHealthConnected: vi.fn().mockResolvedValue(false),
  disconnectHealth: vi.fn().mockResolvedValue(undefined),
  lastHealthSync: vi.fn().mockResolvedValue(null),
}))
vi.mock('@/lib/platform/purchases', () => ({
  isSubscribed: () => Promise.resolve(mocks.subscribed),
  restorePurchases: vi.fn().mockResolvedValue(false),
  manageSubscription: vi.fn().mockResolvedValue(undefined),
}))
vi.mock('@/components/native/health-connect-sheet', () => ({ HealthConnectSheet: () => null }))
vi.mock('@/components/settings/delete-account-sheet', () => ({ DeleteAccountSheet: () => null }))

import SettingsPage from '@/app/(app)/settings/page'

beforeEach(() => {
  mocks.updateSettings.mockReset()
  mocks.toastError.mockReset()
  mocks.healthName = null
  mocks.native = false
  mocks.subscribed = false
  mocks.getSettings.mockResolvedValue({
    id: 'settings-1', user_id: 'u1', notifications_enabled: false, notification_time: '08:00', notification_types: [],
    geo_personality: 'balanced', auto_apply_suggestions: false, auto_apply_threshold: 0.8, check_in_weekday: 1,
    share_progress: false, analytics_enabled: false, rest_timer_seconds: 90, created_at: '', updated_at: '',
  })
  mocks.getProfile.mockResolvedValue({ id: 'profile-1', user_id: 'u1', full_name: 'Test User', created_at: '', updated_at: '' })
  mocks.getPlans.mockResolvedValue([])
  mocks.getProfileMemories.mockResolvedValue([])
  mocks.forgetMemory.mockResolvedValue(undefined)
})

describe('Settings profile card', () => {
  it("shows the nutrition plan's calorie target, the one Home and Food show", async () => {
    // Mirrors profile.controller.ts getProfile and plans.controller.ts getPlans rows (the test account's numbers).
    mocks.getProfile.mockResolvedValue({
      id: 'u1', full_name: 'Test User', current_weight_kg: 92, primary_goal: 'fat_loss', daily_calorie_target: 2000,
      daily_protein_g: 190, daily_carbs_g: 153, daily_fat_g: 70, daily_targets_missing_fields: [], created_at: '', updated_at: '',
    })
    const plans = [
      { id: 'p1', user_id: 'u1', type: 'meal', status: 'active', version: 2, start_date: '2026-11-01', end_date: '2026-11-30', content: { name: 'Cut', daily_targets: { calories: 2600, protein: 180, carbs: 280, fat: 80 } }, created_at: '', updated_at: '' },
      { id: 'p0', user_id: 'u1', type: 'meal', status: 'superseded', version: 1, start_date: '2026-10-01', end_date: '2026-10-31', content: { name: 'Cut', daily_targets: { calories: 2400, protein: 170, carbs: 250, fat: 75 } }, created_at: '', updated_at: '' },
    ]
    // Honours type and active_only like the backend's filter.
    mocks.getPlans.mockImplementation(({ type, active_only }: { type?: string; active_only?: boolean }) =>
      Promise.resolve(plans.filter((plan) => (!type || plan.type === type) && (!active_only || plan.status === 'active'))))
    render(<SettingsPage />)
    expect(await screen.findByText('92.0 kg, 2,600 kcal a day, fat loss')).toBeInTheDocument()
  })
})

describe('Settings health and subscription sections', () => {
  it('shows Apple Health with Never when no sync has completed', async () => {
    mocks.healthName = 'Apple Health'
    mocks.native = true
    render(<SettingsPage />)

    expect(await screen.findByText('Apple Health')).toBeInTheDocument()
    expect(screen.getByText('Never')).toBeInTheDocument()
  })

  it('omits the health section when the platform does not support health data', async () => {
    render(<SettingsPage />)

    await screen.findByText('Test User')
    expect(screen.queryByText('Apple Health')).not.toBeInTheDocument()
    expect(screen.queryByText('Health Connect')).not.toBeInTheDocument()
  })

  it('shows the paid plan and management row for a subscriber', async () => {
    mocks.native = true
    mocks.subscribed = true
    render(<SettingsPage />)

    expect(await screen.findByText('FIQR Plus')).toBeInTheDocument()
    expect(screen.getByText('Manage subscription')).toBeInTheDocument()
  })
})

describe('Settings plan row', () => {
  it('shows Free on web and explains that plans are managed in the phone app', async () => {
    render(<SettingsPage />)

    fireEvent.click(await screen.findByRole('button', { name: /Plan\s*Free/ }))
    expect(screen.getByText('Your plan lives in the app')).toBeInTheDocument()
  })

  it('links the native free plan to the paywall', async () => {
    mocks.native = true
    render(<SettingsPage />)

    expect(await screen.findByRole('link', { name: /Plan\s*Free/ })).toHaveAttribute('href', '/paywall')
  })
})

describe('Settings menus', () => {
  it('shows the saved check-in day and saves a new one from its menu', async () => {
    mocks.updateSettings.mockImplementation((patch: object) => Promise.resolve({ ...patch }))
    render(<SettingsPage />)

    const row = await screen.findByRole('button', { name: /Check-in day\s*Monday/ })
    expect(row).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(row)
    const menu = screen.getByRole('menu', { name: 'Check-in day' })
    expect(within(menu).getByRole('menuitemradio', { name: 'Monday' })).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(within(menu).getByRole('menuitemradio', { name: 'Thursday' }))
    expect(mocks.updateSettings).toHaveBeenCalledWith({ check_in_weekday: 4 })
  })

  it('serializes writes and rolls back only the failed choice', async () => {
    let fail!: () => void
    let finish!: () => void
    mocks.updateSettings
      .mockReturnValueOnce(new Promise((_, reject) => { fail = () => reject(new Error('Offline')) }))
      .mockReturnValueOnce(new Promise((resolve) => { finish = () => resolve({ rest_timer_seconds: 120 }) }))
    render(<SettingsPage />)
    fireEvent.click(await screen.findByRole('button', { name: /Check-in day/ }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Thursday' }))
    fireEvent.click(screen.getByRole('button', { name: /Rest timer/ }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: '2 minutes' }))
    expect(mocks.updateSettings).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: /Check-in day.*Thursday/ })).toBeInTheDocument()
    await act(async () => fail())
    expect(mocks.updateSettings).toHaveBeenNthCalledWith(2, { rest_timer_seconds: 120 })
    expect(screen.getByRole('button', { name: /Check-in day.*Monday/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Rest timer.*2 minutes/ })).toBeInTheDocument()
    await act(async () => finish())
    expect(screen.getByRole('button', { name: /Rest timer.*2 minutes/ })).toBeInTheDocument()
  })

  it('turns push back off and explains denied phone permission', async () => {
    mocks.native = true
    mocks.registerPush.mockResolvedValueOnce(false)
    render(<SettingsPage />)
    const toggle = await screen.findByRole('switch', { name: 'Push notifications' })
    fireEvent.click(toggle)
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('Turn on notifications for FIQR in your phone settings.'))
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    expect(mocks.updateSettings).not.toHaveBeenCalled()
  })

  it('previews each coaching style in its menu', async () => {
    render(<SettingsPage />)
    fireEvent.click(await screen.findByRole('button', { name: /Coaching style/ }))
    expect(screen.getByRole('menuitemradio', { name: /Drill sergeant/ })).toHaveTextContent('Get it in before 8')
  })
})

describe('What Geo knows about you', () => {
  it('renders memories with their captions and text', async () => {
    mocks.getProfileMemories.mockResolvedValue([
      { id: 'm1', content: 'Prefers early workouts', type: 'preference', created_at: '2026-11-02T08:00:00Z' },
      { id: 'm2', content: 'Trains four days a week', type: 'pattern', created_at: '2026-11-03T08:00:00Z' },
    ])

    render(<SettingsPage />)

    expect(await screen.findByText('Prefers early workouts')).toBeInTheDocument()
    expect(screen.getByText('Preference')).toBeInTheDocument()
    expect(screen.getByText('Trains four days a week')).toBeInTheDocument()
    expect(screen.getByText('Routine')).toBeInTheDocument()
  })

  it('removes a memory and archives it', async () => {
    mocks.getProfileMemories.mockResolvedValue([
      { id: 'm1', content: 'Prefers early workouts', type: 'preference', created_at: '2026-11-02T08:00:00Z' },
    ])
    render(<SettingsPage />)

    fireEvent.click(await screen.findByRole('button', { name: 'Remove: Prefers early workouts' }))

    expect(screen.queryByText('Prefers early workouts')).not.toBeInTheDocument()
    expect(mocks.forgetMemory).toHaveBeenCalledWith('m1')
  })
})

describe('Settings version', () => {
  it('shows the app version, not "dev", when the build sets no NEXT_PUBLIC_APP_VERSION', async () => {
    const { version } = await import('../../../../../package.json')
    render(<SettingsPage />)
    await screen.findByText('Test User')
    expect(screen.getByText(version)).toBeInTheDocument()
    expect(screen.queryByText('dev')).toBeNull()
  })

  it('the example env sets the same version as package.json, so a build made from it shows the real one', async () => {
    const { version } = await import('../../../../../package.json')
    const example = readFileSync(join(process.cwd(), '.env.local.example'), 'utf8')
    expect(example).toContain(`NEXT_PUBLIC_APP_VERSION=${version}\n`)
  })
})
