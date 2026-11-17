/** 站内系统消息。分类只有订单与资金两类，与服务端一致。 */
export type MessageCategory = 'order' | 'wallet'

export interface UserMessage {
  id: string
  category: MessageCategory
  title: string
  body: string
  /** 有值时点击消息直接跳这个页面。 */
  linkPage: string | null
  read: boolean
  createdAt: string
}

export interface MessagePage {
  items: UserMessage[]
  total: number
  page: number
  pageSize: number
  unreadCount: number
}

export const MESSAGE_CATEGORY_LABELS: Record<MessageCategory, string> = {
  order: '交易',
  wallet: '资金',
}

export function isMessageCategory(value: string): value is MessageCategory {
  return value === 'order' || value === 'wallet'
}
