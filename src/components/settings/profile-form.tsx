'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getPlans } from '@/lib/api/plans.api'
import { getProfile, updateProfile } from '@/lib/api/profile.api'
import { Chip } from '@/components/ui/fiqr/chip'
import { ErrorState } from '@/components/ui/fiqr/error-state'
import { PushedHeader } from '@/components/layout/screen-header'
import { OfflineBand } from '@/components/shared/offline-band'
import { GROUP_CARD, SettingsRow, SettingsSection, SettingsSkeleton } from '@/components/settings/settings-section'
import { toast } from 'sonner'
import { computeAgeFromDob, computeDailyTargets, effectiveTargets } from '@/lib/tdee'
import type { MealPlan } from '@/types/plans.types'
import type { Profile, PrimaryGoal, ActivityLevel, DietaryStyle } from '@/types/profile.types'

const GOAL_OPTIONS: { value: PrimaryGoal; label: string }[] = [
  { value: 'fat_loss', label: 'Fat loss' },
  { value: 'muscle_gain', label: 'Muscle gain' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'body_recomposition', label: 'Recomposition' },
  { value: 'improve_health', label: 'Improve health' },
  { value: 'athletic_performance', label: 'Performance' },
]

const ACTIVITY_OPTIONS: { value: ActivityLevel; label: string }[] = [
  { value: 'sedentary', label: 'Sedentary' },
  { value: 'light', label: 'Light' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'active', label: 'Active' },
  { value: 'very_active', label: 'Very active' },
]

// Backend onboarding uses lightly_active/moderately_active; profile update uses light/moderate/active
function normalizeActivityLevel(level?: ActivityLevel): ActivityLevel | undefined {
  if (level === 'lightly_active') return 'light'
  if (level === 'moderately_active') return 'moderate'
  return level
}

const DIETARY_OPTIONS: { value: DietaryStyle; label: string }[] = [
  { value: 'omnivore', label: 'Omnivore' },
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'pescatarian', label: 'Pescatarian' },
  { value: 'keto', label: 'Keto' },
  { value: 'paleo', label: 'Paleo' },
  { value: 'halal', label: 'Halal' },
  { value: 'kosher', label: 'Kosher' },
]

/** The profile, and the targets Home and Food show: the active nutrition plan's when it has them, else the profile's. */
async function loadProfile(refresh = false) {
  // On first load the profile is a fallback. After a write, a missing plan must not replace the submitted targets.
  const mealPlans = getPlans({ type: 'meal', active_only: true })
  const [profile, plans] = await Promise.all([getProfile(), refresh ? mealPlans : mealPlans.catch(() => [])])
  return { profile, targets: effectiveTargets(plans.find((plan) => plan.type === 'meal') as MealPlan | undefined, profile, null) }
}

const EQUIPMENT_OPTIONS = [
  'Dumbbells',
  'Barbell',
  'Resistance bands',
  'Pull-up bar',
  'Kettlebell',
  'Bench',
  'Cable machine',
  'None',
]

