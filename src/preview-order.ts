/**
 * 订单中心视觉预览（仅用于本地验收，不参与业务路由）
 * 用真实页面组件 + axios 假响应，检查列表页在真实数据形态下的渲染效果。
 */
import {createApp, h} from 'vue'
import {createPinia} from 'pinia'
import axios from 'axios'
import '@/style.css'
import 'vant/lib/index.css'
import '@/assets/fonts/iconfont.css'
import {Button, Empty, Icon, List, Loading, Popup, PullRefresh, Rate, Search} from 'vant'
import AllOrders from '@/views/order/children/AllOrders.vue'
import type {OrderDTO} from '@/models/order'

const now = Date.now()
const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString().slice(0, 19)
const localTime = (offsetMs: number) => {
    const d = new Date(now + offsetMs)
    const pad = (n: number) => n.toString().padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

const mockOrders: OrderDTO[] = [
    {
        id: '3',
        orderNo: 'TCO_2127567014077751296',
        orderImgUrl: '',
        skuCount: 1,
        productName: 'SVIP年卡',
        productDesc: 'SVIP 年度会员',
        memberId: '12',
        orderType: 'VIP',
        amountTotal: '720.00',
        amountDiscount: '360.00',
        amountPaid: '360.00',
        amountPayable: '360.00',
        couponAmount: '200.00',
        promotionAmount: '160.00',
        orderStatus: 3,
        expireTime: '',
        updateTime: hoursAgo(20),
        paymentStatus: 2,
        paymentMethod: 'ALIPAY',
        paymentTime: hoursAgo(20),
        currencyType: 'CNY',
        version: '2',
        commentStatus: 0,
        commentCount: 0,
        lastCommentTime: '',
        commentDeadline: '',
        maxCommentCount: 2,
        refundBlock: false,
        refundStatus: 0,
        userScore: 0,
        createTime: hoursAgo(21),
        discounts: [
            {discountType: 'PROMOTION', discountTypeName: '促销活动', discountCode: 'PROMO_SVIP_UP', discountAmount: '160.00', description: 'SVIP 升级立减促销'},
            {discountType: 'COUPON', discountTypeName: '优惠券', discountCode: 'CP_SVIP_200', discountAmount: '200.00', description: 'SVIP 抵扣券：满 720 减 200'},
        ],
        items: [
            {
                skuId: '5', skuCode: 'TCSKU_1', productType: 'VIP', bizId: '11', quantity: 1,
                price: '360.00', skuName: 'SVIP 年卡（12 个月）', originalPrice: '720.00',
                discountAmount: '0.00', couponAmount: '0.00', promotionAmount: '0.00', payAmount: '360.00', skuImgUrl: '',
            },
        ],
    },
    {
        id: '105',
        orderNo: 'TCO_2131563439144919040',
        orderImgUrl: '',
        skuCount: 1,
        productName: 'VIP会员年卡',
        productDesc: 'VIP 年度会员',
        memberId: '12',
        orderType: 'VIP',
        amountTotal: '360.00',
        amountDiscount: '84.00',
        amountPaid: '0.00',
        amountPayable: '276.00',
        couponAmount: '84.00',
        promotionAmount: '0.00',
        orderStatus: 1,
        expireTime: localTime(9 * 60 * 1000 + 32 * 1000),
        updateTime: hoursAgo(0.1),
        paymentStatus: 0,
        paymentMethod: '',
        paymentTime: '',
        currencyType: 'CNY',
        version: '0',
        commentStatus: -1,
        commentCount: 0,
        lastCommentTime: '',
        commentDeadline: '',
        maxCommentCount: 0,
        refundBlock: true,
        refundStatus: 0,
        userScore: 0,
        createTime: hoursAgo(0.2),
        discounts: [
            {discountType: 'COUPON', discountTypeName: '优惠券', discountCode: 'CP_NEW_USER_84', discountAmount: '84.00', description: '新人专享券：满 360 减 84'},
        ],
        items: [
            {
                skuId: '4', skuCode: 'TCSKU_2', productType: 'VIP', bizId: '1', quantity: 1,
                price: '276.00', skuName: 'VIP会员年卡', originalPrice: '360.00',
                discountAmount: '0.00', couponAmount: '0.00', promotionAmount: '0.00', payAmount: '276.00', skuImgUrl: '',
            },
        ],
    },
    {
        id: '101',
        orderNo: 'TCO_ALBUM_1001',
        orderImgUrl: '',
        skuCount: 1,
        productName: '有声书专辑',
        productDesc: '有声书',
        memberId: '12',
        orderType: 'CONTENT_BUY',
        amountTotal: '39.00',
        amountDiscount: '0.00',
        amountPaid: '0.00',
        amountPayable: '39.00',
        couponAmount: '0.00',
        promotionAmount: '0.00',
        orderStatus: 5,
        expireTime: '',
        updateTime: hoursAgo(30),
        paymentStatus: 4,
        paymentMethod: '',
        paymentTime: '',
        currencyType: 'CNY',
        version: '2',
        commentStatus: -1,
        commentCount: 0,
        lastCommentTime: '',
        commentDeadline: '',
        maxCommentCount: 0,
        refundBlock: true,
        refundStatus: 0,
        userScore: 0,
        createTime: hoursAgo(31),
        discounts: [],
        items: [
            {
                skuId: '9', skuCode: 'TCSKU_9', productType: 'ALBUM', bizId: '1001', quantity: 1,
                price: '39.00', skuName: '《深夜电台》全集', originalPrice: '39.00',
                discountAmount: '0.00', couponAmount: '0.00', promotionAmount: '0.00', payAmount: '39.00', skuImgUrl: '',
            },
        ],
    },
]

// 用假响应替代后端，只为验证真实页面的渲染
axios.defaults.adapter = async (config: any) => {
    const url: string = config.url || ''
    let data: any = {code: '200', message: 'ok', data: null}
    if (url.includes('/statusSummary')) {
        data.data = {waitPayCount: 1, paidCount: 1, closedCount: 1, totalCount: 3}
    } else if (url.includes('/loadOrders')) {
        data.data = mockOrders
    }
    return {
        data,
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        request: {},
    }
}

const app = createApp({
    render: () => h('div', {class: 'preview-page'}, [h(AllOrders)]),
})

;[Button, Icon, Rate, Search, List, Empty, Popup, PullRefresh, Loading].forEach((component: any) => app.use(component))
app.use(createPinia())
app.mount('#app')
