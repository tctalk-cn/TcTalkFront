<template>
  <div class="promotion-page">
    <HeaderTop go-back="true" head-title="必火推广" go-back-fallback="/member"/>
    <div class="promotion-page__body">
      <!-- 顶部推广概览 -->
      <section class="promo-hero">
        <div class="promo-hero__glow"/>
        <div class="promo-hero__head">
          <span class="promo-hero__title">必火推广</span>
          <span class="promo-hero__badge">流量助推</span>
        </div>
        <p class="promo-hero__sub">选作品、选套餐，让好内容被更多人听见</p>
        <div class="promo-hero__stats">
          <div class="promo-hero__stat">
            <strong>{{ records.length }}</strong>
            <span>累计推广</span>
          </div>
          <i class="promo-hero__line"/>
          <div class="promo-hero__stat">
            <strong>{{ runningCount }}</strong>
            <span>投放中</span>
          </div>
          <i class="promo-hero__line"/>
          <div class="promo-hero__stat">
            <strong>¥{{ totalSpent.toFixed(1) }}</strong>
            <span>累计花费</span>
          </div>
        </div>
      </section>

      <!-- 推广套餐 -->
      <section class="promo-plans">
        <div class="promo-plans__head">
          <span class="promo-plans__title">推广套餐</span>
          <span class="promo-plans__more" @click="showRecords = true">推广记录 <van-icon name="arrow"/></span>
        </div>
        <div class="promo-plans__list">
          <article
              v-for="plan in plans"
              :key="plan.id"
              class="plan-card"
              :class="{'is-recommended': plan.recommended}"
              @click="openOrder(plan)"
          >
            <div v-if="plan.tag" class="plan-card__flag" :class="{'is-hot': plan.recommended}">{{ plan.tag }}</div>
            <div class="plan-card__top">
              <div class="plan-card__cover" :style="{background: plan.color2 ? `linear-gradient(135deg, ${plan.color}, ${plan.color2})` : plan.color}">
                <span>{{ plan.emoji }}</span>
              </div>
              <div class="plan-card__info">
                <h3 class="plan-card__name">{{ plan.name }}</h3>
                <p class="plan-card__desc">{{ plan.description }}</p>
                <div class="plan-card__meta">
                  <span>{{ plan.days }} 天</span>
                  <span>预计曝光 {{ plan.exposure }}</span>
                </div>
              </div>
            </div>
            <div class="plan-card__bottom">
              <div class="plan-card__price">
                <span class="plan-card__currency">¥</span>
                <b>{{ plan.price }}</b>
                <del v-if="plan.originalPrice">¥{{ plan.originalPrice }}</del>
              </div>
              <button type="button" class="plan-card__btn">立即推广</button>
            </div>
          </article>
        </div>
      </section>

      <!-- 推广说明 -->
      <section class="promo-guide">
        <h3 class="promo-guide__title">推广流程</h3>
        <div class="promo-guide__steps">
          <div class="promo-guide__step">
            <span class="promo-guide__no">1</span>
            <p>选择要推广的作品</p>
          </div>
          <div class="promo-guide__step">
            <span class="promo-guide__no">2</span>
            <p>挑选合适的推广套餐</p>
          </div>
          <div class="promo-guide__step">
            <span class="promo-guide__no">3</span>
            <p>支付后自动开始投放</p>
          </div>
        </div>
        <p class="promo-guide__tip">推广订单提交后将自动开始投放</p>
      </section>
    </div>

    <!-- 下单弹层：选作品 -->
    <van-popup v-model:show="showOrder" position="bottom" round :style="{height: '80%'}">
      <div class="order-sheet">
        <div class="order-sheet__head">
          <span>{{ activePlan?.name }}</span>
          <van-icon name="cross" size="18" @click="showOrder = false"/>
        </div>
        <div class="order-sheet__body">
          <p class="order-sheet__label">选择推广作品</p>
          <van-empty v-if="!works.length" description="你还没有专辑，请先到创作中心创建" image-size="60"/>
          <div v-else class="work-list">
            <div
                v-for="work in works"
                :key="work.id"
                class="work-item"
                :class="{'is-selected': selectedWorkId === work.id}"
                @click="selectedWorkId = work.id"
            >
              <span class="work-item__cover" :style="{background: coverStyle(work), backgroundSize: 'cover', backgroundPosition: 'center'}"><template v-if="!isImageCover(work)">{{ work.emoji }}</template></span>
              <div class="work-item__info">
                <h4 class="work-item__title">{{ work.title }}</h4>
                <p class="work-item__meta">已播放 {{ work.plays }}</p>
              </div>
              <van-icon v-if="selectedWorkId === work.id" name="success" color="#7b5cff" size="18"/>
            </div>
          </div>

          <div class="order-sheet__summary">
            <div class="order-sheet__row">
              <span>推广时长</span>
              <span>{{ activePlan?.days }} 天</span>
            </div>
            <div class="order-sheet__row">
              <span>预计曝光</span>
              <span>{{ activePlan?.exposure }}</span>
            </div>
            <div class="order-sheet__row order-sheet__row--total">
              <span>应付金额</span>
              <span>¥{{ activePlan?.price }}</span>
            </div>
          </div>
        </div>
        <div class="order-sheet__footer">
          <button type="button" class="order-sheet__pay" :disabled="submitting" @click="submitOrder">
            {{ submitting ? '提交中…' : `确认支付 ¥${activePlan?.price}` }}
          </button>
        </div>
      </div>
    </van-popup>

    <!-- 推广记录弹层 -->
    <van-popup v-model:show="showRecords" position="bottom" round :style="{height: '70%'}">
      <div class="record-sheet">
        <div class="record-sheet__head">
          <span>推广记录</span>
          <van-icon name="cross" size="18" @click="showRecords = false"/>
        </div>
        <div class="record-sheet__body">
          <div v-if="records.length" class="record-list">
            <div v-for="rec in records" :key="rec.id" class="record-item">
              <div class="record-item__main">
                <h4 class="record-item__title">{{ rec.albumName }}</h4>
                <p class="record-item__meta">{{ rec.planName }} · ¥{{ rec.price }} · {{ rec.createTime }}</p>
                <!-- 投放进度：付费买的是曝光量，作者最关心的就是"还剩多少量、还剩几天" -->
                <p class="record-item__progress">
                  <span class="record-item__bar">
                    <i :style="{width: `${exposurePercent(rec)}%`}"/>
                  </span>
                  <span>
                    曝光 {{ formatCount(rec.usedExposure || 0) }} /
                    {{ rec.targetExposure ? formatCount(rec.targetExposure) : '不限' }}
                    <template v-if="rec.status === 'running' && rec.endTime"> · {{ daysLeft(rec.endTime) }}</template>
                  </span>
                </p>
                <!-- 推广效果：引流漏斗 + 基线增量；无效果数据时整块隐藏 -->
                <div v-if="effects[String(rec.id)]" class="record-item__effect">
                  <div class="effect-cell">
                    <span class="effect-cell__value">{{ formatCount(effects[String(rec.id)].playCount) }}</span>
                    <span class="effect-cell__label">引流播放</span>
                  </div>
                  <div class="effect-cell">
                    <span class="effect-cell__value">{{ formatCount(effects[String(rec.id)].uniqueUsers) }}</span>
                    <span class="effect-cell__label">累计触达</span>
                  </div>
                  <div class="effect-cell">
                    <span class="effect-cell__value">{{ effects[String(rec.id)].finishRate }}%</span>
                    <span class="effect-cell__label">完播率</span>
                  </div>
                  <div class="effect-cell">
                    <span class="effect-cell__value">{{ formatCount(effects[String(rec.id)].incSubscription) }}</span>
                    <span class="effect-cell__label">新增订阅</span>
                  </div>
                  <div class="effect-cell">
                    <span class="effect-cell__value">{{ effects[String(rec.id)].subscribeRate }}%</span>
                    <span class="effect-cell__label">订阅转化</span>
                  </div>
                  <div class="effect-cell">
                    <span class="effect-cell__value" :class="{'is-down': effects[String(rec.id)].subscriptionDelta < 0}">
                      {{ effects[String(rec.id)].subscriptionDelta >= 0 ? '+' : '' }}{{ effects[String(rec.id)].subscriptionDelta }}
                    </span>
                    <span class="effect-cell__label">订阅增量</span>
                  </div>
                </div>
              </div>
              <span class="record-item__status" :class="{'is-done': rec.status === 'done'}">
                {{ statusText(rec) }}
              </span>
            </div>
          </div>
          <van-empty v-else description="还没有推广记录"/>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from 'vue';
