<template>
  <div class="payout-page">
    <HeaderTop head-title="收款账户" go-back="true" go-back-fallback="/member/info"/>

    <!-- 说明卡：先说清楚"这里的账户决定提现打到哪"，作者才愿意绑 -->
    <section class="payout-tip">
      <h3>提现打款账户</h3>
      <p>创作收益申请提现后，平台把款项打到这里的<strong>默认账户</strong>。支持银行卡、微信、支付宝，
        请填写与实名认证一致的收款人姓名，账户信息有误会导致打款失败。</p>
    </section>

    <!-- 账户列表：默认账户置顶并带「默认」标记 -->
    <section class="payout-list">
      <div v-for="item in accounts" :key="item.id" class="payout-card" :class="{'is-default': item.defaultFlag}">
        <div class="payout-card__head">
          <span class="payout-card__icon" :class="`is-${item.channel.toLowerCase()}`">
            {{ channelShort(item.channel) }}
          </span>
          <div class="payout-card__meta">
            <p class="payout-card__title">
              {{ item.channelText }}
              <em v-if="item.defaultFlag" class="payout-card__badge">默认</em>
            </p>
            <p class="payout-card__no">{{ item.accountNoMask }}</p>
            <p class="payout-card__sub">
              {{ item.accountName }}
              <template v-if="item.bankName"> · {{ item.bankName }}</template>
            </p>
          </div>
        </div>
        <div class="payout-card__actions">
          <button type="button" class="is-plain" @click="openForm(item)">编辑</button>
          <button v-if="!item.defaultFlag" type="button" class="is-plain" @click="onSetDefault(item)">设为默认</button>
          <button type="button" class="is-danger" @click="onDelete(item)">删除</button>
        </div>
      </div>

      <div v-if="!loading && !accounts.length" class="payout-empty">
        <van-empty image="search" description="还没有绑定收款账户">
          <p class="payout-empty__tip">绑定后即可在「创作收益」页申请提现，平台才能把钱打给你</p>
        </van-empty>
      </div>
    </section>

    <div class="payout-footer">
      <van-button type="primary" block round @click="openForm()">添加收款账户</van-button>
    </div>

    <!-- 新增 / 编辑弹层：账号不回显，编辑时留空表示不改 -->
    <van-popup v-model:show="showForm" position="bottom" round :style="{padding: '0.9rem'}">
      <div class="payout-form">
        <div class="payout-form__head">
          <h3>{{ form.id ? '编辑收款账户' : '添加收款账户' }}</h3>
          <van-icon name="cross" size="16" @click="showForm = false"/>
        </div>

        <!-- 图片识别：截图里有姓名/账号，比手输快且不容易错，识别后仍然要作者核对 -->
        <div class="payout-form__ocr">
          <div class="payout-form__ocr-text">
            <p>上传截图自动填写</p>
            <span>支持支付宝/微信收款页截图、银行卡照片</span>
          </div>
          <button
              type="button"
              class="payout-form__ocr-btn"
              :class="{ 'is-loading': ocrLoading }"
              :disabled="ocrLoading"
              @click="triggerOcr"
          >
            <van-loading v-if="ocrLoading" size="11" color="#ee5b3f"/>
            {{ ocrLoading ? '识别中' : '上传图片' }}
          </button>
          <input
              ref="ocrInputRef"
              class="payout-form__ocr-file"
              type="file"
              accept="image/*"
              @change="onOcrFileChange"
          />
        </div>

        <div class="payout-form__channels">
          <button
              v-for="option in channelOptions"
              :key="option.value"
              type="button"
              :class="{active: form.channel === option.value, 'is-locked': ocrLoading}"
              :disabled="ocrLoading"
              @click="onChannelChange(option.value)"
          >
            {{ option.label }}
          </button>
        </div>

        <!-- 识别期间锁定录入：识别结果会整体回填，此刻手改的内容会被覆盖，也会造成渠道与账号错配 -->
        <p v-if="ocrLoading" class="payout-form__locked">正在识别图片，录入暂不可编辑…</p>

        <label class="payout-form__field">
          <span>收款人姓名</span>
          <input
              v-model.trim="form.accountName"
              type="text"
              maxlength="32"
              placeholder="需与实名认证姓名一致"
              :disabled="ocrLoading"
          />
        </label>

        <label class="payout-form__field">
          <span>{{ accountNoLabel }}</span>
          <input
              v-model.trim="form.accountNo"
              :type="form.channel === 'BANK' ? 'tel' : 'text'"
              :maxlength="form.channel === 'BANK' ? 24 : 64"
              :placeholder="accountNoPlaceholder"
              :disabled="ocrLoading"
          />
        </label>

        <label v-if="form.channel === 'BANK'" class="payout-form__field">
          <span>开户行</span>
          <input
              v-model.trim="form.bankName"
              type="text"
              maxlength="64"
              placeholder="如：招商银行深圳分行"
              :disabled="ocrLoading"
          />
        </label>

        <div class="payout-form__switch">
          <div>
            <p>设为默认收款账户</p>
            <span>申请提现时默认打到这里</span>
          </div>
          <van-switch v-model="form.asDefault" size="20" :disabled="ocrLoading"/>
        </div>

        <p v-if="form.id" class="payout-form__hint">
          账户信息如需修改，请重新输入完整账号（页面不回显完整卡号，避免信息泄露）
        </p>

        <van-button type="primary" block round :loading="saving" :disabled="ocrLoading" @click="onSave">
          {{ form.id ? '保存修改' : '确认添加' }}
        </van-button>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue'
