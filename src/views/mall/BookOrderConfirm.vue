<template>
  <div class="book-confirm">
    <HeaderTop go-back="true" head-title="确认订单"/>

    <div class="scroll-content">
      <div v-if="loading" class="loading-block">
        <van-loading size="20">加载中…</van-loading>
      </div>

      <div v-else-if="!book || !sku" class="state-block">
        <van-icon name="warning-o" class="state-icon"/>
        <p class="state-text">{{ loadError || '书籍不存在或已下架' }}</p>
        <button type="button" class="state-btn" @click="load">重新加载</button>
      </div>

      <template v-else>
        <!-- 收货地址：只有纸质书需要，电子书不展示多余信息 -->
        <section v-if="isPaper" class="card address-card" @click="openAddressPopup">
          <template v-if="selectedAddress">
            <div class="address-main">
              <p class="address-line">
                <span class="receiver">{{ selectedAddress.name }}</span>
                <span class="phone">{{ selectedAddress.phoneNumber }}</span>
              </p>
              <p class="address-detail">{{ formatAddress(selectedAddress) }}</p>
            </div>
            <van-icon name="arrow" class="arrow"/>
          </template>
          <template v-else>
            <div class="address-main">
              <p class="address-empty">请选择收货地址</p>
              <p class="address-detail">纸质书需要收货信息，支付后由仓库发货</p>
            </div>
            <van-icon name="arrow" class="arrow"/>
          </template>
        </section>

        <!-- 商品行 -->
        <section class="card goods-card">
          <div class="cover-box">
            <BookCover :title="book.productName" :category="book.category" :cover-url="book.coverUrl"/>
          </div>
          <div class="goods-info">
            <p class="goods-name">{{ book.productName }}</p>
            <p class="goods-meta">
              {{ book.author || '佚名' }}
              <span v-if="sku.bookFormatName" class="format-tag">{{ sku.bookFormatName }}</span>
            </p>
            <div class="goods-price">
              <span class="price-now"><em>¥</em>{{ money(sku.price) }}</span>
              <span v-if="hasDiscount" class="price-origin">¥{{ money(sku.originPrice) }}</span>
            </div>
          </div>
        </section>

        <OrderPayMethods
            v-model:payMethod="payMethod"
            v-model:subChannel="subChannel"
            balance-enabled
            :balance="walletBalance"
            :amount="payAmount"
        />

        <!-- 金额明细：把"为什么是这个价"写清楚 -->
        <section class="card amount-card">
          <div class="amount-row">
            <span class="label">商品定价</span>
            <span class="value">¥{{ money(sku.originPrice) }}</span>
          </div>
          <div v-if="hasDiscount" class="amount-row discount">
            <span class="label">会员优惠</span>
            <span class="value">-¥{{ money(discountAmount) }}</span>
          </div>
          <!-- 余额优先：默认就展示这次能抵多少、还要付多少，用户不用点进支付方式才知道 -->
          <div v-if="balanceDeduct > 0" class="amount-row balance">
            <span class="label">余额抵扣</span>
            <span class="value">-¥{{ money(balanceDeduct) }}</span>
          </div>
          <div v-if="balanceDeduct > 0 && externalPay > 0" class="amount-row">
            <span class="label">{{ channelLabel }}待支付</span>
            <span class="value">¥{{ money(externalPay) }}</span>
          </div>
          <div class="amount-row total">
            <span class="label">应付金额</span>
            <span class="value pay"><em>¥</em>{{ money(sku.price) }}</span>
          </div>
        </section>

        <label class="agree-row">
          <van-checkbox v-model="agree" icon-size="15px" shape="square"/>
          <span class="agree-text">我已阅读并同意《会员购商品购买协议》</span>
        </label>
      </template>
    </div>

    <!-- 提交栏 -->
    <div v-if="book && sku" class="submit-bar">
      <div class="submit-amount">
        <template v-if="balanceDeduct > 0">
          <span class="submit-label">余额抵扣 ¥{{ money(balanceDeduct) }}</span>
          <span class="submit-value">
            <em>¥</em>{{ money(externalPay) }}
            <span v-if="balanceDeduct > 0 && externalPay <= 0" class="submit-full">全额抵扣</span>
          </span>
        </template>
        <template v-else>
          <span class="submit-label">应付</span>
          <span class="submit-value"><em>¥</em>{{ money(sku.price) }}</span>
        </template>
      </div>
      <button
          type="button"
          class="submit-btn"
          :disabled="submitting"
          @click="onSubmit"
      >
        {{ submitting ? '处理中…' : '提交订单' }}
      </button>
    </div>

    <!-- 地址选择 / 新增 -->
    <van-popup v-model:show="addressPopup" position="bottom" round :style="{ maxHeight: '78%' }">
      <div class="address-popup">
        <div class="popup-head">
          <span class="popup-title">{{ addressFormVisible ? '新增收货地址' : '选择收货地址' }}</span>
          <van-icon name="cross" class="popup-close" @click="addressPopup = false"/>
        </div>

        <!-- 地址列表 -->
        <div v-if="!addressFormVisible" class="popup-body">
          <p v-if="!addresses.length" class="popup-empty">还没有收货地址，先添加一个吧</p>
          <label
              v-for="item in addresses"
              :key="String(item.id)"
              class="address-item"
              :class="{ active: String(selectedAddress?.id) === String(item.id) }"
          >
            <input type="radio" class="hidden-radio" :checked="String(selectedAddress?.id) === String(item.id)" @change="pickAddress(item)"/>
            <div class="address-item-main">
              <p class="address-line">
                <span class="receiver">{{ item.name }}</span>
                <span class="phone">{{ item.phoneNumber }}</span>
                <span v-if="item.defaultStatus === 1" class="default-tag">默认</span>
              </p>
              <p class="address-detail">{{ formatAddress(item) }}</p>
            </div>
            <van-icon v-if="String(selectedAddress?.id) === String(item.id)" name="success" class="picked"/>
          </label>
          <button type="button" class="popup-add" @click="openAddressForm">+ 新增收货地址</button>
        </div>

        <!-- 新增表单 -->
        <div v-else class="popup-body">
          <div class="form-row">
            <span class="form-label">收货人</span>
            <input v-model="form.name" class="form-input" placeholder="请输入姓名"/>
          </div>
          <div class="form-row">
            <span class="form-label">手机号</span>
            <input v-model="form.phoneNumber" class="form-input" inputmode="numeric" placeholder="请输入手机号"/>
          </div>
          <div class="form-row">
            <span class="form-label">所在地区</span>
            <div class="region-row">
              <input v-model="form.province" class="form-input" placeholder="省"/>
              <input v-model="form.city" class="form-input" placeholder="市"/>
              <input v-model="form.region" class="form-input" placeholder="区/县"/>
            </div>
          </div>
          <div class="form-row">
            <span class="form-label">详细地址</span>
            <input v-model="form.detailAddress" class="form-input" placeholder="街道、门牌号"/>
          </div>
          <div class="form-actions">
            <button type="button" class="form-cancel" @click="addressFormVisible = false">取消</button>
            <button type="button" class="form-save" :disabled="savingAddress" @click="saveAddress">
              {{ savingAddress ? '保存中…' : '保存并使用' }}
            </button>
          </div>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { closeToast, showLoadingToast, showToast } from 'vant'

