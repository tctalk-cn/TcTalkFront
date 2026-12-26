<template>
  <div class="entitlement-page">
    <HeaderTop go-back="true" variant="light" head-title="我的权益" go-back-fallback="/learn"/>

    <section class="hero-card">
      <div>
        <h3>学习权益</h3>
        <p>查看课程开通状态、剩余课时和有效期</p>
      </div>
      <van-icon name="coupon-o" size="28" color="rgba(255,255,255,0.85)"/>
    </section>

    <div class="tabs">
      <button
          v-for="tab in tabs"
          :key="tab.value"
          type="button"
          :class="{'is-active': activeTab === tab.value}"
          @click="activeTab = tab.value"
      >{{ tab.label }}（{{ tab.value === 'active' ? activeList.length : expiredList.length }}）</button>
    </div>

    <div v-if="loading" class="loading-wrap">
      <van-loading size="20" vertical>加载中…</van-loading>
    </div>

    <template v-else-if="visibleList.length">
      <article v-for="item in visibleList" :key="item.id" class="entitlement-card">
        <div class="entitlement-card__head">
          <div>
            <h3>{{ productName(item) }}</h3>
            <p>{{ skuName(item) }} · {{ statusText(item) }}</p>
          </div>
          <span class="entitlement-card__status" :class="isActive(item) ? 'is-active' : ''">
            {{ isActive(item) ? '生效中' : '已结束' }}
          </span>
        </div>

        <div class="quota">
          <div class="quota__head">
            <span>课时额度</span>
            <span>{{ item.quotaUsed || 0 }} / {{ item.quotaTotal || '不限' }}</span>
          </div>
          <van-progress
              v-if="item.quotaTotal"
              :percentage="quotaPercent(item)"
              :show-pivot="false"
              stroke-width="5"
              color="linear-gradient(90deg,#ffa48f,#ee5b3f)"
          />
        </div>

        <div class="entitlement-card__foot">
          <span>{{ periodText(item) }}</span>
          <van-button type="primary" size="mini" round @click="goLearn">去学习</van-button>
        </div>
      </article>
    </template>

    <van-empty v-else :description="activeTab === 'active' ? '还没有生效中的学习权益' : '没有已结束的权益'">
      <van-button type="primary" size="small" round @click="goLearn">去看看课程</van-button>
    </van-empty>

    <section v-if="products.length" class="product-section">
      <h3>可选课程</h3>
      <div v-for="product in products" :key="product.id" class="product-row" @click="goLearn">
        <div class="product-row__body">
          <h4>{{ product.name }}</h4>
          <p>{{ product.description || '分级学习 · 按年龄推荐' }}</p>
        </div>
        <van-icon name="arrow" size="13" color="#c2cad6"/>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from 'vue'