import {showConfirmDialog, showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {
  useCreatorPayoutAccounts,
  useCreatorPayoutDelete,
  useCreatorPayoutOcr,
  useCreatorPayoutSave,
  useCreatorPayoutSetDefault,
  type CreatorPayoutAccount,
  type PayoutChannel,
} from '@/api/creation/creator_payout_api.ts'

/** 渠道选项：编码与后端 CreatorPayoutAccount.CHANNEL_* 一一对应 */
const channelOptions: Array<{ value: PayoutChannel; label: string }> = [
  {value: 'ALIPAY', label: '支付宝'},
  {value: 'WECHAT', label: '微信'},
  {value: 'BANK', label: '银行卡'},
]

const accounts = ref<CreatorPayoutAccount[]>([])
const loading = ref(false)
const saving = ref(false)
const showForm = ref(false)

/** 图片识别状态：识别期间禁用按钮并显示 loading，避免重复上传把模型排队打满 */
const ocrLoading = ref(false)
const ocrInputRef = ref<HTMLInputElement | null>(null)

const form = reactive<{
  id: string | number | null
  channel: PayoutChannel
  accountName: string
  accountNo: string
  bankName: string
  asDefault: boolean
}>({
  id: null,
  channel: 'ALIPAY',
  accountName: '',
  accountNo: '',
  bankName: '',
  asDefault: false,
})

/** 账号输入框标题/占位随渠道变化：三种收款方式的"账号"含义完全不同 */
const accountNoLabel = computed(() => {
  if (form.channel === 'BANK') return '银行卡号'
  if (form.channel === 'WECHAT') return '微信号'
  return '支付宝账号'
})

const accountNoPlaceholder = computed(() => {
  if (form.channel === 'BANK') return '请输入 12~24 位银行卡号'
  if (form.channel === 'WECHAT') return '微信号或绑定手机号'
  return '手机号或邮箱'
})

/** 卡片左上角的方形字标：不引入图片资源，用渠道首字做区分 */
const channelShort = (channel: string) => {
  if (channel === 'BANK') return '卡'
  if (channel === 'WECHAT') return '微'
  return '支'
}

const fetchAccounts = async () => {
  loading.value = true
  try {
    const res = await useCreatorPayoutAccounts()
    if (Number(res?.code) !== 200) {
      showToast(res?.message || '收款账户加载失败')
      return
    }
    accounts.value = res.data || []
  } catch (e) {
    showToast('收款账户加载失败，请稍后重试')
  } finally {
    loading.value = false
  }
}

const resetForm = () => {
  form.id = null
  form.channel = 'ALIPAY'
  form.accountName = ''
  form.accountNo = ''
  form.bankName = ''
  // 第一个账户默认设为默认账户，省去作者再点一次"设为默认"
  form.asDefault = accounts.value.length === 0
}

const openForm = (item?: CreatorPayoutAccount) => {
  resetForm()
  if (item) {
    form.id = item.id
    form.channel = item.channel as PayoutChannel
    form.accountName = item.accountName
    form.bankName = item.bankName || ''
    form.asDefault = Boolean(item.defaultFlag)
    // 完整账号不回显：留空时后端要求重新输入，避免在页面上暴露原始卡号
    form.accountNo = ''
  }
  showForm.value = true
}

const onChannelChange = (channel: PayoutChannel) => {
  if (form.channel === channel) return
  form.channel = channel
  form.accountNo = ''
  if (channel !== 'BANK') form.bankName = ''
}

/** 触发文件选择（用隐藏 input，避免引入额外上传组件） */
const triggerOcr = () => {
  if (ocrLoading.value) return
  ocrInputRef.value?.click()
}

/**
 * 选图后上传识别并回填。
 * 规则：只覆盖识别出的非空字段，作者已手填的内容不被空串冲掉；
 * 演示数据（demo=true）额外提示，因为它不是从图里认出来的。
 */
const onOcrFileChange = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files && input.files[0]
  // 清空 value，保证同一张图可以再选一次
  input.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) {
    showToast('请选择图片文件（截图或照片）')
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    showToast('图片不能超过 5MB，请压缩后重试')
    return
  }
  ocrLoading.value = true
  try {
    const res = await useCreatorPayoutOcr(file)
    if (Number(res?.code) !== 200 || !res.data) {
      showToast(res?.message || '识别失败，请手动填写')
      return
    }
    const data = res.data
    // 先切渠道再回填：切渠道会清空账号，顺序反了刚识别出的账号会被清掉
    if (data.channel === 'ALIPAY' || data.channel === 'WECHAT' || data.channel === 'BANK') {
      form.channel = data.channel
    }
    if (data.accountName) form.accountName = data.accountName
    if (data.accountNo) form.accountNo = data.accountNo
    if (data.bankName) form.bankName = data.bankName
    if (form.channel !== 'BANK') form.bankName = ''

    showToast({
      message: data.message || '已识别，请核对后保存',
      duration: data.demo ? 3500 : 2000,
    })
  } catch (e: any) {
    showToast(e?.message || '识别失败，请手动填写')
  } finally {
    ocrLoading.value = false
  }
}

