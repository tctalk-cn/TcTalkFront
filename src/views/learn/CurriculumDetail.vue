<template>
  <div class="curriculum-page">
    <HeaderTop go-back="true" variant="light" head-title="课程详情" go-back-fallback="/learn">
      <template #actions>
        <van-icon
            :name="favorite ? 'star' : 'star-o'"
            @click="onFavorite"
        />
      </template>
    </HeaderTop>

    <div v-if="loading" class="loading-wrap">
      <van-loading size="20" vertical>加载中…</van-loading>
    </div>

    <template v-else-if="detail">
      <!-- 头部 -->
      <section class="hero">
        <div class="hero__cover">
          <van-image :src="detail.curriculum.coverUrl" fit="cover" width="100%" height="100%"/>
        </div>
        <div class="hero__info">
          <h1>{{ detail.curriculum.title }}</h1>
          <p class="hero__sub">{{ detail.curriculum.subtitle || '分级课程 · 听练结合' }}</p>
          <div class="hero__tags">
            <span>{{ ageLabel(detail.curriculum.ageBand) }}</span>
            <span v-if="detail.curriculum.levelCode">{{ detail.curriculum.levelCode }}</span>
            <span>{{ detail.curriculum.totalItems }} 节</span>
          </div>
        </div>
      </section>

      <!-- 会员/试听状态条 -->
      <section class="access-bar" :class="{'access-bar--vip': isVip}" @click="onAccessBarClick">
        <span class="access-bar__icon">
          <van-icon :name="isVip ? 'passed' : 'lock'" size="16"/>
        </span>
        <div class="access-bar__text">
          <h3 v-if="isVip">{{ tierName }} · 本课程全部可听</h3>
          <h3 v-else>可试听前 {{ freeItemCount }} 节，其余需开通会员</h3>
          <p v-if="isVip">有效期至 {{ vipEndText || '—' }}</p>
          <p v-else>共 {{ detail.curriculum.totalItems }} 节，会员可畅听全部课程</p>
        </div>
        <span v-if="!isVip" class="access-bar__cta">去开通</span>
        <van-icon v-else name="arrow" size="12" color="#a9893f"/>
      </section>

      <!-- 进度 -->
      <section class="progress-card">
        <div class="progress-card__head">
          <span>学习进度</span>
          <strong>{{ detail.finishedItems }}/{{ detail.curriculum.totalItems }}</strong>
        </div>
        <van-progress
            :percentage="percent"
            :show-pivot="false"
            stroke-width="6"
            color="linear-gradient(90deg,#ffa48f,#ee5b3f)"
        />
        <button class="progress-card__cta" type="button" @click="continueLearning">
          <van-icon name="play-circle-o" size="16"/>
          {{ detail.finishedItems ? '继续学习' : '开始第一课' }}
        </button>
      </section>

      <!-- 课程简介 -->
      <section v-if="detail.curriculum.intro" class="intro">
        <h3>课程介绍</h3>
        <p>{{ detail.curriculum.intro }}</p>
      </section>

      <!-- 家长提示 -->
      <section class="parent-tip">
        <van-icon name="info-o" size="16"/>
        <p>建议每次听 10-15 分钟，听完后和孩子聊一个小问题；重复收听也是学习的一部分。</p>
      </section>

      <!-- 单元与课时 -->
      <section class="unit-list">
        <div v-for="(group, index) in detail.units" :key="group.unit.id" class="unit">
          <div class="unit__head" @click="toggle(index)">
            <div class="unit__title">
              <span class="unit__index">{{ String(index + 1).padStart(2, '0') }}</span>
              <div>
                <h3>{{ group.unit.title }}</h3>
                <p v-if="group.unit.summary">{{ group.unit.summary }}</p>
                <p v-else>共 {{ group.items.length }} 节 · {{ unitMinutes(group.items) }} 分钟</p>
              </div>
            </div>
            <van-icon :name="collapsed[index] ? 'arrow-down' : 'arrow-up'" size="12" color="#9aa4b4"/>
          </div>

          <ul v-show="!collapsed[index]" class="lesson-list">
            <li
                v-for="item in group.items"
                :key="item.id"
                :data-item-id="item.id"
                class="lesson"
                :class="{
                  'is-finished': isFinished(item.id),
                  'is-focus': focusItemId === item.id,
                  'is-locked': isLocked(item)
                }"
                @click="playItem(item)"
            >
              <span class="lesson__icon">
                <van-icon :name="isFinished(item.id) ? 'completed' : (isLocked(item) ? 'lock' : itemIcon(item.itemType))" size="14"/>
              </span>
              <div class="lesson__body">
                <p class="lesson__title">{{ item.title }}</p>
                <p class="lesson__meta">
                  <span>{{ formatDuration(item.durationSec) }}</span>
                  <span v-if="isFree(item)" class="lesson__free">免费</span>
                  <span v-else-if="isLocked(item)" class="lesson__vip">会员</span>
                  <span v-if="isFinished(item.id)" class="lesson__done">已学</span>
                </p>
              </div>
              <van-icon
                  :name="isLocked(item) ? 'lock' : 'play'"
                  size="12"
                  :color="isLocked(item) ? '#c8ccd4' : '#ee5b3f'"
              />
            </li>
          </ul>
        </div>
      </section>
    </template>

    <van-empty v-else description="课程不存在或已下架"/>

    <!-- 付费拦截面板：默认引导开通会员，课程单独售卖时展示规格 -->
    <van-popup
        v-model:show="showPurchase"
        position="bottom"
        round
        closeable
        :style="{ paddingBottom: 'calc(0.6rem + env(safe-area-inset-bottom))' }"
    >
      <div class="vip-wall">
        <div class="vip-wall__hero">
          <span class="vip-wall__badge"><van-icon name="vip-card-o" size="22"/></span>
          <div>
            <h2>{{ skus.length ? '解锁本课程' : '这节是会员专享内容' }}</h2>
            <p>{{ accessReasonText }}</p>
          </div>
        </div>

        <ul class="vip-wall__benefits">
          <li><van-icon name="passed" size="13"/>全站分级课程不限节数畅听</li>
          <li><van-icon name="passed" size="13"/>会员期内新上课程自动解锁</li>
          <li><van-icon name="passed" size="13"/>学习报告、每日目标与多孩子档案</li>
        </ul>

        <div v-if="skus.length" class="vip-wall__skus">
          <button
              v-for="sku in skus"
              :key="sku.id"
              type="button"
              class="vip-wall__sku"
              :class="{'is-active': selectedSkuId === sku.id}"
              @click="selectedSkuId = sku.id"
          >
            <span class="vip-wall__sku-name">{{ sku.name }}</span>
            <span class="vip-wall__sku-price">¥{{ (sku.priceFen / 100).toFixed(2) }}</span>
            <span v-if="sku.trialDays" class="vip-wall__sku-trial">{{ sku.trialDays }} 天试用</span>
          </button>
        </div>

        <van-button type="primary" block round class="vip-wall__cta" @click="onBuy">
          {{ skus.length ? '立即购买' : '开通会员，畅听全部' }}
        </van-button>
        <p class="vip-wall__note">
          {{ skus.length ? '支付通道接入中，当前仅支持展示价格' : `已开通会员请刷新页面；本课程共 ${detail?.curriculum.totalItems || 0} 节，试听前 ${freeItemCount} 节` }}
        </p>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, nextTick, onMounted, onUnmounted, ref} from 'vue'
