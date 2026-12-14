<template>
  <div class="my-benefit">
    <HeaderTop go-back="true" head-title="我的权益" go-back-url="/member"/>

    <!-- 会员总览：多类型可叠加，这里给"共 N 类生效中 + 最近到期的那一类"，而不是只讲一个身份 -->
    <section class="benefit-hero" :class="isVip ? 'is-vip' : 'is-free'">
      <span class="benefit-hero__glow"/>
      <div class="benefit-hero__main">
        <p class="benefit-hero__tier">
          <IconPark :icon="Vip" :size="14" theme="filled" fill="currentColor"/>
          <span>{{ isVip ? `共 ${subscriptions.length} 类会员生效中` : '未开通会员' }}</span>
        </p>
        <p class="benefit-hero__desc">
          <template v-if="isVip && nearest">
            最近到期：{{ categoryNameOf(nearest) }} · {{ endDateText(nearest) }}（剩余 {{ nearest.remainDays }} 天）
          </template>
          <template v-else-if="isVip">
            会员权益已生效
          </template>
          <template v-else>
            开通会员即可解锁全站付费专辑与专属权益
          </template>
        </p>
        <p v-if="!isVip && availableCategories.length" class="benefit-hero__desc">
          可开通：{{ availableCategories.map((c) => c.categoryName).join(' / ') }}
        </p>
      </div>
      <button type="button" class="benefit-hero__btn" :disabled="loading" @click="goPlans(nearest?.categoryCode)">
        {{ isVip ? '续费' : '立即开通' }}
      </button>
    </section>

    <!-- 已开通的每一类会员各一张卡：类型 + 套餐 + 有效期 + 该类型自己的权益 -->
    <section v-for="sub in subscriptions" :key="sub.subscriptionId ?? sub.planName" class="member-card">
      <div class="member-card__head">
        <div class="member-card__title">
          <span class="member-card__badge" :class="badgeClassOf(sub)">{{ categoryNameOf(sub) }}</span>
          <span class="member-card__plan">{{ sub.planName || '会员' }}</span>
        </div>
        <button type="button" class="member-card__renew" @click="goPlans(sub.categoryCode)">续费</button>
      </div>
      <p class="member-card__meta">
        有效期至 {{ endDateText(sub) || '—' }}
        <span class="member-card__dot">·</span>
        剩余 {{ sub.remainDays }} 天
        <template v-if="sub.autoRenew">
          <span class="member-card__dot">·</span>
          自动续费已开启
        </template>
      </p>

      <div v-if="benefitsOf(sub).length" class="benefit-grid">
        <div v-for="(item, index) in benefitsOf(sub)" :key="`${item.name}-${index}`" class="benefit-item">
          <span class="benefit-item__icon" :class="badgeClassOf(sub)">
            <van-icon name="passed" size="12"/>
          </span>
          <div class="benefit-item__main">
            <p class="benefit-item__name">{{ item.name }}</p>
            <p v-if="item.desc" class="benefit-item__desc">{{ item.desc }}</p>
          </div>
        </div>
      </div>
      <!-- 不再用写死的假权益兜底：套餐没配权益就如实说明 -->
      <p v-else class="member-card__empty">该套餐的权益明细维护中，可联系客服了解详情</p>
    </section>

    <!-- 还没开通的类型：给入口，不混在已开通卡片里 -->
    <section v-if="availableCategories.length" class="more-card">
      <div class="more-card__head">
        <h3>还能开通</h3>
        <span>不同类型权益可叠加</span>
      </div>
      <button
          v-for="c in availableCategories"
          :key="c.id"
          type="button"
          class="more-item"
          @click="goPlans(c.categoryCode)"
      >
        <span class="more-item__name">{{ c.categoryName }}</span>
        <span class="more-item__desc">{{ c.categoryDesc || '查看该类型权益与价格' }}</span>
        <van-icon name="arrow" size="11" class="more-item__arrow"/>
      </button>
    </section>

    <!-- 常用入口 -->
    <section class="benefit-links">
      <button type="button" class="benefit-links__item" @click="router.push('/vipcard')">
        <van-icon name="credit-pay" size="15"/>
        <span>会员卡</span>
        <van-icon name="arrow" size="11"/>
      </button>
      <button type="button" class="benefit-links__item" @click="router.push('/vipOrder/protocol')">
        <van-icon name="notes-o" size="15"/>
        <span>会员服务协议</span>
        <van-icon name="arrow" size="11"/>
      </button>
      <button type="button" class="benefit-links__item" @click="router.push('/service')">
        <van-icon name="service-o" size="15"/>
        <span>联系客服</span>
        <van-icon name="arrow" size="11"/>
      </button>
    </section>

    <p class="benefit-note">权益自开通成功起生效，到期未续费将自动失效；不同类型会员权益叠加生效、互不冲突。</p>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from 'vue'
