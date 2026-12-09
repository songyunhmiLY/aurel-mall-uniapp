import { getSession } from '@/api/auth'
import { ApiError, apiErrorMessage, isAccountBlockedError } from '@/api/http'
import { getToken } from '@/auth/session'
import { acceptSession, noteAuthFailure } from './account-session'

let inflight: Promise<void> | null = null

/** 使用真实登录令牌恢复资料并续期；网络异常时保留当前会话。 */
export function refreshSignedInUser(options?: { quiet?: boolean }): Promise<void> {
  if (!getToken()) return Promise.resolve()
  if (inflight) return inflight
  inflight = getSession()
    .then((session) => {
      acceptSession(session)
    })
    .catch((error: unknown) => {
      const unauthorized =
        error instanceof ApiError && (error.statusCode === 401 || error.statusCode === 403)
      if (unauthorized || isAccountBlockedError(error)) {
        const message = noteAuthFailure(error, '登录已失效')
        if (!options?.quiet) uni.showToast({ title: message, icon: 'none' })
        return
      }
      if (!options?.quiet) {
        uni.showToast({ title: apiErrorMessage(error, '会话刷新失败'), icon: 'none' })
      }
    })
    .finally(() => {
      inflight = null
    })
  return inflight
}
