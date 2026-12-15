import { dailyFocusTarget } from '../src/data/model'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { settingsRow, settingsSchema } from '../src/data/model'
import { combine } from '../src/data/preferences'
const css = readFileSync('src/tokens.css', 'utf8').replace(/['"\s]/g, '')
function luminance(hex: string) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)!
    .map((pair) => parseInt(pair, 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05
}
for (const preset of ['slate', 'terminal'])
  for (const theme of ['dark', 'light'])
    for (const accent of ['default', 'green', 'amber', 'cyan', 'blue']) {
      it(
        preset + theme + ' ' + accent + ' maps semantic text to AA colors',
        () => {
          const vars = new Map<string, string>()
          for (const [, selector, body] of css.matchAll(
            /:root((?:\[.*?\])*)\{([^}]+)\}/g
          )) {
            if (
              selector
                .replace('[data-preset=' + preset + ']', '')
                .replace('[data-theme=' + theme + ']', '')
                .replace('[data-accent=' + accent + ']', '')
            )
              continue
            for (const [, name, value] of body.matchAll(/--([\w-]+):([^;]+);/g))
              vars.set(name, value)
          }
          const blue = theme === 'dark' ? '#0a84ff' : '#0a6cff'
          const green = theme === 'dark' ? '#3ddc84' : '#0b7a3b'
          const expected = new Map([
            ['default', preset === 'slate' ? blue : green],
            ['blue', blue],
            ['green', green],
            ['amber', '#ffb000'],
            ['cyan', '#4fd1ff'],
          ])
          expect(vars.get('accent')).toBe(expected.get(accent))
          expect(vars.get('card')).toBe(preset === 'slate' ? '18px' : '2px')
          function color(name: string): number {
            const v = vars.get(name)!
            return v.startsWith('var') ? color(v.slice(6, -1)) : luminance(v)
          }
          function check(a: string, b: string) {
            const ratio = color(a) / color(b)
            expect(
              Math.max(ratio, 1 / ratio),
              a + ' on ' + b
            ).toBeGreaterThanOrEqual(4.5)
          }
          for (const surface of ['bg', 'surface', 'inset', 'raised'])
            for (const fg of [
              'text',
              'label',
              'good',
              'accent-text',
              'warn',
              'danger',
              'info',
            ])
              check(fg, surface)
          check('on-accent', 'accent')
          check('white', 'black')
        }
      )
    }
it('merges offline appearance patches independently and retains unrelated settings', () => {
  const row = (day: number, settings: unknown) =>
    settingsRow.parse({
      user_id: '12dca135-021d-4e65-b117-32d02c45de5a',
      updated_at: '2026-12-0' + day + 'T00:00:00Z',
      settings,
    })
  const current = combine(
    combine(undefined, row(1, { hour12: true, theme: 'dark' })),
    row(3, { accent: 'blue', dailyFocusTarget: null })
  )
  const result = combine(
    current,
    row(2, {
      accent: 'amber',
      theme: 'light',
      preset: 'terminal',
      dailyFocusTarget: 60,
    })
  )
  expect(result.settings).toMatchObject({
    hour12: true,
    preset: 'terminal',
    dailyFocusTarget: null,
    theme: 'light',
    accent: 'blue',
  })
  expect(settingsSchema.safeParse({ theme: 'purple' }).success).toBe(false)
  expect(settingsSchema.safeParse({ accent: 'red' }).success).toBe(false)
})

it('defaults focus minutes only for absent values', () => {
  expect(dailyFocusTarget({})).toBe(120)
  for (const value of [null, 0, 90])
    expect(
      dailyFocusTarget(settingsSchema.parse({ dailyFocusTarget: value }))
    ).toBe(value ?? 0)
  expect(settingsSchema.safeParse({ dailyFocusTarget: -1 }).success).toBe(false)
})
