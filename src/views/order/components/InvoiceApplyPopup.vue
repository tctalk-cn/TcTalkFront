<template>
  <van-popup
      v-model:show="visible"
      position="bottom"
      round
      teleport="body"
      :style="{ maxHeight: '86vh' }"
  >
    <div class="invoice-popup">
      <div class="popup-header">
        <span class="title">{{ existing ? '发票信息' : '申请电子发票' }}</span>
        <van-icon name="cross" class="close" @click="visible = false"/>
      </div>

      <div class="popup-body">
        <!-- 订单摘要：先让用户确认"给哪笔订单开票、能开多少钱"，比直接甩表单更可信 -->
        <div v-if="orderName || amount" class="order-card">
          <div class="order-card__info">
            <div class="order-card__name">{{ orderName || '订单商品' }}</div>
            <div class="order-card__tag">电子普通发票</div>
          </div>
          <div v-if="amount" class="order-card__amount">
            <span class="sym">￥</span>{{ amount }}
          </div>
        </div>

        <!-- 已有发票：已开只读；待开允许修正抬头/邮箱，不再开第二张票 -->
        <template v-if="existing">
          <div class="state-card">
            <div class="state-card__icon">
              <van-icon :name="isIssued ? 'passed' : 'clock-o'"/>
            </div>
            <div class="state-card__text">
              <div class="state-card__title">{{ statusText(existing.status) }}</div>
              <div class="state-card__desc">
                {{ isIssued
                    ? '发票已开具，可下载或前往邮箱查看'
                    : '已提交，开具后会发送到你填写的邮箱' }}
              </div>
            </div>
          </div>

          <!-- 票面金额明细：不含税 / 税率 / 税额 / 价税合计，数据来自后端落库口径；
               待开态抬头/邮箱在下方表单可改，这里只展示金额 -->
          <div class="form-card">
            <template v-if="isIssued">
              <div class="row">
                <span class="row__label">发票抬头</span>
                <span class="row__value">{{ existing.title || '—' }}</span>
              </div>
              <div v-if="existing.taxNo" class="row">
                <span class="row__label">纳税人识别号</span>
                <span class="row__value">{{ existing.taxNo }}</span>
              </div>
              <div class="row">
                <span class="row__label">接收邮箱</span>
                <span class="row__value">{{ existing.email || '—' }}</span>
              </div>
            </template>
            <div v-if="existing.amountExclTax != null" class="row">
              <span class="row__label">不含税金额</span>
              <span class="row__value">￥{{ fmt(existing.amountExclTax) }}</span>
            </div>
            <div v-if="existing.taxRate != null" class="row">
              <span class="row__label">税率</span>
              <span class="row__value">{{ taxRateText(existing.taxRate) }}</span>
            </div>
            <div v-if="existing.taxAmount != null" class="row">
              <span class="row__label">税额</span>
              <span class="row__value">￥{{ fmt(existing.taxAmount) }}</span>
            </div>
            <div v-if="existing.amountTotal != null" class="row row--total">
              <span class="row__label">价税合计</span>
              <span class="row__value">￥{{ fmt(existing.amountTotal) }}</span>
            </div>
          </div>

          <!-- 已开：只读，提供下载与重发发票邮件 -->
          <template v-if="isIssued">
            <van-button
                v-if="existing.invoiceUrl"
                round
                block
                type="primary"
                class="download-btn"
                tag="a"
                :href="existing.invoiceUrl"
                target="_blank"
            >下载发票</van-button>
            <van-button
                round
                block
                plain
                class="resend-btn"
                :loading="resending"
                @click="resend"
            >重发发票邮件</van-button>
          </template>
        </template>

        <!-- 申请表单 / 待开信息修改 -->
        <template v-if="!existing || !isIssued">
          <div class="section-title">抬头类型</div>
          <div class="type-switch">
            <div
                v-for="item in TITLE_TYPES"
                :key="item.value"
                class="type-switch__item"
                :class="{ active: titleType === item.value }"
                @click="titleType = item.value"
            >{{ item.label }}</div>
          </div>

          <div class="section-title">
            开票信息
            <span class="section-title__opt">{{ titleType === 2 ? '（税号必填）' : '（个人抬头无需税号）' }}</span>
          </div>
          <div class="form-card">
            <van-field
                v-model="form.title"
                :label="titleType === 2 ? '单位名称' : '个人姓名'"
                :placeholder="titleType === 2 ? '请填写营业执照上的全称' : '请填写真实姓名'"
                maxlength="60"
                clearable
            />
            <van-field
                v-if="titleType === 2"
                v-model="form.taxNo"
                label="税号"
                placeholder="请填写纳税人识别号"
                maxlength="30"
                clearable
            />
            <van-field
                v-model="form.email"
                label="接收邮箱"
                type="email"
                placeholder="发票 PDF 将发送到该邮箱"
                maxlength="60"
                clearable
            />
          </div>

          <div class="tips-card">
            <div class="tips-card__line">· 可开票金额为该订单实付金额，不含优惠券与积分抵扣部分。</div>
            <div class="tips-card__line">· 退款成功后对应发票将自动作废，无需你另行操作。</div>
            <div class="tips-card__line">· 同一订单仅支持开具一张发票，重复申请请以已开票信息为准。</div>
          </div>
        </template>
      </div>

      <!-- 底部操作区固定，内容很长也不用翻回去找按钮；已开只读，不在此放操作按钮 -->
      <div v-if="!isIssued" class="popup-footer">
        <van-button
            v-if="existing"
            round
            block
            plain
            class="footer-btn"
            :loading="resending"
            @click="resend"
        >重发通知</van-button>
        <van-button
            v-if="!existing"
            round
            block
            plain
            class="footer-btn"
            @click="visible = false"
        >取消</van-button>
        <van-button
            round
            block
            type="primary"
            class="footer-btn footer-btn--primary"
            :loading="submitting"
            @click="submit"
        >{{ existing ? '保存修改' : '提交申请' }}</van-button>
      </div>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import {computed, reactive, ref, watch} from 'vue'