const validate = () => {
  if (!form.accountName) return '请填写收款人姓名'
  if (!form.accountNo) return `请填写${accountNoLabel.value}`
  if (form.channel === 'BANK') {
    if (!/^\d{12,24}$/.test(form.accountNo)) return '银行卡号应为 12~24 位数字'
    if (!form.bankName) return '请填写开户行'
  } else if (form.accountNo.length < 2 || form.accountNo.length > 64) {
    return '收款账号长度应在 2~64 位之间'
  }
  return ''
}

const onSave = async () => {
  if (saving.value) return
  const message = validate()
  if (message) {
    showToast(message)
    return
  }
  saving.value = true
  try {
    const res = await useCreatorPayoutSave({
      id: form.id,
      channel: form.channel,
      accountName: form.accountName,
      accountNo: form.accountNo,
      bankName: form.bankName,
      asDefault: form.asDefault,
    })
    if (Number(res?.code) !== 200) {
      showToast(res?.message || '保存失败')
      return
    }
    showForm.value = false
    showToast(form.id ? '已保存' : '已添加收款账户')
    await fetchAccounts()
  } catch (e) {
    showToast('保存失败，请稍后重试')
  } finally {
    saving.value = false
  }
}

const onSetDefault = async (item: CreatorPayoutAccount) => {
  try {
    const res = await useCreatorPayoutSetDefault(item.id)
    if (Number(res?.code) !== 200) {
      showToast(res?.message || '设置失败')
      return
    }
    showToast('已设为默认收款账户')
    await fetchAccounts()
  } catch (e) {
    showToast('设置失败，请稍后重试')
  }
}

