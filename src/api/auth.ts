import { ApiError, request } from './http'
import { asRecord, readString } from './record'

export interface AuthUser {
  id: string
  nickname: string
  avatarUrl: string
  phone: string
  /** 登录 data.user.inviteCode。未入座时为 null，入座后是 6 位数字，不会是根账户的 000000。 */
  inviteCode: string | null
  status: string
  /** 来自登录 data.user.member。 */
  member: boolean
}

export interface AuthSession {
  token: string
  user: AuthUser
  /** 后台「商城开放」开关：true 时普通会员也能购买会员商城产品。 */
  mallOpenToNonMembers: boolean
}

export const PREVIEW_SUBJECT_MEMBER = 'preview-member'
export const PREVIEW_SUBJECT_NONMEMBER = 'preview-nonmember'

/** 与 aurel-mall-api PreviewLoginDto.subject 相同。 */
export const PREVIEW_SUBJECT_PATTERN = /^[A-Za-z0-9._-]{1,64}$/

/**
 * H5 预览身份。快捷按钮只用上面两个常量。
 * 登录框可以是任意符合 PREVIEW_SUBJECT_PATTERN 的 subject，例如 wx.LuckyPanda000。
 */
export type PreviewSubject = string

/** 小程序 wx.login 的 code。手机号不参与这次登录。 */
export function postMiniLogin(body: { code: string }) {
  return request<unknown>({
    path: '/auth/mini/login',
    method: 'POST',
    data: body,
  }).then(readAuthSession)
}

/** 小程序一键登录的两阶段结果：ok 直接拿到会话；need_register 去注册页填邀请码。 */
export type MiniLoginOutcome =
  | { status: 'ok'; session: AuthSession }
  | {
      status: 'need_register'
      registerTicket: string
      /** 阶段一已授权的手机号（打码展示）。 */
      phoneMasked: string
      /** 阶段一快速填入的昵称。 */
      nickname: string | null
    }

/**
 * 一键登录（两阶段的第一阶段）：wx.login code + 手机号快速验证 code + 可选昵称。
 * 已注册用户直接返回会话；全新用户返回注册凭证，邀请码在第二阶段提交。
 */
export function postMiniLoginWithPhone(body: {
  code: string
  phoneCode: string
  nickname?: string
}) {
  return request<unknown>({
    path: '/auth/mini/login-phone',
    method: 'POST',
    data: body,
  }).then(readMiniLoginOutcome)
}

/** 注册（两阶段的第二阶段）：注册凭证 + 邀请码，完成建号与邀请绑定。 */
export function postMiniRegister(body: { registerTicket: string; inviteCode: string }) {
  return request<unknown>({
    path: '/auth/mini/register',
    method: 'POST',
    data: body,
  }).then(readAuthSession)
}

function readMiniLoginOutcome(data: unknown): MiniLoginOutcome {
  const record = asRecord(data)
  if (record?.status === 'need_register') {
    const ticket = readString(record.registerTicket)
    if (!ticket) throw new ApiError('注册凭证无效，请重新登录')
    return {
      status: 'need_register',
      registerTicket: ticket,
      phoneMasked: readString(record.phoneMasked),
      nickname: typeof record.nickname === 'string' && record.nickname ? record.nickname : null,
    }
  }
  return { status: 'ok', session: readAuthSession(data) }
}

/** H5 短信登录两阶段结果：ok 直接拿到会话；need_register 就地填邀请码完成注册。 */
export type SmsLoginOutcome =
  | { status: 'ok'; session: AuthSession }
  | {
      status: 'need_register'
      registerTicket: string
      /** 阶段一已验证的手机号（打码展示）。 */
      phoneMasked: string
    }

/** 发送短信验证码。只返回倒计时秒数，不返回验证码本身。 */
export function postSmsCode(body: { phone: string }) {
  return request<{ expiresInSeconds: number }>({
    path: '/auth/sms/code',
    method: 'POST',
    data: body,
  })
}

/**
 * H5 短信登录（第一阶段）：手机号 + 验证码 + 昵称。
 * 已注册用户直接返回会话；未注册用户返回注册凭证，在同一页面填邀请码完成注册，
 * 验证码不用重新获取。
 */
export function postSmsLogin(body: { phone: string; code: string; nickname: string }) {
  return request<unknown>({
    path: '/auth/sms/login',
    method: 'POST',
    data: body,
  }).then(readSmsLoginOutcome)
}

/** H5 短信注册（第二阶段）：注册凭证 + 邀请码，完成建号与邀请绑定。 */
export function postSmsRegister(body: { registerTicket: string; inviteCode: string }) {
  return request<unknown>({
    path: '/auth/sms/register',
    method: 'POST',
    data: body,
  }).then(readAuthSession)
}

function readSmsLoginOutcome(data: unknown): SmsLoginOutcome {
  const record = asRecord(data)
  if (record?.status === 'need_register') {
    const ticket = readString(record.registerTicket)
    if (!ticket) throw new ApiError('注册凭证无效，请重新登录')
    return {
      status: 'need_register',
      registerTicket: ticket,
      phoneMasked: readString(record.phoneMasked),
    }
  }
  return { status: 'ok', session: readAuthSession(data) }
}

/**
 * 已有会话后提交手机号快速验证的 code。
 * body 与小程序登录一样只有 code，号码不是登录键。
 */
export function postMiniPhone(body: { code: string }) {
  return request<unknown>({
    path: '/auth/mini/phone',
    method: 'POST',
    data: body,
    withAuth: true,
  })
}

/** 更新昵称（配合 input type=nickname 微信昵称快速填入）。 */
export function postProfile(body: { nickname: string }) {
  return request<{ nickname: string }>({
    path: '/me/profile',
    method: 'POST',
    data: body,
    withAuth: true,
  })
}

/**
 * H5 预览会话。body 只有 subject，不接收密码。
 * subject 是 1–64 位字母、数字、点、下划线或中划线。
 */
export function postPreviewLogin(body: { subject: string }) {
  return request<unknown>({
    path: '/auth/preview/login',
    method: 'POST',
    data: { subject: body.subject },
  }).then(readAuthSession)
}

/**
 * H5 账号密码登录。账号密码由后台「创建用户」写入凭据。
 * 账号是 1-64 位字母、数字、点、下划线或中划线。
 */
export function postPasswordLogin(body: { account: string; password: string }) {
  return request<unknown>({
    path: '/auth/password/login',
    method: 'POST',
    data: { account: body.account, password: body.password },
  }).then(readAuthSession)
}

export function readAuthSession(data: unknown): AuthSession {
  const record = asRecord(data)
  const token = readString(record?.token)
  const userRecord = asRecord(record?.user)
  if (!token || !userRecord || typeof userRecord.member !== 'boolean') {
    throw new ApiError('登录响应无效，未返回 token 或会员标识')
  }
  const status = readString(userRecord.status)
  if (status === 'disabled') throw new ApiError('账号已停用', 401)
  return {
    token,
    user: {
      id: readString(userRecord.id),
      nickname: readString(userRecord.nickname),
      avatarUrl: readString(userRecord.avatarUrl),
      phone: readString(userRecord.phone),
      inviteCode: readInviteCode(userRecord.inviteCode),
      status,
      member: userRecord.member,
    },
    mallOpenToNonMembers: record?.mallOpenToNonMembers === true,
  }
}

function readInviteCode(value: unknown): string | null {
  if (value === null || value === undefined) return null
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text.length ? text : null
}
