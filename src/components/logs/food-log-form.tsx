'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type SVGProps } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion, useReducedMotion } from 'framer-motion'
import { Camera, Check, ChevronDown, Plus, ScrollText } from 'lucide-react'
import { toast } from 'sonner'
import { PushedHeader } from '@/components/layout/screen-header'
import { OfflineBand } from '@/components/shared/offline-band'
import { SOFT_BUTTON } from '@/components/plans/spatial-parts'
import { createLogs } from '@/lib/api/logs.api'
import { getPersonalFoods, searchFoods } from '@/lib/api/foods.api'
import { buildFoodLogItems } from '@/lib/food-log'
import { formatMacroKcal } from '@/lib/macros'
import { reducedFade, spring } from '@/lib/motion'
import { isNative } from '@/lib/platform'
import { haptic } from '@/lib/platform/app'
import { pickPhoto } from '@/lib/platform/camera'
import { useOnline } from '@/lib/platform/network'
import { cn } from '@/lib/utils'
import type { FoodSearchResult, UserFood } from '@/types/foods.types'
import { FoodFormSheet } from './food-form-sheet'
import { FoodItemSheet, plateItemFor, SOURCE_LABELS } from './food-item-sheet'
import { CARD, Chips, LIST, RiseList, RowsSkeleton, SearchField, SectionTitle } from './log-ui'
import { dietNotes, toastLogged } from './diet-warning'
import { MEALS, mealForTime, parseMeal, type Meal, type PlateItem } from './log-math'
import { PhotoResult } from './photo-result'
import { PlatePill, PlateSheet } from './plate-tray'
import { SavedMeals } from './saved-meals'

const MENU_PROMPT = 'Scan this menu and suggest what fits my remaining macros'
const MEAL_OPTIONS = MEALS.map((value) => ({ value, label: value }))

const asResult = (f: UserFood): FoodSearchResult => ({
  id: f.id, name: f.name, brand: f.brand, serving_size_g: f.serving_size_g, macros_per_serving: f.macros_per_serving,
  source: 'personal', is_favorite: f.is_favorite, use_count: f.use_count,
})

/**
 * Log food (journey-log B2, C2, D2): search or pick a usual food, set its portion in the item sheet, gather a plate
 * in the pill at the bottom and log it in one go; or take a photo and adjust what Geo saw item by item.
 * The diary opens it with ?meal=&date= so the plate lands on the right meal and day; the + sheet's Photo adds ?photo=1.
 */
