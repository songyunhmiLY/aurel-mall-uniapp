import { request } from '@/api/http'

export interface FeedbackReceipt {
  id: string
  status: 'unread'
  createdAt: string
}

export function submitFeedback(content: string, contact: string): Promise<FeedbackReceipt> {
  return request<FeedbackReceipt>({
    path: '/feedback',
    method: 'POST',
    data: { content, contact },
    withAuth: true,
  }).then((data) => ({
    ...data,
    id: String(data.id),
  }))
}