export function ProfileForm({ onBack }: { onBack: () => void }) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Form state
  const [currentWeight, setCurrentWeight] = useState('')
  const [targetWeight, setTargetWeight] = useState('')
  const [height, setHeight] = useState('')
  const [goal, setGoal] = useState<PrimaryGoal | undefined>()
  const [activity, setActivity] = useState<ActivityLevel | undefined>()
  const [diet, setDiet] = useState<DietaryStyle | undefined>()
  const [equipment, setEquipment] = useState<string[]>([])
  // Daily targets as every screen shows them. Sent on save only once one is touched, then all four, so the
  // backend writes the numbers you see to the profile and the active plan (one typed calorie must not pull
  // the plan's untouched macros back to the profile's).
  const [dailyCalories, setDailyCalories] = useState('')
  const [dailyProtein, setDailyProtein] = useState('')
  const [dailyCarbs, setDailyCarbs] = useState('')
  const [dailyFat, setDailyFat] = useState('')
  const [touchedTargets, setTouchedTargets] = useState({
    calories: false,
    protein: false,
    carbs: false,
    fat: false,
  })
  const [resettingTargets, setResettingTargets] = useState(false)

  const showTargets = (t: Awaited<ReturnType<typeof loadProfile>>['targets']) => {
    setDailyCalories(t.calories?.toString() ?? '')
    setDailyProtein(t.protein?.toString() ?? '')
    setDailyCarbs(t.carbs?.toString() ?? '')
    setDailyFat(t.fat?.toString() ?? '')
  }

  const load = useCallback(() => {
    loadProfile()
      .then(({ profile: p, targets }) => {
        setProfile(p)
        setCurrentWeight(p.current_weight_kg?.toString() ?? '')
        setTargetWeight(p.target_weight_kg?.toString() ?? '')
        setHeight(p.height_cm?.toString() ?? '')
        setGoal(p.primary_goal)
        setActivity(normalizeActivityLevel(p.activity_level))
        setDiet(p.dietary_style)
        setEquipment(p.equipment ?? [])
        showTargets(targets)
      })
      .catch(() => setProfile(null))
      .finally(() => setLoading(false))
  }, [])

  useEffect(load, [load])

  const toggleEquipment = (item: string) => {
    if (item === 'None') {
      setEquipment((prev) => (prev.includes('None') ? [] : ['None']))
      return
    }
    setEquipment((prev) => {
      const without = prev.filter((e) => e !== 'None')
      return without.includes(item)
        ? without.filter((e) => e !== item)
        : [...without, item]
    })
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const data: Partial<Profile> = {
        current_weight_kg: currentWeight ? Number(currentWeight) : undefined,
        target_weight_kg: targetWeight ? Number(targetWeight) : undefined,
        height_cm: height ? Number(height) : undefined,
        primary_goal: goal,
        activity_level: activity,
        dietary_style: diet,
        equipment,
      }

      // No target touched: none sent, so the backend keeps them (and the plan's) as they are.
      if (Object.values(touchedTargets).some(Boolean)) {
        const num = (value: string) => (value.trim() === '' ? null : Number(value))
        data.daily_calorie_target = num(dailyCalories)
        data.daily_protein_g = num(dailyProtein)
        data.daily_carbs_g = num(dailyCarbs)
        data.daily_fat_g = num(dailyFat)
      }

      const saved = await updateProfile(data)
      const fresh = await loadProfile(true).catch(() => null)
      setProfile(fresh?.profile ?? saved)
      if (fresh) showTargets(fresh.targets)
      setTouchedTargets({ calories: false, protein: false, carbs: false, fat: false })
      toast.success('Saved')
    } catch {
      toast.error("Couldn't save your profile. Try again.")
    } finally {
      setSaving(false)
    }
  }

  const handleResetTargetsToBaseline = async () => {
    setResettingTargets(true)
    try {
      const saved = await updateProfile({
        daily_calorie_target: null,
        daily_protein_g: null,
        daily_carbs_g: null,
        daily_fat_g: null,
      })
      const fresh = await loadProfile(true).catch(() => null)
      setProfile(fresh?.profile ?? saved)
      showTargets(fresh?.targets ?? effectiveTargets(null, saved, null))
      setTouchedTargets({ calories: false, protein: false, carbs: false, fat: false })
      toast.success(fresh ? 'Back to the suggested targets' : 'Saved')
    } catch {
      toast.error("Couldn't reset your targets. Try again.")
    } finally {
      setResettingTargets(false)
    }
  }

  // Live preview — recompute the projected daily targets as the user changes
  // weight / height / goal / activity, BEFORE they hit Save. The placeholders
  // and the "preview" line below show these so users can see their goal
  // change instantly. The backend stays authoritative on save.
  // Note: must be called BEFORE any conditional return below to satisfy
  // React's Rules of Hooks.
  const previewTargets = useMemo(() => {
    return computeDailyTargets({
      weightKg: currentWeight ? Number(currentWeight) : null,
      heightCm: height ? Number(height) : null,
      ageYears: computeAgeFromDob(profile?.dob ?? null),
      sex: profile?.sex ?? null,
      activityLevel: activity ?? null,
      primaryGoal: goal ?? null,
      targetWeightKg: targetWeight ? Number(targetWeight) : null,
    })
  }, [currentWeight, height, targetWeight, goal, activity, profile?.dob, profile?.sex])

  const header = (
    <>
      <PushedHeader
        title="Profile"
        onBack={onBack}
        backLabel="Back to settings"
        // Always rendered (disabled until the profile loads), so the bar never changes shape mid-transition.
        actions={(
          <button type="button" onClick={handleSave} disabled={saving || !profile} className="h-11 px-2 text-[15px] font-semibold text-ink active:opacity-60 disabled:text-ink-35">
            {saving ? 'Saving…' : 'Save'}
          </button>
        )}
      />
      <div className="-mx-gutter mb-2.5 [&:empty]:hidden"><OfflineBand /></div>
    </>
  )

  if (loading) return <>{header}<SettingsSkeleton groups={[3, 4, 2, 2]} label="Loading your profile" /></>

  if (!profile) {
    return <>{header}<div className={`${GROUP_CARD} p-4`}><ErrorState onRetry={() => { setLoading(true); load() }}>I couldn&apos;t load your profile. Check your connection and try again.</ErrorState></div></>
  }

  // FB-tdee-baseline UX — surface the specific fields the user needs to
  // fill before TDEE can compute, so the form input doesn't look "set" via
  // a placeholder when it's actually empty.
  const missingFields = profile.daily_targets_missing_fields ?? []
  const heightMissing = missingFields.includes('height_cm')
  const weightMissing = missingFields.includes('current_weight_kg')
  const hasOverrides = profile.daily_calorie_target != null
    || profile.daily_protein_g != null
    || profile.daily_carbs_g != null
    || profile.daily_fat_g != null

  const targetFields = [
    { id: 'calories', label: 'Calories', unit: 'kcal', value: dailyCalories, set: setDailyCalories, saved: profile.daily_calorie_target, preview: previewTargets?.calories },
    { id: 'protein', label: 'Protein', unit: 'g', value: dailyProtein, set: setDailyProtein, saved: profile.daily_protein_g, preview: previewTargets?.protein },
    { id: 'carbs', label: 'Carbs', unit: 'g', value: dailyCarbs, set: setDailyCarbs, saved: profile.daily_carbs_g, preview: previewTargets?.carbs },
    { id: 'fat', label: 'Fat', unit: 'g', value: dailyFat, set: setDailyFat, saved: profile.daily_fat_g, preview: previewTargets?.fat },
  ] as const

  return (
    <>
    {header}
    <div className="enter-rows mt-1 flex flex-col gap-[22px] pb-10">
      {missingFields.length > 0 ? (
        <div role="status" className={`${GROUP_CARD} px-4 py-3.5`}>
          <p className="text-body font-semibold text-ink">Add your {missingFields.map((f) => f.replace(/_(kg|cm)$/, '').replace(/_/g, ' ')).join(' and ')}</p>
          <p className="mt-0.5 text-[14px] text-ink-65">Geo needs it to work out your daily targets.</p>
        </div>
      ) : null}

      <SettingsSection title="Body (kg, cm)">
        <NumberRow id="weight" label="Weight" needed={weightMissing} unit="kg" step="0.1" value={currentWeight} onChange={setCurrentWeight} placeholder="75" />
        <NumberRow id="target-weight" label="Goal weight" unit="kg" step="0.1" value={targetWeight} onChange={setTargetWeight} placeholder="70" />
        <NumberRow id="height" label="Height" needed={heightMissing} unit="cm" step="0.1" value={height} onChange={setHeight} placeholder="175" />
      </SettingsSection>

      <div>
        <SettingsSection
          title="Daily targets"
          footer={previewTargets
            ? <>Geo suggests <b className="font-bold text-ink tabular-nums">{previewTargets.calories.toLocaleString('en-AU')} kcal</b> from your body, goal and activity. {previewTargets.protein} g protein, {previewTargets.carbs} g carbs and {previewTargets.fat} g fat add up to {(previewTargets.protein * 4 + previewTargets.carbs * 4 + previewTargets.fat * 9).toLocaleString('en-AU')} kcal. Type a number to set your own.</>
            : 'Add your weight and height and Geo works these out for you.'}
        >
          {targetFields.map((f) => (
            <NumberRow
              key={f.id}
              id={`target-${f.id}`}
              label={f.label}
              unit={f.unit}
              numeric
              value={f.value}
              onChange={(value) => { f.set(value); setTouchedTargets((t) => ({ ...t, [f.id]: true })) }}
              placeholder={f.preview != null ? String(f.preview) : f.saved != null ? String(f.saved) : '—'}
            />
          ))}
        </SettingsSection>
        {hasOverrides ? (
          <button
            type="button"
            onClick={handleResetTargetsToBaseline}
            disabled={resettingTargets}
            className="mt-1 min-h-11 px-4 text-[14px] font-bold text-ink underline decoration-ink-35 underline-offset-4 disabled:text-ink-65"
          >
            {resettingTargets ? 'Resetting…' : 'Use the suggested targets'}
          </button>
        ) : null}
      </div>

      <ChipGroup label="Goal">
        {GOAL_OPTIONS.map((opt) => (
          <Chip key={opt.value} selected={goal === opt.value} onClick={() => setGoal(opt.value)}>{opt.label}</Chip>
        ))}
      </ChipGroup>

      <ChipGroup label="Activity">
        {ACTIVITY_OPTIONS.map((opt) => (
          <Chip key={opt.value} selected={activity === opt.value} onClick={() => setActivity(opt.value)}>{opt.label}</Chip>
        ))}
      </ChipGroup>

      <ChipGroup label="Eating style">
        {DIETARY_OPTIONS.map((opt) => (
          <Chip key={opt.value} selected={diet === opt.value} onClick={() => setDiet(opt.value)}>{opt.label}</Chip>
        ))}
      </ChipGroup>

      <ChipGroup label="Equipment">
        {EQUIPMENT_OPTIONS.map((item) => (
          <Chip key={item} selected={equipment.includes(item)} onClick={() => toggleEquipment(item)}>{item}</Chip>
        ))}
      </ChipGroup>

      <SettingsSection title="Injuries" footer="Tell Geo about a new injury and it updates this list.">
        {profile.injuries && profile.injuries.length > 0
          ? profile.injuries.map((injury) => <SettingsRow key={injury} label={injury} />)
          : <SettingsRow label={<span className="text-ink-65">None recorded</span>} />}
      </SettingsSection>

    </div>
    </>
  )
}