import {useRouter} from 'vue-router'
import {showToast} from 'vant'
import {format} from 'date-fns'
import {Vip} from '@icon-park/vue-next'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import IconPark from '@/components/common/IconPark.vue'
import {Pages} from '@/router/pages.ts'
import {useProfileStore} from '@/stores/member_store.ts'
import {useMemberVipCurrent, useMemberVipList} from '@/api/member/member_api.ts'
import type {MemberVipCurrent} from '@/models/member_vip.ts'
import type {MemberPlanCategory} from '@/models/member_plan_category.ts'

interface BenefitItem {
  name: string
  desc?: string
}

const router = useRouter()
const profileStore = useProfileStore()
const {listEnabledPlanCategory} = profileStore

const loading = ref(true)
const subscriptions = ref<MemberVipCurrent[]>([])
const categories = ref<MemberPlanCategory[]>([])

const isVip = computed(() => subscriptions.value.length > 0)
const ownedCodes = computed(() => new Set(subscriptions.value.map((s) => String(s.categoryCode || ''))))

// 最近到期的一条：总览里提示"哪一类先到期"，避免用户以为三个会员同一时间失效
const nearest = computed<MemberVipCurrent | null>(() => {
  const list = subscriptions.value.filter((s) => !!toDate(s.endTime))
  if (!list.length) return null
  return list.reduce((min, cur) => (toTimestamp(cur.endTime) < toTimestamp(min.endTime) ? cur : min), list[0])
})

const availableCategories = computed(() =>
    categories.value.filter((c) => !ownedCodes.value.has(String(c.categoryCode || ''))),
)

const toDate = (v?: string | number | null): Date | null => {
  if (v === null || v === undefined || v === '') return null
  const d = new Date(v as any)
  return isNaN(d.getTime()) ? null : d
}

const toTimestamp = (v?: string | number | null): number => {
  const d = toDate(v)
  return d ? d.getTime() : 0
}

const endDateText = (item?: MemberVipCurrent | null) => {
  const d = toDate(item?.endTime)
  return d ? format(d, 'yyyy-MM-dd') : ''
}

// 类型名以分类配置为准，套餐名兜底（老数据可能查不到分类）
const categoryNameOf = (item: MemberVipCurrent) => {
  const cat = categories.value.find((c) => c.categoryCode === item.categoryCode)
  if (cat?.categoryName) return cat.categoryName
  const code = String(item.categoryCode || '').toUpperCase()
  if (code === 'SVIP') return '超级会员'
  if (code === 'KIDS') return '儿童会员'
  if (code === 'VIP') return 'VIP 会员'
  return item.planName || '会员'
}

// 不同会员类型给不同色标：SVIP 金、VIP 品牌橙、儿童青绿，其余走灰蓝
const badgeClassOf = (item: MemberVipCurrent) => {
  const code = String(item.categoryCode || '').toUpperCase()
  if (code === 'SVIP') return 'is-svip'
  if (code === 'KIDS') return 'is-kids'
  if (code === 'VIP') return 'is-vip'
  return 'is-default'
}

/**
 * 解析订阅的权益快照。
 * 后端已统一返回对象数组 [{"benefitCode","benefitName","benefitDesc"}]；
 * 老结构（{"books":120}）解析失败时返回空数组，页面走"权益维护中"文案，不再用假数据填充。
 */
