<template>
  <div class="points-mall">
    <!-- 积分商城有 5 个入口（首页金刚区、我的、我的积分、福利中心两处），
         写死 go-back-url="/member" 会让其余入口返回时跳到错误的会员页；
         交给 HeaderTop 按 history 回退，深链直开时再回落首页 -->
    <HeaderTop go-back="true" head-title="积分商城">
      <template #actions>
        <van-icon name="orders-o" @click="showRecords = true"/>
      </template>
    </HeaderTop>

    <!-- 积分总览 -->
    <section class="points-card">
      <div class="points-card__info">
        <p class="points-card__label">当前可用积分</p>
        <p class="points-card__value">{{ points }}</p>
        <p class="points-card__tip">积分可兑换会员权益、实物好礼与优惠券</p>
      </div>
      <div class="points-card__side">
        <button type="button" class="points-card__sign" :class="{'is-signed': signedToday}" @click="onSign">
          {{ signedToday ? '今日已签到' : '签到 +10' }}
        </button>
        <button type="button" class="points-card__records" @click="showRecords = true">兑换记录</button>
      </div>
    </section>

    <!-- 商品分类 -->
    <section class="goods-section">
      <van-tabs v-model:active="activeCategory" shrink>
        <van-tab v-for="item in POINTS_GOODS_CATEGORIES" :key="item.value" :name="item.value" :title="item.name"/>
      </van-tabs>

      <div v-if="goodsLoading" class="goods-loading">
        <van-loading size="18">加载商品…</van-loading>
      </div>
      <div v-else-if="visibleGoods.length" class="goods-grid">
        <article v-for="item in visibleGoods" :key="item.id" class="goods-card">
          <div class="goods-card__cover" :style="{background: item.cover}">
            <span class="goods-card__emoji">{{ item.emoji }}</span>
            <span v-if="item.tag" class="goods-card__tag">{{ item.tag }}</span>
          </div>
          <div class="goods-card__body">
            <h3 class="goods-card__name">{{ item.name }}</h3>
            <p class="goods-card__desc">{{ item.desc }}</p>
            <p v-if="item.grantText" class="goods-card__grant">{{ item.grantText }}</p>
            <div class="goods-card__footer">
              <span class="goods-card__price">
                <b>{{ item.points }}</b> 积分
              </span>
              <button
                  type="button"
                  class="goods-card__btn"
                  :class="{'is-disabled': item.stock <= 0 || item.points > points}"
                  @click="onExchange(item)"
              >
                {{ exchangeBtnText(item) }}
              </button>
            </div>
            <p class="goods-card__stock">剩余 {{ item.stock }} 件</p>
          </div>
        </article>
      </div>
      <van-empty v-else description="该分类下暂无商品"/>
    </section>

    <!-- 兑换记录 -->
    <van-popup v-model:show="showRecords" position="bottom" round :style="{maxHeight: '70%'}">
      <div class="records-panel">
        <div class="records-panel__header">
          <span>兑换记录</span>
          <van-icon name="cross" size="16" @click="showRecords = false"/>
        </div>
        <div v-if="records.length" class="records-panel__list">
          <div v-for="record in records" :key="record.id" class="record-item">
            <span class="record-item__emoji">🎁</span>
            <div class="record-item__main">
              <p class="record-item__name">{{ record.name }}</p>
              <p class="record-item__time">{{ record.createTime }}</p>
            </div>
            <div class="record-item__right">
              <span class="record-item__points">-{{ record.points }}</span>
              <span class="record-item__status">已兑换</span>
            </div>
          </div>
        </div>
        <van-empty v-else description="还没有兑换记录，快去挑一件吧"/>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from 'vue'
