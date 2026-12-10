import { fetchInviteQr } from '@/api/inviter'
import { isInviteCode } from './code'

interface MiniFileSystem {
  writeFileSync(filePath: string, data: string, encoding: 'base64'): void
}

interface MiniUni {
  env: { USER_DATA_PATH: string }
  getFileSystemManager(): MiniFileSystem
}

const filePathCache = new Map<string, string>()

/** 把服务端生成的小程序码落到本地文件，image/canvas 只认本地路径。 */
export async function loadInviteQrFile(code: string): Promise<string> {
  if (!isInviteCode(code)) return ''
  const cached = filePathCache.get(code)
  if (cached) return cached
  const base64 = await fetchInviteQr()
  const miniUni = uni as unknown as MiniUni
  const filePath = `${miniUni.env.USER_DATA_PATH}/invite-qr-${code}.png`
  miniUni.getFileSystemManager().writeFileSync(filePath, base64, 'base64')
  filePathCache.set(code, filePath)
  return filePath
}
