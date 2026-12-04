export function parseReqQuery<T>(request: Request): Promise<T | null> {
  return request.json().catch(() => null)
}
