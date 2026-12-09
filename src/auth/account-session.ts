import type { AuthSession } from '@/api/auth'
import { apiErrorMessage, isAccountBlockedError } from '@/api/http'
import { useUserStore } from '@/stores/user'

/** 会员标识只采用登录响应里的 user.member。 */
export function acceptSession(session: AuthSession): void {
  useUserStore().applySession(session)
}

export function clearAuthSession(): void {
  useUserStore().clearSession()
}

/** 登录失败或账号停用时清掉令牌，保留接口文案。 */
export function noteAuthFailure(error: unknown, fallback: string): string {
  const message = apiErrorMessage(error, fallback)
  useUserStore().setAuthError(message)
  clearAuthSession()
  return message
}

export function sessionErrorMessage(error: unknown, fallback: string): string {
  if (isAccountBlockedError(error)) return noteAuthFailure(error, fallback)
  return apiErrorMessage(error, fallback)
}
