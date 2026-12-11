<script setup lang="ts">
import { onLoad, onShow } from '@dcloudio/uni-app'
import { ref } from 'vue'
import { fetchOrder, fetchOrderByPayNo } from '@/api/order'
import { sessionErrorMessage } from '@/auth/account-session'
import AppFrame from '@/components/chrome/AppFrame.vue'
import OrderPay from '@/components/order/OrderPay.vue'
import { formatFen, formatInstant, yuanFen } from '@/demo/format'
import { statusLabel, zoneLabel } from '@/orders/labels'
import { isMpWeixin } from '@/platform/mp-weixin'
import {
  prepareSubscribeTemplates,
  requestSubscribeFor,
  shippedSubscribeEvents,
} from '@/platform/subscribe-message'
import { useAccessStore } from '@/stores/access'
import { useWalletStore } from '@/stores/wallet'
import type { OrderView } from '@/types/order'
import type { WalletType } from '@/types/wallet'

const access = useAccessStore()
const wallets = useWalletStore()
const orderId = ref('')
const order = ref<OrderView | null>(null)
const loaded = ref(false)
const errorText = ref('')
let requestSerial = 0

onLoad((query) => {
  orderId.value = typeof query?.id === 'string' ? query.id : ''
})

onShow(() => {
  prepareSubscribeTemplates()
  void wallets.load()
  void load()
})

async function load() {
  const serial = ++requestSerial
  if (!orderId.value) {
    loaded.value = true
    errorText.value = '订单不存在'
    return
  }
  errorText.value = ''
  try {
    // 微信订单中心 path 会把占位符替换成支付 out_trade_no（payNo，W 开头）；
    // 站内跳转传的是数据库订单 id（纯数字）。两者按前缀区分。
    const isPayNo = /^W[0-9A-Z]+$/.test(orderId.value)
    const next = await (isPayNo ? fetchOrderByPayNo(orderId.value) : fetchOrder(orderId.value))
    if (serial !== requestSerial) return
    order.value = next
  } catch (error) {
    if (serial !== requestSerial) return
    order.value = null
    errorText.value = sessionErrorMessage(error, '订单加载失败')
  } finally {
    if (serial === requestSerial) loaded.value = true
  }
}

function replace(next: OrderView) {
  requestSerial += 1
  order.value = next
  errorText.value = ''
}

function shippingLine(current: OrderView): string {
  const shipping = current.shipping
  return [shipping.province, shipping.city, shipping.district, shipping.detail]
    .filter(Boolean)
    .join(' ')
}

function statusText(current: OrderView): string {
  const label = statusLabel(current.status)
  if (access.mallOpenEffective && current.status === 'paid') {
    return `${label} ${yuanFen(current.goodsTotalFen)}`
  }
  return label
}

/** 标题里的钱包余额取当前可用额，未加载出来时按 0 展示。 */
function walletBalanceText(type: WalletType): string {
  return yuanFen(wallets.balances?.[type]?.availableFen ?? '0')
}

/** 分摊为 0 就是本次订单未用到这个钱包。 */
function splitValueText(amountFen: number): string {
  return amountFen > 0 ? yuanFen(amountFen) : '不参与'
}

/** 已支付未发货时可以单独订阅一次发货通知。微信只允许在点击里授权。 */
function onSubscribeShipped() {
  if (!isMpWeixin) {
    uni.showToast({ title: '仅微信小程序内可订阅', icon: 'none' })
    return
  }
  void requestSubscribeFor(shippedSubscribeEvents())
}
</script>

