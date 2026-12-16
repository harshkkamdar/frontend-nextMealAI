'use client'

import { useEffect, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { toast } from 'sonner'
import { deleteFavourite, getFavourites, logFavouriteWithStatus, renameFavourite, type Favourite } from '@/lib/api/favourites.api'
import { haptic } from '@/lib/platform/app'
import { friendlyError } from '@/components/shared/friendly-error'
import { toastLogged } from './diet-warning'
import { LIST, SectionTitle } from './log-ui'

/**
 * The meals saved with the diary's "Save as meal": one tap logs the whole meal onto the day and meal being logged.
 * Hidden until there is one. Meals saved for the current meal come first.
 */
export function SavedMeals({ meal, logDate, onLogged, className }: {
  /** "Breakfast" etc., the meal the screen is set to. */
  meal: string
  logDate?: string
  onLogged: () => void
  className?: string
}) {
  const [favourites, setFavourites] = useState<Favourite[]>([])
  const [logging, setLogging] = useState<string | null>(null)
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)
  const [renaming, setRenaming] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    getFavourites().then((list) => { if (alive) setFavourites(list) }, () => { /* the section stays hidden */ })
    return () => { alive = false }
  }, [])

  const log = async (f: Favourite) => {
    setLogging(f.id)
    try {
      const result = await logFavouriteWithStatus(f.id, { target_date: logDate, target_meal_type: meal.toLowerCase() })
      if (!result.queued && result.data.logged < result.data.total) {
        const { logged, total } = result.data
        toast.error(`Logged ${logged} of ${total} items. ${total - logged} couldn't be logged.`)
      } else {
        void haptic('success')
        if (result.queued) toast.success(`Logged ${f.name}. Saved on your phone, syncs when you're back online`)
        else toastLogged(`Logged ${f.name}, ${result.data.logged} item${result.data.logged === 1 ? '' : 's'}`, [result.data.diet_warning])
      }
      onLogged()
    } catch (error) {
      toast.error(friendlyError(error, "Couldn't log that meal. Try again."))
    } finally {
      setLogging(null)
    }
  }

  const rename = async () => {
    if (!editing || !editing.name.trim() || renaming) return
    const name = editing.name.trim()
    setRenaming(true)
    try {
      await renameFavourite(editing.id, name)
      setFavourites((current) => current.map((f) => f.id === editing.id ? { ...f, name } : f))
      setEditing(null)
    } catch {
      toast.error("Couldn't rename that meal. Try again.")
    } finally {
      setRenaming(false)
    }
  }

  const remove = async (f: Favourite) => {
    try {
      await deleteFavourite(f.id)
      setFavourites((current) => current.filter((x) => x.id !== f.id))
      toast.success(`Removed ${f.name}`)
    } catch {
      toast.error('Failed to remove meal')
    } finally {
      setConfirmRemove(null)
    }
  }

  if (favourites.length === 0) return null
  const key = meal.toLowerCase()
  const shown = [...favourites].sort((a, b) => Number(b.default_meal_type === key) - Number(a.default_meal_type === key))

  return (
    <section className={className} aria-label="Meals">
      <SectionTitle>Meals</SectionTitle>
      <ul className={LIST}>
        {shown.map((f) => editing?.id === f.id ? (
          <li key={f.id} className="border-b border-ink-06 last:border-b-0">
            <form className="flex min-h-row items-center gap-2 px-3" onSubmit={(event) => { event.preventDefault(); void rename() }}>
              <input
                aria-label="Meal name"
                maxLength={60}
                autoFocus
                value={editing.name}
                disabled={renaming}
                onChange={(event) => setEditing({ id: f.id, name: event.target.value })}
                className="h-11 min-w-0 flex-1 rounded-[15px] border border-ink-12 bg-cream px-3 text-[16px] text-ink"
              />
              <button type="submit" disabled={renaming || !editing.name.trim()} className="min-h-11 min-w-11 text-[15px] font-semibold text-ink">Save</button>
              <button type="button" disabled={renaming} onClick={() => setEditing(null)} className="min-h-11 text-[15px] font-semibold text-ink-65">Cancel</button>
            </form>
          </li>
        ) : (
          <li key={f.id} className="flex min-h-row items-center border-b border-ink-06 last:border-b-0">
            <button
              type="button"
              onClick={() => void log(f)}
              disabled={logging !== null}
              aria-label={`Log ${f.name}`}
              className="flex min-h-row min-w-0 flex-1 items-center gap-3 py-2 pl-4 pr-1 text-left transition-colors active:bg-ink-04 disabled:opacity-50"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body-sm font-semibold text-ink">{f.name}</span>
                <span className="block truncate text-caption text-ink-65">
                  {f.items.length} item{f.items.length === 1 ? '' : 's'}
                  {f.items.length > 0 ? ` · ${f.items.map((it) => it.food_name).slice(0, 3).join(', ')}${f.items.length > 3 ? '…' : ''}` : ''}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-caption font-semibold text-ink">
                <Plus aria-hidden="true" className="size-4" />
                {logging === f.id ? 'Logging…' : 'Log'}
              </span>
            </button>
            <button
              type="button"
              disabled={renaming || logging !== null}
              onClick={() => { setConfirmRemove(null); setEditing({ id: f.id, name: f.name }) }}
              className="min-h-11 shrink-0 pl-2 text-[15px] font-semibold text-ink"
            >
              Rename
            </button>
            {confirmRemove === f.id ? (
              <button type="button" onClick={() => void remove(f)} aria-label={`Confirm remove ${f.name}`} className="h-11 shrink-0 rounded-full px-3 text-caption font-semibold text-ink">Remove?</button>
            ) : (
              <button type="button" onClick={() => setConfirmRemove(f.id)} aria-label={`Remove ${f.name}`} className="grid size-11 shrink-0 place-items-center rounded-full text-ink-65">
                <X aria-hidden="true" className="size-4" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