import {useRoute} from 'vue-router';
import {showToast} from 'vant';
import HeaderTop from '@/components/layout/header/HeaderTop.vue';
import {
  useListPromotionPlans,
  useListMyPromotionAlbums,
  useListPromotionRecords,
  useCreatePromotionOrder,
  usePromotionEffect,
  type PromotionPlan,
  type PromotionRecord,
  type PromotionWork,
  type PromotionEffectResp,
} from '@/api/creation/promotion_api.ts';

const showOrder = ref(false);
const showRecords = ref(false);
const activePlan = ref<PromotionPlan | null>(null);
const selectedWorkId = ref('');
const plans = ref<PromotionPlan[]>([]);
const works = ref<PromotionWork[]>([]);
const records = ref<PromotionRecord[]>([]);
const submitting = ref(false);

/** 各推广记录对应的效果，key 为记录ID；拉取失败或缺数不挂效果区 */
const effects = ref<Record<string, PromotionEffectResp>>({});

const route = useRoute();
/** 从专辑管理页「推广这张专辑」进来时带的专辑，用于预选 */
const presetAlbumId = String(route.query.albumId || '');

const runningCount = computed(() => records.value.filter((r: PromotionRecord) => r.status === 'running').length);
const totalSpent = computed(() => records.value.reduce((sum: number, r: PromotionRecord) => sum + r.price, 0));