export function FoodLogForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const online = useOnline()
  const logDate = searchParams.get('date') || undefined
  const photoRequested = searchParams.get('photo') === '1'

  const [meal, setMeal] = useState<Meal>(() => parseMeal(searchParams.get('meal')) ?? mealForTime(new Date()))
  const [mealMenuOpen, setMealMenuOpen] = useState(false)

  const [query, setQuery] = useState('')
  const [results, setResults] = useState<FoodSearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [searchFailed, setSearchFailed] = useState(false)
  const [searchedQuery, setSearchedQuery] = useState('')
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const searchSeq = useRef(0)
  useEffect(() => () => { if (debounceRef.current) clearTimeout(debounceRef.current) }, [])

  const [personalFoods, setPersonalFoods] = useState<UserFood[]>([])
  useEffect(() => {
    let alive = true
    getPersonalFoods().then((foods) => { if (alive) setPersonalFoods(foods) }, () => { /* search still works */ })
    return () => { alive = false }
  }, [])

  // Favourites first, then the most recently used, for "Recent and favourites" before a search.
  const usual = useMemo(() => {
    const favourites = personalFoods.filter((f) => f.is_favorite)
    const recents = personalFoods
      .filter((f) => f.last_used_at && !f.is_favorite)
      .sort((a, b) => new Date(b.last_used_at!).getTime() - new Date(a.last_used_at!).getTime())
    return [...favourites, ...recents].slice(0, 10)
  }, [personalFoods])

  const [picked, setPicked] = useState<FoodSearchResult | null>(null)
  const [createForm, setCreateForm] = useState({ open: false, name: '', seq: 0 })
  const [plate, setPlate] = useState<PlateItem[]>([])
  const [lastAdded, setLastAdded] = useState('')
  const plateKeyOf = (food: FoodSearchResult) => (food.source === 'personal' && food.id ? food.id : food.name)
  const onPlate = new Set(plate.map((item) => item.user_food_id ?? item.name))
  const isAdded = (food: FoodSearchResult) => onPlate.has(plateKeyOf(food))
  const [plateOpen, setPlateOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [failedNote, setFailedNote] = useState<string | null>(null)
  const [loggedCount, setLoggedCount] = useState(0)

  const [photo, setPhoto] = useState<File | null>(null)
  const [photoKey, setPhotoKey] = useState(0)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleSearch = useCallback((q: string) => {
    setQuery(q)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (q.trim().length < 2) { setResults([]); setSearchFailed(false); return }
    debounceRef.current = setTimeout(async () => {
      const seq = ++searchSeq.current
      setSearching(true)
      setSearchFailed(false)
      try {
        const foods = await searchFoods(q.trim())
        if (seq === searchSeq.current) setResults(foods)
      } catch {
        if (seq === searchSeq.current) {
          setResults([])
          setSearchFailed(true)
        }
      } finally {
        if (seq === searchSeq.current) {
          setSearchedQuery(q.trim())
          setSearching(false)
        }
      }
    }, 300)
  }, [])

  const takePhoto = (file: File) => { setPhoto(file); setPhotoKey((n) => n + 1) }
  const openCamera = async () => {
    if (isNative()) {
      const file = await pickPhoto({ source: 'prompt' })
      if (file) takePhoto(file)
      return
    }
    fileInputRef.current?.click()
  }
  // The + sheet's Photo opens this page with photo=1: straight to the camera on native. Web needs a user tap.
  useEffect(() => {
    if (!photoRequested || !isNative()) return
    const timer = setTimeout(() => { void openCamera() }, 0)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per arrival
  }, [photoRequested])

  const toGeo = (prompt: string) => router.push(`/chat/session?id=${crypto.randomUUID()}&prefill=${encodeURIComponent(prompt)}`)

  const addToPlate = (item: PlateItem) => {
    setPlate((current) => [...current, item])
    setFailedNote(null)
  }
  const quickAdd = (food: FoodSearchResult) => {
    void haptic('selection')
    addToPlate(plateItemFor(food, 1, food.serving_size_g || 100))
    setLastAdded(food.name)
  }

  const savePlate = async (items: PlateItem[]) => {
    if (items.length === 0 || saving) return
    setSaving(true)
    try {
      const drafts = items.map((i) => ({ food_name: i.name, quantity_g: i.grams, est_macros: i.macros, meal_type: meal.toLowerCase(), user_food_id: i.user_food_id, servings: i.servings, serving_size_g: i.serving_size_g }))
      const { created, queued, failures } = await createLogs(buildFoodLogItems(drafts, null, logDate))
      const done = items.length - failures.length
      if (failures.length === 0) {
        void haptic('success')
        const message = `Logged ${items.length === 1 ? items[0].name : `${items.length} items`} to ${meal}`
        toastLogged(
          queued > 0 ? `${message}. Saved on your phone, syncs when you're back online` : message,
          created.map((log) => log.diet_warning),
        )
        router.back()
        return
      }
      // Partial: only what failed stays on the plate, and the plate sheet says so.
      const failed = failures.map((f) => items[f.index])
      setPlate(failed)
      setLoggedCount((n) => n + done)
      setFailedNote(done > 0
        ? `${failed.length === 1 ? failed[0].name : `${failed.length} items`} didn't save. The other ${done} did. ${dietNotes(created.map((log) => log.diet_warning))}`.trim()
        : 'Nothing saved. Check your connection and try again.')
      setPlateOpen(true)
    } catch {
      toast.error("Couldn't log that. Check your connection and try again.")
    } finally {
      setSaving(false)
    }
  }

  const trimmed = query.trim()
  const showResults = trimmed.length >= 2
  const noMatch = showResults && !searching && !searchFailed && results.length === 0 && searchedQuery === trimmed

  const createButton = (
    <button type="button" onClick={() => setCreateForm((current) => ({ open: true, name: trimmed, seq: current.seq + 1 }))} className={`${SOFT_BUTTON} mt-3`}>
      {`Create "${trimmed}"`}
    </button>
  )

  const header = (
    <PushedHeader
      title=""
      onBack={() => (photo ? setPhoto(null) : router.back())}
      actions={(
        <>
          <h1 className="pointer-events-none absolute inset-x-0 text-center text-[17px] font-semibold text-ink">{photo ? 'Your photo' : 'Log food'}</h1>
          <button
            type="button"
            onClick={() => { void haptic('selection'); setMealMenuOpen((open) => !open) }}
            aria-expanded={mealMenuOpen}
            aria-label={`Meal: ${meal}`}
            className="tile flex h-11 shrink-0 items-center gap-1 rounded-full pl-4 pr-3 text-body-sm font-semibold text-ink transition-transform active:scale-[.96]"
          >
            {meal}
            <ChevronDown aria-hidden="true" className={cn('size-4 transition-transform duration-200', mealMenuOpen && 'rotate-180')} />
          </button>
        </>
      )}
    />
  )

  const mealMenu = mealMenuOpen ? (
    <Chips
      className="scrollbar-hide -mx-gutter mb-2 overflow-x-auto px-gutter py-1"
      label="Meal"
      options={MEAL_OPTIONS}
      value={meal}
      onChange={(next) => { if (next) setMeal(next); setMealMenuOpen(false) }}
    />
  ) : null

  const fileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept="image/*"
      onChange={(event) => { const file = event.target.files?.[0]; if (file) takePhoto(file); event.target.value = '' }}
      className="hidden"
    />
  )

  if (photo) {
    return (
      <div className="mx-auto w-full max-w-md px-gutter">
        {header}
        {/* A photo needs the network to be read, so this band keeps the default copy; the photo card says what to do. */}
        <div className="-mx-gutter [&:not(:empty)]:mb-2"><OfflineBand /></div>
        {mealMenu}
        {fileInput}
        <PhotoResult
          key={photoKey}
          file={photo}
          meal={meal}
          localDate={logDate}
          onRetake={() => void openCamera()}
          onSearch={() => setPhoto(null)}
          onGeo={() => toGeo('Help me log what is on my plate')}
          onLogged={() => router.back()}
        />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-md px-gutter pb-[calc(96px+var(--safe-bottom))]">
      <p role="status" className="sr-only">{lastAdded ? `Added ${lastAdded} to your plate` : ''}</p>
      {header}
      <div className="-mx-gutter [&:not(:empty)]:mb-2"><OfflineBand queuesSaves /></div>
      {mealMenu}

      {/* Pinned under the bar so a focused field never scrolls beneath it: iOS draws the caret above fixed layers.
          No band of its own: the bar above fills with glass once the page scrolls. */}
      <div className="sticky top-[calc(60px+var(--safe-top))] z-[30] -mx-gutter px-gutter pb-2 pt-1">
        <SearchField
          label="Search foods"
          value={query}
          onChange={handleSearch}
          placeholder="Search foods or brands"
          // Arriving from Search in the + sheet, the keyboard is already up (no extra tap).
          autoFocus={!photoRequested}
          testId="food-search-input"
        />
      </div>
      <div className="mt-1 grid grid-cols-2 gap-2.5">
        <MethodChip icon={Camera} label="Photo" onClick={() => void openCamera()} testId="photo-estimate-button" />
        <MethodChip icon={ScrollText} label="Menu" onClick={() => toGeo(MENU_PROMPT)} />
      </div>
      {fileInput}

      <div className="mt-4">
        {!online ? (
          <>
            <p role="status" className="px-1 text-body-sm leading-[1.4] text-ink">Search needs a connection. Your saved foods work offline, and logs send when you are back.</p>
            <FoodList title="Your foods" foods={personalFoods.map(asResult)} onPick={setPicked} onAdd={quickAdd} isAdded={isAdded} personal className="mt-5" />
          </>
        ) : !showResults ? (
          <>
            <SectionTitle action={<Link href="/foods" className="-my-3 flex min-h-11 items-center text-[15px] font-semibold text-ink">Your foods</Link>}>
              Recent and favourites
            </SectionTitle>
            <FoodList foods={usual.map(asResult)} onPick={setPicked} onAdd={quickAdd} isAdded={isAdded} personal />
          </>
        ) : searching ? (
          <RowsSkeleton rows={5} label="Searching" />
        ) : searchFailed ? (
          <>
            <div role="status" className={cn(CARD, 'p-4')}>
              <p className="text-body-sm leading-[1.4] text-ink">I can&apos;t reach search right now. Your own foods still work.</p>
              <button type="button" onClick={() => handleSearch(query)} className="-ml-1 mt-1 min-h-11 px-1 text-body-sm font-semibold text-ink underline decoration-ink-35 underline-offset-4">Try again</button>
            </div>
            <FoodList title="Your foods" foods={personalFoods.map(asResult)} onPick={setPicked} onAdd={quickAdd} isAdded={isAdded} personal className="mt-5" />
          </>
        ) : noMatch ? (
          <>
            <p role="status" className="px-1 text-body-sm leading-[1.4] text-ink">Nothing matches &ldquo;{trimmed}&rdquo;. Try a shorter name, or snap a photo.</p>
            {createButton}
            <FoodList title="Recent" foods={usual.slice(0, 4).map(asResult)} onPick={setPicked} onAdd={quickAdd} isAdded={isAdded} personal className="mt-5" />
          </>
        ) : (
          <>
            <FoodList foods={results} onPick={setPicked} onAdd={quickAdd} isAdded={isAdded} label="Search results" />
            {/* Loose matches ("Lamb testes" for "veg pulao") must not hide making the food you meant. */}
            {createButton}
          </>
        )}
        {/* Saved meals sit beside your foods (not search results); mounted through going offline, where a tap queues. */}
        {!online || !showResults ? (
          <SavedMeals className="mt-5" meal={meal} logDate={logDate} onLogged={() => { if (plate.length === 0) router.back() }} />
        ) : null}
      </div>

      <FoodFormSheet
        key={createForm.seq}
        open={createForm.open}
        food={null}
        initialName={createForm.name}
        onClose={() => setCreateForm((current) => ({ ...current, open: false }))}
        onSaved={(food) => {
          setPersonalFoods((current) => [food, ...current.filter((item) => item.id !== food.id)])
          setCreateForm((current) => ({ ...current, open: false }))
          setPicked(asResult(food))
        }}
      />
      <FoodItemSheet
        food={picked}
        onClose={() => setPicked(null)}
        onAdd={(item) => { addToPlate(item); setPicked(null) }}
        onLogNow={(item) => { const next = [...plate, item]; setPlate(next); setPicked(null); void savePlate(next) }}
      />
      {/* The pill steps aside while a sheet is up, so the screen keeps one orange action. */}
      <PlatePill items={picked || plateOpen ? [] : plate} saving={saving} onOpen={() => setPlateOpen(true)} onLog={() => void savePlate(plate)} />
      <PlateSheet
        open={plateOpen}
        items={plate}
        meal={meal}
        saving={saving}
        failedNote={failedNote}
        loggedCount={loggedCount}
        onMeal={setMeal}
        onRemove={(key) => setPlate((current) => { const next = current.filter((i) => i.key !== key); if (!next.length) setPlateOpen(false); return next })}
        onClose={() => setPlateOpen(false)}
        onLog={() => void savePlate(plate)}
        onDone={() => router.back()}
      />
    </div>
  )
}

