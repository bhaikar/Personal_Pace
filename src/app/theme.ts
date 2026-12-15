import { useEffect, useState } from 'react'
import { registerPlugin, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { SplashScreen } from '@capacitor/splash-screen'
import { isNative } from '../platform'
import { themes, presets, accents, type Preferences } from '../data/model'
const barColors = registerPlugin<{
  apply: (colors: { background: string; surface: string }) => Promise<void>
}>('PaceBarColors')
function cached<T extends string>(key: string, values: readonly T[]) {
  return (
    values.find((value) => value === localStorage.getItem(key)) ?? values[0]
  )
}
export function useTheme() {
  const [theme, setTheme] = useState(() => cached('pace-theme', themes))
  const [preset, setPreset] = useState(() => cached('pace-preset', presets))
  const [accent, setAccent] = useState(() =>
    cached('pace-accent-override', accents)
  )
  const [font, setFont] = useState(() =>
    cached('pace-font', ['jetbrains', 'system'] as const)
  )
  const [crt, setCrt] = useState(
    () => localStorage.getItem('pace-crt') === 'on'
  )
  useEffect(() => {
    const root = document.documentElement
    root.dataset.font = font
    root.dataset.preset = preset
    localStorage.setItem('pace-preset', preset)
    root.dataset.crt = crt && preset === 'terminal' ? 'on' : 'off'
    root.dataset.accent = accent
    localStorage.setItem('pace-font', font)
    localStorage.setItem('pace-crt', crt ? 'on' : 'off')
    localStorage.setItem('pace-accent-override', accent)
  }, [font, crt, accent, preset])
  useEffect(() => {
    localStorage.setItem('pace-theme', theme)
    const media = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'system' ? media.matches : theme === 'dark'
      const root = document.documentElement
      root.dataset.theme = dark ? 'dark' : 'light'
      const css = getComputedStyle(root)
      const background = css.getPropertyValue('--bg').trim()
      document
        .querySelector('meta[name=theme-color]')
        ?.setAttribute('content', background)
      if (isNative()) {
        void barColors
          .apply({
            background,
            surface: css.getPropertyValue('--surface').trim(),
          })
          .catch(console.warn)

        void SystemBars.setStyle({
          style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
        }).catch(console.warn)
      }
    }
    apply()
    if (isNative())
      requestAnimationFrame(() => void SplashScreen.hide().catch(console.warn))
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme, preset])
  return {
    preset,
    setPreset,
    theme,
    setTheme,
    accent,
    setAccent,
    font,
    setFont,
    crt,
    setCrt,
  }
}
export type Appearance = ReturnType<typeof useTheme>
export function useSharedAppearance(
  settings: Preferences | undefined,
  { setTheme, setAccent, setPreset }: Appearance
) {
  useEffect(() => {
    if (settings?.preset) setPreset(settings.preset)
    if (settings?.theme) setTheme(settings.theme)
    if (settings?.accent) setAccent(settings.accent)
  }, [
    settings?.preset,
    setPreset,
    settings?.theme,
    settings?.accent,
    setTheme,
    setAccent,
  ])
}
