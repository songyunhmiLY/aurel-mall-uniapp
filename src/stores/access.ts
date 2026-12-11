import { defineStore } from 'pinia'
import { computed } from 'vue'
import { useSettingsStore } from '@/stores/settings'
import { useUserStore } from '@/stores/user'

export const useAccessStore = defineStore('access', () => {
  const user = useUserStore()
  const settings = useSettingsStore()
  const loggedIn = computed(() => user.token.length > 0)
  const isMember = computed(() => user.member)
  /**
   * 当前用户是否按「商城开放」态处理：后台开关打开，或本人是系统邀请用户
   * （直接邀请人的邀请码为 000000~999999 的 6 位全相同数字）。
   * 统一出口，供原先直接读 settings.mallOpen 的散点页面改用。
   */
  const mallOpenEffective = computed(
    () => settings.mallOpen || user.mallOpenToNonMembers || user.isSysInvite,
  )
  const canBuyMall = computed(() => isMember.value || mallOpenEffective.value)
  const displayMallOpen = computed(() => !loggedIn.value || mallOpenEffective.value)
  const displayCanBuyMall = computed(() => !loggedIn.value || canBuyMall.value)
  const profile = computed(() => ({ name: user.nickname }))

  return {
    loggedIn,
    isMember,
    mallOpenEffective,
    canBuyMall,
    displayMallOpen,
    displayCanBuyMall,
    profile,
  }
})