import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import BookCover from '@/views/mall/components/BookCover.vue'
import OrderPayMethods from '@/views/order/components/OrderPayMethods.vue'
import { useBookDetail, useCreateBookOrder } from '@/api/mall/book_api.ts'
import { useAddressAdd, useAddressList } from '@/api/member/address_api.ts'
import { useMemberBalanceSummary } from '@/api/member/asset_api.ts'
import type { BookSku, BookSpu, MemberAddress } from '@/models/book.ts'
import { usePayStore } from '@/stores/pay_store.ts'
import { isOk } from '@/utils/result.ts'
import { openCashier } from '@/utils/pay.ts'

const route = useRoute()
const router = useRouter()
const { generateRequestId, createAndPay } = usePayStore()

const book = ref<BookSpu | null>(null)
const sku = ref<BookSku | null>(null)
const loading = ref(true)
const loadError = ref('')

const agree = ref(false)
const submitting = ref(false)
/** 支付方式：默认「余额支付」——后端口径是钱包余额优先抵扣，差额才走第三方 */
const payMethod = ref<'BALANCE' | 'WECHAT' | 'ALIPAY'>('ALIPAY')
/** 余额不足时收差额的第三方渠道（默认支付宝，用户可在支付方式里改） */
const subChannel = ref<'ALIPAY' | 'WECHAT'>('ALIPAY')
/** 会员钱包可用余额（元），来自会员资产接口，和后端扣款读的是同一个钱包 */
const walletBalance = ref(0)

