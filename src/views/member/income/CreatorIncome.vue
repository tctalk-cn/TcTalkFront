<template>
  <div class="creator-income">
    <HeaderTop go-back="true" head-title="创作收益" go-back-fallback="/member"/>

    <!-- 收益概览卡 -->
    <section class="income-hero">
      <span class="income-hero__glow"/>
      <p class="income-hero__label">累计创作收益（元）</p>
      <p class="income-hero__value">
        <span>¥</span>{{ money(overview.totalAmount) }}
      </p>
      <p class="income-hero__hint">
        本月 ¥{{ money(overview.monthAmount) }}
        <template v-if="overview.monthGrowth !== undefined && overview.monthGrowth !== null && overview.monthGrowth !== ''">
          <em :class="Number(overview.monthGrowth) >= 0 ? 'is-up' : 'is-down'">
            {{ Number(overview.monthGrowth) >= 0 ? '↑' : '↓' }}{{ Math.abs(Number(overview.monthGrowth)) }}%
          </em>
        </template>
        · 今日 ¥{{ money(overview.todayAmount) }}
      </p>
      <!-- 累计收益和"现在能提多少"放在同一屏：提现后这里会立刻变化，作者一眼能看出钱去哪了 -->
      <p class="income-hero__chips">
        <span class="is-available">可提现 ¥{{ money(account.availableAmount) }}</span>
        <span v-if="Number(account.frozenAmount) > 0" class="is-frozen">提现中 ¥{{ money(account.frozenAmount) }}</span>
      </p>
      <div class="income-hero__actions">
        <button type="button" class="is-primary" @click="openWithdraw">
          {{ account.appliedToday ? '今日已申请' : '申请提现' }}
        </button>
        <button type="button" @click="showRule = true">结算规则</button>
      </div>
    </section>

    <!-- 结算指标 -->
    <section class="stat-card">
      <div class="stat-card__head">
        <h3>结算概览</h3>
        <span>收益 T+{{ settleRule.settleDays }} 结算，结算后即可提现</span>
      </div>
      <div class="stat-grid">
        <div class="stat-item is-settled">
          <b>¥{{ money(account.availableAmount) }}</b>
          <span>可提现</span>
        </div>
        <div class="stat-item is-frozen">
          <b>¥{{ money(account.frozenAmount) }}</b>
          <span>提现中</span>
        </div>
        <div class="stat-item is-pending">
          <b>¥{{ money(overview.pendingAmount) }}</b>
          <span>待结算</span>
        </div>
        <div class="stat-item">
          <b>¥{{ money(account.totalWithdrawn) }}</b>
          <span>累计提现</span>
        </div>
      </div>
      <!-- 提现不可用的原因（未到结算期 / 未满门槛 / 今日已申请），直接摊在卡片里，不用点按钮才知道 -->
      <p v-if="account.reason" class="stat-card__reason">{{ account.reason }}</p>
      <!-- 有退款冲正导致的历史欠款时，必须显式说明"后续收益会先抵扣"，
           否则作者看到收益入账后又变少，会当成平台少给了钱 -->
      <p v-if="debtTip" class="stat-card__debt">{{ debtTip }}</p>
    </section>

    <!-- 提现记录：申请后立刻能在页面上看到单据，不用再进弹层查 -->
    <section class="withdraw-card">
      <div class="withdraw-card__head">
        <h3>提现记录</h3>
        <span>累计已到账 ¥{{ money(account.totalWithdrawn) }}</span>
      </div>
      <div v-if="withdrawRecords.length" class="withdraw-list">
        <!-- 每条记录可点开：作者最常问"钱到底打到哪了"，到账详情必须能自己查到 -->
        <div
          v-for="item in withdrawRecords"
          :key="item.withdrawNo"
          class="withdraw-item"
          role="button"
          tabindex="0"
          @click="openWithdrawDetail(item)"
        >
          <div class="withdraw-item__main">
            <span class="withdraw-item__amount">¥{{ money(item.amount) }}</span>
            <span class="withdraw-item__status" :class="withdrawStatusClass(item.status)">
              {{ withdrawStatusText(item.status) }}
            </span>
          </div>
          <div class="withdraw-item__sub">
            <span>{{ item.withdrawNo }}</span>
            <span>{{ shortTime(item.createTime) }} 申请</span>
          </div>
          <div class="withdraw-item__pay">
            <span class="withdraw-item__payee">{{ withdrawPayee(item) }}</span>
            <span class="withdraw-item__detail">
              {{ Number(item.status) === 3 ? '查看打款去向' : '查看详情' }}
              <van-icon name="arrow"/>
            </span>
          </div>
        </div>
      </div>
      <p v-else class="withdraw-card__empty">
        还没有提现申请。收益结算后进入「可提现」，满 ¥{{ money(account.withdrawThreshold) }} 即可申请。
      </p>
    </section>
    <section class="trend-card">
      <div class="trend-card__head">
        <h3>近 7 日收益</h3>
        <span>合计 ¥{{ money(trendTotal) }}</span>
      </div>
      <div class="trend-bars">
        <div v-for="(item, index) in trendList" :key="item.date" class="trend-bar">
          <span class="trend-bar__value">{{ Number(item.amount) > 0 ? money(item.amount) : '' }}</span>
          <span
            class="trend-bar__bar"
            :class="{ 'is-today': index === trendList.length - 1 }"
            :style="{ height: barHeight(item.amount) }"
          />
          <span class="trend-bar__date">{{ index === trendList.length - 1 ? '今天' : item.date }}</span>
        </div>
      </div>
      <p v-if="!trendTotal" class="trend-card__empty">近 7 日暂无收益，发布作品后收益会按天累计</p>
    </section>

    <!-- 收益构成 -->
    <section class="mix-card">
      <div class="mix-card__head">
        <h3>收益构成</h3>
        <span>累计口径</span>
      </div>
      <div v-if="compositionList.length" class="mix-list">
        <div v-for="item in compositionList" :key="item.type" class="mix-item">
          <div class="mix-item__row">
            <span class="mix-item__label">
              <i :style="{ background: typeColor(item.type) }"/>
              {{ item.label }}
            </span>
            <span class="mix-item__ratio">{{ Number(item.ratio).toFixed(1) }}%</span>
            <b class="mix-item__amount">¥{{ money(item.amount) }}</b>
          </div>
          <div class="mix-item__track">
            <span
              :style="{ width: Math.max(Number(item.ratio), 2) + '%', background: typeColor(item.type) }"
            />
          </div>
        </div>
      </div>
      <van-empty v-else image="search" description="暂无收益构成数据"/>
    </section>

    <!-- 收益明细 -->
    <section class="detail-card">
      <div class="detail-card__head">
        <h3>收益明细</h3>
        <span>{{ totalCount ? `共 ${totalCount} 条` : '记录每笔收益与结算状态' }}</span>
      </div>
      <div class="detail-filter">
        <button
          v-for="item in filterOptions"
          :key="item.value"
          type="button"
          :class="{ active: activeType === item.value }"
          @click="onFilterChange(item.value)"
        >
          {{ item.label }}
        </button>
      </div>
      <van-list
        v-if="records.length"
        v-model:loading="loading"
        :finished="finished"
        finished-text="没有更多了"
        :immediate-check="false"
        @load="loadMore"
      >
        <div class="detail-list">
          <div v-for="record in records" :key="record.id" class="detail-item">
            <span class="detail-item__icon" :style="{ background: typeSoftColor(record.incomeType), color: typeColor(record.incomeType) }">
              {{ typeShort(record.incomeType) }}
            </span>
            <div class="detail-item__main">
              <p class="detail-item__title">{{ record.albumName || '会员分成' }}</p>
              <p class="detail-item__meta">
                {{ typeLabel(record.incomeType) }}
                <!-- 打赏收益让作者看到「谁打赏的」；打赏总额与到手金额不同，一并展示分账口径。
                     历史打赏单在订单域可能查不到流水，此时不展示这一段，避免出现「来自未知用户」的噪音 -->
                <template v-if="record.incomeType === 'reward' && (record.payerNickname || record.payerMemberId)">
                  <!-- 打赏人可点进主页（与专辑/声音里的作者名同一去向）：
                       只有拿到 payerMemberId 才生成链接，历史流水缺 memberId 时退回纯文本，避免死链 -->
                  <span class="detail-item__payer"> · 来自
                    <router-link
                      v-if="record.payerMemberId"
                      class="detail-item__payer-link"
                      :to="{path: '/streamer/streamerDetail', query: {memberId: record.payerMemberId}}"
                    >
                      {{ record.payerNickname || `会员#${record.payerMemberId}` }}
                    </router-link>
                    <template v-else>{{ record.payerNickname }}</template>
                  </span>
                  <span v-if="Number(record.payerAmount) > 0" class="detail-item__payer-amount">
                    · 打赏 ¥{{ money(record.payerAmount) }}
                  </span>
                </template>
                <span> · {{ record.createTime }}</span>
              </p>
            </div>
            <div class="detail-item__right">
              <p class="detail-item__amount" :class="{ 'is-void': record.status === 2 }">+{{ money(record.amount) }}</p>
              <p class="detail-item__status" :class="incomeStatusClass(record.status)">
                {{ incomeStatusText(record.status) }}
              </p>
            </div>
          </div>
        </div>
      </van-list>
      <van-empty v-if="!loading && !records.length" image="search" description="暂无收益记录">
        <p class="detail-card__empty-tip">作品被收听、被购买、被打赏后，收益会实时记入这里</p>
      </van-empty>
    </section>

    <!-- 说明 -->
    <section class="faq-card">
      <h3>收益说明</h3>
      <div class="faq-item">
        <p class="faq-item__q">收益怎么算？</p>
        <p class="faq-item__a">会员分成按会员收听时长占比分摊会员收入；付费专辑按成交额扣除渠道成本后分成；打赏与广告分成按平台规则结算，具体比例见「结算规则」。</p>
      </div>
      <div class="faq-item">
        <p class="faq-item__q">什么时候到账？</p>
        <p class="faq-item__a">收益产生后先进入「待结算」，T+{{ settleRule.settleDays }} 结算完成转入「可提现」，可在本页申请提现，单次起提 ¥{{ money(settleRule.withdrawThreshold) }}。</p>
      </div>
      <div class="faq-item">
        <p class="faq-item__q">收益数据有延迟吗？</p>
        <p class="faq-item__a">明细为近实时数据，统计概览按小时更新，跨天清算时可能出现短暂差异。</p>
      </div>
    </section>

    <!-- 提现弹层：申请后只生成提现单并冻结资金，打款由后端定时结算任务推进 -->
    <van-popup v-model:show="showWithdraw" position="bottom" round :style="{padding: '0.9rem'}">
      <div class="withdraw">
        <div class="withdraw__head">
          <h3>申请提现</h3>
          <van-icon name="cross" size="16" @click="showWithdraw = false"/>
        </div>
        <p class="withdraw__amount">
          可提现 <b>¥{{ money(account.availableAmount) }}</b>
        </p>
        <p v-if="Number(account.frozenAmount) > 0" class="withdraw__frozen">
          另有 ¥{{ money(account.frozenAmount) }} 提现处理中，到账后计入累计提现
        </p>
        <!-- 打款去向：没有收款账户就只能"申请了打不出去"，所以这里必须显式展示并给绑定入口 -->
        <div class="withdraw__payee">
          <span>到账账户</span>
          <b v-if="account.hasPayoutAccount">{{ account.payoutAccountInfo }}</b>
          <router-link v-else to="/member/payoutAccount" class="withdraw__bind">尚未绑定，去绑定</router-link>
        </div>
        <ul class="withdraw__rules">
          <li>本次申请 ¥{{ money(withdrawAmount) }}（按可提现余额全额申请）</li>
          <li>单次起提 ¥{{ money(account.withdrawThreshold) }}，每日最多申请 1 次</li>
          <li>提现申请后 1~3 个工作日到账，手续费 0</li>
        </ul>
        <p v-if="account.reason" class="withdraw__tip">{{ account.reason }}</p>
        <van-button
          type="primary"
          block
          round
          :loading="withdrawing"
          :disabled="!account.canWithdraw"
          @click="onWithdraw"
        >
          提交提现申请
        </van-button>

        <div v-if="withdrawRecords.length" class="withdraw__records">
          <h4>提现记录</h4>
          <div
            v-for="item in withdrawRecords"
            :key="item.withdrawNo"
            class="withdraw__record"
            @click="openWithdrawDetail(item)"
          >
            <span class="withdraw__record-amount">¥{{ money(item.amount) }}</span>
            <span class="withdraw__record-status" :class="withdrawStatusClass(item.status)">{{ withdrawStatusText(item.status) }}</span>
            <span class="withdraw__record-time">{{ shortTime(item.createTime) }}</span>
          </div>
        </div>
      </div>
    </van-popup>

    <!-- 提现详情：回答"这笔钱打到哪、什么时候到的、流水号是多少"，驳回时解释原因 -->
    <van-popup v-model:show="showDetail" position="bottom" round :style="{padding: '0.9rem'}">
      <div v-if="detail" class="withdraw-detail">
        <div class="withdraw-detail__head">
          <h3>提现详情</h3>
          <van-icon name="cross" size="16" @click="showDetail = false"/>
        </div>

        <p class="withdraw-detail__amount">
          <span>¥</span>{{ money(detail.actualAmount ?? detail.amount) }}
        </p>
        <p class="withdraw-detail__status" :class="withdrawStatusClass(detail.status)">
          {{ withdrawStatusText(detail.status) }}
          <em v-if="Number(detail.status) === 3 && detail.payTime">· 已于 {{ fullTime(detail.payTime) }} 到账</em>
        </p>

        <ul class="withdraw-detail__rows">
          <li>
            <span>提现金额</span>
            <b>¥{{ money(detail.amount) }}</b>
          </li>
          <li v-if="Number(detail.feeAmount) > 0">
            <span>手续费</span>
            <b>-¥{{ money(detail.feeAmount) }}</b>
          </li>
          <li>
            <span>打款方式</span>
            <b>{{ detail.channelText || channelName(detail.channel) }}</b>
          </li>
          <li>
            <span>收款账户</span>
            <b>{{ detail.accountInfo || '早期提现单未记录（可凭流水号联系客服核查）' }}</b>
          </li>
          <li>
            <span>申请时间</span>
            <b>{{ fullTime(detail.createTime) }}</b>
          </li>
          <li v-if="detail.payTime">
            <span>到账时间</span>
            <b>{{ fullTime(detail.payTime) }}</b>
          </li>
          <li v-if="detail.payChannelNo">
            <span>渠道流水号</span>
            <b class="is-mono">{{ detail.payChannelNo }}</b>
          </li>
          <li>
            <span>提现单号</span>
            <b class="is-mono">{{ detail.withdrawNo }}</b>
          </li>
        </ul>

        <p v-if="Number(detail.status) === 4 && detail.failReason" class="withdraw-detail__fail">
          驳回原因：{{ detail.failReason }}
        </p>
        <p v-if="Number(detail.status) === 1 || Number(detail.status) === 2" class="withdraw-detail__tip">
          平台审核通过后 1~3 个工作日到账，到账后本页会更新为「已到账」并显示渠道流水号。
        </p>
      </div>
    </van-popup>

    <!-- 结算规则弹层：文案由后台规则下发，运营调比例/账期/门槛后这里同步变化 -->
    <van-popup v-model:show="showRule" position="bottom" round :style="{padding: '0.9rem'}">
      <div class="withdraw">
        <div class="withdraw__head">
          <h3>结算规则</h3>
          <van-icon name="cross" size="16" @click="showRule = false"/>
        </div>
        <p class="withdraw__scope">
          当前适用：<b>{{ settleRule.ruleName }}</b>
          <em v-if="settleRule.scopeName">{{ settleRule.scopeName }}</em>
        </p>
        <ul class="withdraw__rules">
          <li v-for="item in settleRule.descriptions" :key="item.label">
            {{ item.label }}：{{ item.text }}
          </li>
        </ul>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue'