/** 播放量格式化：>=1万 显示 x.x万，否则显示数字 */
function formatPlays(count: number): string {
  if (!count || count < 0) return '0';
  if (count >= 10000) return `${(count / 10000).toFixed(1)}万`;
  return count.toLocaleString('zh-CN');
}

/** 曝光量格式化：口径与播放量一致，避免同一页里两种写法 */
function formatCount(count: number): string {
  return formatPlays(count);
}

/** 曝光完成百分比，用于进度条；目标为 0（不限量）时固定显示 0，只靠剩余天数表达进度 */
function exposurePercent(rec: PromotionRecord): number {
  const target = Number(rec.targetExposure || 0);
  if (target <= 0) return 0;
  const used = Number(rec.usedExposure || 0);
  return Math.max(0, Math.min(100, Math.round((used / target) * 100)));
}

/** 剩余天数：按自然天向上取整，今天到期显示「不足 1 天」 */
function daysLeft(endTime?: string): string {
  if (!endTime) return '';
  const end = new Date(String(endTime).replace(/-/g, '/')).getTime();
  if (Number.isNaN(end)) return '';
  const diff = end - Date.now();
  if (diff <= 0) return '已到期';
  const days = Math.floor(diff / 86400000);
  return days >= 1 ? `剩 ${days} 天` : '不足 1 天';
}

/** 投放中 / 曝光达标 / 已到期 三种结束原因要分开说，笼统的"已完成"作者会以为没投出去 */
function statusText(rec: PromotionRecord): string {
  if (rec.status === 'running') return '投放中';
  if (rec.stopReason === 'exposure_reached') return '曝光达标';
  if (rec.stopReason === 'expired') return '已到期';
  return '已完成';
}