// 地址相关
const addresses = ref<MemberAddress[]>([])
const selectedAddress = ref<MemberAddress | null>(null)
const addressPopup = ref(false)
const addressFormVisible = ref(false)
const savingAddress = ref(false)
const form = reactive({
  name: '',
  phoneNumber: '',
  province: '',
  city: '',
  region: '',
  detailAddress: '',
})

const money = (value?: number | string | null) => {
  const num = Number(value ?? 0)
  return Number.isFinite(num) ? num.toFixed(2) : '0.00'
}

const isPaper = computed(() => sku.value?.bookFormat === 'PAPER')

const hasDiscount = computed(
    () => Number(sku.value?.originPrice || 0) > Number(sku.value?.price || 0),
)

const discountAmount = computed(() =>
    Math.max(Number(sku.value?.originPrice || 0) - Number(sku.value?.price || 0), 0).toFixed(2),
)

/** 本单应付金额（元） */
const payAmount = computed(() => Number(sku.value?.price || 0))

/**
 * 本次余额能抵多少。
 *
 * 口径与后端 PayServiceImpl 的拆分完全一致：余额 ≥ 应付就全额抵扣，不够就抵完为止，
 * 剩余部分交给第三方渠道。前端只做展示，实际扣多少仍以服务端为准。
 */
const balanceDeduct = computed(() =>
    payMethod.value === 'BALANCE'
        ? Math.max(Math.min(Number(walletBalance.value) || 0, payAmount.value), 0)
        : 0,
)
/** 需要走第三方的金额 */
const externalPay = computed(() => Math.max(payAmount.value - balanceDeduct.value, 0))
const channelLabel = computed(() => (subChannel.value === 'WECHAT' ? '微信' : '支付宝'))

function formatAddress(address: MemberAddress) {
  return [address.province, address.city, address.region, address.detailAddress]
      .filter((part) => !!part && String(part).trim().length > 0)
      .join(' ')
}

/**
 * 加载待下单的书籍与规格。
 *
 * 详情接口是下单前唯一的价格来源：用户可能在详情页停留很久，期间运营改价也以最新值为准；
 * skuId 由详情页带过来，找不到时回落到默认规格（多半是电子书），避免页面空白。
 */
async function load() {
  const productId = route.query.productId as string
  const skuId = route.query.skuId as string
  if (!productId) {
    loadError.value = '缺少书籍标识'
    loading.value = false
    return
  }
  loading.value = true
  loadError.value = ''
  try {
    const res = await useBookDetail(productId)
    if (!isOk(res) || !res.data) {
      loadError.value = res?.message || '书籍不存在或已下架'
      book.value = null
      return
    }
    book.value = res.data
    const list = res.data.skus || []
    sku.value = list.find((item) => String(item.skuId) === String(skuId))
        || list[0]
        || (res.data as unknown as BookSku)
    // 纸质书才需要地址：电子书少一次无谓请求
    if (isPaper.value) {
      await loadAddresses()
    }
    await loadBalance()
  } catch (e: any) {
    loadError.value = e?.message || '网络异常，请稍后重试'
    book.value = null
  } finally {
    loading.value = false
  }
}

/** 拉地址列表并默认选中"默认地址"，没有默认就选第一条 */
async function loadAddresses() {
  try {
    const res = await useAddressList()
    if (!isOk(res)) return
    addresses.value = res.data || []
    if (addresses.value.length) {
      selectedAddress.value = addresses.value.find((item) => item.defaultStatus === 1)
          || addresses.value[0]
    }
  } catch (e) {
    addresses.value = []
  }
}

/**
 * 拉会员钱包余额，并据此把「余额支付」设为默认项。
 *
 * 为什么默认余额：业务要求余额优先，后端 PayServiceImpl 也是「钱包余额先扣、不够才走第三方」，
 * 界面上把首选项对齐，用户不额外操作就是这条最优路径；不想用余额可以再切微信/支付宝。
 */
