import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

// Comprueba que las reglas de lint (any y restricciones de core/) realmente se disparan
const eslint = new ESLint({ cwd: process.cwd() })

async function ruleIds(code: string, filePath: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath })
  return (result?.messages ?? []).map((m) => m.ruleId ?? '')
}

describe('reglas de lint', () => {
  it('rechaza any explícito', async () => {
    const ids = await ruleIds('export const x: any = 1\n', 'core/fixture.ts')
    expect(ids).toContain('@typescript-eslint/no-explicit-any')
  })

  it('rechaza importar vue desde core/', async () => {
    const ids = await ruleIds("import { ref } from 'vue'\nexport const r = ref(1)\n", 'core/fixture.ts')
    expect(ids).toContain('no-restricted-imports')
  })

  it('rechaza localStorage en core/', async () => {
    const ids = await ruleIds("export const v = localStorage.getItem('a')\n", 'core/fixture.ts')
    expect(ids).toContain('no-restricted-globals')
  })

  it('permite vue fuera de core/', async () => {
    const ids = await ruleIds("import { ref } from 'vue'\nexport const r = ref(1)\n", 'app/fixture.ts')
    expect(ids).not.toContain('no-restricted-imports')
  })
})
