import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

// Checks that the lint rules (any and the core/ restrictions) actually fire
const eslint = new ESLint({ cwd: process.cwd() })

async function ruleIds(code: string, filePath: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath })
  return (result?.messages ?? []).map((m) => m.ruleId ?? '')
}

describe('lint rules', () => {
  it('rejects explicit any', async () => {
    const ids = await ruleIds('export const x: any = 1\n', 'core/fixture.ts')
    expect(ids).toContain('@typescript-eslint/no-explicit-any')
  })

  it('rejects importing vue from core/', async () => {
    const ids = await ruleIds("import { ref } from 'vue'\nexport const r = ref(1)\n", 'core/fixture.ts')
    expect(ids).toContain('no-restricted-imports')
  })

  it('rejects localStorage in core/', async () => {
    const ids = await ruleIds("export const v = localStorage.getItem('a')\n", 'core/fixture.ts')
    expect(ids).toContain('no-restricted-globals')
  })

  it('allows vue outside core/', async () => {
    const ids = await ruleIds("import { ref } from 'vue'\nexport const r = ref(1)\n", 'app/fixture.ts')
    expect(ids).not.toContain('no-restricted-imports')
  })
})
