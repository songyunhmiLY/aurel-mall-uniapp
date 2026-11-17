import { ApiError, request } from './http'
import { asRecord, readPageCount, readPositiveId, readString } from './record'
import { isMessageCategory, type MessagePage, type UserMessage } from '@/types/message'

const INVALID = '消息响应无效'

/** GET /messages。不传 category 返回全部，按时间倒序。 */
export function fetchMessages(page = 1, pageSize = 20, category?: string) {
  return request<unknown>({
    path: '/messages',
    data: {
      page,
      pageSize,
      ...(category ? { category } : {}),
    },
    withAuth: true,
  }).then(readMessagePage)
}

/** GET /messages/unread。小程序启动时只取未读数，用于红点。 */
export function fetchUnreadCount() {
  return request<unknown>({
    path: '/messages/unread',
    withAuth: true,
  }).then(readUnreadCount)
}

/** POST /messages/read。把上次查看时间推到当前，之后不再算未读。 */
export function markMessagesRead() {
  return request<unknown>({
    path: '/messages/read',
    method: 'POST',
    withAuth: true,
  }).then(readUnreadCount)
}

export function readUnreadCount(data: unknown): number {
  const record = asRecord(data)
  if (!record) throw new ApiError(INVALID)
  return readPageCount(record.unreadCount, INVALID)
}

export function readMessagePage(data: unknown): MessagePage {
  const record = asRecord(data)
  if (!record || !Array.isArray(record.items)) throw new ApiError(INVALID)
  const page = readPageCount(record.page, INVALID)
  const pageSize = readPageCount(record.pageSize, INVALID)
  if (page < 1 || pageSize < 1) throw new ApiError(INVALID)
  return {
    items: record.items.flatMap((item) => {
      const message = readMessage(item)
      return message ? [message] : []
    }),
    total: readPageCount(record.total, INVALID),
    page,
    pageSize,
    unreadCount: readPageCount(record.unreadCount, INVALID),
  }
}

function readMessage(data: unknown): UserMessage | null {
  const record = asRecord(data)
  if (!record) return null
  const category = readString(record.category)
  const title = readString(record.title)
  const body = readString(record.body)
  const createdAt = readString(record.createdAt)
  if (!isMessageCategory(category) || !title || !body || !createdAt) return null
  try {
    return {
      id: readPositiveId(record.id, INVALID),
      category,
      title,
      body,
      linkPage: readString(record.linkPage) || null,
      read: record.read === true,
      createdAt,
    }
  } catch {
    return null
  }
}
