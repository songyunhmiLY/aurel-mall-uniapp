<script setup lang="ts">
import AppFrame from '@/components/chrome/AppFrame.vue'
import QtyStepper from '@/components/common/QtyStepper.vue'
import ProductArt from '@/components/visual/ProductArt.vue'
import { money, yuan } from '@/demo/format'
import { openPage, routes, withQuery } from '@/navigation/routes'
import { useCartStore } from '@/stores/cart'
import { useAccessStore } from '@/stores/access'
import { useSettingsStore } from '@/stores/settings'

const access = useAccessStore()
const cart = useCartStore()
const settings = useSettingsStore()

function checkout() {
  if (!cart.selected.length) return
  if (!access.canBuyMall) {
    uni.showToast({ title: '该产品只有会员才能下单', icon: 'none' })
    return
  }
  openPage(withQuery(routes.checkout, { zone: 'mall', source: 'cart' }))
}
</script>

<template>
  <AppFrame title="购物车">
    <view v-if="cart.items.length === 0" class="empty">
      <view class="empty__title">购物车是空的</view>
      <view class="empty__text"
        >购物车只装会员商城商品，可合并为一笔订单结算。甄选专区商品在专区页勾选多件后直接下单。</view
      >
      <view class="btn btn-primary hit" @click="openPage(routes.mall)">去逛逛</view>
    </view>
    <view v-else class="prod-list">
      <view v-for="item in cart.items" :key="item.id" class="prod-row">
        <view
          class="hit"
          style="display: flex; align-items: center; padding-top: 22px"
          @click="cart.toggle(item.id)"
        >
          <view class="check" :class="{ 'is-on': item.checked !== false }" />
        </view>
        <ProductArt :tone="item.tone" size="md" />
        <view class="pr-info">
          <text class="pr-name">{{ item.name }}</text>
          <view class="price-pv mt-8">
            <text class="price t-16"><text class="yen">¥</text>{{ money(item.price || 0) }}</text>
            <text v-if="!settings.mallOpen" class="pv-badge">PV {{ money(item.pv || 0) }}</text>
          </view>
          <view class="pr-foot">
            <QtyStepper :qty="item.quantity" @change="cart.changeQty(item.id, $event)" />
            <text class="muted t-13 hit" @click="cart.remove(item.id)">删除</text>
          </view>
        </view>
      </view>
      <text class="hint" style="display: block; padding: 0 16px 12px"
        >运费在确认订单时按商品运费另加。</text
      >
    </view>
    <template v-if="cart.items.length" #footer>
      <view class="bottom-bar">
        <view class="bb-price">
          <view class="lab"
            >已选 {{ cart.selected.length }} 件<text v-if="!settings.mallOpen">
              · 合计 PV {{ money(cart.selectedPv) }}</text
            ></view
          >
          <view class="num">{{ yuan(cart.selectedAmount) }}</view>
        </view>
        <view class="btn btn-primary hit" @click="checkout">去结算</view>
      </view>
    </template>
  </AppFrame>
</template>