import {showToast} from 'vant'
import {useApplyInvoice, useInvoiceByOrder, useResendInvoice, type InvoiceRecord} from '@/api/order/invoice_api.ts'

/**
 * 申请开票弹层（订单详情、「我的订阅」共用）。
 *
 * <p>抽成组件的原因：开票的校验规则（抬头必填、单位抬头要税号、邮箱格式、一单一票、已开票直接给下载）
 * 属于业务规则，散落在两个页面里必然出现"订阅页能提交、订单页能重复提交"的分叉。</p>
 */
const props = defineProps<{
  show: boolean
  orderId?: number | string | null
  /** 打开时预取的发票记录（调用方已查过就传进来，避免进弹层再闪一下） */
  invoice?: InvoiceRecord | null
  /** 订单商品名，仅用于弹层顶部摘要展示 */
  orderName?: string
  /** 可开票金额（元），仅用于展示 */
  amount?: string | number | null
}>()

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'submitted'): void
}>()

/** 抬头类型：1 个人 / 2 单位。单位抬头必须有税号，否则财务无法入账 */
const TITLE_TYPES = [
  {label: '个人', value: 1},
  {label: '单位', value: 2},
] as const

const submitting = ref(false)
const resending = ref(false)
const existing = ref<InvoiceRecord | null>(null)
const titleType = ref<number>(1)
const form = reactive({title: '', taxNo: '', email: ''})

/** 已开具：只读视图，不开放修改与再次申请 */
const isIssued = computed(() => existing.value?.status === 1)

const INVOICE_STATUS_TEXT: Record<number, string> = {
  0: '申请已提交（待开具）',
  1: '发票已开具',
  2: '开票处理中',
  3: '申请已驳回',
  4: '发票已作废',
}
const statusText = (status?: number | null) => {
  if (status == null) return '申请已提交（待开具）'
  return INVOICE_STATUS_TEXT[status] || '申请已提交（待开具）'
}

/** 金额展示统一两位小数，避免出现 "30" 和 "30.00" 混排 */
const amount = computed(() => {
  const value = Number(props.amount ?? 0)
  return value > 0 ? value.toFixed(2) : ''
})

/** 票面金额格式化：空值展示占位符 */
const fmt = (v?: number | string) => {
  if (v == null || v === '') return '—'
  return Number(v).toFixed(2)
}

/** 税率把小数比率（0.06）转成展示文案（6%），去掉多余的 0 */
const taxRateText = (v?: number | string) => {
  if (v == null || v === '') return '—'
  const percent = (Number(v) * 100).toString().replace(/\.?0+$/, '')
  return percent + '%'
}