import {useRouter} from 'vue-router'
import {showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {
  currentUserId,
  fetchEntitlements,
  fetchProducts,
  fetchSkus,
} from '@/api/learn/learn_api.ts'
import type {BizProduct, BizSku} from '@/models/learn.ts'

interface EntitlementRow {
  id: number
  productId?: number
  skuId?: number
  startTime?: string
  endTime?: string
  quotaTotal?: number
  quotaUsed?: number
  status?: number
}

const router = useRouter()

const loading = ref(true)
const activeTab = ref<'active' | 'expired'>('active')
const tabs = [
  {value: 'active', label: '生效中'},
  {value: 'expired', label: '已结束'},
] as const
const list = ref<EntitlementRow[]>([])
const products = ref<BizProduct[]>([])
const skuMap = ref<Map<number, BizSku>>(new Map())

const isActive = (item: EntitlementRow) => {
  if (item.status != null && item.status !== 1) return false
  if (!item.endTime) return true
  return new Date(item.endTime).getTime() > Date.now()
}

const activeList = computed(() => list.value.filter(isActive))
const expiredList = computed(() => list.value.filter(item => !isActive(item)))
const visibleList = computed(() => activeTab.value === 'active' ? activeList.value : expiredList.value)

const productName = (item: EntitlementRow) =>
  products.value.find(p => p.id === item.productId)?.name || `课程 ${item.productId || '--'}`

const skuName = (item: EntitlementRow) =>
  skuMap.value.get(Number(item.skuId))?.name || '学习权益'

const quotaPercent = (item: EntitlementRow) => {
  if (!item.quotaTotal) return 0
  return Math.min(100, Math.round(((item.quotaUsed || 0) * 100) / item.quotaTotal))
}

const statusText = (item: EntitlementRow) => {
  if (item.quotaTotal && (item.quotaUsed || 0) >= item.quotaTotal) return '课时已用完'
  return '可正常学习'
}

const periodText = (item: EntitlementRow) => {
  const start = item.startTime ? String(item.startTime).replace('T', ' ').slice(0, 10) : '--'
  const end = item.endTime ? String(item.endTime).replace('T', ' ').slice(0, 10) : '长期有效'
  return `${start} 至 ${end}`
}

const load = async () => {
  loading.value = true
  const uid = currentUserId()
  if (!uid) {
    list.value = []
    loading.value = false
    return
  }
  try {
    const [rows, productRows] = await Promise.all([
      fetchEntitlements(uid),
      fetchProducts(),
    ])
    list.value = Array.isArray(rows) ? rows as EntitlementRow[] : []
    products.value = Array.isArray(productRows) ? productRows : []

    const skuLists = await Promise.all(products.value.map(async product => {
      try {
        return await fetchSkus(product.id)
      } catch (e) {
        return [] as BizSku[]
      }
    }))
    skuMap.value = new Map(skuLists.flat().map(sku => [sku.id, sku]))
  } catch (e) {
    list.value = []
    showToast('权益加载失败')
  } finally {
    loading.value = false
  }
}

const goLearn = () => router.push({path: '/learn'})

onMounted(load)
</script>

<style lang="scss" scoped>
.entitlement-page {
  min-height: 100vh;
  padding-bottom: 1.4rem;
  background: var(--body-bg, #f5f6f8);
}

.hero-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0.55rem 0.6rem 0;
  padding: 0.8rem 0.9rem;
  border-radius: 0.9rem;
  background: linear-gradient(135deg, #ff7a45 0%, #ee5b3f 100%);
  color: #fff;

  h3 {
    margin: 0;
    font-size: 0.9rem;
  }

  p {
    margin: 0.25rem 0 0;
    font-size: 0.66rem;
    opacity: 0.85;
  }
}

.tabs {
  display: flex;
  gap: 0.4rem;
  padding: 0.6rem 0.6rem 0;

  button {
    border: 1px solid transparent;
    background: var(--module-bg, #fff);
    color: #7b8595;
    font-size: 0.7rem;
    padding: 0.3rem 0.75rem;
    border-radius: 1rem;

    &.is-active {
      border-color: rgba(42, 111, 214, 0.25);
      background: rgba(42, 111, 214, 0.08);
      color: #ee5b3f;
      font-weight: 600;
    }
  }
}

.loading-wrap {
  display: flex;
  justify-content: center;
  padding: 2rem 0;
}

.entitlement-card {
  margin: 0.6rem 0.6rem 0;
  padding: 0.7rem;
  background: var(--module-bg, #fff);
  border-radius: 0.8rem;
  box-shadow: 0 0.1rem 0.4rem rgba(0, 0, 0, 0.04);

  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.5rem;

    h3 {
      margin: 0;
      font-size: 0.82rem;
      color: #1f2530;
    }

    p {
      margin: 0.2rem 0 0;
      font-size: 0.66rem;
      color: #9aa4b4;
    }
  }

  &__status {
    flex-shrink: 0;
    font-size: 0.62rem;
    color: #9aa4b4;
    background: #f3f5f8;
    border-radius: 0.5rem;
    padding: 0.16rem 0.42rem;

    &.is-active {
      color: #2f9e6d;
      background: rgba(47, 158, 109, 0.1);
    }
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 0.6rem;

    span {
      font-size: 0.64rem;
      color: #9aa4b4;
    }
  }
}

.quota {
  margin-top: 0.65rem;

  &__head {
    display: flex;
    justify-content: space-between;
    font-size: 0.66rem;
    color: #8a94a6;
    margin-bottom: 0.3rem;
  }
}

.product-section {
  margin: 0.85rem 0.6rem 0;

  h3 {
    margin: 0 0 0.4rem 0.15rem;
    font-size: 0.76rem;
    color: #5b6472;
  }
}

.product-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.6rem 0.7rem;
  background: var(--module-bg, #fff);
  border-radius: 0.75rem;

  & + & {
    margin-top: 0.4rem;
  }

  &__body {
    flex: 1;
    min-width: 0;

    h4 {
      margin: 0;
      font-size: 0.76rem;
      color: #1f2530;
    }

    p {
      margin: 0.18rem 0 0;
      font-size: 0.64rem;
      color: #9aa4b4;
    }
  }
}
</style>

