import { ApiException } from '@/types/api.types'

export function friendlyError(error: unknown, fallback: string): string {
  return error instanceof ApiException && !error.message.includes('_') && error.message.includes(' ')
    ? error.message
    : fallback
}