/** 是否使用真实图片封面 */
function isImageCover(work: PromotionWork): boolean {
  return !!work.cover && /^https?:\/\//i.test(work.cover);
}

/** 封面：真实专辑用 coverUrl，缺失时给一个渐变占位 */
function coverStyle(work: PromotionWork): string {
  return isImageCover(work) ? `url(${work.cover})` : (work.cover || 'linear-gradient(135deg,#7b5cff,#e0479e)');
}

async function loadPlans() {
  try {
    const res = await useListPromotionPlans();
    if (res.code === 200 && Array.isArray(res.data)) plans.value = res.data;
  } catch (e) {
    console.warn('加载推广套餐失败', e);
  }
}

async function loadWorks() {
  try {
    const res = await useListMyPromotionAlbums();
    if (res.code === 200 && Array.isArray(res.data)) {
      works.value = res.data.map((album) => ({
        id: String(album.id),
        title: album.name,
        cover: album.coverUrl,
        emoji: '🎧',
        plays: formatPlays(album.viewsCount),
      }));
    }
  } catch (e) {
    console.warn('加载我的专辑失败', e);
  }
}

async function loadRecords() {
  try {
    const res = await useListPromotionRecords();
    if (res.code === 200 && Array.isArray(res.data)) records.value = res.data;
  } catch (e) {
    console.warn('加载推广记录失败', e);
  }
  // 效果是旁路数据：逐条拉取，失败或缺数不阻塞记录列表
  effects.value = {};
  for (const record of records.value) {
    try {
      const res = await usePromotionEffect(String(record.albumId));
      if (res.code === 200 && res.data) effects.value[String(record.id)] = res.data;
    } catch (e) {
      console.warn('加载推广效果失败', e);
    }
  }
}

onMounted(() => {
  loadPlans();
  loadWorks();
  loadRecords();
});

function openOrder(plan: PromotionPlan) {
  activePlan.value = plan;
  // 预选优先级：从专辑页带来的 albumId > 列表第一本
  const preset = presetAlbumId && works.value.some(work => work.id === presetAlbumId) ? presetAlbumId : '';
  selectedWorkId.value = preset || works.value[0]?.id || '';
  showOrder.value = true;
}

async function submitOrder() {
  const plan = activePlan.value;
  if (!plan) return;
  if (!selectedWorkId.value) {
    showToast('请先选择要推广的作品');
    return;
  }
  if (submitting.value) return;
  submitting.value = true;
  try {
    const res = await useCreatePromotionOrder(selectedWorkId.value, plan.id);
    if (res.code === 200) {
      showToast('支付成功，推广已开始投放');
      showOrder.value = false;
      await loadRecords();
    } else {
      showToast(res.message || '下单失败');
    }
  } catch (e: any) {
    showToast(e?.message || '下单失败');
  } finally {
    submitting.value = false;
  }
}
</script>

<style lang="scss" scoped>
.promotion-page {
  min-height: 100vh;
  background: #f5f6f8;

  &__body { padding-bottom: 1.5rem; }
}

.promo-hero {
  position: relative;
  overflow: hidden;
  margin: 0.6rem 0.6rem 0;
  padding: 0.85rem 0.9rem 0.8rem;
  border-radius: 0.8rem;
  background: linear-gradient(135deg, #6a2c91 0%, #c42e8f 55%, #f0643c 100%);
  color: #fff;

  &__glow {
    position: absolute;
    right: -1.2rem;
    top: -1.4rem;
    width: 5rem;
    height: 5rem;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.1);
  }
  &__head { position: relative; display: flex; align-items: center; gap: 0.4rem; }
  &__title { font-size: 1rem; font-weight: 700; }
  &__badge {
    padding: 0.04rem 0.34rem;
    border-radius: 1rem;
    background: rgba(255, 255, 255, 0.22);
    font-size: 0.52rem;
  }
  &__sub { position: relative; margin: 0.25rem 0 0; font-size: 0.6rem; opacity: 0.85; }
  &__stats {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.8rem;
    margin-top: 0.75rem;
    padding-top: 0.6rem;
    border-top: 1px solid rgba(255, 255, 255, 0.18);
  }
  &__line { width: 1px; height: 0.85rem; background: rgba(255, 255, 255, 0.2); }
  &__stat {
    display: flex;
    flex-direction: column;
    gap: 0.02rem;
    strong { font-size: 0.85rem; font-weight: 700; }
    span { font-size: 0.56rem; opacity: 0.8; }
  }
}

