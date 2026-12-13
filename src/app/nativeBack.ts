import { App } from '@capacitor/app'
import { useEffect } from 'react'
import { isNative } from '../platform'

export function useNativeBack(onBack: () => void) {
  useEffect(() => {
    if (!isNative()) return
    const listener = App.addListener('backButton', () => {
      const dialog = Array.from(document.querySelectorAll('dialog[open]')).at(
        -1,
      )
      if (dialog)
        dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
      else {
        const back =
          document.querySelector<HTMLButtonElement>('[data-native-back]')
        if (back) back.click()
        else onBack()
      }
    })
    return () => {
      void listener.then((handle) => handle.remove())
    }
  }, [onBack])
}

export const exitRoot = () => void App.exitApp()
