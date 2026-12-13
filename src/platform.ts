import { Capacitor } from '@capacitor/core'

export function isNative(
  runtime: Pick<typeof Capacitor, 'isNativePlatform'> = Capacitor,
) {
  return runtime.isNativePlatform()
}
