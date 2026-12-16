import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

const pushMock = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, back: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/plans',
}))

const toastError = vi.fn()
const toastSuccess = vi.fn()
vi.mock('sonner', () => ({
  toast: { error: (msg: string) => toastError(msg), success: (msg: string) => toastSuccess(msg) },
}))

const createPlanMock = vi.fn()
const updatePlanMock = vi.fn()
const activatePlanMock = vi.fn()
vi.mock('@/lib/api/plans.api', () => ({
  createPlan: (...args: unknown[]) => createPlanMock(...args),
  updatePlan: (...args: unknown[]) => updatePlanMock(...args),
  activatePlan: (...args: unknown[]) => activatePlanMock(...args),
}))

const searchFoodsMock = vi.fn()
vi.mock('@/lib/api/foods.api', () => ({
  searchFoods: (...args: unknown[]) => searchFoodsMock(...args),
}))

import { MealPlanBuilder, validate } from '@/components/plans/meal-plan-builder'
import type { MealPlan } from '@/types/plans.types'

beforeEach(() => {
  pushMock.mockReset()
  toastError.mockReset()
  toastSuccess.mockReset()
  createPlanMock.mockReset()
  updatePlanMock.mockReset()
  activatePlanMock.mockReset()
  searchFoodsMock.mockReset()
})

const fullTargets = { calories: 2000, protein: 150, carbs: 200, fat: 60 }

/** Steps: name, targets, days. Names the plan (if given) and continues to the days step. */
async function toDays(name?: string) {
  if (name !== undefined) fireEvent.change(screen.getByPlaceholderText('e.g. Cut phase'), { target: { value: name } })
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
  await screen.findByText('What are your daily targets?')
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
  await screen.findByText('What does a day of eating look like?')
}

describe('MealPlanBuilder validation', () => {
  it('requires a name and targets', () => {
    const errors = validate({
      name: '',
      targets: {},
      days: [{ _key: '1', date: '2025-01-01', meals: [{ _key: 'm1', type: 'Breakfast', name: 'Oats' }] }],
    })
    expect(errors).toContain('Plan name is required')
    expect(errors).toContain('Calorie target is required')
  })

  it('requires at least one meal per day', () => {
    const errors = validate({
      name: 'Cut',
      targets: fullTargets,
      days: [{ _key: '1', date: '2025-01-01', meals: [] }],
    })
    expect(errors.some((e) => /at least one meal/.test(e))).toBe(true)
  })

  it('requires each meal to have a name', () => {
    const errors = validate({
      name: 'Cut',
      targets: fullTargets,
      days: [{ _key: '1', date: '2025-01-01', meals: [{ _key: 'm1', type: 'Breakfast', name: '' }] }],
    })
    expect(errors.some((e) => /needs a name/.test(e))).toBe(true)
  })

  it('passes with a full valid plan', () => {
    const errors = validate({
      name: 'Cut',
      targets: fullTargets,
      days: [{ _key: '1', date: '2025-01-01', meals: [{ _key: 'm1', type: 'Breakfast', name: 'Oats' }] }],
    })
    expect(errors).toEqual([])
  })
})

