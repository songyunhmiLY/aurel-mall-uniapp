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
  mallOpenToNonMembers: boolean
  /** 是否已设置 H5 登录密码；false 时登录后强制设置。 */
  passwordSet: boolean
}

/** 小程序 wx.login 的 code。手机号不参与这次登录。 */
export function postMiniLogin(body: { code: string }) {
  return request<unknown>({
    path: '/auth/mini/login',
    method: 'POST',
    data: body,
  }).then(readAuthSession)
}

/**
 * 小程序一键登录结果：
 * - ok：openid 已注册，直接登录；
 * - need_register：全新微信 + 全新手机号，填邀请码注册；
 * - need_verify：全新微信 + 已注册手机号，短信验证码证明本人后认领到该账号。
 */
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
  | {
      status: 'need_verify'
      /** 认领凭证：凭它发验证码并提交认领。 */
      claimTicket: string
      phoneMasked: string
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

/** 认领第一阶段：按认领凭证向该手机号发送短信验证码。 */
export function postMiniClaimCode(body: { claimTicket: string }) {
  return request<{ expiresInSeconds: number }>({
    path: '/auth/mini/claim-code',
    method: 'POST',
    data: body,
  })
}

/** 认领第二阶段：认领凭证 + 短信验证码，验证本人后登录既有账号。 */
export function postMiniClaim(body: { claimTicket: string; code: string }) {
  return request<unknown>({
    path: '/auth/mini/claim',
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
  if (record?.status === 'need_verify') {
    const ticket = readString(record.claimTicket)
    if (!ticket) throw new ApiError('认领凭证无效，请重新登录')
    return {
      status: 'need_verify',
      claimTicket: ticket,
      phoneMasked: readString(record.phoneMasked),
      nickname: typeof record.nickname === 'string' && record.nickname ? record.nickname : null,
    }
  }
  return { status: 'ok', session: readAuthSession(data) }
}

/** H5 短信登录两阶段结果：ok 直接拿到会话；need_profile 就地补全昵称/邀请码/密码。 */
export type SmsLoginOutcome =
  | { status: 'ok'; session: AuthSession }
  | {
      status: 'need_profile'
      registerTicket: string
      /** 阶段一已验证的手机号（打码展示）。 */
      phoneMasked: string
      /** true = 老用户补全资料；false = 全新用户注册。 */
      existing: boolean
      /** 已设置的昵称；未设置为 null。 */
      nickname: string | null
      /** 已绑定的邀请人邀请码；未绑定为 null。 */
      inviteCode: string | null
      /** 是否已设置登录密码。 */
      passwordSet: boolean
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
 * H5 短信登录（第一阶段）：手机号 + 验证码。
 * 已注册且资料齐全直接返回会话；新用户或缺项老用户返回凭证，
 * 在同一页面补全昵称、邀请码和两次密码，验证码不用重新获取。
 */
export function postSmsLogin(body: { phone: string; code: string }) {
  return request<unknown>({
    path: '/auth/sms/login',
    method: 'POST',
    data: body,
  }).then(readSmsLoginOutcome)
}

/** H5 第二阶段：凭证 + 昵称 + 邀请码 + 两次登录密码，完成建号或补全资料。 */
export function postSmsRegister(body: {
  registerTicket: string
  inviteCode: string
  nickname: string
  password: string
  passwordConfirm: string
}) {
  return request<unknown>({
    path: '/auth/sms/register',
    method: 'POST',
    data: body,
  }).then(readAuthSession)
}

/** H5 手机号 + 登录密码登录。 */
export function postPasswordLogin(body: { account: string; password: string }) {
  return request<unknown>({
    path: '/auth/password/login',
    method: 'POST',
    data: body,
  }).then(readAuthSession)
}

/** 读取 H5 登录密码是否已设置。 */
export function getLoginPasswordStatus() {
  return request<{ set: boolean }>({
    path: '/me/password',
    method: 'GET',
    withAuth: true,
  })
}

/** 短信验证后设置或重设 H5 登录密码，返回刷新后的会话。 */
export function postSetLoginPassword(body: { code: string; password: string }) {
  return request<unknown>({
    path: '/me/password',
    method: 'POST',
    data: body,
    withAuth: true,
  }).then(readAuthSession)
}

function readSmsLoginOutcome(data: unknown): SmsLoginOutcome {
  const record = asRecord(data)
  if (record?.status === 'need_profile') {
    const ticket = readString(record.registerTicket)
    if (!ticket) throw new ApiError('注册凭证无效，请重新登录')
    return {
      status: 'need_profile',
      registerTicket: ticket,
      phoneMasked: readString(record.phoneMasked),
      existing: record.existing === true,
      nickname: readString(record.nickname) || null,
      inviteCode: readString(record.inviteCode) || null,
      passwordSet: record.passwordSet === true,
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

/** 使用当前令牌恢复资料并续期会话。 */
export function getSession() {
  return request<unknown>({
    path: '/auth/session',
    method: 'GET',
    withAuth: true,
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
    passwordSet: record?.passwordSet === true,
  }
}

function readInviteCode(value: unknown): string | null {
  if (value === null || value === undefined) return null
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text.length ? text : null
}
