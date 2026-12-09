import { ApiError, request } from './http'
import { asRecord } from './record'

const INVALID = '响应无效'

export function fetchMallOpen(): Promise<boolean> {
  return request<unknown>({ path: '/settings/mall-open-to-non-members' }).then(readMallOpen)
}

export function readMallOpen(data: unknown): boolean {
  const record = asRecord(data)
  if (!record || typeof record.enabled !== 'boolean') {
    throw new ApiError(INVALID)
  }
  return record.enabled
}
