import * as client from 'openid-client'
import { describeTokenError, tokenErrorStatus } from '../auth/tokenRefreshError.js'
import { responseExcerpt } from '../utils/responseExcerpt.js'

/** Concrete CMS answered the request of the specification with an error. */
export class SpecResponseError extends Error {
  readonly response: Response

  constructor(response: Response) {
    super(`the specification request returned HTTP ${response.status}`)
    this.name = 'SpecResponseError'
    this.response = response
  }
}

function failureStatus(error: unknown): number | null {
  return error instanceof SpecResponseError ? error.response.status : tokenErrorStatus(error)
}

// An OAuth error has no answer to read: openid-client already took its details from it
function failureResponse(error: unknown): Response | null {
  if (error instanceof SpecResponseError) {
    return error.response
  }

  return error instanceof client.ClientError && error.cause instanceof Response ? error.cause : null
}

/**
 * Whether asking again may work: there was no answer, or the site says the problem is its own.
 * The other answers (a scope that is not allowed, a site without the endpoint) do not change.
 */
export function isTransientSpecFailure(error: unknown): boolean {
  const status = failureStatus(error)

  return status === null || status === 408 || status === 429 || status >= 500
}

/** Why the specification could not be read, with the start of what the site answered, for the log. */
export async function describeSpecFailure(error: unknown): Promise<string> {
  const description = error instanceof SpecResponseError ? error.message : describeTokenError(error)
  const response = failureResponse(error)
  const answer = response ? await responseExcerpt(response) : ''

  return answer ? `${description}: ${answer}` : description
}
