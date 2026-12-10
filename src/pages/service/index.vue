<script setup lang="ts">
import { onMounted, ref } from 'vue'
import AppFrame from '@/components/chrome/AppFrame.vue'
import { fetchHomeFaqs } from '@/api/home'
import type { HomeFaq } from '@/types/home'
import { openPage, routes } from '@/navigation/routes'

const faqs = ref<HomeFaq[]>([])

onMounted(() => {
  void load()
})

async function load(): Promise<void> {
  try {
    faqs.value = await fetchHomeFaqs()
  } catch {
    faqs.value = []
  }
}

const opened = ref<number | null>(0)

function toggle(index: number): void {
  opened.value = opened.value === index ? null : index
}

function goFeedback(): void {
  openPage(routes.feedback)
}
</script>

<template>
  <AppFrame title="联系客服">
    <view class="pad">
      <view class="card card-pad hero">
        <text class="fw-6 t-16">客服工作时间</text>
        <text class="hero__time">工作日 09:00 – 18:00</text>
        <text class="hint mt-8">非工作时间提交的问题会在下一个工作日处理。</text>
        <view class="btn btn-primary btn-block mt-20 hit" @click="goFeedback">提交问题反馈</view>
      </view>

      <view class="section-title">常见问题</view>
      <view class="card faq">
        <view v-for="(item, index) in faqs" :key="item.question" class="faq__item">
          <view class="faq__head hit" @click="toggle(index)">
            <text class="faq__question">{{ item.question }}</text>
            <text class="faq__mark" :class="{ 'faq__mark--open': opened === index }">+</text>
          </view>
          <text v-if="opened === index" class="faq__answer">{{ item.answer }}</text>
        </view>
      </view>

      <text class="hint mt-16">
        涉及账户资金的问题，请在反馈中附上订单号或提现单号，便于定位。
      </text>
    </view>
  </AppFrame>
</template>

<style scoped>
.hero {
  display: flex;
  flex-direction: column;
}

.hero__time {
  margin-top: 10px;
  font-size: 20px;
  font-weight: 600;
  color: var(--brand, #0f6e62);
  font-variant-numeric: tabular-nums;
}

.faq {
  padding: 4px 16px;
}

.faq__item {
  border-bottom: 1px solid rgba(228, 221, 210, 0.7);
}

.faq__item:last-child {
  border-bottom: 0;
}

.faq__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 0;
  gap: 12px;
}

.faq__question {
  flex: 1;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.5;
  color: var(--ink);
}

.faq__mark {
  flex: 0 0 auto;
  width: 18px;
  font-size: 18px;
  line-height: 1;
  text-align: center;
  color: var(--muted);
  transition: transform 0.18s ease;
}

.faq__mark--open {
  transform: rotate(45deg);
}

.faq__answer {
  display: block;
  padding: 0 0 14px;
  font-size: 13px;
  line-height: 1.75;
  color: var(--muted);
}
</style>