const benefitsOf = (item: MemberVipCurrent): BenefitItem[] => {
  if (!item?.benefitsJson) return []
  try {
    const arr = JSON.parse(item.benefitsJson)
    if (!Array.isArray(arr)) return []
    return arr
        .map((b: any) => ({
          name: b?.benefitName || b?.name || b?.benefitCode || '',
          desc: typeof b?.benefitDesc === 'string' ? b.benefitDesc : '',
        }))
        .filter((b: BenefitItem) => !!b.name)
  } catch (e) {
    return []
  }
}

const fetchSubscriptions = async () => {
  loading.value = true
  try {
    const {data} = await useMemberVipList()
    subscriptions.value = Array.isArray(data) ? data : []
  } catch (e) {
    // 后端未部署列表接口时退回单条，至少能展示一个身份
    console.warn('获取会员订阅列表失败，回退单条接口', e)
    try {
      const {data} = await useMemberVipCurrent()
      subscriptions.value = data?.vip ? [data] : []
    } catch (err) {
      subscriptions.value = []
    }
  } finally {
    loading.value = false
  }
}

const fetchCategories = async () => {
  try {
    categories.value = (await listEnabledPlanCategory()) || []
  } catch (e) {
    console.info(e)
    categories.value = []
  }
}

const goPlans = async (categoryCode?: string | null) => {
  if (!categories.value.length) await fetchCategories()
  const target = categories.value.find((c) => c.categoryCode === categoryCode) || categories.value[0]
  if (!target) {
    showToast('套餐信息加载失败，请稍后重试')
    return
  }
  router.push({
    name: Pages.planCategory,
    params: {id: target.id},
    query: {categoryCode: target.categoryCode},
  })
}

onMounted(async () => {
  await Promise.all([fetchSubscriptions(), fetchCategories()])
})
</script>

<style lang="scss" scoped>
.my-benefit {
  min-height: 100vh;
  padding-bottom: 1.2rem;
  background: $page-bg;
}

.benefit-hero {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0.5rem 0.6rem 0;
  padding: 0.9rem;
  border-radius: 0.9rem;
  overflow: hidden;
  color: #fff;

  &.is-vip {
    background: $brand-hero;
    box-shadow: 0 0.18rem 0.5rem rgba(120, 40, 20, 0.18);
  }

  /* 未开通态用中性深色，避免和品牌橙抢注意力，也区别于"已开通" */
  &.is-free {
    background: linear-gradient(135deg, #6b7280 0%, #4b5563 100%);
    box-shadow: 0 0.18rem 0.5rem rgba(31, 41, 55, 0.18);
  }

  &__glow {
    position: absolute;
    top: -2.6rem;
    right: -1.8rem;
    width: 6rem;
    height: 6rem;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(255, 255, 255, 0.22) 0%, transparent 70%);
  }

  &__main {
    position: relative;
    flex: 1;
    min-width: 0;
  }

  &__tier {
    display: flex;
    align-items: center;
    gap: 0.2rem;
    margin: 0;
    font-size: 0.86rem;
    font-weight: 700;
  }

  &__desc {
    margin: 0.25rem 0 0;
    font-size: 0.6rem;
    line-height: 1.5;
    opacity: 0.88;
  }

  &__btn {
    position: relative;
    flex: none;
    height: 1.6rem;
    padding: 0 0.7rem;
    border: 1px solid rgba(255, 255, 255, 0.7);
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.16);
    color: #fff;
    font-size: 0.64rem;

    &:active {
      opacity: 0.85;
    }
  }
}