async function loadBalance() {
  try {
    const res = await useMemberBalanceSummary()
    if (isOk(res) && res.data) {
      walletBalance.value = Number(res.data.balance || 0)
    }
  } catch (e) {
    // 余额查不到不阻塞下单：先按第三方渠道展示，实际扣款仍由服务端按真实余额抵扣
    walletBalance.value = 0
  }
  if (walletBalance.value > 0) {
    payMethod.value = 'BALANCE'
  }
}

function openAddressPopup() {
  addressFormVisible.value = false
  addressPopup.value = true
  if (!addresses.value.length) {
    loadAddresses()
  }
}

function pickAddress(address: MemberAddress) {
  selectedAddress.value = address
  addressPopup.value = false
}

function openAddressForm() {
  form.name = ''
  form.phoneNumber = ''
  form.province = ''
  form.city = ''
  form.region = ''
  form.detailAddress = ''
  addressFormVisible.value = true
}

/**
 * 保存地址并使用。
 *
 * <p>新增接口只返回影响行数，必须重新拉列表拿到新地址ID：
 * 下单用的是地址ID，不是地址内容。</p>
 */
async function saveAddress() {
  if (!form.name.trim() || !form.phoneNumber.trim() || !form.detailAddress.trim()) {
    showToast('请填写收货人、手机号和详细地址')
    return
  }
  if (!/^1\d{10}$/.test(form.phoneNumber.trim())) {
    showToast('手机号格式不正确')
    return
  }
  savingAddress.value = true
  try {
    const res = await useAddressAdd({
      name: form.name.trim(),
      phoneNumber: form.phoneNumber.trim(),
      province: form.province.trim(),
      city: form.city.trim(),
      region: form.region.trim(),
      detailAddress: form.detailAddress.trim(),
      defaultStatus: addresses.value.length ? 0 : 1,
    })
    if (!isOk(res)) {
      showToast(res?.message || '保存失败，请稍后重试')
      return
    }
    await loadAddresses()
    addressFormVisible.value = false
    addressPopup.value = false
    showToast('地址已保存')
  } catch (e: any) {
    showToast(e?.message || '保存失败')
  } finally {
    savingAddress.value = false
  }
}

/**
 * 提交订单并支付。
 *
 * 顺序固定：校验地址（纸质书）→ 下单（后端按 SKU 重算金额）→ 生成支付请求ID → 创建支付单并支付；
 * 任一步失败都停在当前页提示，不能静默跳转。
 */