const onDelete = async (item: CreatorPayoutAccount) => {
  try {
    await showConfirmDialog({
      title: '删除收款账户',
      message: `确认删除${item.channelText} ${item.accountNoMask}？删除后提现将不再打款到该账户。`,
      confirmButtonText: '删除',
      confirmButtonColor: '#e6493d',
    })
  } catch (e) {
    // 取消删除
    return
  }
  try {
    const res = await useCreatorPayoutDelete(item.id)
    if (Number(res?.code) !== 200 || !res.data) {
      showToast(res?.message || '删除失败')
      return
    }
    showToast('已删除')
    await fetchAccounts()
  } catch (e) {
    showToast('删除失败，请稍后重试')
  }
}

onMounted(fetchAccounts)
</script>

<style lang="scss" scoped>
.payout-page {
  position: absolute;
  inset: 0;
  z-index: 202;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding-bottom: 2.4rem;
  background: var(--body-bg, #f5f6f8);
}

.payout-tip {
  margin: 0.5rem 0.6rem 0;
  padding: 0.7rem 0.75rem;
  border-radius: 0.8rem;
  background: linear-gradient(135deg, rgba(238, 91, 63, 0.1) 0%, rgba(238, 91, 63, 0.03) 100%);

  h3 {
    margin: 0 0 0.24rem;
    font-size: 0.68rem;
    font-weight: 600;
    color: $brand-600;
  }

  p {
    margin: 0;
    font-size: 0.54rem;
    line-height: 1.75;
    color: var(--text-secondary, #7b8494);

    strong {
      color: $brand-600;
      font-weight: 600;
    }
  }
}

.payout-list {
  padding: 0.5rem 0.6rem 0;
}

.payout-card {
  margin-bottom: 0.45rem;
  padding: 0.65rem 0.7rem 0.5rem;
  border-radius: 0.8rem;
  background: #fff;
  box-shadow: 0 0.08rem 0.3rem rgba(31, 41, 55, 0.05);

  // 默认账户加一圈浅品牌色描边，列表里一眼能认出"钱会打到这张"
  &.is-default {
    border: 1px solid rgba(238, 91, 63, 0.28);
    box-shadow: 0 0.12rem 0.4rem rgba(238, 91, 63, 0.12);
  }

  &__head {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  &__icon {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.4rem;
    height: 1.4rem;
    border-radius: 0.4rem;
    font-size: 0.62rem;
    font-weight: 600;

    &.is-alipay {
      background: rgba(22, 119, 255, 0.1);
      color: #1677ff;
    }

    &.is-wechat {
      background: rgba(7, 193, 96, 0.1);
      color: #07c160;
    }

    &.is-bank {
      background: rgba(238, 91, 63, 0.1);
      color: $brand-600;
    }
  }

  &__meta {
    flex: 1;
    min-width: 0;
  }

  &__title {
    display: flex;
    align-items: center;
    gap: 0.2rem;
    margin: 0;
    font-size: 0.64rem;
    font-weight: 600;
    color: var(--text, #222);
  }

  &__badge {
    padding: 0.02rem 0.22rem;
    border-radius: 999px;
    background: rgba(238, 91, 63, 0.1);
    color: $brand-600;
    font-size: 0.44rem;
    font-style: normal;
    font-weight: 500;
  }

  &__no {
    margin: 0.16rem 0 0;
    font-family: Menlo, Consolas, monospace;
    font-size: 0.6rem;
    letter-spacing: 0.02rem;
    color: var(--text, #333);
  }

  &__sub {
    margin: 0.12rem 0 0;
    font-size: 0.5rem;
    color: var(--text-secondary, #a6adbb);
  }

  &__actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.3rem;
    margin-top: 0.4rem;
    padding-top: 0.4rem;
    border-top: 1px solid rgba(0, 0, 0, 0.045);

    button {
      padding: 0.16rem 0.5rem;
      border-radius: 999px;
      border: 1px solid rgba(0, 0, 0, 0.08);
      background: #fff;
      font-size: 0.5rem;
      color: var(--text-secondary, #6b7488);

      &.is-plain:active {
        background: #f7f8fa;
      }

      &.is-danger {
        border-color: rgba(230, 73, 61, 0.22);
        color: #e6493d;
      }
    }
  }
}

.payout-empty {
  padding: 0.6rem 0;

  &__tip {
    margin: 0;
    font-size: 0.52rem;
    color: var(--text-secondary, #a6adbb);
  }
}

.payout-footer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 0.4rem 0.6rem calc(0.4rem + env(safe-area-inset-bottom));
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 -0.04rem 0.3rem rgba(31, 41, 55, 0.06);
}

.payout-form {
  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.5rem;

    h3 {
      margin: 0;
      font-size: 0.76rem;
      color: var(--text, #222);
    }
  }

  // 图片识别入口：虚线框区分"这是辅助操作"，主操作仍是下面的渠道选择与保存
  &__ocr {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    margin-bottom: 0.5rem;
    padding: 0.4rem 0.45rem;
    border: 1px dashed rgba(238, 91, 63, 0.35);
    border-radius: 0.5rem;
    background: rgba(238, 91, 63, 0.04);
  }

  &__ocr-text {
    flex: 1;
    min-width: 0;

    p {
      margin: 0;
      font-size: 0.56rem;
      font-weight: 600;
      color: $brand-600;
    }

    span {
      display: block;
      margin-top: 0.08rem;
      font-size: 0.46rem;
      line-height: 1.5;
      color: var(--text-secondary, #a6adbb);
    }
  }

  &__ocr-btn {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 0.1rem;
    padding: 0.2rem 0.4rem;
    border: none;
    border-radius: 999px;
    background: $brand-500;
    font-size: 0.5rem;
    color: #fff;

    &.is-loading,
    &:disabled {
      opacity: 0.7;
    }
  }

  // 原生 file input 隐藏，点击上面的按钮触发
  &__ocr-file {
    display: none;
  }

  // 识别期间锁定录入的提示条
  &__locked {
    margin: 0 0 0.24rem;
    font-size: 0.48rem;
    color: $brand-600;
  }

  // 收款方式三选一：胶囊按钮，选中的用品牌色实底
  &__channels {
    display: flex;
    gap: 0.24rem;
    margin-bottom: 0.5rem;

    button {
      flex: 1;
      height: 1.05rem;
      border: 1px solid rgba(238, 91, 63, 0.18);
      border-radius: 999px;
      background: rgba(238, 91, 63, 0.05);
      font-size: 0.56rem;
      color: $ink-700;

      &.active {
        border-color: transparent;
        background: $brand-500;
        color: #fff;
      }

      // 识别中：渠道按钮不可点，压暗表示锁住
      &.is-locked {
        opacity: 0.5;
      }
    }
  }

  // 一行一组"标签 + 输入"：标签定宽且禁止折行，否则「收款人姓名」这种 5 字标签
  // 在窄容器里会按字断成两行，看起来就像标签和输入框换行了
  &__field {
    display: flex;
    align-items: center;
    flex-wrap: nowrap;
    gap: 0.2rem;
    padding: 0.42rem 0;
    border-bottom: 1px solid rgba(0, 0, 0, 0.05);

    span {
      flex: 0 0 3.5rem;
      white-space: nowrap;
      font-size: 0.56rem;
      color: var(--text, #333);
    }

    input {
      flex: 1 1 auto;
      width: auto;
      min-width: 0;
      border: none;
      outline: none;
      background: transparent;
      font-size: 0.58rem;
      color: var(--text, #222);

      &::placeholder {
        color: #b6bcc8;
      }

      // 识别中：原生 disabled 会变灰，这里保持正文字号只压暗，避免看起来像"字段被清空"
      &:disabled {
        -webkit-text-fill-color: var(--text, #222);
        opacity: 0.55;
      }
    }
  }

  &__switch {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.45rem 0 0.2rem;

    p {
      margin: 0;
      font-size: 0.58rem;
      color: var(--text, #333);
    }

    span {
      display: block;
      margin-top: 0.08rem;
      font-size: 0.48rem;
      color: var(--text-secondary, #a6adbb);
    }
  }

  &__hint {
    margin: 0.1rem 0 0.4rem;
    font-size: 0.48rem;
    line-height: 1.6;
    color: var(--text-secondary, #a6adbb);
  }
}
</style>
