import { HttpResponse } from 'msw'
import type { AuthUser } from '../features/auth/api'
import type { FieldError, ProblemDetail } from '../services/http'

// Datos ficticios para pruebas; nunca datos reales.

/** Forma exacta de `GET /api/v1/auth/me` (server: security/AuthMeResponse). */
export function buildAuthUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: '01900000-0000-7000-8000-000000000001',
    displayName: 'Persona Demo',
    email: 'persona@example.com',
    emailVerified: true,
    ...overrides,
  }
}

export function buildProblem(
  status: number,
  overrides: Partial<ProblemDetail> = {},
): ProblemDetail {
  return { type: 'about:blank', title: 'Error', status, ...overrides }
}

/** Respuesta 400 como la de shared/error/ApiExceptionHandler del server. */
export function validationProblemResponse(errors: FieldError[]) {
  return HttpResponse.json(
    buildProblem(400, {
      title: 'Bad Request',
      detail: 'La solicitud tiene datos inválidos.',
      errors,
    }),
    { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
  )
}

/** Rechazo del firewall del hosting: HTML propio del borde, sin ProblemDetail. La petición nunca llegó al server. */
export function hostingBlockResponse() {
  return new HttpResponse('<!DOCTYPE html><title>Blocked</title>', {
    status: 403,
    headers: { 'Content-Type': 'text/html; charset=UTF-8' },
  })
}

export function problemResponse(status: number, overrides: Partial<ProblemDetail> = {}) {
  return HttpResponse.json(buildProblem(status, overrides), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
}
