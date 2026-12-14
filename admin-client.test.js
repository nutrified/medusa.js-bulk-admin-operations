import test from 'node:test'
import assert from 'node:assert/strict'
import { adminClient } from './admin-client.js'

const request = adminClient({apiUrl:'https://example.invalid/',apiKey:'test'})
test('keeps queries and basic authorization, sends JSON on writes', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({id:'1'}))
  assert.deepEqual(await request('GET','/admin/tax-regions?offset=2'), {id:'1'})
  const [url, opts] = mock.mock.calls[0].arguments
  assert.equal(url, 'https://example.invalid/admin/tax-regions?offset=2')
  assert.equal(opts.headers.Authorization, 'Basic test')
  assert.equal(opts.redirect,'error')
  assert.equal(opts.body,undefined)
  await request('POST','/admin/tax-rates',{rate:5})
  assert.equal(mock.mock.calls[1].arguments[1].body,'{"rate":5}')
})
test('keeps the error details consumed by the scripts', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({message:'already exists'},{status:400}))
  await assert.rejects(request('POST','/admin/tax-rates',{}),{response:{status:400,data:{message:'already exists'}}})
})