import {showConfirmDialog, showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {useProfileStore} from '@/stores/member_store.ts'
import {useMemberPointsSummary, usePointsSignIn} from '@/api/member/asset_api.ts'
import {
  useExchangePointsGoods,
  useListPointsGoods,
  usePointsExchangeRecords,
  type PointsGoodsItem,
} from '@/api/member/points_goods_api.ts'
import {POINTS_GOODS_CATEGORIES, pointsGoodsCover, type PointsGoodsCategory} from '@/constants/points_mall.ts'

const profileStore = useProfileStore()

/** 积分以后端 ums_member.integration 为准，进页面即拉取最新值 */
const points = ref(Number(profileStore.memberInfo.integration) || 0)
const activeCategory = ref<'all' | PointsGoodsCategory>('all')
const showRecords = ref(false)

/** 后台商品清单（ums_points_goods），进页面拉一次，兑换后重新拉以刷新库存 */
const goods = ref<PointsGoodsItem[]>([])
const goodsLoading = ref(false)

const loadGoods = async () => {
  goodsLoading.value = true
  try {
    const res = await useListPointsGoods()
    goods.value = Array.isArray(res.data) ? res.data : []
  } catch (e) {
    goods.value = []
  } finally {
    goodsLoading.value = false
  }
}

/** 展示用记录：后端只存流水标题「兑换「xxx」」，这里拆出商品名 */
const records = ref<{ id: string; name: string; points: number; createTime: string }[]>([])

const loadRecords = async () => {
  try {
    const res = await usePointsExchangeRecords()
    const list = Array.isArray(res.data) ? res.data : []
    records.value = list.map((item) => ({
      id: String(item.id),
      name: String(item.title || '').replace(/^兑换「|」$/g, '') || '积分兑换',
      points: Number(item.points) || 0,
      createTime: item.createTime || '',
    }))
  } catch (e) {
    records.value = []
  }
}

// 签到状态以接口返回的 signedToday 为准，本地只做接口不可用时的兜底
const signedToday = ref(false)

/** 分类在前端过滤：分类只有 4 个且商品量小，没必要每切一次 tab 打一次接口 */
const visibleGoods = computed(() => {
  const list = activeCategory.value === 'all'
      ? goods.value
      : goods.value.filter((item) => item.category === activeCategory.value)
  return list.map((item) => ({
    id: String(item.id),
    name: item.name,
    desc: item.description || '',
    points: Number(item.points) || 0,
    stock: Number(item.stock) || 0,
    cover: pointsGoodsCover(item.coverTheme),
    emoji: item.emoji || '🎁',
    tag: item.tag || '',
    category: item.category,
    // 会员天数类商品必须把"兑换后送什么"写在卡面上，否则用户以为 300 分只换个名字
    grantText: item.grantType === 'vip_days' && Number(item.grantDays) > 0
        ? `兑换得 ${item.grantDays} 天${item.grantVipCategory || 'VIP'}`
        : '',
  }))
})

const exchangeBtnText = (item: { stock: number; points: number }) => {
  if (item.stock <= 0) return '已兑完'
  if (item.points > points.value) return '积分不足'
  return '立即兑换'
}

const syncPoints = () => {
  // 同步到会员信息，保证「我的」页面展示一致
  profileStore.memberInfo.integration = points.value
}

/** 拉取后端积分与签到状态 */
const fetchPoints = async () => {
  try {
    const res = await useMemberPointsSummary()
    if (res.data) {
      points.value = Number(res.data.points) || 0
      signedToday.value = !!res.data.signedToday
      syncPoints()
    }
  } catch (e) {
    // 接口不可用时沿用本地缓存的积分
  }
}

const onSign = async () => {
  if (signedToday.value) {
    showToast('今天已经签过到了')
    return
  }
  try {
    const res = await usePointsSignIn()
    if (String(res.code) !== '200') {
      showToast(res.message || '签到失败，请稍后重试')
      return
    }
    points.value = Number(res.data?.points) || points.value
    signedToday.value = true
    syncPoints()
    showToast(`签到成功，积分 +${Number(res.data?.signReward) || 10}`)
  } catch (e) {
    showToast('签到失败，请稍后重试')
  }
}

/** 兑换：库存与积分都在服务端校验/扣减，前端只负责确认弹窗和刷新展示 */
const onExchange = async (item: { id: string; name: string; points: number; stock: number }) => {
  if (item.stock <= 0) {
    showToast('该商品已兑完，下次早点来')
    return
  }
  if (item.points > points.value) {
    showToast('积分不足，先去赚点积分吧')
    return
  }
  try {
    await showConfirmDialog({
      title: '确认兑换',
      message: `确认使用 ${item.points} 积分兑换「${item.name}」吗？`,
      confirmButtonColor: '#3190e8',
    })
  } catch (e) {
    return
  }
  try {
    const res = await useExchangePointsGoods(item.id)
    if (String(res.code) !== '200') {
      // 已兑完/积分不足等业务失败，后端文案比"兑换失败"更有用
      showToast(res.message || '兑换失败，请稍后重试')
      await loadGoods()
      return
    }
    points.value = Number(res.data?.summary?.points ?? points.value - item.points)
    syncPoints()
    // 库存与积分都以服务端为准，成功后重新拉一次清单和记录
    await Promise.all([loadGoods(), loadRecords()])
    const grant = res.data?.vipGrant
    if (grant?.endTime) {
      // 会员天数类商品要说清"到哪天"，否则用户只会看到积分少了、权益没感觉
      showToast(`兑换成功，${grant.categoryCode || '会员'} 有效期至 ${String(grant.endTime).slice(0, 10)}`)
    } else {
      showToast('兑换成功，可在兑换记录中查看')
    }
  } catch (e) {
    showToast('兑换失败，请稍后重试')
  }
}

onMounted(() => {
  fetchPoints()
  loadGoods()
  loadRecords()
})
</script>

<style lang="scss" scoped>
.points-mall {
  min-height: 100vh;
  padding-bottom: 1.5rem;
  background: var(--body-bg, #f5f5f5);
}

.goods-loading {
  display: flex;
  justify-content: center;
  padding: 1.2rem 0;
}

.points-card {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  margin: 0.6rem;
  padding: 1rem 0.9rem;
  border-radius: 0.9rem;
  color: #fff;
  background: linear-gradient(135deg, #ffb347 0%, #ff8a00 55%, #f26d0b 100%);
  box-shadow: 0 0.2rem 0.6rem rgba(242, 109, 11, 0.28);

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__label {
    margin: 0;
    font-size: 0.68rem;
    opacity: 0.9;
  }

  &__value {
    margin: 0.15rem 0 0;
    font-size: 2rem;
    font-weight: 700;
    line-height: 1.1;
    letter-spacing: 0.02em;
  }

  &__tip {
    margin: 0.2rem 0 0;
    font-size: 0.58rem;
    opacity: 0.85;
  }

  &__side {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    flex: none;
  }

  &__sign,
  &__records {
    height: 1.7rem;
    padding: 0 0.75rem;
    border-radius: 999px;
    font-size: 0.66rem;
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
    transition: transform 0.15s ease, opacity 0.15s ease;

    &:active {
      transform: scale(0.97);
      opacity: 0.85;
    }
  }

  &__sign {
    border: none;
    background: #fff;
    color: #e06a00;
    font-weight: 600;

    &.is-signed {
      background: rgba(255, 255, 255, 0.28);
      color: #fff;
      font-weight: 400;
    }
  }

  &__records {
    border: 1px solid rgba(255, 255, 255, 0.65);
    background: transparent;
    color: #fff;
  }
}

.goods-section {
  margin: 0 0.6rem;
  padding: 0.2rem 0.5rem 0.8rem;
  border-radius: 0.8rem;
  background: var(--module-bg, #fff);

  :deep(.van-tabs__wrap) {
    height: 2.2rem;
  }

  :deep(.van-tab) {
    font-size: 0.7rem;
  }
}

.goods-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.65rem;
  margin-top: 0.5rem;
}

.goods-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid rgba(0, 0, 0, 0.04);
  border-radius: 0.7rem;
  background: var(--module-bg, #fff);
  box-shadow: 0 0.08rem 0.35rem rgba(17, 24, 39, 0.06);

  &__cover {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 4.4rem;
  }

  &__emoji {
    font-size: 1.9rem;
    line-height: 1;
    filter: drop-shadow(0 0.08rem 0.15rem rgba(0, 0, 0, 0.18));
  }

  &__tag {
    position: absolute;
    top: 0.3rem;
    left: 0.3rem;
    padding: 0.04rem 0.3rem;
    border-radius: 999px;
    background: rgba(0, 0, 0, 0.45);
    color: #fff;
    font-size: 0.52rem;
    line-height: 1.5;
  }

  &__body {
    display: flex;
    flex-direction: column;
    flex: 1;
    padding: 0.5rem 0.55rem 0.55rem;
  }

  &__name {
    margin: 0;
    color: var(--text, #333);
    font-size: 0.74rem;
    font-weight: 600;
    line-height: 1.35;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }

  &__desc {
    margin: 0.2rem 0 0;
    color: var(--text-secondary, #999);
    font-size: 0.58rem;
    line-height: 1.4;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 1;
    overflow: hidden;
  }

  &__footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.3rem;
    margin-top: auto;
    padding-top: 0.45rem;
  }

  /* 「兑换得 7 天VIP」比描述更重要：用品牌色小胶囊，避免和灰色描述混在一起被忽略 */
  &__grant {
    display: inline-block;
    margin: 0.22rem 0 0;
    padding: 0.06rem 0.28rem;
    border-radius: 0.2rem;
    background: rgba(238, 91, 63, 0.1);
    color: $brand-600;
    font-size: 0.54rem;
    font-weight: 600;
    line-height: 1.4;
  }

  &__price {
    color: #e06a00;
    font-size: 0.58rem;
    white-space: nowrap;

    b {
      font-size: 0.95rem;
      font-weight: 700;
    }
  }

  &__btn {
    flex: none;
    height: 1.5rem;
    padding: 0 0.55rem;
    border: none;
    border-radius: 999px;
    background: linear-gradient(135deg, #ffa62b 0%, #ff7a00 100%);
    color: #fff;
    font-size: 0.62rem;
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;

    &:active {
      opacity: 0.85;
    }

    &.is-disabled {
      background: #e6e6e6;
      color: #9b9b9b;
    }
  }

  &__stock {
    margin: 0.3rem 0 0;
    color: var(--text-secondary, #b0b0b0);
    font-size: 0.54rem;
  }
}

.records-panel {
  display: flex;
  flex-direction: column;
  max-height: 70vh;
  padding-bottom: env(safe-area-inset-bottom);

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.9rem 0.9rem 0.6rem;
    color: var(--text, #333);
    font-size: 0.85rem;
    font-weight: 600;
    border-bottom: 1px solid rgba(0, 0, 0, 0.06);
  }

  &__list {
    flex: 1;
    overflow-y: auto;
    padding: 0.2rem 0.9rem 1rem;
  }
}

.record-item {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.7rem 0;
  border-bottom: 1px solid rgba(0, 0, 0, 0.05);

  &:last-child {
    border-bottom: none;
  }

  &__emoji {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 2.2rem;
    height: 2.2rem;
    border-radius: 0.5rem;
    background: rgba(255, 138, 0, 0.12);
    font-size: 1.1rem;
  }

  &__main {
    flex: 1;
    min-width: 0;
    text-align: left;
  }

  &__name {
    margin: 0;
    color: var(--text, #333);
    font-size: 0.74rem;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__time {
    margin: 0.15rem 0 0;
    color: var(--text-secondary, #999);
    font-size: 0.58rem;
  }

  &__right {
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 0.15rem;
  }

  &__points {
    color: #e06a00;
    font-size: 0.75rem;
    font-weight: 700;
  }

  &__status {
    color: #5cb85c;
    font-size: 0.55rem;
  }
}

:global(#root-body.dark) .goods-card,
:global(#root-body.dark) .goods-section {
  border-color: rgba(255, 255, 255, 0.06);
  box-shadow: none;
}
</style>