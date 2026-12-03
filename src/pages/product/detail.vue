<script setup lang="ts">
import { onLoad } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'
import { ApiError } from '@/api/http'
import { fenToYuan, fetchProduct } from '@/api/product'
import { sessionErrorMessage } from '@/auth/account-session'
import AppFrame from '@/components/chrome/AppFrame.vue'
import QtyStepper from '@/components/common/QtyStepper.vue'
import ProductArt from '@/components/visual/ProductArt.vue'
import { formatFen, yuanFen } from '@/demo/format'
import { openPage, routes, withQuery } from '@/navigation/routes'
import { useCartStore } from '@/stores/cart'
import { usePreviewStore } from '@/stores/preview'
import type { ProductView, ProductZone } from '@/types/product'

const preview = usePreviewStore()
const cart = useCartStore()
const zone = ref<ProductZone>('mall')
const qty = ref(1)
const product = ref<ProductView | null>(null)
const loaded = ref(false)
const errorText = ref('')
/** 轮播当前页（从 0 计）。 */
const galleryIndex = ref(0)

const isMall = computed(() => (product.value?.zone ?? zone.value) === 'mall')
const canBuy = computed(() => !isMall.value || preview.canBuyMall)
const payableFen = computed(() =>
  product.value ? (product.value.priceFen + product.value.freightFen) * qty.value : 0,
)
/** 详情是富文本 HTML 时用 rich-text 渲染；旧的纯文本内容保持原样。 */
const isRichBody = computed(() => /<[a-z][^>]*>/i.test(product.value?.body ?? ''))

/** 详情页轮播图：封面在最前，附图跟在后面；没有图时回退插画占位。 */
const gallery = computed(() => {
  const productValue = product.value
  if (!productValue) return [] as string[]
  return [productValue.coverUrl, ...productValue.imageUrls].filter(Boolean)
})

function onGalleryChange(event: { detail: { current: number } }): void {
  galleryIndex.value = event.detail.current ?? 0
}

/** 点击大图全屏预览，左右滑动可翻页。 */
function previewGallery(index: number): void {
  if (!gallery.value.length) return
  uni.previewImage({ urls: gallery.value, current: gallery.value[index] })
}/**
 * 小程序 rich-text 不吃页面样式里的 img 标签选择器，插图会按原始尺寸溢出。
 * 直接给每个 img 注入内联 style，保证不撑破页面；已带 style 的图片在其前面拼接。
 */
