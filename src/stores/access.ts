import { defineStore } from 'pinia'
import { computed } from 'vue'
import { useUserStore } from '@/stores/user'

/** 正式会话的访问能力，只读取登录接口返回的真实会员状态。 */
export const useAccessStore = defineStore('access', () => {
  const user = useUserStore()
  const loggedIn = computed(() => user.token.length > 0)
  const isMember = computed(() => user.member)
  const canBuyMall = computed(() => isMember.value || user.mallOpenToNonMembers)
  const profile = computed(() => ({ name: user.nickname }))

  return {
    loggedIn,
    isMember,
    canBuyMall,
    profile,
  }
})
