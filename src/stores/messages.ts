import { defineStore } from 'pinia'
import { ref } from 'vue'
import { fetchUnreadCount } from '@/api/messages'
import { getToken } from '@/auth/session'

/**
 * 只保存未读数，供「我的」入口和首页铃铛显示纯红点。
 * 进消息列表并成功加载后调 clear，红点立即消失。
 */
export const useMessageStore = defineStore('messages', () => {
  const unread = ref(0)

  async function refresh() {
    if (!getToken()) {
      unread.value = 0
      return
    }
    try {
      unread.value = await fetchUnreadCount()
    } catch {
      // 红点读不到时保持上一次的状态，不阻塞页面。
    }
  }

  function set(count: number) {
    unread.value = Math.max(0, count)
  }

  function clear() {
    unread.value = 0
  }

  return { unread, refresh, set, clear }
})
