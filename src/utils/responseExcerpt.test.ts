import assert from 'node:assert/strict'
import { test } from 'node:test'
import { responseExcerpt } from './responseExcerpt.js'

test('a JSON answer is kept as it is, on one line', async () => {
  const response = new Response('{\n  "error": {"message": "Deadlock found"}\n}', {
    headers: { 'Content-Type': 'application/json' },
  })

  assert.equal(await responseExcerpt(response), '{ "error": {"message": "Deadlock found"} }')
})

test('only the text of an HTML page is kept', async () => {
  const response = new Response(
    '<html><head><style>h1 { color: red }</style><script>alert(1)</script></head>' +
      '<body><h1>An unexpected error occurred.</h1>\n<p>Deadlock found</p></body></html>',
    { headers: { 'Content-Type': 'text/html; charset=UTF-8' } }
  )

  assert.equal(await responseExcerpt(response), 'An unexpected error occurred. Deadlock found')
})

test('a long answer is cut', async () => {
  assert.equal((await responseExcerpt(new Response('x'.repeat(5000)))).length, 500)
})

test('an answer that was already read gives nothing', async () => {
  const response = new Response('already read')
  await response.text()

  assert.equal(await responseExcerpt(response), '')
})
