import { useEffect, useState } from 'react'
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
    }
    apply()
    preference.addEventListener('change', apply)
    return () => preference.removeEventListener('change', apply)
  }, [theme])
  return { theme, setTheme }
}
