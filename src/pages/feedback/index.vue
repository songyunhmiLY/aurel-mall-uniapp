<script setup lang="ts">
import { ref } from 'vue'
import { submitFeedback } from '@/api/feedback'
import { apiErrorMessage } from '@/api/http'
import AppFrame from '@/components/chrome/AppFrame.vue'

const text = ref('')
const contact = ref('')
const pending = ref(false)

async function submit() {
  if (pending.value) return
  if (!text.value.trim()) {
    uni.showToast({ title: '请填写反馈内容', icon: 'none' })
    return
  }
  pending.value = true
  try {
    await submitFeedback(text.value.trim(), contact.value.trim())
    text.value = ''
    contact.value = ''
    uni.showToast({ title: '提交成功', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: apiErrorMessage(error, '提交失败，请稍后重试'), icon: 'none' })
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <AppFrame title="我要反馈">
    <view class="pad">
      <view class="field">
        <text class="field__label">反馈内容</text>
        <textarea
          v-model="text"
          class="field__input"
          style="height: 140px; padding-top: 12px"
          placeholder="请描述你的问题或建议，并留下您的联系方式"
          :maxlength="2000"
        />
      </view>
      <view class="field mt-16">
        <text class="field__label">联系方式（选填）</text>
        <input v-model="contact" class="field__input" placeholder="手机号、微信号或其他联系方式" :maxlength="128" />
      </view>
      <text class="hint">无需登录即可提交，提交后由工作人员查看并处理。</text>
      <view
        class="btn btn-primary btn-block mt-16 hit"
        :class="pending ? 'is-disabled' : ''"
        @click="submit"
      >{{ pending ? '提交中…' : '提交' }}</view>
    </view>
  </AppFrame>
</template>
