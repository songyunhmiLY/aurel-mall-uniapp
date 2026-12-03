export type ProductZone = 'startup' | 'mall'

/** 商品列表的筛选项：不传或 all 表示创业专区与会员商城混排。 */
export type ProductZoneFilter = ProductZone | 'all'

/** 用户商品接口的字段。金额都是分；商城 PV 也按分，100 = 1 PV。 */
export interface ProductView {
  id: string
  zone: ProductZone
  name: string
  subtitle: string
  body: string
  coverUrl: string
  /** 附图列表，与封面一起构成详情页轮播。 */
  imageUrls: string[]
  freightFen: number
  priceFen: number
  stockQuantity: number
  categoryName: string
  pvFen: number | null
}