const richNodes = computed(() => {
  const html = product.value?.body ?? ''
  return html.replace(/<img\b([^>]*)>/gi, (_match, attrs: string) => {
    const fit = 'max-width:100%;height:auto;'
    if (/style=(["'])([\s\S]*?)\1/i.test(attrs)) {
      return `<img${attrs.replace(
        /style=(["'])([\s\S]*?)\1/i,
        (_m2, quote: string, value: string) => `style=${quote}${fit}${value}${quote}`,
      )}>`
    }
    return `<img style="${fit}"${attrs}>`
  })
})

onLoad((query) => {
  const id = typeof query?.id === 'string' ? query.id : ''
  zone.value = query?.zone === 'startup' ? 'startup' : 'mall'
  if (!id) {
    loaded.value = true
    errorText.value = '商品不存在'
    return
  }
  void load(id)
})

async function load(id: string) {
  try {
    product.value = await fetchProduct(id, zone.value)
  } catch (error) {
    product.value = null
    errorText.value =
      error instanceof ApiError && error.statusCode === 404
        ? '商品不存在'
        : sessionErrorMessage(error, '商品加载失败')
  } finally {
    loaded.value = true
  }
}

function pvText(pvFen: number | null): string {
  return pvFen == null ? '—' : formatFen(pvFen)
}

function change(delta: number) {
  qty.value = Math.max(1, qty.value + delta)
}

function addCart() {
  if (!product.value || !canBuy.value) return
  cart.add(
    {
      id: product.value.id,
      name: product.value.name,
      price: fenToYuan(product.value.priceFen),
      pv: product.value.pvFen == null ? 0 : fenToYuan(product.value.pvFen),
    },
    qty.value,
  )
  uni.showToast({ title: '已加入购物车', icon: 'none' })
}

function buyNow() {
  if (!product.value || !canBuy.value) return
  openPage(
    withQuery(routes.checkout, {
      zone: product.value.zone,
      productId: product.value.id,
      quantity: String(qty.value),
    }),
  )
}

/** 非会员点会员商品：先说明原因，再给出成为会员的入口。 */
function joinMember() {
  uni.showModal({
    title: '会员专享',
    content: '该产品只有会员才能下单。在创业专区完成一笔购买即可成为会员。',
    confirmText: '去创业专区',
    cancelText: '再看看',
    success(result) {
      if (result.confirm) openPage(routes.shop)
    },
  })
}
</script>

<template>
  <AppFrame title="商品详情" :show-cart="isMall">
    <view v-if="errorText" class="empty">
      <view class="empty__title">{{
        errorText === '商品不存在' ? '商品不存在' : '暂时无法加载'
      }}</view>
      <view v-if="errorText !== '商品不存在'" class="empty__text">{{ errorText }}</view>
    </view>
    <view v-else-if="loaded && !product" class="empty">
      <view class="empty__title">商品不存在</view>
    </view>
    <template v-else-if="product">
      <view class="detail-art">
        <swiper
          v-if="gallery.length"
          class="detail-swiper"
          circular
          @change="onGalleryChange"
        >
          <swiper-item v-for="(url, index) in gallery" :key="`${url}-${index}`">
            <image
              class="prod-cover"
              :src="url"
              mode="aspectFill"
              @click="previewGallery(index)"
            />
          </swiper-item>
        </swiper>
        <ProductArt v-else tone="slate" size="hero" />
        <view v-if="gallery.length > 1" class="art-index">{{ galleryIndex + 1 }}/{{ gallery.length }}</view>
        <text class="zone-badge zone-badge--float" :class="`is-${product.zone}`">{{
          product.zone === 'startup' ? '创业专区' : '会员专享'
        }}</text>
      </view>
      <view class="detail-body">
        <text v-if="product.categoryName" class="muted t-12">{{ product.categoryName }}</text>
        <text class="detail-name" :class="{ 'mt-8': product.categoryName }">{{
          product.name
        }}</text>
        <view class="price-pv mt-12">
          <text class="price t-24"
            ><text class="yen">¥</text>{{ formatFen(product.priceFen) }}</text
          >
          <text v-if="isMall" class="pv-badge">PV {{ pvText(product.pvFen) }}</text>
          <text v-else class="pv-badge">固定单价</text>
        </view>
        <text v-if="isMall" class="hint mt-8"
          >价格与 PV 分别展示。100 分 PV 等于 1 PV，不是售价。</text
        >
        <text v-if="isMall && !preview.canBuyMall" class="hint mt-8"
          >会员商城商品仅会员可下单。创业专区商品注册用户即可下单。</text
        >
        <text v-if="!isMall" class="hint mt-8"
          >创业专区按锁定单价售卖，付款成功后即可成为会员。</text
        >
        <text v-if="product.subtitle" class="detail-desc">{{ product.subtitle }}</text>
        <!-- 富文本详情：后端写入时已做白名单净化；纯文本旧内容走普通文本渲染 -->
        <view v-if="product.body && isRichBody" class="detail-rich">
          <rich-text :nodes="richNodes" />
        </view>
        <text v-else-if="product.body" class="detail-desc">{{ product.body }}</text>
        <text class="muted t-13 mt-8">运费 {{ yuanFen(product.freightFen) }}</text>
        <view class="card card-pad mt-16 row-between">
          <text class="t-14">购买数量</text>
          <QtyStepper :qty="qty" @change="change" />
        </view>
        <view v-if="!isMall" class="notice mt-16">创业专区订单付款后不可退单。</view>
      </view>
    </template>
    <template v-if="product && !errorText" #footer>
      <view v-if="!canBuy" class="bottom-bar">
        <view class="bb-price">
          <view class="lab">会员价</view>
          <view class="num">{{ yuanFen(payableFen) }}</view>
        </view>
        <view class="btn btn-gold hit" @click="joinMember">成为会员后购买</view>
      </view>
      <view v-else-if="isMall" class="bottom-bar">
        <view class="btn btn-ghost flex-1 hit" @click="addCart">加入购物车</view>
        <view class="btn btn-primary flex-1 hit" @click="buyNow">立即购买</view>
      </view>
      <view v-else class="bottom-bar">
        <view class="bb-price">
          <view class="lab">应付</view>
          <view class="num">{{ yuanFen(payableFen) }}</view>
        </view>
        <view class="btn btn-primary hit" @click="buyNow">立即购买</view>
      </view>
    </template>
  </AppFrame>
</template>