<template>
  <AppFrame auth title="订单详情">
    <view v-if="!loaded" class="empty">
      <view class="empty__title">正在读取订单</view>
    </view>
    <view v-else-if="!order" class="empty">
      <view class="empty__title">{{ errorText || '订单不存在' }}</view>
    </view>
    <view v-else class="pad">
      <view class="card card-pad">
        <view class="kv">
          <text class="k">订单号</text>
          <text class="v">{{ order.orderNo }}</text>
        </view>
        <view v-if="!access.mallOpenEffective" class="kv">
          <text class="k">专区</text>
          <text class="v">{{ zoneLabel(order.zone) }}</text>
        </view>
        <view class="kv">
          <text class="k">状态</text>
          <text class="v">{{ statusText(order) }}</text>
        </view>
        <view v-if="order.settlementPending" class="kv">
          <text class="k">提醒</text>
          <text class="v" style="color: #b45309"
            >！支付处理中，请勿重复支付；处理完成后订单自动恢复</text
          >
        </view>
        <view class="kv">
          <text class="k">下单时间</text>
          <text class="v">{{ formatInstant(order.placedAt) }}</text>
        </view>
        <view v-if="order.paidAt" class="kv">
          <text class="k">支付时间</text>
          <text class="v">{{ formatInstant(order.paidAt) }}</text>
        </view>
        <view v-if="order.shippedAt" class="kv">
          <text class="k">发货时间</text>
          <text class="v">{{ formatInstant(order.shippedAt) }}</text>
        </view>
        <view v-if="order.closedAt" class="kv">
          <text class="k">关闭时间</text>
          <text class="v">{{ formatInstant(order.closedAt) }}</text>
        </view>
      </view>

      <view class="card card-pad mt-12">
        <text class="fw-6">收货信息</text>
        <text class="mt-8">{{ order.shipping.contactName }} {{ order.shipping.contactPhone }}</text>
        <text class="muted t-13 mt-8">{{ shippingLine(order) }}</text>
        <text v-if="order.courierName || order.trackingNumber" class="muted t-13 mt-8">
          {{ order.courierName || '快递' }} {{ order.trackingNumber || '' }}
        </text>
      </view>

      <view v-if="order.status === 'paid'" class="card card-pad mt-12">
        <text class="fw-6">发货通知</text>
        <text class="muted t-13 mt-8">微信只能在点击后授权一次，发货时会推送一条通知。</text>
        <view class="btn btn-ghost btn-sm hit mt-8" @click="onSubscribeShipped">订阅发货通知</view>
      </view>

      <view class="card card-pad mt-12">
        <text class="fw-6">商品</text>
        <view v-for="item in order.items" :key="item.id" class="mt-12">
          <view class="row-between">
            <text class="fw-6">{{ item.productName }}</text>
            <text class="muted">× {{ item.quantity }}</text>
          </view>
          <text v-if="item.skuName" class="muted t-13">{{ item.skuName }}</text>
          <view class="kv">
            <text class="k">单价</text>
            <text class="v">{{ yuanFen(item.unitPriceFen) }}</text>
          </view>
          <view class="kv">
            <text class="k">行商品金额</text>
            <text class="v">{{ yuanFen(item.lineTotalFen) }}</text>
          </view>
          <view class="kv">
            <text class="k">行运费</text>
            <text class="v">{{ yuanFen(item.lineFreightFen) }}</text>
          </view>
          <view v-if="!access.mallOpenEffective" class="kv">
            <text class="k">行 PV</text>
            <text class="v">{{ formatFen(item.linePvFen) }}</text>
          </view>
        </view>
      </view>

      <template v-if="!access.mallOpenEffective">
        <view class="card card-pad mt-12">
          <view class="kv">
            <text class="k">商品金额</text>
            <text class="v">{{ yuanFen(order.goodsTotalFen) }}</text>
          </view>
          <view class="kv">
            <text class="k">运费</text>
            <text class="v">{{ yuanFen(order.freightFen) }}</text>
          </view>
          <view class="kv">
            <text class="k">应付</text>
            <text class="v fw-6">{{ yuanFen(order.payAmountFen) }}</text>
          </view>
          <view class="kv">
            <text class="k">PV</text>
            <text class="v">{{ formatFen(order.pvFen) }}</text>
          </view>
          <view class="kv">
            <text class="k">积分（{{ walletBalanceText('points') }}）</text>
            <text class="v">{{ splitValueText(order.pointsFen) }}</text>
          </view>
          <view class="kv">
            <text class="k">可提现（{{ walletBalanceText('withdrawable') }}）</text>
            <text class="v">{{ splitValueText(order.withdrawableFen) }}</text>
          </view>
          <view class="kv">
            <text class="k">消费（{{ walletBalanceText('consumption') }}）</text>
            <text class="v">{{ splitValueText(order.consumptionFen) }}</text>
          </view>
          <view class="kv">
            <text class="k">微信</text>
            <text class="v">{{ yuanFen(order.wechatFen) }}</text>
          </view>
        </view>
        <text class="hint mt-12">本平台不支持退货退款，如有售后问题请联系客服。</text>
      </template>
      <OrderPay
        v-if="!access.mallOpenEffective || order.status === 'pending_payment'"
        :order="order"
        @changed="replace"
      />
    </view>
  </AppFrame>
</template>
