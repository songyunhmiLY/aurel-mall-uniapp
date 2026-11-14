<script setup lang="ts">
import { ref } from 'vue'
import AppFrame from '@/components/chrome/AppFrame.vue'
import { openPage, routes } from '@/navigation/routes'

interface FaqItem {
  question: string
  answer: string
}

const faqs: FaqItem[] = [
  {
    question: '怎样成为会员？',
    answer:
      '在创业专区完成一笔购买并支付成功后，系统会自动为你安排席位，邀请码同时生成。成为会员后才能进入会员商城。',
  },
  {
    question: '创业专区的商品为什么不能退款？',
    answer:
      '创业专区是会员资格入口，支付成功即产生席位与计酬关系，因此不支持退款。下单前请确认后再支付。会员商城的商品按正常退货退款流程处理。',
  },
  {
    question: '奖励什么时候到账？',
    answer:
      '支付成功后会即时结算销售奖与见点奖，分别进入可提现、积分与消费三个账户。职位分红、联合创始人分红、工作室补贴与运营团队分红按月结算。',
  },
  {
    question: '提现有什么要求？',
    answer:
      '提现前需要完成实名（姓名、身份证号、手机号）并绑定收款账户，单笔不低于 100 元。同一时间只能有一笔提现待审核，审核通过后按打款结果入账。',
  },
  {
    question: '购物车为什么换设备就空了？',
    answer:
      '购物车保存在本机，不上传服务器，所以换设备或清除缓存后不会保留。已下单的订单不受影响，可在订单列表查看。',
  },
  {
    question: '账户被停用后会怎样？',
    answer:
      '停用只影响登录与新增操作。停用前已经产生的奖励仍会照常入账，已提交的提现按审核结果处理。',
  },
]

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