import {showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {
  useCreatorAccount,
  useCreatorIncomeOverview,
  useCreatorIncomeRecords,
  useCreatorSettleRule,
  useCreatorWithdrawApply,
  useCreatorWithdrawRecords,
  type CreatorAccount,
  type CreatorIncomeComposition,
  type CreatorIncomeOverview,
  type CreatorIncomeRecord,
  type CreatorIncomeTrend,
  type CreatorSettleRule,
  type CreatorWithdrawRecord,
} from '@/api/creation/creator_income_api.ts'

const PAGE_SIZE = 10

/** 收益类型：编码 -> 名称/简称/主色（色板走暖色系，与全站品牌橙一致；同类目靠明度区分而非再引入蓝色） */
const TYPE_META: Record<string, { label: string; short: string; color: string; soft: string }> = {
  member_share: {label: '会员分成', short: '会', color: '#ee5b3f', soft: 'rgba(238,91,63,0.12)'},
  paid_album: {label: '付费专辑', short: '专', color: '#f79009', soft: 'rgba(247,144,9,0.12)'},
  reward: {label: '打赏收益', short: '赏', color: '#e0507a', soft: 'rgba(224,80,122,0.12)'},
  ad: {label: '广告分成', short: '广', color: '#2fa87a', soft: 'rgba(47,168,122,0.12)'},
  // 订单域分账直接写入的三类收益（原来只有打赏能进收益台账，内容收益根本到不了这里）
  content: {label: '付费内容', short: '内', color: '#d97706', soft: 'rgba(217,119,6,0.12)'},
  comic: {label: '漫画付费', short: '漫', color: '#c2410c', soft: 'rgba(194,65,12,0.12)'},
  book: {label: '书籍收益', short: '书', color: '#9a3412', soft: 'rgba(154,52,18,0.12)'},
  // 会员免费听播放分成：无订单，按月按播放量结算（作者最需要看到"会员听得越多、分成越多"）
  vip_play: {label: '会员播放分成', short: '会播', color: '#7c3aed', soft: 'rgba(124,58,237,0.12)'},
}

/**
 * 收益结算状态文案：2 是"已退款冲正"（订单退款后该笔收益作废），
 * 游客/作者看到时必须明确区分于「待结算」，否则会以为这笔钱还会到账
 */
function incomeStatusText(status: number) {
  if (Number(status) === 1) return '已结算'
  if (Number(status) === 2) return '已退款冲正'
  return '待结算'
}

function incomeStatusClass(status: number) {
  if (Number(status) === 1) return 'is-settled'
  if (Number(status) === 2) return 'is-void'
  return 'is-pending'
}


const filterOptions = [
  {value: '', label: '全部'},
  {value: 'content', label: '付费内容'},
  {value: 'comic', label: '漫画付费'},
  {value: 'book', label: '书籍收益'},
  {value: 'vip_play', label: '会员播放分成'},
  {value: 'member_share', label: '会员分成'},
  {value: 'paid_album', label: '付费专辑'},
  {value: 'reward', label: '打赏收益'},
  {value: 'ad', label: '广告分成'},
]

const overview = reactive<CreatorIncomeOverview>({
  totalAmount: '0',
  settledAmount: '0',
  pendingAmount: '0',
  monthAmount: '0',
  lastMonthAmount: '0',
  todayAmount: '0',
  withdrawThreshold: '100',
  composition: [],
  trend: [],
})

const trendList = ref<CreatorIncomeTrend[]>([])
const records = ref<CreatorIncomeRecord[]>([])

/**
 * 资金账户：可提现余额的真实来源。
 * 与「已结算收益合计」不同，申请提现会立刻减少这里的余额，提现成功后再计入累计提现，
 * 所以页面上"提现前后余额不一致"才是正确行为。
 */
const account = reactive<CreatorAccount>({
  memberId: '',
  availableAmount: '0',
  frozenAmount: '0',
  totalIncome: '0',
  totalWithdrawn: '0',
  withdrawThreshold: '100',
  settleDays: 7,
  pendingAmount: '0',
  earliestSettleDate: '',
  ruleName: '平台默认规则',
  canWithdraw: false,
  reason: '',
  appliedToday: false,
  hasPayoutAccount: false,
  payoutAccountId: '',
  payoutChannel: '',
  payoutChannelText: '',
  payoutAccountInfo: '',
  debtAmount: '0',
})

const withdrawRecords = ref<CreatorWithdrawRecord[]>([])
const withdrawing = ref(false)

/**
 * 待抵扣欠款提示：退款冲正时作者已提走的那部分钱会记成欠款，后续收益按时间先后抵扣。
 * 只有金额 > 0 才出现——没有欠款的作者看不到任何附加说明，避免平白制造疑问。
 */
const debtTip = computed(() => {
  const debt = Number(account.debtAmount || 0)
  if (!(debt > 0)) return ''
  return `待抵扣 ¥${money(account.debtAmount)}：此前有订单退款时你已提走该笔分成，后续收益会按时间先后自动抵扣，抵扣完自动消失`
})

/** 提现详情弹层：展示"这笔钱打到哪、什么时候到、流水号多少" */
const showDetail = ref(false)
const detail = ref<CreatorWithdrawRecord | null>(null)

/** 提现按可提现余额全额申请：没有输入框，避免作者提出一个不合法金额来回试错 */
const withdrawAmount = computed(() => account.availableAmount || '0')

/**
 * 生效结算规则：文案/账期/提现门槛统一由后端下发（后台可配默认、角色、作者、专辑四档）。
 * 这里保留一份与平台默认口径一致的兜底值，规则接口异常时页面仍可正常展示，不会出现空白弹层。
 */
const settleRule = reactive<CreatorSettleRule>({
  ruleName: '平台默认规则',
  scopeType: 'DEFAULT',
  scopeName: '平台默认',
  fallback: true,
  memberAuthorRate: '70',
  paidAlbumAuthorRate: '70',
  rewardAuthorRate: '70',
  adAuthorRate: '70',
  contentPoolRate: '50',
  settleDays: 7,
  withdrawThreshold: '100',
  descriptions: [
    {label: '会员收入池', text: '会员收入中的 50% 划入内容分成池，池内按各专辑有效播放占比分摊'},
    {label: '会员分成', text: '按会员在自然月内的有效收听时长占比分摊会员收入，作者分成 70%'},
    {label: '付费专辑', text: '成交额扣除渠道与运营成本后，作者分成 70%'},
    {label: '打赏收益', text: '按 70% 结算给创作者，剩余用于平台运营'},
    {label: '广告分成', text: '按广告曝光与完播情况折算，作者分成 70%'},
    {label: '结算周期', text: '收益产生后 T+7 结算，结算后进入可提现余额'},
    {label: '提现门槛', text: '可提现余额满 ¥100.00 可申请提现'},
  ],
})
const loading = ref(false)
const finished = ref(false)
const pageNum = ref(1)
const totalCount = ref(0)
const activeType = ref('')
const showWithdraw = ref(false)
const showRule = ref(false)

const compositionList = computed<CreatorIncomeComposition[]>(() => overview.composition || [])

const trendTotal = computed(() =>
  trendList.value.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
)

const money = (value?: string | number | null) => {
  const num = Number(value ?? 0)
  return isNaN(num) ? '0.00' : num.toFixed(2)
}

const barHeight = (amount: string) => {
  const max = Math.max(...trendList.value.map(item => Number(item.amount) || 0), 0)
  const value = Number(amount) || 0
  if (max <= 0 || value <= 0) {
    return '0.12rem'
  }
  return `${Math.max((value / max) * 2.2, 0.28)}rem`
}

const typeMeta = (type: string) => TYPE_META[type] || {label: '其他收益', short: '他', color: '#8a94a6', soft: 'rgba(138,148,166,0.12)'}
const typeLabel = (type: string) => typeMeta(type).label
const typeShort = (type: string) => typeMeta(type).short
const typeColor = (type: string) => typeMeta(type).color
const typeSoftColor = (type: string) => typeMeta(type).soft

const fillEmptyTrend = () => {
  const labels: string[] = []
  const today = new Date()
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400000)
    labels.push(`${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
  }
  trendList.value = labels.map(date => ({date, amount: '0'}))
}

const fetchOverview = async () => {
  try {
    const res = await useCreatorIncomeOverview()
    const data = res.data
    if (!data) {
      return
    }
    Object.assign(overview, {
      totalAmount: data.totalAmount ?? '0',
      settledAmount: data.settledAmount ?? '0',
      pendingAmount: data.pendingAmount ?? '0',
      monthAmount: data.monthAmount ?? '0',
      lastMonthAmount: data.lastMonthAmount ?? '0',
      monthGrowth: data.monthGrowth,
      todayAmount: data.todayAmount ?? '0',
      withdrawThreshold: data.withdrawThreshold ?? '100',
      composition: data.composition || [],
    })
    trendList.value = data.trend?.length ? data.trend : trendList.value
  } catch (e) {
    showToast('收益概览加载失败，请稍后重试')
  }
}

/** 拉取当前生效的结算规则；失败时保留兜底文案，不打断收益主流程 */
const fetchSettleRule = async () => {
  try {
    const res = await useCreatorSettleRule()
    const data = res.data
    if (!data) {
      return
    }
    Object.assign(settleRule, {
      ruleName: data.ruleName || settleRule.ruleName,
      scopeType: data.scopeType || 'DEFAULT',
      scopeName: data.scopeName || '平台默认',
      fallback: data.fallback,
      memberAuthorRate: data.memberAuthorRate ?? '70',
      paidAlbumAuthorRate: data.paidAlbumAuthorRate ?? '70',
      rewardAuthorRate: data.rewardAuthorRate ?? '70',
      adAuthorRate: data.adAuthorRate ?? '70',
      settleDays: Number(data.settleDays ?? 7),
      withdrawThreshold: data.withdrawThreshold ?? '100',
      descriptions: data.descriptions?.length ? data.descriptions : settleRule.descriptions,
    })
  } catch (e) {
    // 规则接口异常不影响收益展示，保持默认口径
  }
}

/**
 * van-list 触发 @load 前会先把 v-model 的 loading 置成 true，
 * 所以 loading 不能当并发锁用：一旦守卫 return，loading 就再也回不到 false，
 * 底部会永久停在「加载中…」（这次收益明细卡住的直接原因）。
 * 并发保护改用独立的 requesting 标记。
 */
let requesting = false

const loadMore = async () => {
  if (requesting) return
  requesting = true
  loading.value = true
  try {
    const res = await useCreatorIncomeRecords(activeType.value, pageNum.value, PAGE_SIZE)
    const page = res.data
    const list = page?.list || []
    records.value = pageNum.value === 1 ? list : [...records.value, ...list]
    totalCount.value = Number(page?.total || 0)
    // 不满一页说明到底了；刚好满一页但已取够总数（如 total=10、正好 10 条）也算结束，
    // 否则会为了确认再发一次空请求，白转一次「加载中」
    const loaded = records.value.length
    if (list.length < PAGE_SIZE || (totalCount.value > 0 && loaded >= totalCount.value)) {
      finished.value = true
    } else {
      pageNum.value += 1
    }
  } catch (e) {
    finished.value = true
    showToast('收益明细加载失败，请稍后重试')
  } finally {
    requesting = false
    loading.value = false
  }
}

const reloadRecords = () => {
  records.value = []
  pageNum.value = 1
  totalCount.value = 0
  finished.value = false
  loading.value = false
  loadMore()
}

const onFilterChange = (value: string) => {
  if (activeType.value === value) return
  activeType.value = value
  reloadRecords()
}

const openWithdraw = () => {
  if (!account.canWithdraw) {
    showToast(account.reason || `可提现 ¥${money(account.availableAmount)}，满 ¥${money(account.withdrawThreshold)} 可提现`)
    return
  }
  fetchWithdrawRecords()
  showWithdraw.value = true
}

/** 提现单状态文案：与后端状态机一致 1 待审核 / 2 待打款 / 3 已到账 / 4 已驳回 / 5 已撤销（到账由后台驱动，申请后不会立刻到账） */
const withdrawStatusText = (status: number) => {
  switch (Number(status)) {
    case 1: return '待审核'
    case 2: return '待打款'
    case 3: return '已到账'
    case 4: return '已驳回'
    case 5: return '已撤销'
    default: return '未知'
  }
}

const withdrawStatusClass = (status: number) => `is-${Number(status) || 0}`

/** 渠道中文名兜底：后端已下发 channelText，老数据缺字段时按编码兜底，避免页面上出现 ALIPAY 这种裸编码 */
const CHANNEL_TEXT: Record<string, string> = {
  ALIPAY: '支付宝',
  WECHAT: '微信',
  BANK: '银行卡',
}
const channelName = (channel?: string) => CHANNEL_TEXT[String(channel || '').toUpperCase()] || '平台打款'

/** 列表里的"打到哪"摘要：渠道 + 脱敏账号，历史单没存账号时明确说明，不留空白 */
const withdrawPayee = (item: CreatorWithdrawRecord) =>
  item.accountInfo || `${channelName(item.channel)} · 未填写收款账户`

/**
 * 打开提现详情：直接展示列表里已有的单据字段（后端 withdraw/records 已返回渠道、账号快照、
 * 到账时间、渠道流水号与驳回原因），不再额外请求接口，点开即看。
 */
const openWithdrawDetail = (item: CreatorWithdrawRecord) => {
  detail.value = item
  showDetail.value = true
}

/** 详情里的完整时间：2026-12-18T00:33:55 → 2026-12-18 00:33:55 */
const fullTime = (value?: string) => {
  if (!value) return '—'
  return String(value).replace('T', ' ').slice(0, 19)
}

/** 后端返回的是 2026-12-18T00:12:06 这种 ISO 串，列表里只展示月-日 时:分 */
const shortTime = (value?: string) => {
  if (!value) return ''
  return String(value).replace('T', ' ').slice(5, 16)
}

/**
 * 申请提现：现在只生成提现单并冻结资金，实际到账由后端定时结算任务推进。
 * 提交成功后立刻刷新账户与记录，作者能马上看到"可提现减少、提现中增加"。
 */
const onWithdraw = async () => {
  if (withdrawing.value) return
  if (!account.canWithdraw) {
    showToast(account.reason || '当前不满足提现条件')
    return
  }
  withdrawing.value = true
  try {
    // 带上默认收款账户：后端按该账户生成"渠道 + 脱敏账号"快照，保证这笔钱有明确的落地账户
    const res = await useCreatorWithdrawApply(withdrawAmount.value, account.payoutAccountId || null)
    // code 是数字 200（CommonResult.code 是 Integer），不能按字符串比较，否则成功会被判成失败
    if (Number(res?.code) !== 200) {
      showToast(res?.message || '提现申请失败')
      return
    }
    const data = res.data
    // 先用返回的余额做一次本地更新，页面立刻可见；随后再拉一次账户与记录校准
    if (data) {
      account.availableAmount = data.availableAfter ?? '0'
      account.frozenAmount = data.frozenAfter ?? '0'
      account.canWithdraw = false
      account.appliedToday = true
      account.reason = '提现已提交，等待平台审核通过后打款'
    }
    showWithdraw.value = false
    showToast(data?.arriveTip || '已提交提现申请，平台审核通过后 1~3 个工作日到账')
    await Promise.all([fetchAccount(), fetchOverview(), fetchWithdrawRecords()])
  } catch (e) {
    showToast('提现申请失败，请稍后重试')
  } finally {
    withdrawing.value = false
  }
}

/** 资金账户：失败时保留上一次数据，不影响页面其余区块 */
const fetchAccount = async () => {
  try {
    const res = await useCreatorAccount()
    const data = res.data
    if (!data) return
    Object.assign(account, {
      memberId: data.memberId ?? '',
      availableAmount: data.availableAmount ?? '0',
      frozenAmount: data.frozenAmount ?? '0',
      totalIncome: data.totalIncome ?? '0',
      totalWithdrawn: data.totalWithdrawn ?? '0',
      withdrawThreshold: data.withdrawThreshold ?? settleRule.withdrawThreshold,
      settleDays: Number(data.settleDays ?? settleRule.settleDays),
      pendingAmount: data.pendingAmount ?? '0',
      earliestSettleDate: data.earliestSettleDate ?? '',
      ruleName: data.ruleName || settleRule.ruleName,
      canWithdraw: Boolean(data.canWithdraw),
      reason: data.reason ?? '',
      appliedToday: Boolean(data.appliedToday),
      hasPayoutAccount: Boolean(data.hasPayoutAccount),
      payoutAccountId: data.payoutAccountId ?? '',
      payoutChannel: data.payoutChannel ?? '',
      payoutChannelText: data.payoutChannelText ?? '',
      payoutAccountInfo: data.payoutAccountInfo ?? '',
      debtAmount: data.debtAmount ?? '0',
    })
  } catch (e) {
    // 账户接口异常不打断收益展示
  }
}

/** 提现记录（最近 5 条）：申请后能立刻看到单据与状态，便于作者自查 */
const fetchWithdrawRecords = async () => {
  try {
    const res = await useCreatorWithdrawRecords(1, 5)
    withdrawRecords.value = res?.data?.list || []
  } catch (e) {
    withdrawRecords.value = []
  }
}

onMounted(async () => {
  fillEmptyTrend()
  await Promise.all([fetchOverview(), fetchSettleRule(), fetchAccount(), fetchWithdrawRecords(), new Promise<void>(resolve => {
    reloadRecords()
    resolve()
  })])
})
</script>

<style lang="scss" scoped>
.creator-income {
  min-height: 100vh;
  padding-bottom: 1.2rem;
  background: var(--body-bg, #f5f6f8);
}

.income-hero {
  position: relative;
  margin: 0.6rem;
  padding: 0.9rem 0.9rem 0.85rem;
  border-radius: 0.9rem;
  overflow: hidden;
  color: #fff;
  // 头部大色块沿用创作中心的品牌渐变，与全局导航条同色系衔接
  background: $brand-hero;
  box-shadow: 0 0.2rem 0.6rem rgba(238, 91, 63, 0.26);

  &__glow {
    position: absolute;
    top: -2.6rem;
    right: -1.8rem;
    width: 6.4rem;
    height: 6.4rem;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(255, 255, 255, 0.3) 0%, transparent 70%);
  }

  &__label {
    position: relative;
    margin: 0;
    font-size: 0.62rem;
    opacity: 0.86;
  }

  &__value {
    position: relative;
    margin: 0.18rem 0 0;
    font-size: 1.7rem;
    font-weight: 700;
    line-height: 1.25;
    letter-spacing: 0.02rem;

    span {
      margin-right: 0.08rem;
      font-size: 0.86rem;
      font-weight: 500;
    }
  }

  &__hint {
    position: relative;
    margin: 0.28rem 0 0;
    font-size: 0.56rem;
    line-height: 1.5;
    opacity: 0.85;

    em {
      margin: 0 0.1rem;
      padding: 0 0.16rem;
      border-radius: 0.2rem;
      font-style: normal;
      font-size: 0.52rem;
      background: rgba(255, 255, 255, 0.18);

      &.is-up {
        color: #d6ffdf;
      }

      &.is-down {
        color: #ffd9d6;
      }
    }
  }

  // 累计收益下方的小胶囊：可提现 / 提现中，用半透明白底融进品牌渐变，不抢主数字
  &__chips {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    gap: 0.24rem;
    margin: 0.34rem 0 0;

    span {
      padding: 0.1rem 0.34rem;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.16);
      font-size: 0.54rem;
      line-height: 1.5;
      letter-spacing: 0.01rem;
    }

    .is-available {
      font-weight: 600;
      background: rgba(255, 255, 255, 0.26);
    }
  }

  &__actions {
    position: relative;
    display: flex;
    gap: 0.4rem;
    margin-top: 0.66rem;
    button {
      flex: 1;
      height: 1.62rem;
      border: 1px solid rgba(255, 255, 255, 0.55);
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.12);
      color: #fff;
      font-size: 0.62rem;

      &.is-primary {
        border-color: transparent;
        background: #fff;
        // 白底按钮用深一档品牌色，保证在橙色卡面上仍有足够对比度
        color: $brand-600;
        font-weight: 600;
      }
    }
  }
}

.stat-card,
.trend-card,
.mix-card,
.detail-card,
.faq-card {
  margin: 0.5rem 0.6rem 0;
  padding: 0.7rem 0.7rem 0.55rem;
  border-radius: 0.8rem;
  background: var(--module-bg, #fff);
}

.stat-card,
.trend-card,
.mix-card,
.detail-card {
  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.5rem;

    h3 {
      margin: 0;
      font-size: 0.74rem;
      font-weight: 600;
      color: var(--text, #222);
    }

    span {
      font-size: 0.52rem;
      color: var(--text-secondary, #a6adbb);
    }
  }
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.28rem;
}

// 不可提现原因：淡黄底提示条，和上方四宫格保持同样的圆角节奏
.stat-card__reason {
  margin: 0.3rem 0 0;
  padding: 0.24rem 0.36rem;
  border-radius: 0.34rem;
  background: rgba(247, 144, 9, 0.08);
  font-size: 0.5rem;
  line-height: 1.6;
  color: #b26a06;
}

// 待抵扣欠款：用红系底色与"不可提现原因"区分，避免作者把两件事混成一件
.stat-card__debt {
  margin: 0.24rem 0 0;
  padding: 0.24rem 0.36rem;
  border-radius: 0.34rem;
  background: rgba(192, 57, 43, 0.08);
  font-size: 0.5rem;
  line-height: 1.6;
  color: #c0392b;
}

// 提现记录卡：与其余卡片同一套白底圆角，条目之间用淡分割线而不是边框，保持轻
.withdraw-card {
  margin: 0.6rem;
  padding: 0.6rem 0.7rem;
  border-radius: 0.8rem;
  background: #fff;
  box-shadow: 0 0.1rem 0.4rem rgba(31, 41, 55, 0.04);

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 0.3rem;

    h3 {
      margin: 0;
      font-size: 0.66rem;
      font-weight: 600;
      color: var(--text, #222);
    }

    span {
      font-size: 0.48rem;
      color: var(--text-secondary, #a6adbb);
    }
  }

  &__empty {
    margin: 0.2rem 0 0;
    font-size: 0.52rem;
    line-height: 1.7;
    color: var(--text-secondary, #a6adbb);
  }
}

.withdraw-item {
  padding: 0.3rem 0;
  border-top: 0.02rem solid var(--line, #f2f4f7);

  &:first-child {
    border-top: none;
  }

  &__main {
    display: flex;
    align-items: center;
    gap: 0.24rem;
  }

  &__amount {
    font-size: 0.66rem;
    font-weight: 600;
    color: var(--text, #222);
  }

  &__status {
    padding: 0.02rem 0.26rem;
    border-radius: 999px;
    background: rgba(122, 135, 155, 0.12);
    font-size: 0.48rem;
    color: #6b7488;

    &.is-1,
    &.is-2 {
      background: rgba(247, 144, 9, 0.12);
      color: #b26a06;
    }

    &.is-3 {
      background: rgba(47, 168, 122, 0.12);
      color: #1f8a5f;
    }

    &.is-4 {
      background: rgba(224, 80, 90, 0.12);
      color: #c0392b;
    }
  }

  &__sub {
    display: flex;
    justify-content: space-between;
    margin-top: 0.14rem;
    font-size: 0.46rem;
    color: var(--text-secondary, #a6adbb);
  }

  // 打到哪一行：左侧渠道+账号，右侧"查看"提示，明确这是可点的
  &__pay {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 0.18rem;
    padding-top: 0.18rem;
    border-top: 0.02rem dashed var(--line, #f2f4f7);
    font-size: 0.48rem;
  }

  &__payee {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    color: var(--text-secondary, #7b8494);
  }

  &__detail {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 0.06rem;
    margin-left: 0.24rem;
    color: $brand-600;

    :deep(.van-icon) {
      font-size: 0.44rem;
    }
  }
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.16rem;
  padding: 0.42rem 0.08rem;
  border-radius: 0.5rem;
  background: rgba(238, 91, 63, 0.055);

  b {
    font-size: 0.66rem;
    color: var(--text, #222);
  }

  span {
    font-size: 0.5rem;
    color: var(--text-secondary, #a6adbb);
  }

  &.is-settled {
    background: rgba(47, 168, 122, 0.08);

    b {
      color: #2fa87a;
    }
  }

  &.is-pending {
    background: rgba(240, 138, 36, 0.08);

    b {
      color: #e0812a;
    }
  }

  // 「提现中」副标题：有冻结金额时才出现，提示这部分钱没丢、只是还没到账
  &.is-frozen {
    background: rgba(247, 144, 9, 0.08);

    b {
      color: #d98200;
    }
  }
}

.trend-bars {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.24rem;
  height: 2.4rem;
  padding: 0 0.06rem;
}

.trend-bar {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  height: 100%;

  &__value {
    height: 0.5rem;
    font-size: 0.44rem;
    line-height: 0.5rem;
    color: var(--text-secondary, #a6adbb);
    white-space: nowrap;
  }

  &__bar {
    width: 100%;
    max-width: 0.7rem;
    border-radius: 0.16rem 0.16rem 0.06rem 0.06rem;
    background: linear-gradient(180deg, $brand-300 0%, $brand-500 100%);
    transition: height 0.3s ease;

    // 今日柱用深一档品牌色强调，避免为突出它再引入新色相
    &.is-today {
      background: linear-gradient(180deg, $brand-400 0%, $brand-600 100%);
    }
  }

  &__date {
    margin-top: 0.18rem;
    font-size: 0.46rem;
    color: var(--text-secondary, #a6adbb);
    white-space: nowrap;
  }
}

.trend-card__empty {
  margin: 0.5rem 0 0.2rem;
  text-align: center;
  font-size: 0.52rem;
  color: var(--text-secondary, #a6adbb);
}

.mix-item {
  padding: 0.34rem 0;

  &__row {
    display: flex;
    align-items: baseline;
    gap: 0.3rem;
    font-size: 0.58rem;
  }

  &__label {
    display: flex;
    align-items: center;
    gap: 0.16rem;
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    color: var(--text, #222);

    i {
      flex: 0 0 auto;
      width: 0.16rem;
      height: 0.16rem;
      border-radius: 50%;
    }
  }

  &__ratio {
    flex: 0 0 auto;
    color: var(--text-secondary, #a6adbb);
  }

  &__amount {
    flex: 0 0 1.9rem;
    margin: 0;
    text-align: right;
    font-weight: 600;
    color: var(--text, #222);
  }

  &__track {
    height: 0.14rem;
    margin-top: 0.2rem;
    border-radius: 999px;
    background: rgba(0, 0, 0, 0.04);
    overflow: hidden;

    span {
      display: block;
      height: 100%;
      border-radius: 999px;
      opacity: 0.85;
    }
  }
}

.detail-filter {
  display: flex;
  gap: 0.24rem;
  margin-bottom: 0.35rem;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  button {
    flex: 0 0 auto;
    padding: 0.16rem 0.44rem;
    border: 1px solid rgba(238, 91, 63, 0.18);
    border-radius: 999px;
    background: rgba(238, 91, 63, 0.05);
    color: $ink-700;
    font-size: 0.52rem;

    &.active {
      border-color: transparent;
      background: $brand-500;
      color: #fff;
    }
  }
}

.detail-item {
  display: flex;
  align-items: center;
  gap: 0.42rem;
  padding: 0.48rem 0;
  border-bottom: 1px solid rgba(0, 0, 0, 0.045);

  &:last-child {
    border-bottom: 0;
  }

  &__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.2rem;
    height: 1.2rem;
    border-radius: 0.36rem;
    font-size: 0.56rem;
    font-weight: 600;
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: 0.62rem;
    color: var(--text, #222);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__meta {
    margin: 0.14rem 0 0;
    font-size: 0.5rem;
    color: var(--text-secondary, #a6adbb);
    /* 打赏会多出「来自 xx · 打赏 ¥x」两段，允许换行避免把小屏挤爆 */
    line-height: 1.5;
  }

  &__payer {
    color: #6b7280;
  }

  /* 打赏人做成可点链接：下划线 + 主题色，和正文灰色说明文字区分开，避免"看不出能点" */
  &__payer-link {
    color: #2f6fed;
    text-decoration: none;
    border-bottom: 1px solid rgba(47, 111, 237, 0.35);

    &:active {
      opacity: 0.7;
    }
  }

  &__payer-amount {
    color: #b08968;
  }

  &__right {
    text-align: right;
  }

  &__amount {
    margin: 0;
    font-size: 0.66rem;
    font-weight: 600;
    color: #2fa87a;

    /* 已退款冲正的收益：金额置灰加删除线，避免作者以为这笔钱还会到账 */
    &.is-void {
      color: var(--text-secondary, #a6adbb);
      text-decoration: line-through;
    }
  }

  &__status {
    margin: 0.14rem 0 0;
    font-size: 0.48rem;

    &.is-settled {
      color: var(--text-secondary, #a6adbb);
    }

    &.is-pending {
      color: #e0812a;
    }

    &.is-void {
      color: #c0392b;
    }
  }
}

.detail-card__empty-tip {
  font-size: 0.5rem;
  color: var(--text-secondary, #a6adbb);
}

.faq-card {
  h3 {
    margin: 0 0 0.3rem;
    font-size: 0.72rem;
    color: var(--text, #222);
  }
}

.faq-item {
  padding: 0.28rem 0;

  &__q {
    margin: 0;
    font-size: 0.58rem;
    font-weight: 600;
    color: var(--text, #333);
  }

  &__a {
    margin: 0.12rem 0 0;
    font-size: 0.54rem;
    line-height: 1.6;
    color: var(--text-secondary, #8b93a3);
  }
}

.withdraw {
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

  &__amount {
    margin: 0 0 0.4rem;
    font-size: 0.62rem;
    color: var(--text-secondary, #7b8494);

    b {
      margin-left: 0.1rem;
      font-size: 1.1rem;
      color: $brand-600;
    }
  }

  // 当前生效规则名 + 范围（如「入驻主播」），让作者知道自己是按哪一档结算
  &__scope {
    display: flex;
    align-items: center;
    gap: 0.2rem;
    margin: 0 0 0.4rem;
    font-size: 0.54rem;
    color: var(--text-secondary, #7b8494);

    b {
      font-size: 0.58rem;
      color: $brand-600;
    }

    em {
      padding: 0.02rem 0.24rem;
      border-radius: 999px;
      background: rgba(238, 91, 63, 0.1);
      color: $brand-600;
      font-style: normal;
    }
  }

  &__rules {
    margin: 0 0 0.7rem;
    padding: 0;
    list-style: none;
    li {
      position: relative;
      padding-left: 0.42rem;
      margin-bottom: 0.26rem;
      font-size: 0.54rem;
      line-height: 1.6;
      color: var(--text-secondary, #7b8494);

      &::before {
        content: '';
        position: absolute;
        top: 0.32rem;
        left: 0.1rem;
        width: 0.1rem;
        height: 0.1rem;
        border-radius: 50%;
        background: $brand-300;
      }
    }
  }

  &__tip {
    margin: 0.4rem 0 0;
    text-align: center;
    font-size: 0.48rem;
    color: var(--text-secondary, #a6adbb);
  }

  // 提现中的金额单独一行，避免和"可提现"混在一起让作者以为能重复提
  &__frozen {
    margin: -0.24rem 0 0.4rem;
    padding: 0.14rem 0.34rem;
    border-radius: 0.3rem;
    background: rgba(247, 144, 9, 0.1);
    font-size: 0.5rem;
    color: #b26a06;
  }

  // 到账账户：提现前必须让作者确认钱会打到哪，未绑定时右侧直接给绑定入口
  &__payee {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.3rem;
    margin: 0 0 0.5rem;
    padding: 0.3rem 0.36rem;
    border-radius: 0.4rem;
    background: rgba(238, 91, 63, 0.06);
    font-size: 0.54rem;
    color: var(--text-secondary, #7b8494);

    b {
      font-size: 0.56rem;
      font-weight: 600;
      color: $brand-600;
    }
  }

  &__bind {
    flex: 0 0 auto;
    padding: 0.06rem 0.3rem;
    border-radius: 999px;
    background: $brand-500;
    color: #fff;
    font-size: 0.5rem;
  }

  // 提现记录：与弹层同一套圆角浅底，状态用点状色块区分，不额外引入图标
  &__records {
    margin-top: 0.7rem;
    padding-top: 0.5rem;
    border-top: 0.02rem solid var(--line, #eef0f4);

    h4 {
      margin: 0 0 0.3rem;
      font-size: 0.56rem;
      font-weight: 600;
      color: var(--text, #222);
    }
  }

  &__record {
    display: flex;
    align-items: center;
    gap: 0.2rem;
    padding: 0.22rem 0;
    font-size: 0.52rem;
    color: var(--text-secondary, #7b8494);

    &-amount {
      min-width: 1.5rem;
      font-weight: 600;
      color: var(--text, #222);
    }

    &-status {
      padding: 0.02rem 0.24rem;
      border-radius: 999px;
      background: rgba(122, 135, 155, 0.12);
      color: #6b7488;

      // 待打款/打款中：提示色；已到账：成功色；驳回/撤销：弱化色
      &.is-1,
      &.is-2 {
        background: rgba(247, 144, 9, 0.12);
        color: #b26a06;
      }

      &.is-3 {
        background: rgba(47, 168, 122, 0.12);
        color: #1f8a5f;
      }
    }

    &-time {
      margin-left: auto;
      color: var(--text-secondary, #a6adbb);
    }
  }
}

// 提现详情：金额/状态做视觉主次，字段逐行左右对齐，"流水号/单号"用等宽字体方便复制核对
.withdraw-detail {
  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.3rem;

    h3 {
      margin: 0;
      font-size: 0.76rem;
      color: var(--text, #222);
    }
  }

  &__amount {
    margin: 0;
    font-size: 1.3rem;
    font-weight: 700;
    line-height: 1.2;
    color: var(--text, #222);

    span {
      margin-right: 0.06rem;
      font-size: 0.72rem;
      font-weight: 500;
    }
  }

  &__status {
    display: flex;
    align-items: center;
    gap: 0.1rem;
    margin: 0.2rem 0 0.5rem;
    font-size: 0.54rem;

    em {
      font-size: 0.48rem;
      font-style: normal;
      color: var(--text-secondary, #a6adbb);
    }

    &.is-1,
    &.is-2 {
      color: #b26a06;
    }

    &.is-3 {
      color: #1f8a5f;
    }

    &.is-4 {
      color: #c0392b;
    }
  }

  &__rows {
    margin: 0;
    padding: 0;
    list-style: none;

    li {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 0.4rem;
      padding: 0.28rem 0;
      border-top: 0.02rem solid var(--line, #f2f4f7);
      font-size: 0.54rem;

      span {
        flex: 0 0 auto;
        color: var(--text-secondary, #a6adbb);
      }

      b {
        flex: 1;
        min-width: 0;
        text-align: right;
        font-weight: 500;
        color: var(--text, #333);
        word-break: break-all;

        &.is-mono {
          font-family: Menlo, Consolas, monospace;
          font-size: 0.5rem;
          letter-spacing: 0.01rem;
        }
      }
    }
  }

  &__fail {
    margin: 0.4rem 0 0;
    padding: 0.24rem 0.36rem;
    border-radius: 0.34rem;
    background: rgba(224, 80, 90, 0.08);
    font-size: 0.5rem;
    line-height: 1.6;
    color: #c0392b;
  }

  &__tip {
    margin: 0.4rem 0 0.2rem;
    font-size: 0.48rem;
    line-height: 1.6;
    color: var(--text-secondary, #a6adbb);
  }
}
</style>