import { describe, expect, it } from 'vitest'

// Prueba mínima para que el runner tenga algo que ejecutar
describe('smoke', () => {
  it('ejecuta vitest sobre core/', () => {
    expect(1 + 1).toBe(2)
  })
})
