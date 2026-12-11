<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'
import { fetchAgreement } from '@/api/home'
import { ApiError } from '@/api/http'
import { sessionErrorMessage } from '@/auth/account-session'
import AppFrame from '@/components/chrome/AppFrame.vue'
import { fitRichImages } from '@/demo/rich-html'
import { clientPlatform } from '@/platform/kind'
import type { AgreementDocument, AgreementKind } from '@/types/home'

const props = defineProps<{ kind: AgreementKind; title: string }>()

const doc = ref<AgreementDocument | null>(null)
const loaded = ref(false)
const errorText = ref('')
const richBody = computed(() => fitRichImages(doc.value?.body ?? ''))

onShow(() => {
  void load()
})

async function load(): Promise<void> {
  try {
    doc.value = await fetchAgreement(props.kind, clientPlatform)
    errorText.value = ''
  } catch (error) {
    doc.value = null
    errorText.value =
      error instanceof ApiError && error.statusCode === 404
        ? '协议内容暂未配置'
        : sessionErrorMessage(error, '协议内容加载失败')
  } finally {
    loaded.value = true
  }
}
</script>

<template>
  <AppFrame :title="props.title">
    <view v-if="!loaded && !doc" class="empty">
      <view class="empty__title">正在加载协议</view>
    </view>
    <view v-else-if="errorText" class="empty">
      <view class="empty__title">{{ errorText === '协议内容暂未配置' ? errorText : '暂时无法加载' }}</view>
      <view v-if="errorText !== '协议内容暂未配置'" class="empty__text">{{ errorText }}</view>
    </view>
    <view v-else-if="doc" class="pad">
      <view class="article-title">{{ doc.title }}</view>
      <view class="article-body"><rich-text :nodes="richBody" /></view>
    </view>
  </AppFrame>
</template>
