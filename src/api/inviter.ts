import { ApiError, request } from './http'
import { asRecord, readString } from './record'

export interface InviterBind {
  inviteCode: string
  inviterId: string
}

/** 显式填写邀请人。登录接口不接收邀请码。 */
export function bindInviter(inviteCode: string) {
  return request<unknown>({
    path: '/me/inviter',
    method: 'POST',
    data: { inviteCode },
    withAuth: true,
  }).then(readInviterBind)
}

/** 服务端生成的小程序码 PNG（base64），scene 已带当前用户邀请码。 */
export function fetchInviteQr(): Promise<string> {
  return request<{ image: string }>({
    path: '/me/invite-qr',
    withAuth: true,
  }).then((data) => {
    const image = data?.image;
    if (typeof image !== 'string' || !image) {
      throw new ApiError('二维码响应无效');
    }
    return image;
  });
}

export function readInviterBind(data: unknown): InviterBind {
  const record = asRecord(data)
  const inviteCode = readString(record?.inviteCode)
  const inviterId = readString(record?.inviterId)
  if (!/^\d{6}$/.test(inviteCode) || !inviterId) {
    throw new ApiError('邀请码响应无效')
  }
  return { inviteCode, inviterId }
}
