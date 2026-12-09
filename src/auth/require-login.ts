import { useUserStore } from '@/stores/user'
import { openPage, replacePage, routes } from '@/navigation/routes'

const RETURN_KEY = 'aurel_auth_return_url'

/** 记录登录后要回到的页面；登录页本身和注册页不作为回跳目标。 */
export function noteAuthReturn(url: string): void {
  if (!url) return
  const path = url.split('?')[0] ?? url
  if (path === routes.login || path === routes.register) return
  uni.setStorageSync(RETURN_KEY, url)
}

/** 取出并清除回跳地址，登录成功后调用一次。 */
export function takeAuthReturn(): string {
  const value = uni.getStorageSync(RETURN_KEY)
  uni.removeStorageSync(RETURN_KEY)
  return typeof value === 'string' ? value : ''
}

/** 当前页面路径（含 query），用于游客在操作中触发登录后的回跳。 */
export function currentPageUrl(): string {
  const pages = getCurrentPages()
  const current = pages[pages.length - 1] as
    | { route?: string; options?: Record<string, unknown> }
    | undefined
  const route = current?.route
  if (!route) return routes.home
  const query = Object.entries(current?.options ?? {})
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
    .join('&')
  const path = route.startsWith('/') ? route : `/${route}`
  return query ? `${path}?${query}` : path
}

/**
 * 需要认证的时机统一调用：已登录返回 true 继续执行；
 * 未登录则记录来源页、跳登录页，返回 false。避免各页面各写一套。
 */
export function ensureLogin(returnUrl?: string, options?: { replace?: boolean }): boolean {
  if (useUserStore().token) return true
  const path = currentPageUrl().split('?')[0] ?? ''
  if (path === routes.login || path === routes.register) return false
  noteAuthReturn(returnUrl || currentPageUrl())
  if (options?.replace) replacePage(routes.login)
  else openPage(routes.login)
  return false
}