/**
 * 弹层显隐的唯一入口。
 *
 * <p>曾经直接给 van-popup 绑 `:show` + `@update:show` 再转发给父组件，提交成功后父组件把 show 置 false，
 * 但 van-popup 内部实例状态没同步，出现"提交成功但弹层不关"；改用 computed 双向绑定后，
 * 关闭动作同时写入内部与父级，只留一份真相。</p>
 */
const visible = computed({
  get: () => props.show,
  set: (value: boolean) => emit('update:show', value),
})

/** 每次打开都重新解析：同一订单可能在别处已开票，用旧快照会允许重复提交 */
watch(
    () => props.show,
    async (visible) => {
      if (!visible) return
      existing.value = props.invoice ?? null
      titleType.value = 1
      form.title = ''
      form.taxNo = ''
      form.email = ''
      if (!props.orderId) return
      try {
        const res = await useInvoiceByOrder(props.orderId)
        existing.value = res?.data ?? null
        // 已开票过就把抬头/邮箱回填出来，用户不必重新输入
        if (existing.value) {
          form.title = existing.value.title || ''
          form.taxNo = existing.value.taxNo || ''
          form.email = existing.value.email || ''
          titleType.value = existing.value.taxNo ? 2 : 1
        }
      } catch (e) {
        // 查询失败不阻塞申请，最终以后端"一单一票"校验为准
      }
    },
    {immediate: true},
)

const emailValid = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())

async function submit() {
  // 提交中再次点击直接忽略：网络慢时连点会走两次申请，虽然后端一单一票兜底，但会白等一次请求
  if (submitting.value) return
  if (!props.orderId) {
    showToast('缺少订单信息，无法开票')
    return
  }
  if (!form.title.trim()) {
    showToast(titleType.value === 2 ? '请填写单位名称' : '请填写个人姓名')
    return
  }
  // 单位抬头必须带税号：没有税号的发票财务无法入账，事后还得红冲重开
  if (titleType.value === 2 && !form.taxNo.trim()) {
    showToast('请填写纳税人识别号')
    return
  }
  if (!emailValid(form.email)) {
    showToast('请填写正确的接收邮箱')
    return
  }
  submitting.value = true
  try {
    const res = await useApplyInvoice({
      orderId: props.orderId,
      invoiceType: 1,
      title: form.title.trim(),
      taxNo: titleType.value === 2 ? form.taxNo.trim() : '',
      email: form.email.trim(),
    })
    if (res?.code !== 200) {
      showToast(res?.message || '开票申请提交失败')
      return
    }
    // 待开保存后用后端返回记录刷新视图，金额/状态以落库口径为准
    if (res?.data) {
      existing.value = res.data
    }
    showToast(existing.value ? '发票信息已保存，开具后发送到你的邮箱' : '开票申请已提交，开具后发送到你的邮箱')
    // 先关弹层再通知父级刷新：刷新里有远程查询，放前面会让弹层多停一会儿，看起来像"提交成功没反应"
    visible.value = false
    emit('submitted')
  } catch (e: any) {
    showToast(e?.message || '开票申请提交失败')
  } finally {
    submitting.value = false
  }
}

/**
 * 重发邮件：待开发受理通知，已开发已开具发票邮件；不改变开票状态。
 */
async function resend() {
  if (resending.value) return
  if (!props.orderId) {
    showToast('缺少订单信息，无法重发')
    return
  }
  resending.value = true
  try {
    const res = await useResendInvoice(props.orderId)
    if (res?.code !== 200) {
      showToast(res?.message || '重发失败，请稍后再试')
      return
    }
    showToast('已重新发送到邮箱')
  } catch (e: any) {
    showToast(e?.message || '重发失败，请稍后再试')
  } finally {
    resending.value = false
  }
}
</script>

