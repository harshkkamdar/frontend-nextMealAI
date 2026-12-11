export class ApiException extends Error {
  constructor(
    public statusCode: number,
    public error: string,
    public code?: string,
    public details?: string,
    public body?: Record<string, unknown>
  ) {
    super(details ?? error)
    this.name = 'ApiException'
  }
}
