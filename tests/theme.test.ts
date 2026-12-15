import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
const css = readFileSync('src/tokens.css', 'utf8').replace(/['"\s]/g, '')
function luminance(hex: string) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)!
    .map((pair) => parseInt(pair, 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05
}
for (const theme of ['dark', 'light'])
  for (const accent of ['green', 'amber', 'cyan', 'blue']) {
    it(theme + ' ' + accent + ' maps semantic text to AA colors', () => {
      const vars = new Map<string, string>()
      for (const [, selector, body] of css.matchAll(
        /:root((?:\[.*?\])*)\{([^}]+)\}/g
      )) {
        if (
          selector
            .replace('[data-theme=' + theme + ']', '')
            .replace('[data-accent=' + accent + ']', '')
        )
          continue
        for (const [, name, value] of body.matchAll(/--([\w-]+):([^;]+);/g))
          vars.set(name, value)
      }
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
      for (const surface of ['bg', 'surface', 'raised'])
        for (const fg of [
          'text',
          'label',
          'accent-text',
          'warn',
          'danger',
          'info',
        ])
          check(fg, surface)
      check('on-accent', 'accent')
    })
  }
