export interface RetryOptions {
  /** The pauses between the attempts: there is one attempt more than the pauses. */
  delaysMs: readonly number[]
  /** When to stop trying, as a Date.now() value. */
  deadline: number
  isTransient: (error: unknown) => boolean
  onRetry?: (error: unknown, delayMs: number) => void | Promise<void>
  sleep?: (delayMs: number) => Promise<void>
  now?: () => number
}

const wait = (delayMs: number) => new Promise<void>((resolve) => setTimeout(resolve, delayMs))

/** Run again what failed for a reason that may not last, and give up with its last error. */
export async function retryTransient<T>(run: () => Promise<T>, options: RetryOptions): Promise<T> {
  const sleep = options.sleep ?? wait
  const now = options.now ?? Date.now
  for (let attempt = 0; ; attempt++) {
    try {
      return await run()
    } catch (error) {
      const delayMs = options.delaysMs[attempt]
      if (
        delayMs === undefined ||
        !options.isTransient(error) ||
        now() + delayMs >= options.deadline
      ) {
        throw error
      }
      await options.onRetry?.(error, delayMs)
      await sleep(delayMs)
    }
  }
}
