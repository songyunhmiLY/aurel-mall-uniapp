import { defineStore } from 'pinia'
import { computed } from 'vue'
import { useSettingsStore } from '@/stores/settings'
import { useUserStore } from '@/stores/user'

export const useAccessStore = defineStore('access', () => {
  const user = useUserStore()
  const settings = useSettingsStore()
  const loggedIn = computed(() => user.token.length > 0)
  const isMember = computed(() => user.member)
  const canBuyMall = computed(
    () => isMember.value || settings.mallOpen || user.mallOpenToNonMembers,
  )
  const profile = computed(() => ({ name: user.nickname }))

  return {
    loggedIn,
    isMember,
    canBuyMall,
    profile,
  }
})
