<script setup lang="ts">
import { showPrivacyContract } from '@/platform/mp-weixin'
import { closePrivacyDialog } from '@/privacy/consent'

function onAgree() {
  closePrivacyDialog()
}
</script>

<template>
  <view class="pd-overlay" @touchmove.stop.prevent="() => {}">
    <view class="pd-mask" />
    <view class="pd-card">
      <text class="pd-title">同意隐私政策</text>
      <text class="pd-body">
        欢迎使用康链荟！在开始正式使用前，请务必仔细阅读并充分理解
        <text class="pd-link" @click="showPrivacyContract">《用户隐私保护指引》</text>
        ，帮助您了解在我们为您提供产品和服务的过程中，我们会如何收集、使用、保存、共享和保护您的个人信息。您同意本政策仅代表您知悉并同意使用相关功能时我们处理必要信息。点击"同意并继续"，即表示您已阅读并同意上述协议及本提示内容。
      </text>
      <button
        id="privacy-agree-btn"
        class="pd-agree"
        open-type="agreePrivacyAuthorization"
        @agreeprivacyauthorization="onAgree"
      >
        同意并继续
      </button>
      <view class="pd-disagree" @click="closePrivacyDialog">不同意</view>
    </view>
  </view>
</template>

<style scoped>
.pd-overlay {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 2000;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.pd-mask {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.6);
}

.pd-card {
  position: relative;
  width: 78%;
  max-width: 340px;
  padding: 28px 24px 22px;
  background: #ffffff;
  border-radius: 18px;
  display: flex;
  flex-direction: column;
}

.pd-title {
  font-size: 18px;
  font-weight: 600;
  color: #1a1a1a;
  text-align: center;
}

.pd-body {
  display: block;
  margin-top: 18px;
  font-size: 14px;
  line-height: 1.75;
  color: #333333;
  text-align: justify;
}

.pd-link {
  color: #00a6c4;
}

.pd-agree {
  margin-top: 26px;
  height: 46px;
  line-height: 46px;
  border-radius: 24px;
  background: #16b8d4;
  color: #ffffff;
  font-size: 16px;
  text-align: center;
  border: none;
}

.pd-agree::after {
  border: none;
}

.pd-disagree {
  margin-top: 14px;
  text-align: center;
  font-size: 15px;
  color: #9a9a9a;
  padding: 6px 0;
}
</style>
