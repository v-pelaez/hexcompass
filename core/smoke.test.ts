import { describe, expect, it } from 'vitest'

// Minimal test so that the runner has something to run
describe('smoke', () => {
  it('runs vitest on core/', () => {
    expect(1 + 1).toBe(2)
  })
})
