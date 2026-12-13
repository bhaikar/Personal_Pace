import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { isNative } from './platform'

export const hapticKey = 'pace-haptics'
export const hapticsEnabled = () => localStorage.getItem(hapticKey) !== 'off'

export function feedback(completed: boolean, reached: boolean) {
  if (!isNative() || !hapticsEnabled()) return
  const style = completed
    ? ImpactStyle.Heavy
    : reached
      ? ImpactStyle.Medium
      : ImpactStyle.Light
  void Haptics.impact({ style }).catch(() => {})
}