function FoodList({ title, foods, onPick, onAdd, isAdded, personal, label, className }: {
  title?: string
  foods: FoodSearchResult[]
  onPick: (food: FoodSearchResult) => void
  onAdd: (food: FoodSearchResult) => void
  isAdded: (food: FoodSearchResult) => boolean
  personal?: boolean
  label?: string
  className?: string
}) {
  if (foods.length === 0) return null
  return (
    <motion.section
      className={className}
      aria-label={label}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.18, ease: 'easeOut' } }}
    >
      {title ? <SectionTitle>{title}</SectionTitle> : null}
      <RiseList className={LIST}>
        {foods.map((food, index) => (
          <FoodRow key={food.id ?? `db-${food.usda_fdc_id ?? index}`} food={food} onPick={onPick} onAdd={onAdd} added={isAdded(food)} personal={personal} />
        ))}
      </RiseList>
    </motion.section>
  )
}

/** Tap the row for the item sheet; + puts one serving straight on the plate (D2). */
function FoodRow({ food, onPick, onAdd, personal, added }: { food: FoodSearchResult; onPick: (food: FoodSearchResult) => void; onAdd: (food: FoodSearchResult) => void; personal?: boolean; added?: boolean }) {
  const reduce = useReducedMotion()
  const tag = SOURCE_LABELS[String(food.source)]
  return (
    <div className="flex min-h-row items-center">
      <button
        type="button"
        onClick={() => { void haptic('selection'); onPick(food) }}
        data-testid={personal ? 'personal-food-row' : undefined}
        className="flex min-h-row min-w-0 flex-1 items-center gap-3 py-2 pl-4 pr-1 text-left transition-colors active:bg-ink-04"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body-sm font-semibold text-ink">{food.name}</span>
          <span className="block truncate text-caption text-ink-65 tabular-nums">
            {food.serving_size_g || 100} g · {formatMacroKcal(food.macros_per_serving.calories)} kcal{food.brand ? ` · ${food.brand}` : ''}
          </span>
        </span>
        {tag ? <span className={`shrink-0 text-label ${tag === 'Yours' ? 'text-ink' : 'text-ink-65'}`}>{tag}</span> : null}
      </button>
      <button type="button" onClick={() => onAdd(food)} aria-label={added ? `Added ${food.name}. Add another serving` : `Add ${food.name} to your plate`} className="grid size-11 shrink-0 place-items-center rounded-full text-ink transition-transform active:scale-[.9]">
        {added ? (
          <motion.span key="added" initial={reduce ? { opacity: 0 } : { scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={reduce ? reducedFade : spring.glide} className="grid size-8 place-items-center rounded-full bg-accent text-cream">
            <Check aria-hidden="true" strokeWidth={3} className="size-4" />
          </motion.span>
        ) : <Plus aria-hidden="true" strokeWidth={1.75} className="size-5" />}
      </button>
    </div>
  )
}

function MethodChip({ icon: Icon, label, onClick, testId }: { icon: ComponentType<SVGProps<SVGSVGElement>>; label: string; onClick: () => void; testId?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      className={SOFT_BUTTON}
    >
      <Icon aria-hidden="true" className="size-[18px] translate-y-[0.5px]" strokeWidth={1.75} />
      {label}
    </button>
  )
}
