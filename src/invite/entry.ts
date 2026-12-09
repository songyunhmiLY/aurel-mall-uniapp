import { isInviteCode } from './code'

/** 注册页路径。邀请码只放在页面查询里，不进入登录 body。 */
export function inviteRegisterPath(code: string): string {
  return `/pages/auth/register?inviteCode=${code}`
}

/** H5 登录页链接，带邀请码参数：打开即被浏览器记住，登录/注册时自动填入。 */
export function inviteShareLink(code: string): string {
  if (!isInviteCode(code)) return ''
  if (typeof location !== 'undefined' && location.origin) {
    return `${location.origin}${location.pathname}?inviteCode=${code}#/pages/auth/login`
  }
  return ''
}

/** 会员复制邀请码时的文案：邀请语 + 换行 + 带参登录链接。 */
export function inviteShareText(code: string): string {
  if (!isInviteCode(code)) return ''
  const link = inviteShareLink(code)
  return link
    ? `我在康链荟，邀请你也来逛逛～\n${link}`
    : `我在康链荟，邀请你也来逛逛～\n邀请码 ${code}`
}

/**
 * 二维码内容。
 * H5 是带 ?inviteCode= 的访问地址，扫码打开注册页。
 * 小程序是页面路径和查询；正式小程序码以后再打包，这里不新增后端接口。
 */
export function inviteQrText(code: string): string {
  if (!isInviteCode(code)) return ''
  const query = `inviteCode=${code}`
  const page = `/pages/auth/register?${query}`
  if (typeof location !== 'undefined' && location.origin) {
    return `${location.origin}${location.pathname}?${query}#${page}`
  }
  return `pages/auth/register?${query}`
}