.promo-plans {
  margin-top: 0.6rem;
  background: #fff;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.7rem 0.8rem 0.3rem;
  }
  &__title { font-size: 0.8rem; font-weight: 700; color: #323233; }
  &__more {
    display: flex;
    align-items: center;
    gap: 0.1rem;
    color: #969799;
    font-size: 0.6rem;
  }
  &__list { padding: 0.2rem 0.6rem 0.7rem; }
}

.plan-card {
  position: relative;
  overflow: hidden;
  margin-bottom: 0.5rem;
  padding: 0.6rem 0.7rem;
  border: 0.02rem solid #ebedf0;
  border-radius: 0.7rem;
  background: #fff;
  transition: transform 0.15s ease;

  &:active { transform: scale(0.99); }
  &.is-recommended {
    border-color: #ffd8a8;
    background: linear-gradient(180deg, #fff8ef 0%, #fff 100%);
  }
  &__flag {
    position: absolute;
    right: 0;
    top: 0;
    padding: 0.05rem 0.4rem;
    border-radius: 0 0 0 0.4rem;
    background: #e5e7eb;
    color: #646566;
    font-size: 0.5rem;
    &.is-hot { background: linear-gradient(135deg, #ff7e5f, #feb47b); color: #fff; }
  }
  &__top { display: flex; gap: 0.55rem; padding-right: 2rem; }
  &__cover {
    flex: 0 0 auto;
    width: 2.6rem;
    height: 2.6rem;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 0.55rem;
    span { font-size: 1.4rem; }
  }
  &__info { min-width: 0; }
  &__name { margin: 0; font-size: 0.78rem; font-weight: 700; color: #323233; }
  &__desc {
    margin: 0.15rem 0 0;
    color: #969799;
    font-size: 0.58rem;
    line-height: 1.4;
  }
  &__meta {
    display: flex;
    gap: 0.5rem;
    margin-top: 0.25rem;
    span {
      padding: 0.02rem 0.3rem;
      border-radius: 0.3rem;
      background: #f7f8fa;
      color: #646566;
      font-size: 0.52rem;
    }
  }
  &__bottom {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 0.5rem;
    padding-top: 0.45rem;
    border-top: 1px dashed #f0f1f2;
  }
  &__price {
    color: #ff4d4f;
    .plan-card__currency { font-size: 0.6rem; }
    b { font-size: 1rem; }
    del { margin-left: 0.25rem; color: #c8c9cc; font-size: 0.56rem; }
  }
  &__btn {
    padding: 0.28rem 0.8rem;
    border-radius: 1rem;
    background: linear-gradient(135deg, #fa709a, #f0643c);
    color: #fff;
    font-size: 0.64rem;
    font-weight: 600;
  }
}

.promo-guide {
  margin: 0.6rem 0.6rem 0;
  padding: 0.7rem 0.8rem 0.8rem;
  border-radius: 0.7rem;
  background: #fff;

  &__title { margin: 0; font-size: 0.78rem; font-weight: 700; color: #323233; }
  &__steps {
    display: flex;
    margin-top: 0.6rem;
  }
  &__step {
    flex: 1;
    text-align: center;
    p { margin: 0.3rem 0 0; color: #646566; font-size: 0.58rem; }
  }
  &__no {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.2rem;
    height: 1.2rem;
    border-radius: 50%;
    background: linear-gradient(135deg, #7b5cff, #e0479e);
    color: #fff;
    font-size: 0.66rem;
    font-weight: 700;
  }
  &__tip { margin: 0.7rem 0 0; color: #c8c9cc; font-size: 0.54rem; text-align: center; }
}

.order-sheet, .record-sheet {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding-bottom: env(safe-area-inset-bottom);

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.8rem 0.9rem;
    border-bottom: 1px solid #f2f3f5;
    font-size: 0.82rem;
    font-weight: 600;
  }
  &__body { flex: 1; overflow-y: auto; padding: 0.6rem 0.9rem; }
  &__label { margin: 0 0 0.4rem; color: #969799; font-size: 0.62rem; }
  &__footer { padding: 0.5rem 0.9rem 0.8rem; }
  &__pay {
    width: 100%;
    height: 2rem;
    border-radius: 1rem;
    background: linear-gradient(135deg, #fa709a, #f0643c);
    color: #fff;
    font-size: 0.76rem;
    font-weight: 600;
  }
  &__summary {
    margin-top: 0.8rem;
    padding: 0.5rem 0.7rem;
    border-radius: 0.6rem;
    background: #fafbfc;
  }
  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.25rem 0;
    color: #646566;
    font-size: 0.64rem;
    &--total {
      margin-top: 0.25rem;
      padding-top: 0.45rem;
      border-top: 1px dashed #ebedf0;
      color: #ff4d4f;
      font-weight: 700;
      font-size: 0.72rem;
    }
  }
}

.work-list { display: flex; flex-direction: column; gap: 0.4rem; }
.work-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem;
  border: 0.02rem solid #ebedf0;
  border-radius: 0.6rem;
  &.is-selected { border-color: #7b5cff; background: #f8f5ff; }
  &__cover {
    flex: 0 0 auto;
    width: 2.2rem;
    height: 2.2rem;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 0.4rem;
    font-size: 1.2rem;
  }
  &__info { flex: 1; min-width: 0; }
  &__title {
    margin: 0;
    overflow: hidden;
    color: #323233;
    font-size: 0.68rem;
    font-weight: 600;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  &__meta { margin: 0.2rem 0 0; color: #969799; font-size: 0.56rem; }
}

.record-list { display: flex; flex-direction: column; gap: 0.4rem; }
.record-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.6rem;
  border-radius: 0.6rem;
  background: #fafbfc;
  &__title { margin: 0; color: #323233; font-size: 0.68rem; font-weight: 600; }
  &__meta { margin: 0.2rem 0 0; color: #969799; font-size: 0.56rem; }
  &__main { flex: 1; min-width: 0; }
  &__progress {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    margin: 0.28rem 0 0;
    color: #646566;
    font-size: 0.54rem;

    /* 进度条只表达"已花掉的额度"，纯装饰不能抢标题的层级，所以做得很细 */
    .record-item__bar {
      flex: none;
      width: 2.2rem;
      height: 0.16rem;
      overflow: hidden;
      border-radius: 999px;
      background: #ebedf0;

      i {
        display: block;
        height: 100%;
        border-radius: 999px;
        background: linear-gradient(90deg, #fa709a, #f0643c);
        transition: width 0.3s ease;
      }
    }
  }
  /* 效果区：与曝光进度用虚线分隔，指标三列平铺，数值权重高于标签 */
  &__effect {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.3rem 0.5rem;
    margin: 0.32rem 0 0;
    padding: 0.35rem 0 0;
    border-top: 1px dashed #ebedf0;
  }
  &__status {
    flex: none;
    padding: 0.05rem 0.35rem;
    border-radius: 0.3rem;
    background: #fff1f0;
    color: #ff4d4f;
    font-size: 0.54rem;
    &.is-done { background: #f2f3f5; color: #969799; }
  }
}

.effect-cell {
  display: flex;
  flex-direction: column;
  gap: 0.08rem;

  &__value { color: #323233; font-size: 0.68rem; font-weight: 600; }
  &__label { color: #969799; font-size: 0.52rem; }
  &__value.is-down { color: #969799; }
}
</style>
