export type ClientPlatform = 'h5' | 'mp-weixin' | 'app'

export function detectClientPlatform(): ClientPlatform {
  // #ifdef H5
  return 'h5'
  // #endif
  // #ifdef MP-WEIXIN
  return 'mp-weixin'
  // #endif
  // #ifdef APP-PLUS
  return 'app'
  // #endif
  return 'h5'
}

export const clientPlatform = detectClientPlatform()
