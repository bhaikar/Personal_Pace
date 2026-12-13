import { useEffect, useState } from 'react'
import { isNative } from '../platform'
import { StatusBar, Style } from '@capacitor/status-bar'
import { SplashScreen } from '@capacitor/splash-screen'

export function useTheme() {
  const [theme, setTheme] = useState(
    () => localStorage.getItem('pace-theme') ?? 'system',
  )
  useEffect(() => {
    localStorage.setItem('pace-theme', theme)
    const preference = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      document.documentElement.dataset.theme =
        theme === 'system' ? (preference.matches ? 'dark' : 'light') : theme
      if (isNative()) {
        const dark = document.documentElement.dataset.theme === 'dark'
        void StatusBar.setStyle({
          style: dark ? Style.Dark : Style.Light,
        }).catch(console.warn)
      }
    }
    apply()
    if (isNative())
      requestAnimationFrame(() => void SplashScreen.hide().catch(console.warn))
    preference.addEventListener('change', apply)
    return () => preference.removeEventListener('change', apply)
  }, [theme])
  return { theme, setTheme }
}