describe('MealPlanBuilder component', () => {
  it('rejects a blank meal name and saves a corrected typed name', async () => {
    searchFoodsMock.mockResolvedValue([])
    createPlanMock.mockResolvedValue({ id: 'new-plan' })
    render(<MealPlanBuilder mode="create" />)
    await toDays('Spring')
    fireEvent.click(screen.getByText('Add meal'))
    fireEvent.change(await screen.findByPlaceholderText('Search foods'), { target: { value: 'Otas' } })
    fireEvent.click(await screen.findByText(/Add “Otas”/))
    const field = await screen.findByLabelText('Meal 1 name')
    expect(field).toHaveValue('Otas')
    const save = await screen.findByRole('button', { name: 'Save plan', hidden: true })
    fireEvent.change(field, { target: { value: '   ' } })
    fireEvent.click(save)
    expect(toastError).toHaveBeenCalledWith('Give every item a name.')
    expect(createPlanMock).not.toHaveBeenCalled()
    fireEvent.change(field, { target: { value: 'Oats' } })
    fireEvent.click(save)
    await waitFor(() => expect(createPlanMock).toHaveBeenCalledTimes(1))
    expect(createPlanMock.mock.calls[0][0].content.days[0].meals[0].name).toBe('Oats')
  })

  it('renders default day + meal and lets you add/remove days', async () => {
    render(<MealPlanBuilder mode="create" />)
    await toDays('Cut')
    expect(screen.getByLabelText('Day 1 date')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Add day'))
    expect(screen.getByLabelText('Day 2 date')).toBeInTheDocument()
    fireEvent.click(screen.getByLabelText('Remove day 2'))
    expect(screen.queryByLabelText('Day 2 date')).not.toBeInTheDocument()
  })

  it('keeps Continue disabled until the plan has a name, and says what blocks the days step', async () => {
    render(<MealPlanBuilder mode="create" />)
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
    await toDays('Cut')
    expect(screen.getByRole('status')).toHaveTextContent('Day 1 needs at least one meal')
    expect((await screen.findByRole('button', { name: 'Save plan' }))).toBeDisabled()
  })

  it('submits create payload with foods selection', async () => {
    searchFoodsMock.mockResolvedValue([
      {
        id: 'food-1',
        name: 'Oats',
        brand: 'Quaker',
        serving_size_g: 40,
        macros_per_serving: { calories: 150, protein: 5, carbs: 27, fat: 3 },
        source: 'personal',
        is_favorite: false,
        use_count: 0,
      },
    ])
    createPlanMock.mockResolvedValue({ id: 'plan-9' })
    activatePlanMock.mockResolvedValue(undefined)

    render(<MealPlanBuilder mode="create" />)
    await toDays('Cut')

    fireEvent.click(screen.getByText('Add meal'))
    fireEvent.change(await screen.findByPlaceholderText('Search foods'), { target: { value: 'oat' } })
    await waitFor(() => screen.getByText('Oats'))
    fireEvent.click(screen.getByText('Oats'))
    expect(await screen.findByLabelText('Oats calories')).toHaveValue(150)

    // The sheet's modal layer may still hide the page while it closes in jsdom.
    const submit = (await screen.findByRole('button', { name: 'Save plan', hidden: true }))
    await waitFor(() => expect(submit).not.toBeDisabled())
    fireEvent.click(submit)

    await waitFor(() => expect(createPlanMock).toHaveBeenCalled())
    const payload = createPlanMock.mock.calls[0][0]
    expect(payload.type).toBe('meal')
    expect(payload.content.daily_targets.calories).toBe(2000)
    expect(payload.content.days[0].meals[0].name).toBe('Oats')
    expect(payload.content.days[0].meals[0].calories).toBe(150)

    await waitFor(() => expect(activatePlanMock).toHaveBeenCalledWith('plan-9'))
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/plans/view?id=plan-9'))
    expect(toastSuccess).toHaveBeenCalledWith('Nutrition plan created')
  })

  it('reports failed activation and opens the created nutrition plan', async () => {
    searchFoodsMock.mockResolvedValue([
      {
        id: 'f',
        name: 'Rice',
        serving_size_g: 100,
        macros_per_serving: { calories: 130 },
        source: 'personal',
        is_favorite: false,
        use_count: 0,
      },
    ])
    createPlanMock.mockResolvedValue({ id: 'plan-9' })
    activatePlanMock.mockRejectedValue(new Error('Activation failed'))

    render(<MealPlanBuilder mode="create" />)
    await toDays('Cut')
    fireEvent.click(screen.getByText('Add meal'))
    fireEvent.change(await screen.findByPlaceholderText('Search foods'), { target: { value: 'ri' } })
    await waitFor(() => screen.getByText('Rice'))
    fireEvent.click(screen.getByText('Rice'))
    fireEvent.click((await screen.findByRole('button', { name: 'Save plan', hidden: true })))
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/plans/view?id=plan-9'))
    expect(activatePlanMock).toHaveBeenCalledWith('plan-9')
    expect(toastError).toHaveBeenCalledWith("Plan created, but it couldn't be made active. Open it and tap Make this my plan.")
    expect(toastSuccess).not.toHaveBeenCalled()
  })

  it('says in the dock when the save fails, and offers Try again', async () => {
    searchFoodsMock.mockResolvedValue([
      {
        id: 'f',
        name: 'Rice',
        serving_size_g: 100,
        macros_per_serving: { calories: 130 },
        source: 'personal',
        is_favorite: false,
        use_count: 0,
      },
    ])
    createPlanMock.mockRejectedValue(new Error('nope'))

    render(<MealPlanBuilder mode="create" />)
    await toDays('Cut')
    fireEvent.click(screen.getByText('Add meal'))
    fireEvent.change(await screen.findByPlaceholderText('Search foods'), { target: { value: 'ri' } })
    await waitFor(() => screen.getByText('Rice'))
    fireEvent.click(screen.getByText('Rice'))
    fireEvent.click((await screen.findByRole('button', { name: 'Save plan', hidden: true })))
    await waitFor(() => expect(screen.getByRole('status', { hidden: true })).toHaveTextContent("That didn't save. Check your connection and try again."))
    expect(screen.getByRole('button', { name: 'Try again', hidden: true })).toBeEnabled()
  })

  it('edit mode pre-fills and calls updatePlan', async () => {
    const initialPlan: MealPlan = {
      id: 'plan-77',
      user_id: 'u1',
      type: 'meal',
      status: 'active',
      content: {
        daily_targets: { calories: 1800, protein: 140, carbs: 180, fat: 50 },
        days: [{ date: '2025-03-01', meals: [{ type: 'Breakfast', name: 'Eggs' }] }],
      },
      created_at: 'n',
      updated_at: 'n',
    }
    // Mirrors plans.controller.ts updatePlan: a draft updates in place; any other plan is superseded by a new row
    // (new id, version + 1, previous_version_id) and that row comes back.
    updatePlanMock.mockImplementation((id: string, input: { content?: object }) => Promise.resolve(initialPlan.status === 'draft'
      ? { ...initialPlan, content: { ...initialPlan.content, ...input.content } }
      : { ...initialPlan, id: `${id}-v2`, status: 'active', version: 2, previous_version_id: id, content: { ...initialPlan.content, ...input.content } }))

    render(<MealPlanBuilder mode="edit" initialPlan={initialPlan} />)
    await toDays('Recut')
    expect(screen.getByDisplayValue('Eggs')).toBeInTheDocument()

    fireEvent.click((await screen.findByRole('button', { name: 'Save changes' })))
    await waitFor(() => expect(updatePlanMock).toHaveBeenCalled())
    expect(updatePlanMock.mock.calls[0][0]).toBe('plan-77')
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/plans/view?id=plan-77-v2'))
  })

  // The backend merges content shallowly ({ ...old, ...new }) and JSON drops undefined, so a cleared field must be sent.
  it('clearing the notes sends them empty, so the backend drops the old ones', async () => {
    const initialPlan: MealPlan = {
      id: 'plan-77', user_id: 'u1', type: 'meal', status: 'active',
      content: {
        notes: 'No dairy',
        daily_targets: { calories: 1800, protein: 140, carbs: 180, fat: 50 },
        days: [{ date: '2025-03-01', meals: [{ type: 'Breakfast', name: 'Eggs' }] }],
      },
      created_at: 'n', updated_at: 'n',
    }
    updatePlanMock.mockImplementation((id: string, input: { content?: object }) => Promise.resolve({ ...initialPlan, id: `${id}-v2`, content: { ...initialPlan.content, ...JSON.parse(JSON.stringify(input.content)) } }))

    render(<MealPlanBuilder mode="edit" initialPlan={initialPlan} />)
    fireEvent.change(screen.getByLabelText('Notes'), { target: { value: '' } })
    await toDays('Recut')
    fireEvent.click(await screen.findByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(updatePlanMock).toHaveBeenCalled())
    const sent = JSON.parse(JSON.stringify(updatePlanMock.mock.calls[0][1]))
    expect(sent.content.notes).toBe('')
    expect((await updatePlanMock.mock.results[0].value).content.notes).toBe('')
  })
})
