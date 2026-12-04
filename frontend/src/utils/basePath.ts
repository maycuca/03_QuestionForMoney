const rawBase = import.meta.env.BASE_URL || '/questionsForMoney/'

/**
 * Prefijo de contexto sin barra final (ej. "/questionsForMoney" o "").
 */
export const BASE_PATH = rawBase === '/' ? '' : rawBase.replace(/\/+$/, '')

/**
 * Antepone el contexto base a una ruta interna (ej. "/tv/ABC123" -> "/questionsForMoney/tv/ABC123").
 */
export function withBase(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`
  if (!BASE_PATH) return normalized
  if (normalized === BASE_PATH || normalized.startsWith(`${BASE_PATH}/`)) {
    return normalized
  }
  return `${BASE_PATH}${normalized}`
}

/**
 * Remueve el prefijo de contexto de un pathname del navegador para enrutar internamente.
 */
export function stripBase(pathname: string): string {
  if (!BASE_PATH) return pathname || '/'
  if (pathname === BASE_PATH || pathname === `${BASE_PATH}/`) {
    return '/'
  }
  if (pathname.startsWith(`${BASE_PATH}/`)) {
    return pathname.slice(BASE_PATH.length)
  }
  return pathname || '/'
}