import {useRoute, useRouter} from 'vue-router'
import {showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {useLearnStore} from '@/stores/learn_store.ts'
import {
  currentUserId,
  fetchCurriculumDetail,
  fetchNextItem,
  fetchPlayAccess,
  fetchProducts,
  fetchRecent,
  fetchSkus
} from '@/api/learn/learn_api.ts'
import {AGE_BANDS, type BizSku, type CurriculumDetail, type LessonItem} from '@/models/learn.ts'
import {useLearnSku, useCreateLearnOrder} from '@/api/order/order_api.ts'
import {useAlbumStore} from '@/stores/album_store.ts'
import {isFavorite,
  loadLearnPreferences,
  onFavoritesChange,
  toggleFavorite,
} from '@/utils/learn_local.ts'
import {useVipStatus} from '@/composables/useVipStatus.ts'
import {useProfileStore} from '@/stores/member_store.ts'
import {Pages} from '@/router/pages.ts'

const route = useRoute()
const router = useRouter()
const learnStore = useLearnStore()
const albumStore = useAlbumStore()
const profileStore = useProfileStore()
const {isVip, tierName, endDateText: vipEndText, ensure: ensureVip} = useVipStatus()

const loading = ref(true)
const detail = ref<CurriculumDetail | null>(null)
const collapsed = ref<Record<number, boolean>>({})
const showPurchase = ref(false)
const accessReasonText = ref('')
const skus = ref<BizSku[]>([])
const selectedSkuId = ref<number | null>(null)
const finishedIds = ref<number[]>([])
const focusItemId = ref<number | null>(null)
const favorite = ref(false)
let stopFavoritesListener: (() => void) | null = null

const curriculumId = computed(() => Number(route.params.id))
const childId = computed(() => learnStore.currentChild?.id)
const percent = computed(() => {
  const total = detail.value?.curriculum.totalItems || 0
  if (!total) return 0
  return Math.min(100, Math.round(((detail.value?.finishedItems || 0) * 100) / total))
})

const ageLabel = (band?: string) => AGE_BANDS.find(b => b.value === band)?.label ?? ''
const isFree = (item: LessonItem) => item.freeFlag === 1 || (detail.value ? item.sort < detail.value.curriculum.freeItemCount : false)

/** 免费试听节数（整门课免费时返回 0，文案不显示"试听 N 节"） */
const freeItemCount = computed(() => {
  const c = detail.value?.curriculum
  if (!c) return 0
  const free = c.freeItemCount ?? 0
  return (c.totalItems ?? 0) > 0 && free >= c.totalItems ? 0 : free
})

/** 需要会员才能听的课时：非会员 + 不在免费额度内 */
const isLocked = (item: LessonItem) => !isVip.value && !isFree(item)

/**
 * 打开付费拦截面板：
 * - 课程有独立售卖规格时展示规格；
 * - 否则引导到会员开通。
 */
const openVipWall = (reason?: string) => {
  accessReasonText.value = reason || defaultWallReason.value
  loadSkus()
  showPurchase.value = true
}

const defaultWallReason = computed(() => {
  const total = detail.value?.curriculum.totalItems || 0
  const free = freeItemCount.value
  if (!total) return '开通会员后可畅听全部课程'
  return free > 0
      ? `本课程共 ${total} 节，前 ${free} 节可免费试听，开通会员后可畅听余下 ${total - free} 节`
      : `本课程共 ${total} 节，开通会员后可畅听全部内容`
})

/** 会员开通入口：优先儿童会员分类，拿不到就落到会员页 */
const goVipPlans = async () => {
  try {
    const cats = await profileStore.listEnabledPlanCategory()
    const target = (cats || []).find(c => (c.categoryCode || '').toUpperCase() === 'KIDS')
        || (cats || [])[0]
    if (target) {
      router.push({
        name: Pages.planCategory,
        params: {id: target.id},
        query: {categoryCode: target.categoryCode},
      })
      return
    }
  } catch (e) {
    // 分类拉取失败时退回会员首页
  }
  router.push({name: Pages.profile})
}

/** 状态条点击：会员去看权益，非会员看开通 */
const onAccessBarClick = () => {
  if (isVip.value) {
    goVipPlans()
    return
  }
  openVipWall()
}
const itemIcon = (type: number) => (type === 2 ? 'edit' : type === 3 ? 'photo-o' : type === 4 ? 'music-o' : 'volume-o')
const formatDuration = (sec: number) => {
  if (!sec) return '--:--'
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

const unitMinutes = (items: LessonItem[]) =>
  Math.round(items.reduce((sum, item) => sum + (item.durationSec || 0), 0) / 60)

const isFinished = (itemId: number) => finishedIds.value.includes(Number(itemId))

const onFavorite = async () => {
  try {
    favorite.value = await toggleFavorite(currentUserId(), curriculumId.value)
    showToast(favorite.value ? '已加入收藏' : '已取消收藏')
  } catch (e) {
    showToast('收藏保存失败，请稍后重试')
  }
}

const scrollToFocusItem = async () => {
  if (!focusItemId.value) return
  const target = detail.value?.units.findIndex(group =>
      group.items.some(item => item.id === focusItemId.value)
  ) ?? -1
  if (target < 0) return
  collapsed.value = {...collapsed.value, [target]: false}
  await nextTick()
  const el = document.querySelector(`[data-item-id="${focusItemId.value}"]`)
  el?.scrollIntoView({behavior: 'smooth', block: 'center'})
}

const load = async () => {
  loading.value = true
  try {
    await learnStore.loadChildren()
    try {
      await loadLearnPreferences(currentUserId(), learnStore.children)
    } catch (e) {
      // 偏好加载失败不影响课程详情本身
    }
    const [detailData, recent] = await Promise.all([
      fetchCurriculumDetail(curriculumId.value, childId.value),
      childId.value ? fetchRecent(childId.value, 100) : Promise.resolve([]),
      ensureVip(),
    ])
    detail.value = detailData
    finishedIds.value = recent.filter(row => row.finished === 1).map(row => Number(row.itemId))
    favorite.value = isFavorite(currentUserId(), curriculumId.value)

    const focus = Number(route.query.focusItemId)
    focusItemId.value = Number.isFinite(focus) && focus > 0 ? focus : null
    await scrollToFocusItem()
  } catch (e) {
    showToast('课程加载失败')
  } finally {
    loading.value = false
  }
}

const toggle = (index: number) => {
  collapsed.value = {...collapsed.value, [index]: !collapsed.value[index]}
}

/**
 * 课时只存 albumId + mediaId，播放页还需要 creatorMemberId 才能取到音频明细。
 * 课时上没有作者信息时，按专辑的媒体列表兜底解析一次。
 */
const resolveCreator = async (item: LessonItem): Promise<string> => {
  if (item.creatorMemberId) return String(item.creatorMemberId)
  if (!item.albumId) return ''
  try {
    // 游标分页逐页查找：专辑内容较多时目标媒体可能不在第一页，不能只取 50 条
    const pageSize = 50
    let beginMediaId = '0'
    for (let guard = 0; guard < 50; guard++) {
      const page: any = await albumStore.listMediaByAlbum(String(item.albumId), beginMediaId, pageSize, -1)
      const list: any[] = page?.list ?? []
      const hit = list.find(m => String(m.id) === String(item.mediaId))
      if (hit?.creatorMemberId) return String(hit.creatorMemberId)
      if (list.length < pageSize) return ''
      beginMediaId = String(list[list.length - 1].id)
    }
    return ''
  } catch (e) {
    return ''
  }
}

const playItem = async (item: LessonItem) => {
  const userId = currentUserId()
  if (!userId) {
    showToast('请先登录')
    return
  }

  // 会员直接放行，不再走后端额度校验；非会员的付费课时由后端给出结论（已单独购买课程的仍可听）
  let access: Awaited<ReturnType<typeof fetchPlayAccess>> = null
  if (!isVip.value) {
    try {
      access = await fetchPlayAccess({
        userId,
        itemId: item.id,
        childId: childId.value,
        familyId: learnStore.currentChild?.familyId,
      })
    } catch (e) {
      access = null
    }
    if (!access?.allowed) {
      openVipWall(access?.reason ? reasonText(access.reason) : '')
      return
    }
  } else {
    // 会员也取一次断点，保证续播位置正确
    try {
      access = await fetchPlayAccess({
        userId,
        itemId: item.id,
        childId: childId.value,
        familyId: learnStore.currentChild?.familyId,
      })
    } catch (e) {
      access = null
    }
  }

  // 有映射到音频时进播放页，否则提示
  if (!item.mediaId) {
    showToast('该课时暂未绑定音频')
    return
  }
  const creatorMemberId = await resolveCreator(item)
  if (!creatorMemberId) {
    showToast('课时内容缺少作者信息，暂时无法播放')
    return
  }
  router.push({
    path: '/sound/audioDetail',
    query: {
      albumId: String(item.albumId ?? ''),
      mediaId: String(item.mediaId),
      creatorMemberId,
      curriculumId: String(item.curriculumId),
      itemId: String(item.id),
      startAt: String(access?.resumePositionMs || 0),
    },
  })
}

const continueLearning = async () => {
  try {
    const next = await fetchNextItem(curriculumId.value, childId.value)
    if (!next?.id) {
      showToast('本课程已全部学完，太棒了')
      return
    }
    for (const group of detail.value?.units ?? []) {
      const item = group.items.find(i => i.id === next.id)
      if (item) {
        await playItem(item)
        return
      }
    }
    showToast('未找到下一课时')
  } catch (e) {
    showToast('获取下一课时失败')
  }
}

const loadSkus = async () => {
  if (skus.value.length) return
  const productCode = detail.value?.curriculum.productCode
  if (!productCode) return
  try {
    const products = await fetchProducts()
    const product = products.find(p => p.code === productCode)
    if (!product) return
    skus.value = await fetchSkus(product.id)
    selectedSkuId.value = skus.value[0]?.id ?? null
  } catch (e) {
    skus.value = []
  }
}

const buying = ref(false)
const onBuy = async () => {
  // 无独立课程套餐时，回落到开通会员（会员可畅听全站课程）
  if (!skus.value.length) {
    showPurchase.value = false
    goVipPlans()
    return
  }
  const skuId = selectedSkuId.value ?? skus.value[0]?.id
  if (!skuId) {
    showToast('请选择套餐')
    return
  }
  const userId = currentUserId()
  if (!userId) {
    showToast('请先登录')
    return
  }
  if (buying.value) return
  buying.value = true
  try {
    // 1) 取/初始化课程对应的 OMS SKU（价格以 talk-learn 为准，前端不传价）
    const skuRes = await useLearnSku(skuId)
    const sku = skuRes?.data
    if (!sku || !sku.skuId) {
      showToast(skuRes?.message || '课程暂不可购买')
      return
    }
    // 2) 走会员同一套下单
    const orderRes = await useCreateLearnOrder({skuId: String(sku.skuId)})
    const order = orderRes?.data
    if (!order || !order.orderNo) {
      showToast(orderRes?.message || '创建订单失败，请稍后重试')
      return
    }
    // 3) 进入订单确认页（复用 generateRequestId + createAndPay，支付可 mock）
    showPurchase.value = false
    await router.push({
      path: '/learn/order/confirm',
      query: {
        orderId: String(order.id),
        orderNo: order.orderNo,
        amount: String(sku.price ?? 0),
        title: sku.productName || detail.value?.curriculum.title || '课程',
        skuName: sku.skuName || '',
        curriculumId: String(curriculumId.value),
        productCode: detail.value?.curriculum.productCode || '',
        childId: childId.value != null ? String(childId.value) : '',
      },
    })
  } catch (e) {
    showToast('下单失败，请稍后重试')
  } finally {
    buying.value = false
  }
}

const reasonText = (reason: string) => {
  const map: Record<string, string> = {
    VIP_REQUIRED: '这节是会员专享内容，开通会员后即可畅听',
    NOT_BUY: '这节是课程付费内容，开通会员后可完整学习',
    QUOTA_EXHAUSTED: '本期课时已用完，续期后可继续',
    PRODUCT_NOT_FOUND: '课程尚未上架',
    FREE_ITEM: '',
    ENTITLED: '',
    OPEN: '',
  }
  return map[reason] ?? '开通会员后即可继续学习'
}

onMounted(() => {
  stopFavoritesListener = onFavoritesChange(() => {
    favorite.value = isFavorite(currentUserId(), curriculumId.value)
  })
  load()
})

onUnmounted(() => {
  stopFavoritesListener?.()
})
</script>

<style lang="scss" scoped>
.curriculum-page {
  min-height: 100vh;
  padding-bottom: 1.4rem;
  background: var(--body-bg, #f5f6f8);
}

.loading-wrap {
  display: flex;
  justify-content: center;
  padding: 2rem 0;
}

.hero {
  display: flex;
  gap: 0.65rem;
  margin: 0.55rem 0.6rem 0;
  padding: 0.65rem;
  background: var(--module-bg, #fff);
  border-radius: 0.9rem;
  box-shadow: 0 0.1rem 0.5rem rgba(0, 0, 0, 0.05);

  &__cover {
    width: 5.4rem;
    height: 5.4rem;
    border-radius: 0.7rem;
    overflow: hidden;
    flex-shrink: 0;
    background: #eef2f8;
  }

  &__info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;

    h1 {
      font-size: 0.95rem;
      font-weight: 700;
      margin: 0;
      color: #1f2530;
    }
  }

  &__sub {
    margin: 0.2rem 0 0;
    font-size: 0.7rem;
    color: #7b8595;
  }

  &__tags {
    margin-top: auto;
    display: flex;
    gap: 0.3rem;
    flex-wrap: wrap;

    span {
      font-size: 0.62rem;
      color: #ee5b3f;
      background: rgba(42, 111, 214, 0.08);
      padding: 0.12rem 0.4rem;
      border-radius: 0.5rem;
    }
  }
}

/* 会员 / 试听状态条 */
.access-bar {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  margin: 0.55rem 0.6rem 0;
  padding: 0.6rem 0.7rem;
  border-radius: 0.8rem;
  background: linear-gradient(135deg, #fff6f1 0%, #ffede8 100%);
  border: 1px solid rgba(238, 91, 63, 0.22);

  &__icon {
    flex-shrink: 0;
    width: 1.8rem;
    height: 1.8rem;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #ee5b3f;
    color: #fff;
  }

  &__text {
    flex: 1;
    min-width: 0;

    h3 {
      margin: 0;
      font-size: 0.76rem;
      font-weight: 700;
      color: #b93a24;
    }

    p {
      margin: 0.16rem 0 0;
      font-size: 0.64rem;
      color: #9a6a5c;
      line-height: 1.35;
    }
  }

  &__cta {
    flex-shrink: 0;
    padding: 0.26rem 0.6rem;
    border-radius: 1rem;
    background: #ee5b3f;
    color: #fff;
    font-size: 0.66rem;
    font-weight: 600;
  }

  &--vip {
    background: linear-gradient(135deg, #fbf3e2 0%, #fdf8ee 100%);
    border-color: rgba(201, 162, 94, 0.45);

    .access-bar__icon {
      background: linear-gradient(135deg, #ffe9c0, #c9a25e);
      color: #4a3312;
    }

    .access-bar__text h3 {
      color: #7a5a20;
    }

    .access-bar__text p {
      color: #9c8452;
    }
  }
}

.progress-card {
  margin: 0.55rem 0.6rem 0;
  padding: 0.65rem 0.7rem 0.7rem;
  background: var(--module-bg, #fff);
  border-radius: 0.8rem;

  &__head {
    display: flex;
    justify-content: space-between;
    font-size: 0.72rem;
    color: #5b6472;
    margin-bottom: 0.4rem;

    strong {
      color: #ee5b3f;
    }
  }

  &__cta {
    width: 100%;
    margin-top: 0.6rem;
    height: 2.1rem;
    border: none;
    border-radius: 1.05rem;
    background: linear-gradient(135deg, #ff7a45, #ee5b3f);
    color: #fff;
    font-size: 0.82rem;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
  }
}

.intro {
  margin: 0.55rem 0.6rem 0;
  padding: 0.65rem 0.7rem;
  background: var(--module-bg, #fff);
  border-radius: 0.8rem;

  h3 {
    font-size: 0.78rem;
    margin: 0 0 0.3rem;
    color: #1f2530;
  }

  p {
    margin: 0;
    font-size: 0.72rem;
    line-height: 1.55;
    color: #6b7585;
    white-space: pre-wrap;
  }
}

.unit-list {
  padding: 0.55rem 0.6rem 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.unit {
  background: var(--module-bg, #fff);
  border-radius: 0.8rem;
  overflow: hidden;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.6rem 0.7rem;
  }

  &__title {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;

    h3 {
      font-size: 0.8rem;
      font-weight: 600;
      margin: 0;
      color: #1f2530;
    }

    p {
      margin: 0.15rem 0 0;
      font-size: 0.66rem;
      color: #98a2b2;
    }
  }

  &__index {
    font-size: 0.68rem;
    font-weight: 700;
    color: #ee5b3f;
    background: rgba(42, 111, 214, 0.1);
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 0.5rem;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
}

.lesson-list {
  margin: 0;
  padding: 0 0 0.25rem;
  list-style: none;
}

.lesson {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.5rem 0.7rem;
  border-top: 1px solid #f2f4f7;

  &__icon {
    width: 1.6rem;
    height: 1.6rem;
    border-radius: 50%;
    background: rgba(42, 111, 214, 0.08);
    color: #ee5b3f;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  &__body {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: 0.76rem;
    color: #28303c;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__meta {
    margin: 0.15rem 0 0;
    font-size: 0.64rem;
    color: #9aa4b4;
    display: flex;
    gap: 0.4rem;
  }

  &__free {
    color: #2f9e6d;
  }

  &__vip {
    color: #b93a24;
    background: #ffede8;
    border-radius: 0.24rem;
    padding: 0 0.24rem;
  }
}

.lesson.is-locked {
  .lesson__icon {
    background: #f4f5f7;
    color: #b6bcc6;
  }

  .lesson__title {
    color: #7b828e;
  }
}

/* 付费拦截 / 会员墙 */
.vip-wall {
  padding: 0.9rem 0.9rem 0.6rem;

  &__hero {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    margin-bottom: 0.7rem;

    h2 {
      margin: 0;
      font-size: 0.9rem;
      color: #1f2329;
    }

    p {
      margin: 0.2rem 0 0;
      font-size: 0.68rem;
      color: #7b828e;
      line-height: 1.4;
    }
  }

  &__badge {
    flex-shrink: 0;
    width: 2.4rem;
    height: 2.4rem;
    border-radius: 0.7rem;
    display: flex;
    align-items: center;
    justify-content: center;
    background: linear-gradient(135deg, #ffa48f, #ee5b3f);
    color: #fff;
  }

  &__benefits {
    list-style: none;
    margin: 0 0 0.75rem;
    padding: 0.6rem 0.7rem;
    border-radius: 0.7rem;
    background: #fff7f4;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;

    li {
      display: flex;
      align-items: center;
      gap: 0.3rem;
      font-size: 0.7rem;
      color: #6b4a41;

      .van-icon {
        color: #ee5b3f;
      }
    }
  }

  &__skus {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    margin-bottom: 0.6rem;
  }

  &__sku {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.55rem 0.65rem;
    border-radius: 0.65rem;
    border: 1px solid #e6e8ec;
    background: #fff;
    text-align: left;

    &.is-active {
      border-color: #ee5b3f;
      background: #fff7f4;
    }
  }

  &__sku-name {
    flex: 1;
    font-size: 0.76rem;
    color: #1f2329;
  }

  &__sku-price {
    font-size: 0.84rem;
    font-weight: 700;
    color: #ee5b3f;
  }

  &__sku-trial {
    font-size: 0.62rem;
    color: #2f9e6d;
  }

  &__cta {
    height: 2.3rem;
    font-size: 0.84rem;
    font-weight: 600;
  }

  &__note {
    margin: 0.5rem 0 0;
    text-align: center;
    font-size: 0.62rem;
    color: #9aa0aa;
    line-height: 1.4;
  }
}

.purchase {
  padding: 0.7rem 0.9rem 1.2rem;

  &__tip {
    font-size: 0.74rem;
    color: #6b7585;
    margin: 0 0 0.6rem;
  }

  &__skus {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    margin-bottom: 0.7rem;
  }

  &__sku {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.55rem 0.65rem;
    border-radius: 0.65rem;
    border: 1px solid #e6eaf0;
    background: #fbfcfe;
    text-align: left;

    &.is-active {
      border-color: #ee5b3f;
      background: rgba(42, 111, 214, 0.06);
    }
  }

  &__sku-name {
    font-size: 0.78rem;
    color: #28303c;
    flex: 1;
  }

  &__sku-price {
    font-size: 0.85rem;
    font-weight: 700;
    color: #e2534f;
  }

  &__sku-trial {
    font-size: 0.62rem;
    color: #2f9e6d;
  }

  &__note {
    margin: 0.5rem 0 0;
    text-align: center;
    font-size: 0.64rem;
    color: #9aa4b4;
  }
}

.parent-tip {
  display: flex;
  align-items: flex-start;
  gap: 0.4rem;
  margin: 0.55rem 0.6rem 0;
  padding: 0.55rem 0.65rem;
  border-radius: 0.75rem;
  background: rgba(255, 178, 46, 0.1);
  color: #e58a1f;

  p {
    margin: 0;
    font-size: 0.66rem;
    line-height: 1.5;
  }
}

.lesson {
  &.is-finished {
    .lesson__icon {
      background: rgba(47, 158, 109, 0.1);
      color: #2f9e6d;
    }
  }

  &.is-focus {
    background: rgba(42, 111, 214, 0.06);
    box-shadow: inset 0.15rem 0 0 #ee5b3f;
  }

  &__done {
    color: #2f9e6d;
  }
}
</style>