async function onSubmit() {
  if (!book.value || !sku.value) return
  if (!agree.value) {
    showToast('请先阅读并同意购买协议')
    return
  }
  if (isPaper.value && !selectedAddress.value) {
    showToast('请先选择收货地址')
    openAddressPopup()
    return
  }
  if (submitting.value) return

  submitting.value = true
  showLoadingToast({ message: '创建订单中…', forbidClick: true, duration: 0 })

  try {
    const orderRes = await useCreateBookOrder({
      skuId: String(sku.value.skuId),
      receiverAddressId: isPaper.value ? selectedAddress.value?.id : undefined,
      orderSource: 'DIRECT',
    })
    if (!isOk(orderRes) || !orderRes.data?.id) {
      showToast(orderRes?.message || '下单失败，请稍后重试')
      return
    }
    const order = orderRes.data

    // 选「余额支付」时仍然要传一个第三方渠道：余额只是先抵扣，差额得由它来收；
    // 余额够全额时后端直接内部支付成功，不会真的跳渠道。
    const channelCode = payMethod.value === 'BALANCE' ? subChannel.value : payMethod.value

    const reqRes = await generateRequestId({
      orderId: String(order.id),
      orderNo: order.orderNo,
      channelCode,
      bizType: 'PAY',
    })
    if (!isOk(reqRes)) {
      showToast(reqRes?.message || '生成支付请求失败')
      return
    }

    const payRes = await createAndPay({
      orderId: String(order.id),
      orderNo: order.orderNo,
      channelCode,
      requestId: reqRes.data,
      clientType: 'H5',
      bizType: 'PAY',
    })
    if (!isOk(payRes) || !payRes.data) {
      showToast(payRes?.message || '发起支付失败')
      return
    }

    const pay = payRes.data
    // 站内（模拟）支付：直接进结果页；外部渠道：先拉收银台，再落到结果页等回跳
    if (!pay.internalPaySuccess && pay.payUrl && !openCashier(pay.payUrl)) {
      showToast('支付页面未能自动打开，请检查浏览器设置')
    }
    await router.replace({
      path: '/pay/paymentResult',
      query: { paymentRecordId: String(pay.paymentRecordId || '') },
    })
  } catch (e: any) {
    console.error('书籍下单失败:', e)
    showToast(e?.message || '下单失败，请稍后重试')
  } finally {
    closeToast()
    submitting.value = false
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
.book-confirm {
  min-height: 100vh;
  background: $page-bg;
  display: flex;
  flex-direction: column;

  .scroll-content {
    flex: 1;
    overflow-y: auto;
    padding: 12px 14px calc(88px + env(safe-area-inset-bottom));
    -webkit-overflow-scrolling: touch;
  }
}

.card {
  padding: 14px;
  margin-bottom: 12px;
  background: $surface;
  border: 1px solid $line;
  border-radius: 16px;
}

.address-card {
  display: flex;
  align-items: center;
  gap: 10px;

  // 顶部一根品牌色细线，视觉上和商品卡区分开（地址是"履约信息"，不是商品）
  position: relative;
  overflow: hidden;

  &::before {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: 2px;
    background: $brand-gradient;
  }

  .address-main {
    flex: 1;
    min-width: 0;
  }

  .address-line {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    font-size: 14px;
    color: $ink-900;

    .receiver {
      font-weight: 600;
    }

    .phone {
      font-size: 12.5px;
      color: $ink-500;
      font-variant-numeric: tabular-nums;
    }
  }

  .address-detail {
    margin: 6px 0 0;
    font-size: 12px;
    line-height: 1.55;
    color: $ink-600;
  }

  .address-empty {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    color: $brand-600;
  }

  .arrow {
    flex: none;
    color: $ink-400;
  }
}

.goods-card {
  display: flex;
  gap: 12px;

  .cover-box {
    flex: none;
    width: 72px;
  }

  .goods-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 6px;
  }

  .goods-name {
    margin: 0;
    font-size: 14.5px;
    font-weight: 600;
    line-height: 1.4;
    color: $ink-900;

    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }

  .goods-meta {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    font-size: 11.5px;
    color: $ink-500;
  }

  .format-tag {
    padding: 0 6px;
    border-radius: 4px;
    font-size: 10.5px;
    line-height: 1.7;
    color: $brand-600;
    background: $brand-50;
    border: 1px solid $brand-100;
  }

  .goods-price {
    display: flex;
    align-items: baseline;
    gap: 6px;

    .price-now {
      font-size: 17px;
      font-weight: 700;
      color: $brand-600;
      font-variant-numeric: tabular-nums;

      em {
        font-style: normal;
        margin-right: 1px;
        font-size: 12px;
      }
    }

    .price-origin {
      font-size: 11.5px;
      color: $ink-400;
      text-decoration: line-through;
      font-variant-numeric: tabular-nums;
    }
  }
}

.amount-card {
  .amount-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 6px 0;
    font-size: 13px;
    color: $ink-600;

    .value {
      color: $ink-900;
      font-variant-numeric: tabular-nums;
    }

    &.discount .value {
      color: $success;
    }

    // 余额抵扣用绿色，和「会员优惠」同一语义（都是减项），但标签区分开
    &.balance .value {
      color: $success;
      font-weight: 600;
    }

    &.total {
      margin-top: 6px;
      padding-top: 10px;
      border-top: 1px solid $line;
      color: $ink-800;

      .label {
        font-weight: 600;
      }

      .pay {
        font-size: 19px;
        font-weight: 700;
        color: $brand-600;

        em {
          font-style: normal;
          margin-right: 1px;
          font-size: 13px;
        }
      }
    }
  }
}

.agree-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px 4px;
  font-size: 12px;
  color: $ink-500;

  .agree-text {
    line-height: 1.5;
  }
}