.member-card {
  margin: 0.5rem 0.6rem 0;
  padding: 0.7rem;
  border-radius: 0.8rem;
  background: $surface;
  box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
  }

  &__title {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    min-width: 0;
  }

  &__badge {
    flex: none;
    padding: 0.05rem 0.25rem;
    border-radius: 0.25rem;
    font-size: 0.52rem;
    font-weight: 600;
    color: #fff;

    &.is-svip {
      background: linear-gradient(135deg, #f6d78b, #d9a93c);
      color: #5a3d00;
    }

    &.is-vip {
      background: $brand-gradient;
    }

    &.is-kids {
      background: linear-gradient(135deg, #6fd3b6, #23a58a);
    }

    &.is-default {
      background: linear-gradient(135deg, #9aa7bb, #6b7a90);
    }
  }

  &__plan {
    font-size: 0.72rem;
    font-weight: 600;
    color: $ink-900;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__renew {
    flex: none;
    height: 1.3rem;
    padding: 0 0.5rem;
    border: 1px solid $brand-300;
    border-radius: 999px;
    background: $brand-50;
    color: $brand-600;
    font-size: 0.55rem;
  }

  &__meta {
    margin: 0.35rem 0 0;
    font-size: 0.55rem;
    color: $ink-400;
    line-height: 1.5;
  }

  &__dot {
    margin: 0 0.12rem;
  }

  &__empty {
    margin: 0.5rem 0 0;
    padding: 0.45rem 0.5rem;
    border-radius: 0.5rem;
    background: $surface-sunken;
    font-size: 0.55rem;
    color: $ink-400;
    line-height: 1.5;
  }

  .benefit-grid {
    margin-top: 0.45rem;
  }
}

.benefit-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.35rem;
}

.benefit-item {
  display: flex;
  align-items: flex-start;
  gap: 0.35rem;
  padding: 0.45rem 0.45rem;
  border-radius: 0.5rem;
  background: $surface-sunken;

  &__icon {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.1rem;
    height: 1.1rem;
    border-radius: 0.35rem;
    color: #fff;

    &.is-svip {
      background: linear-gradient(135deg, #f6d78b, #d9a93c);
    }

    &.is-vip {
      background: $brand-gradient;
    }

    &.is-kids {
      background: linear-gradient(135deg, #6fd3b6, #23a58a);
    }

    &.is-default {
      background: linear-gradient(135deg, #9aa7bb, #6b7a90);
    }
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__name {
    margin: 0;
    font-size: 0.6rem;
    font-weight: 600;
    color: $ink-800;
    line-height: 1.35;
  }

  &__desc {
    margin: 0.08rem 0 0;
    font-size: 0.52rem;
    color: $ink-400;
    line-height: 1.4;
  }
}

.more-card {
  margin: 0.5rem 0.6rem 0;
  padding: 0.7rem 0.7rem 0.2rem;
  border-radius: 0.8rem;
  background: $surface;
  box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 0.3rem;

    h3 {
      margin: 0;
      font-size: 0.72rem;
      color: $ink-800;
    }

    span {
      font-size: 0.52rem;
      color: $ink-400;
    }
  }
}

.more-item {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  width: 100%;
  padding: 0.5rem 0;
  border: 0;
  border-top: 1px solid $line;
  background: transparent;
  text-align: left;

  &__name {
    flex: none;
    font-size: 0.64rem;
    font-weight: 500;
    color: $ink-800;
  }

  &__desc {
    flex: 1;
    min-width: 0;
    font-size: 0.52rem;
    color: $ink-400;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__arrow {
    flex: none;
    color: $ink-300;
  }
}

.benefit-links {
  margin: 0.5rem 0.6rem 0;
  border-radius: 0.8rem;
  background: $surface;
  box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);
  overflow: hidden;

  &__item {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    width: 100%;
    padding: 0.65rem 0.7rem;
    border: 0;
    border-bottom: 1px solid $line;
    background: transparent;
    color: $ink-800;
    font-size: 0.7rem;

    &:last-child {
      border-bottom: none;
    }

    &:active {
      background: $surface-sunken;
    }

    span {
      flex: 1;
      text-align: left;
    }

    :deep(.van-icon) {
      color: $ink-400;
    }
  }
}

.benefit-note {
  margin: 0.6rem 0.8rem 0;
  color: $ink-400;
  font-size: 0.54rem;
  line-height: 1.6;
}
</style>
