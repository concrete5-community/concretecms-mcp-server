import assert from 'node:assert/strict'
import { test } from 'node:test'
import { retryTransient, type RetryOptions } from './retry.js'

function failingTimes(failures: number, error: unknown = new Error('down')) {
  let calls = 0
  const run = async () => {
    calls++
    if (calls <= failures) {
      throw error
    }
    return 'done'
  }
  return { run, calls: () => calls }
}

function options(overrides: Partial<RetryOptions> = {}): RetryOptions & { slept: number[] } {
  const slept: number[] = []
  return {
    delaysMs: [10, 20],
    deadline: 1_000,
    isTransient: () => true,
    sleep: async (delayMs) => {
      slept.push(delayMs)
    },
    now: () => 0,
    slept,
    ...overrides,
  }
}

test('what works at once is run once', async () => {
  const { run, calls } = failingTimes(0)
  const retry = options()

  assert.equal(await retryTransient(run, retry), 'done')
  assert.equal(calls(), 1)
  assert.deepEqual(retry.slept, [])
})

test('a transient failure is tried again after a pause', async () => {
  const { run, calls } = failingTimes(2)
  const retry = options()

  assert.equal(await retryTransient(run, retry), 'done')
  assert.equal(calls(), 3)
  assert.deepEqual(retry.slept, [10, 20])
})

test('the last error is given back when the attempts are over', async () => {
  const { run, calls } = failingTimes(5)

  await assert.rejects(retryTransient(run, options()), /down/)
  assert.equal(calls(), 3)
})

test('a failure that will not go away is not tried again', async () => {
  const { run, calls } = failingTimes(5)

  await assert.rejects(retryTransient(run, options({ isTransient: () => false })), /down/)
  assert.equal(calls(), 1)
})

test('no attempt starts after the deadline', async () => {
  const { run, calls } = failingTimes(5)

  await assert.rejects(retryTransient(run, options({ deadline: 15 })), /down/)
  assert.equal(calls(), 2)
})

test('the caller is told about every new attempt', async () => {
  const { run } = failingTimes(1, new Error('first'))
  const seen: string[] = []

  await retryTransient(
    run,
    options({
      onRetry: (error, delayMs) => {
        seen.push(`${(error as Error).message} ${delayMs}`)
      },
    })
  )
  assert.deepEqual(seen, ['first 10'])
})