.submit-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px calc(10px + env(safe-area-inset-bottom));
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(8px);
  border-top: 1px solid $line;

  .submit-amount {
    flex: 1;
    display: flex;
    align-items: baseline;
    gap: 6px;

    .submit-label {
      font-size: 11px;
      color: $ink-500;
    }

    .submit-value {
      font-size: 20px;
      font-weight: 700;
      color: $brand-600;
      font-variant-numeric: tabular-nums;

      em {
        font-style: normal;
        margin-right: 1px;
        font-size: 13px;
      }
    }

    // 「全额抵扣」小标：余额付完不用跳渠道，给个明确结果，避免用户找支付按钮
    .submit-full {
      margin-left: 2px;
      padding: 0 6px;
      border-radius: 6px;
      background: rgba(22, 163, 74, 0.1);
      color: $success;
      font-size: 10.5px;
      font-weight: 600;
      line-height: 18px;
    }
  }

  .submit-btn {
    flex: none;
    min-width: 132px;
    height: 44px;
    border: none;
    border-radius: 12px;
    background: $brand-gradient;
    color: #fff;
    font-size: 15px;
    font-weight: 600;
    box-shadow: 0 6px 16px rgba(238, 91, 63, 0.24);

    &:disabled {
      opacity: 0.7;
      box-shadow: none;
    }
  }
}

.address-popup {
  display: flex;
  flex-direction: column;
  max-height: 78vh;

  .popup-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 16px 10px;
    border-bottom: 1px solid $line;

    .popup-title {
      font-size: 15px;
      font-weight: 600;
      color: $ink-900;
    }

    .popup-close {
      font-size: 18px;
      color: $ink-400;
    }
  }

  .popup-body {
    flex: 1;
    overflow-y: auto;
    padding: 12px 16px calc(16px + env(safe-area-inset-bottom));
  }

  .popup-empty {
    margin: 20px 0;
    text-align: center;
    font-size: 13px;
    color: $ink-500;
  }

  .address-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px;
    margin-bottom: 10px;
    border: 1px solid $line;
    border-radius: 12px;
    background: $surface;

    &.active {
      border-color: $brand-300;
      background: $brand-50;
    }

    .hidden-radio {
      display: none;
    }

    .address-item-main {
      flex: 1;
      min-width: 0;
    }

    .address-line {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0;
      font-size: 13.5px;
      color: $ink-900;

      .receiver {
        font-weight: 600;
      }

      .phone {
        font-size: 12px;
        color: $ink-500;
        font-variant-numeric: tabular-nums;
      }

      .default-tag {
        padding: 0 5px;
        border-radius: 4px;
        font-size: 10px;
        line-height: 1.7;
        color: $brand-600;
        background: $brand-100;
      }
    }

    .address-detail {
      margin: 4px 0 0;
      font-size: 12px;
      line-height: 1.55;
      color: $ink-600;
    }

    .picked {
      color: $brand-500;
      font-size: 16px;
    }
  }

  .popup-add {
    width: 100%;
    margin-top: 4px;
    padding: 12px;
    border: 1px dashed $brand-200;
    border-radius: 12px;
    background: $brand-50;
    color: $brand-600;
    font-size: 13px;
    font-weight: 600;
  }

  .form-row {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 10px 0;
    border-bottom: 1px solid $line;

    .form-label {
      flex: none;
      width: 68px;
      padding-top: 8px;
      font-size: 13px;
      color: $ink-600;
    }

    .form-input {
      flex: 1;
      min-width: 0;
      padding: 8px 10px;
      border: 1px solid $line;
      border-radius: 10px;
      background: $surface-sunken;
      font-size: 13px;
      color: $ink-900;
    }

    .region-row {
      flex: 1;
      display: flex;
      gap: 6px;
      min-width: 0;

      .form-input {
        flex: 1;
        min-width: 0;
      }
    }
  }

  .form-actions {
    display: flex;
    gap: 10px;
    margin-top: 16px;

    .form-cancel,
    .form-save {
      flex: 1;
      height: 42px;
      border-radius: 12px;
      font-size: 14px;
      font-weight: 600;
    }

    .form-cancel {
      border: 1px solid $line;
      background: $surface;
      color: $ink-600;
    }

    .form-save {
      border: none;
      background: $brand-gradient;
      color: #fff;
    }
  }
}

.loading-block,
.state-block {
  padding: 48px 20px;
  text-align: center;

  .state-icon {
    font-size: 32px;
    color: $ink-300;
  }

  .state-text {
    margin: 10px 0 14px;
    font-size: 13px;
    color: $ink-500;
  }

  .state-btn {
    padding: 8px 22px;
    border: 1px solid $brand-200;
    border-radius: 999px;
    background: $brand-50;
    color: $brand-600;
    font-size: 13px;
    font-weight: 600;
  }
}
</style>
