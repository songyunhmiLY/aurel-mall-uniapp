import { defineStore } from 'pinia'
import { ref } from 'vue'
import { fetchMallOpen } from '@/api/settings'

export const useSettingsStore = defineStore('settings', () => {
  const mallOpen = ref(false)
  let inflight: Promise<void> | null = null

  function load(): Promise<void> {
    if (inflight) return inflight
    inflight = fetchMallOpen()
      .then((enabled) => {
        mallOpen.value = enabled
      })
      .catch(() => undefined)
      .finally(() => {
        inflight = null
      })
    return inflight
  }

  return { mallOpen, load }
})
