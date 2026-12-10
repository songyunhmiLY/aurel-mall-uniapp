import { ref } from 'vue'
import { queryPrivacySetting } from '@/platform/mp-weixin'

export const privacyVisible = ref(false)

let checked = false

export async function checkPrivacyConsent(): Promise<void> {
  if (checked) return
  checked = true
  const setting = await queryPrivacySetting()
  if (setting.needAuthorization) privacyVisible.value = true
}

export function closePrivacyDialog(): void {
  privacyVisible.value = false
}