<style lang="scss" scoped>
.invoice-popup {
  display: flex;
  flex-direction: column;
  max-height: 86vh;
  background: #f5f6f8;
  padding-bottom: env(safe-area-inset-bottom);

  .popup-header {
    position: relative;
    flex: none;
    padding: 16px;
    background: #fff;
    text-align: center;
    border-bottom: 1px solid #f2f2f2;

    .title {
      font-size: 16px;
      font-weight: 600;
      color: #1a1a1a;
    }

    .close {
      position: absolute;
      right: 14px;
      top: 18px;
      font-size: 16px;
      color: #999;
      cursor: pointer;
    }
  }

  .popup-body {
    flex: 1;
    overflow-y: auto;
    padding: 12px;
    -webkit-overflow-scrolling: touch;
  }

  /* 订单摘要：一眼确认"给哪笔单开票、能开多少钱" */
  .order-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 12px;
    background: #fff;
    border-radius: 14px;
    margin-bottom: 12px;

    &__info {
      min-width: 0;
      flex: 1;
    }

    &__name {
      font-size: 13px;
      font-weight: 500;
      color: #1a1a1a;
      line-height: 1.4;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    &__tag {
      display: inline-block;
      margin-top: 6px;
      padding: 1px 7px;
      border-radius: 6px;
      font-size: 11px;
      color: #ee5b3f;
      background: #fff1ec;
    }

    &__amount {
      flex: none;
      font-size: 18px;
      font-weight: 700;
      color: #ee5b3f;

      .sym {
        font-size: 12px;
        margin-right: 2px;
      }
    }
  }

  .section-title {
    margin: 12px 2px 8px;
    font-size: 13px;
    font-weight: 600;
    color: #1a1a1a;

    &__opt {
      font-weight: 400;
      color: #999;
    }
  }

  /* 抬头类型：分段控件比 radio 列表更紧凑，两个选项时最直观 */
  .type-switch {
    display: flex;
    padding: 4px;
    background: #eceef2;
    border-radius: 12px;

    &__item {
      flex: 1;
      height: 34px;
      line-height: 34px;
      text-align: center;
      font-size: 13px;
      color: #666;
      border-radius: 9px;
      transition: all 0.18s ease;

      &.active {
        color: #ee5b3f;
        font-weight: 600;
        background: #fff;
        box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08);
      }
    }
  }

  .form-card {
    background: #fff;
    border-radius: 14px;
    overflow: hidden;

    :deep(.van-field) {
      padding: 12px 14px;
    }

    :deep(.van-field__label) {
      width: 5.4em;
      font-size: 13px;
      color: #666;
    }

    :deep(.van-field__control) {
      font-size: 13px;
      color: #1a1a1a;
    }

    :deep(.van-cell::after) {
      left: 14px;
      right: 14px;
      border-color: #f4f5f7;
    }

    .row {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 14px;

      & + .row {
        border-top: 1px solid #f4f5f7;
      }

      &__label {
        flex: none;
        font-size: 13px;
        color: #666;
      }

      &__value {
        flex: 1;
        text-align: right;
        font-size: 13px;
        color: #1a1a1a;
        word-break: break-all;
      }

      &--total {
        .row__label,
        .row__value {
          font-weight: 600;
          color: #1a1a1a;
        }
      }
    }
  }

  /* 说明卡：灰底小字，把"能不能开/开了会怎样"一次讲清 */
  .tips-card {
    margin-top: 12px;
    padding: 12px 14px;
    background: #f7f8fa;
    border-radius: 12px;
    font-size: 11.5px;
    line-height: 1.7;
    color: #8b929e;

    &__line + &__line {
      margin-top: 2px;
    }
  }

  /* 已有发票状态卡 */
  .state-card {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 14px;
    background: #fff;
    border-radius: 14px;
    margin-bottom: 12px;

    &__icon {
      flex: none;
      width: 34px;
      height: 34px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
      background: #fff1ec;
      color: #ee5b3f;
      font-size: 18px;
    }

    &__text {
      min-width: 0;
    }

    &__title {
      font-size: 14px;
      font-weight: 600;
      color: #1a1a1a;
    }

    &__desc {
      margin-top: 4px;
      font-size: 11.5px;
      line-height: 1.5;
      color: #8b929e;
    }
  }

  .download-btn {
    margin-top: 14px;
  }

  .resend-btn {
    margin-top: 12px;
    color: #ee5b3f;
    border-color: #f0c9c1;
  }

  .popup-footer {
    flex: none;
    display: flex;
    gap: 10px;
    padding: 10px 12px 12px;
    background: #fff;
    border-top: 1px solid #f2f2f2;

    .footer-btn {
      flex: 1;
      height: 42px;
      font-size: 14px;

      &--primary {
        background: #ee5b3f;
        border-color: #ee5b3f;
        color: #fff;
      }
    }
  }
}
</style>