/** A 58 pt settings row with the number typed right-aligned, iOS style, and its unit after it. */
function NumberRow({ id, label, unit, needed, numeric, step, value, onChange, placeholder }: {
  id: string
  label: string
  unit: string
  needed?: boolean
  numeric?: boolean
  step?: string
  value: string
  onChange: (value: string) => void
  placeholder: string
}) {
  return (
    <div className="flex min-h-row items-center gap-2 pl-[18px] pr-4 text-body focus-within:bg-ink-04">
      <label htmlFor={id} className="flex shrink-0 items-center gap-2 py-2.5 font-medium text-ink">
        {label}
        {needed ? <span className="rounded-full bg-ink px-2 py-0.5 text-[12px] font-semibold text-cream">Needed</span> : null}
      </label>
      <input
        id={id}
        type="number"
        inputMode={numeric ? 'numeric' : 'decimal'}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-11 min-w-0 flex-1 bg-transparent text-right text-body font-bold text-ink outline-none tabular-nums placeholder:font-normal placeholder:text-ink-50"
      />
      <span aria-hidden="true" className="w-9 shrink-0 text-body text-ink-65">{unit}</span>
    </div>
  )
}

function ChipGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section role="group" aria-label={label}>
      <h2 className="mb-2.5 text-[11.5px] font-semibold uppercase tracking-[1.8px] text-ink-62">{label}</h2>
      <div className="flex flex-wrap gap-1.5 [&>button]:text-body">{children}</div>
    </section>
  )
}
