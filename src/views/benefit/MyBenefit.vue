<template>
  <div class="my-benefit">
    <HeaderTop go-back="true" head-title="我的权益" go-back-url="/member"/>

    <!-- 会员状态 -->
    <section class="benefit-hero" :class="isVip ? 'is-vip' : 'is-free'">
      <div class="benefit-hero__main">
        <p class="benefit-hero__tier">
          <IconPark :icon="Vip" :size="14" theme="filled" fill="currentColor"/>
          <span>{{ isVip ? tierName : '未开通会员' }}</span>
        </p>
        <p class="benefit-hero__desc">
          <template v-if="isVip">
            有效期至 {{ endDateText || '—' }}，剩余 {{ model.remainDays }} 天
          </template>
          <template v-else>
            开通会员即可解锁 {{ benefits.length }} 项专属权益
          </template>
        </p>
      </div>
      <button type="button" class="benefit-hero__btn" :disabled="loading" @click="goPlans">
        {{ isVip ? '续费' : '立即开通' }}
      </button>
    </section>

    <!-- 权益列表 -->
    <section class="benefit-list">
      <div class="benefit-list__head">
        <h3>会员权益</h3>
        <span>{{ unlockedCount }} / {{ benefits.length }} 项已生效</span>
      </div>
      <div class="benefit-grid">
        <div
            v-for="(item, index) in benefits"
            :key="`${item.name}-${index}`"
            class="benefit-item"
            :class="{'is-locked': !isVip}"
        >
          <span class="benefit-item__icon">
            <van-icon :name="item.icon" size="16"/>
          </span>
          <div class="benefit-item__main">
            <p class="benefit-item__name">{{ item.name }}</p>
            <p v-if="item.desc" class="benefit-item__desc">{{ item.desc }}</p>
          </div>
          <span class="benefit-item__state">{{ isVip ? '已生效' : '未解锁' }}</span>
        </div>
      </div>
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

    <p class="benefit-note">权益自开通成功起生效，到期未续费将自动失效；自动续费可在服务中心联系客服处理。</p>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue'
import {useRouter} from 'vue-router'
import {showToast} from 'vant'
import {format} from 'date-fns'
import {Vip} from '@icon-park/vue-next'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import IconPark from '@/components/common/IconPark.vue'
import {Pages} from '@/router/pages.ts'
import {useProfileStore} from '@/stores/member_store.ts'
import {useMemberVipCurrent} from '@/api/member/member_api.ts'
import type {MemberVipCurrent} from '@/models/member_vip.ts'

interface BenefitItem {
  name: string
  desc?: string
  icon: string
}

const DEFAULT_BENEFITS: BenefitItem[] = [
  {name: '会员曲库', desc: '付费专辑畅听', icon: 'music-o'},
  {name: '免广告', desc: '播放无贴片广告', icon: 'closed-eye'},
  {name: '专属音质', desc: '高码率音质', icon: 'volume-o'},
  {name: '会员购折扣', desc: '商城专属价', icon: 'gift-card-o'},
  {name: '抢先听', desc: '新专辑提前解锁', icon: 'clock-o'},
  {name: '专属客服', desc: '优先响应', icon: 'service-o'},
]

const router = useRouter()
const profileStore = useProfileStore()
const {listEnabledPlanCategory} = profileStore

const loading = ref(true)
const benefits = ref<BenefitItem[]>(DEFAULT_BENEFITS)
const model = reactive<MemberVipCurrent>({
  vip: false,
  remainDays: 0,
  autoRenew: false,
})

const isVip = computed(() => model.vip)
const unlockedCount = computed(() => (isVip.value ? benefits.value.length : 0))

const tierName = computed(() => {
  if (model.planName) return model.planName
  const code = (model.categoryCode || '').toUpperCase()
  if (code === 'SVIP') return '超级会员'
  if (code === 'KIDS') return '儿童会员'
  return '会员'
})

const endDateText = computed(() => {
  if (!model.endTime) return ''
  const date = new Date(model.endTime)
  return isNaN(date.getTime()) ? '' : format(date, 'yyyy-MM-dd')
})

const parseBenefits = (json?: string | null) => {
  if (!json) return []
  try {
    const arr = JSON.parse(json)
    if (!Array.isArray(arr)) return []
    return arr
        .map((item: any) => ({
          name: item?.benefitName || item?.name || '',
          desc: typeof item?.benefitDesc === 'string' ? item.benefitDesc : '',
          icon: 'passed',
        }))
        .filter((item: BenefitItem) => !!item.name)
  } catch (e) {
    return []
  }
}

