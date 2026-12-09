import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as client from 'openid-client'
import { SpecResponseError, describeSpecFailure, isTransientSpecFailure } from './specFailure.js'

function oauthError(status: number, error: string): client.ResponseBodyError {
  return new client.ResponseBodyError('server responded with an error in the response body', {
    cause: { error },
    response: new Response(JSON.stringify({ error }), { status }),
  })
}

function unexpectedStatus(status: number): client.ClientError {
  return new client.ClientError('unexpected HTTP response status code', {
    cause: new Response('', { status }),
  })
}

function specAnswer(status: number, body = ''): SpecResponseError {
  return new SpecResponseError(new Response(body, { status }))
}

test('a site that does not answer is asked again', () => {
  assert.equal(isTransientSpecFailure(new TypeError('fetch failed')), true)
  assert.equal(isTransientSpecFailure(new DOMException('timed out', 'TimeoutError')), true)
})

test('a site that fails on its own is asked again', () => {
  assert.equal(isTransientSpecFailure(unexpectedStatus(500)), true)
  assert.equal(isTransientSpecFailure(oauthError(500, 'server_error')), true)
  assert.equal(isTransientSpecFailure(specAnswer(503)), true)
  assert.equal(isTransientSpecFailure(specAnswer(429)), true)
})

test('an answer that will not change is not asked again', () => {
  // The scope is not allowed, or the Client Secret is wrong
  assert.equal(isTransientSpecFailure(oauthError(400, 'invalid_scope')), false)
  assert.equal(isTransientSpecFailure(oauthError(401, 'invalid_client')), false)
  // A Concrete CMS without the endpoint
  assert.equal(isTransientSpecFailure(specAnswer(404)), false)
  assert.equal(isTransientSpecFailure(unexpectedStatus(403)), false)
})

test('the log tells which request failed, and with which status', async () => {
  assert.equal(
    await describeSpecFailure(specAnswer(503)),
    'the specification request returned HTTP 503'
  )
  assert.equal(
    await describeSpecFailure(unexpectedStatus(500)),
    'unexpected HTTP response status code (HTTP 500)'
  )
  assert.equal(
    await describeSpecFailure(oauthError(400, 'invalid_scope')),
    'invalid_scope (HTTP 400)'
  )
  assert.equal(await describeSpecFailure(new TypeError('fetch failed')), 'fetch failed')
})

test('the log tells what the site answered', async () => {
  assert.equal(
    await describeSpecFailure(specAnswer(500, '{"error":{"message":"Deadlock found"}}')),
    'the specification request returned HTTP 500: {"error":{"message":"Deadlock found"}}'
  )
  assert.equal(
    await describeSpecFailure(
      new client.ClientError('unexpected HTTP response status code', {
        cause: new Response('<h1>An unexpected error occurred.</h1>', {
          status: 500,
          headers: { 'Content-Type': 'text/html' },
        }),
      })
    ),
    'unexpected HTTP response status code (HTTP 500): An unexpected error occurred.'
  )
})
