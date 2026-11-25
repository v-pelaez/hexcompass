import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

type Messages = { [key: string]: string | Messages }

// Aplana el árbol de mensajes a claves con puntos
function flatKeys(messages: Messages, prefix = ''): string[] {
  return Object.entries(messages).flatMap(([key, value]) =>
    typeof value === 'string' ? [`${prefix}${key}`] : flatKeys(value, `${prefix}${key}.`),
  )
}

function load(file: string): Messages {
  return JSON.parse(readFileSync(new URL(`./locales/${file}`, import.meta.url), 'utf8')) as Messages
}

describe('locales', () => {
  it('en.json y es.json tienen las mismas claves', () => {
    expect(flatKeys(load('es.json')).sort()).toEqual(flatKeys(load('en.json')).sort())
  })
})