const fetchCurrent = async () => {
  loading.value = true
  try {
    const {data} = await useMemberVipCurrent()
    if (data) {
      Object.assign(model, data)
      const parsed = parseBenefits(data.benefitsJson)
      if (parsed.length) benefits.value = parsed
    }
  } catch (e) {
    console.warn('获取会员状态失败', e)
  } finally {
    loading.value = false
  }
}

const goPlans = async () => {
  try {
    const cats = await listEnabledPlanCategory()
    const target = (cats || []).find((c) => c.categoryCode === model.categoryCode) || (cats || [])[0]
    if (target) {
      router.push({
        name: Pages.planCategory,
        params: {id: target.id},
        query: {categoryCode: target.categoryCode},
      })
      return
    }
  } catch (e) {
    console.warn('跳转套餐页失败', e)
  }
  showToast('套餐信息加载失败，请稍后重试')
}

onMounted(fetchCurrent)
</script>

<style lang="scss" scoped>
.my-benefit {
  min-height: 100vh;
  padding-bottom: 1.2rem;
  background: var(--body-bg, #f5f5f5);
}

.benefit-hero {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0.6rem;
  padding: 0.9rem;
  border-radius: 0.9rem;
  color: #fff;

  &.is-vip {
    background: linear-gradient(135deg, #4a4a4a 0%, #2b2b2b 60%, #1a1a1a 100%);
    box-shadow: 0 0.2rem 0.6rem rgba(0, 0, 0, 0.25);
  }

  &.is-free {
    background: linear-gradient(135deg, #7fb2f0 0%, #3a7bd5 100%);
    box-shadow: 0 0.2rem 0.6rem rgba(58, 123, 213, 0.24);
  }

  &__main {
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
    color: #f6d78b;
  }

  &__desc {
    margin: 0.25rem 0 0;
    font-size: 0.6rem;
    line-height: 1.5;
    opacity: 0.88;
  }

  &__btn {
    flex: none;
    height: 1.6rem;
    padding: 0 0.7rem;
    border: 1px solid rgba(255, 255, 255, 0.7);
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.16);
    color: #fff;
    font-size: 0.64rem;
  }
}

.benefit-list {
  margin: 0.5rem 0.6rem 0;
  padding: 0.2rem 0.5rem 0.4rem;
  border-radius: 0.8rem;
  background: var(--module-bg, #fff);

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.6rem 0.2rem 0.3rem;

    h3 {
      margin: 0;
      font-size: 0.78rem;
      color: var(--text, #222);
    }

    span {
      font-size: 0.56rem;
      color: var(--text-secondary, #999);
    }
  }
}

.benefit-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.4rem;
  padding-bottom: 0.2rem;
}

.benefit-item {
  display: flex;
  align-items: flex-start;
  gap: 0.4rem;
  padding: 0.55rem 0.5rem;
  border-radius: 0.6rem;
  background: rgba(58, 123, 213, 0.06);

  &.is-locked {
    background: rgba(0, 0, 0, 0.03);

    .benefit-item__icon,
    .benefit-item__name,
    .benefit-item__desc {
      opacity: 0.55;
    }
  }

  &__icon {
    flex: none;
    width: 1.6rem;
    height: 1.6rem;
    border-radius: 0.5rem;
    background: linear-gradient(135deg, #7fb2f0, #3a7bd5);
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__name {
    margin: 0;
    font-size: 0.68rem;
    font-weight: 600;
    color: var(--text, #333);
    line-height: 1.35;
  }

  &__desc {
    margin: 0.12rem 0 0;
    font-size: 0.54rem;
    color: var(--text-secondary, #999);
    line-height: 1.4;
  }

  &__state {
    flex: none;
    align-self: center;
    font-size: 0.5rem;
    color: #10b981;
  }

  &.is-locked &__state {
    color: var(--text-secondary, #aaa);
  }
}

.benefit-links {
  margin: 0.5rem 0.6rem 0;
  border-radius: 0.8rem;
  background: var(--module-bg, #fff);
  overflow: hidden;

  &__item {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    width: 100%;
    padding: 0.65rem 0.7rem;
    border: 0;
    border-bottom: 1px solid var(--border, #f2f2f2);
    background: transparent;
    color: var(--text, #333);
    font-size: 0.7rem;

    &:last-child {
      border-bottom: none;
    }

    span {
      flex: 1;
      text-align: left;
    }

    :deep(.van-icon) {
      color: var(--text-secondary, #888);
    }
  }
}

.benefit-note {
  margin: 0.6rem 0.8rem 0;
  color: var(--text-secondary, #aaa);
  font-size: 0.54rem;
  line-height: 1.6;
}
</style>