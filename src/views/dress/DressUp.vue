<template>
  <div class="dress-page">
    <HeaderTop go-back="true" head-title="个性装扮" go-back-fallback="/member"/>
    <div class="dress-page__body">
      <!-- 当前装扮预览 -->
      <section class="dress-preview">
        <div class="dress-preview__head">
          <span class="dress-preview__title">我的装扮</span>
          <span class="dress-preview__count">已穿戴 {{ equippedCount }} 件</span>
        </div>
        <div class="dress-preview__card">
          <div class="dress-preview__avatar" :class="{'has-frame': !!frameItem && frameItem.id !== 'frame-none'}">
            <img :src="avatar" alt="头像" @error="onAvatarError"/>
            <span v-if="frameItem && frameItem.id !== 'frame-none'" class="dress-preview__frame">{{ frameItem.emoji }}</span>
          </div>
          <div class="dress-preview__info">
            <div class="dress-preview__name">
              {{ nickname }}
              <span v-if="badgeItem && badgeItem.id !== 'badge-none'" class="dress-preview__badge">
                {{ badgeItem.emoji }} {{ badgeItem.name }}
              </span>
            </div>
            <p class="dress-preview__sub">让每一次出场都与众不同</p>
          </div>
        </div>
        <div v-if="bubbleItem" class="dress-preview__bubble-row">
          <span class="dress-preview__bubble" :class="{'is-default': bubbleItem.id === 'bubble-none'}" :style="bubbleStyle">
            你好呀，来听节目吧～
          </span>
        </div>
      </section>

      <!--
        主题效果预览：把"顶栏 / 内容卡 / 按钮 / 底栏"画成一个小样，
        用户不用来回跳页面就知道这套皮肤会作用在哪里（也是主题分类的主要卖点）。
      -->
      <section class="theme-preview">
        <div class="theme-preview__head">
          <span class="theme-preview__title">主题效果预览</span>
          <span class="theme-preview__name">
            {{ themeItem?.emoji }} {{ themeItem?.name }}
          </span>
        </div>

        <div class="theme-preview__stage">
          <!-- 顶栏：跟随 --dress-header-bg（深色主题会压深） -->
          <div class="theme-preview__topbar">
            <van-icon name="arrow-left" size="11"/>
            <span class="theme-preview__topbar-title">个性装扮</span>
          </div>

          <div class="theme-preview__content">
            <div class="theme-preview__hero">
              <span class="theme-preview__hero-title">今日推荐</span>
              <span class="theme-preview__hero-sub">主色渐变与首页大色块一致</span>
            </div>
            <div class="theme-preview__row">
              <span class="theme-preview__chip">分类标签</span>
              <span class="theme-preview__chip">排行榜</span>
            </div>
            <button type="button" class="theme-preview__btn">立即体验</button>
          </div>

          <!-- 底栏：激活项取主题主色 -->
          <div class="theme-preview__tabbar">
            <span v-for="(tab, index) in previewTabs" :key="tab.icon" class="theme-preview__tab" :class="{'is-active': index === 2}">
              <van-icon :name="tab.icon" size="13"/>
              <em>{{ tab.title }}</em>
            </span>
          </div>
        </div>

        <p class="theme-preview__desc">
          {{ themeItem?.vibe || '当前主题' }}，选中后立即应用到全站顶栏、底部导航、按钮与高亮渐变。
        </p>
      </section>

      <!-- 分类 + 道具列表 -->
      <section class="dress-list">
        <van-tabs v-model:active="activeCategory" shrink @change="onCategoryChange">
          <van-tab v-for="cat in DRESS_CATEGORIES" :key="cat.value" :name="cat.value" :title="cat.name"/>
        </van-tabs>

        <div class="dress-list__desc">
          <p>{{ currentCategory?.desc }}</p>
          <!-- 说清"作用在哪"，避免兑换完找不到效果 -->
          <span v-if="currentCategory?.effect" class="dress-list__effect">{{ currentCategory.effect }}</span>
        </div>

        <div class="dress-grid">
          <article
              v-for="item in visibleItems"
              :key="item.id"
              class="dress-card"
              :class="{'is-active': dress.isEquipped(item)}"
              @click="onItemClick(item)"
          >
            <div class="dress-card__cover" :style="coverStyle(item)">
              <span class="dress-card__emoji">{{ item.emoji }}</span>
              <span v-if="item.tag" class="dress-card__tag" :class="{'is-vip': item.vip}">{{ item.tag }}</span>
              <span v-if="dress.isEquipped(item)" class="dress-card__wearing">穿戴中</span>
            </div>
            <div class="dress-card__body">
              <h3 class="dress-card__name">{{ item.name }}</h3>
              <div class="dress-card__footer">
                <span class="dress-card__price">
                  <template v-if="item.points === 0">免费</template>
                  <template v-else><b>{{ item.points }}</b> 积分</template>
                </span>
                <span class="dress-card__action">{{ itemAction(item) }}</span>
              </div>
            </div>
          </article>
        </div>
      </section>

      <p class="dress-page__tip">装扮与主题在当前设备生效，换一台设备登录后需重新设置</p>
    </div>

    <!-- 购买/穿戴确认弹层 -->
    <van-popup v-model:show="showConfirm" position="bottom" round :style="{maxHeight: '70%'}">
      <div class="dress-sheet" v-if="activeItem">
        <div class="dress-sheet__head">
          <span>装扮详情</span>
          <van-icon name="cross" size="16" @click="showConfirm = false"/>
        </div>
        <div class="dress-sheet__body">
          <div class="dress-sheet__cover" :style="coverStyle(activeItem)">
            <span class="dress-sheet__emoji">{{ activeItem.emoji }}</span>
          </div>
          <h3 class="dress-sheet__name">{{ activeItem.name }}</h3>
          <p class="dress-sheet__desc">{{ activeItem.vibe || currentCategory?.desc }}</p>
          <div class="dress-sheet__meta">
            <span>{{ activeItem.points === 0 ? '免费穿戴' : `${activeItem.points} 积分` }}</span>
            <span v-if="activeItem.vip" class="dress-sheet__vip">VIP 专属</span>
          </div>
        </div>
        <div class="dress-sheet__footer">
          <button type="button" class="dress-sheet__cancel" @click="showConfirm = false">取消</button>
          <button type="button" class="dress-sheet__ok" @click="confirmEquip">{{ confirmText }}</button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, ref} from 'vue';
import {storeToRefs} from 'pinia';
import {showToast} from 'vant';
import HeaderTop from '@/components/layout/header/HeaderTop.vue';
import {MEMBER_AVATAR_SKELETON, useProfileStore} from '@/stores/member_store.ts';
import {useDressStore} from '@/stores/dress_store.ts';
import defaultAvatar from '@/assets/images/avatar_default.png';
import {
  DRESS_CATEGORIES,
  DRESS_ITEMS,
  type DressCategory,
  type DressItem,
} from '@/constants/dress_up.ts';

const {memberInfo, isAvatarPending} = storeToRefs(useProfileStore());
const nickname = computed(() => memberInfo.value?.nickname || memberInfo.value?.username || '同翻书声友');

// 装扮状态统一放在 store 里：主题要全站生效，页面只负责展示与触发
const dress = useDressStore();
const {frameItem, bubbleItem, badgeItem, themeItem, equippedCount} = storeToRefs(dress);

const avatarFailed = ref(false);
// 资料请求中先显示骨架，避免装扮预览里先闪默认头像
const avatar = computed(() => {
  if (isAvatarPending.value) return MEMBER_AVATAR_SKELETON;
  return (avatarFailed.value || !memberInfo.value?.avatarUrl) ? defaultAvatar : memberInfo.value.avatarUrl;
});
const onAvatarError = () => { avatarFailed.value = true; };

const activeCategory = ref<string>('theme');
const currentCategory = computed<DressCategory | undefined>(() => DRESS_CATEGORIES.find(c => c.value === activeCategory.value));
const visibleItems = computed<DressItem[]>(() => DRESS_ITEMS.filter(i => i.category === activeCategory.value));

/** 迷你底栏示意用的图标，中间项高亮展示主题色 */
const previewTabs = [
  {title: '首页', icon: 'wap-home-o'},
  {title: '发现', icon: 'eye-o'},
  {title: '播放', icon: 'play-circle-o'},
  {title: '订阅', icon: 'service-o'},
  {title: '我的', icon: 'manager-o'},
];

/** 气泡：未装扮时用白底描边，装扮后按道具自身配色（属于道具设计，不跟主题走） */
const bubbleStyle = computed(() => {
  const b = bubbleItem.value;
  if (!b || b.id === 'bubble-none') return {};
  return {background: `linear-gradient(135deg, ${b.color} 0%, ${b.color2 || b.color} 100%)`};
});

function coverStyle(item: DressItem) {
  return {background: `linear-gradient(135deg, ${item.color} 0%, ${item.color2 || item.color} 100%)`};
}

function itemAction(item: DressItem) {
  // 已穿戴时给"脱下"而不是重复一次"已穿戴"（角标已经在封面上标了）
  if (dress.isEquipped(item)) return '脱下';
  if (dress.isOwned(item)) return '穿戴';
  return '兑换';
}

const showConfirm = ref(false);
const activeItem = ref<DressItem | null>(null);
const confirmText = computed(() => {
  if (!activeItem.value) return '确定';
  if (dress.isEquipped(activeItem.value)) return '脱下';
  return dress.isOwned(activeItem.value) ? '立即穿戴' : `${activeItem.value.points} 积分兑换`;
});

function onCategoryChange() {
  activeItem.value = null;
  showConfirm.value = false;
}

function onItemClick(item: DressItem) {
  if (dress.isEquipped(item)) {
    // 已穿戴：直接脱下（回到默认）
    dress.unequip(item.category);
    showToast('已恢复默认');
    return;
  }
  activeItem.value = item;
  showConfirm.value = true;
}

function confirmEquip() {
  const item = activeItem.value;
  if (!item) return;
  const result = dress.equip(item);
  // 主题是"立改全站"的动作，文案要给出明确反馈，否则用户以为没生效
  showToast(item.category === 'theme' ? `${item.name} 已应用到全站` : result.message);
  showConfirm.value = false;
}
</script>

<style lang="scss" scoped>
.dress-page {
  min-height: 100vh;
  background: $page-bg;

  &__body { padding-bottom: 1.5rem; }

  &__tip {
    margin: 0;
    padding: 0.6rem 1rem 1.2rem;
    color: $ink-400;
    font-size: 0.58rem;
    text-align: center;
    line-height: 1.6;
  }
}

.dress-preview {
  margin: 0.6rem 0.6rem 0;
  padding: 0.8rem 0.9rem 0.9rem;
  border-radius: 0.8rem;
  /* 500→600 的深浅渐变：比 400→500 压得住白色文字，也贴首页大色块的气质 */
  background: linear-gradient(135deg, $brand-500 0%, $brand-600 100%);
  color: #fff;
  box-shadow: 0 0.2rem 0.6rem rgba(var(--dress-brand-500-rgb, 238, 91, 63), 0.22);

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  &__title { font-size: 0.72rem; font-weight: 600; }
  &__count { font-size: 0.58rem; opacity: 0.85; }

  &__card {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    margin-top: 0.7rem;
  }
  &__avatar {
    position: relative;
    flex: 0 0 auto;
    width: 2.6rem;
    height: 2.6rem;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.25);
    padding: 0.1rem;

    img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
    &.has-frame { box-shadow: 0 0 0 0.12rem rgba(255, 255, 255, 0.65); }
  }
  &__frame {
    position: absolute;
    right: -0.16rem;
    bottom: -0.16rem;
    font-size: 0.9rem;
    filter: drop-shadow(0 0 0.1rem rgba(0, 0, 0, 0.2));
  }
  &__info { min-width: 0; }
  &__name {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    font-size: 0.82rem;
    font-weight: 700;
  }
  &__badge {
    padding: 0.05rem 0.3rem;
    border-radius: 0.3rem;
    background: rgba(255, 255, 255, 0.22);
    font-size: 0.5rem;
    font-weight: 500;
  }
  &__sub { margin: 0.2rem 0 0; font-size: 0.58rem; opacity: 0.8; }

  &__bubble-row { margin-top: 0.7rem; }
  &__bubble {
    display: inline-block;
    max-width: 80%;
    padding: 0.3rem 0.6rem;
    border-radius: 0.6rem 0.6rem 0.6rem 0.1rem;
    color: #fff;
    font-size: 0.62rem;
    box-shadow: 0 0.1rem 0.3rem rgba(0, 0, 0, 0.08);

    &.is-default { color: $ink-700; background: #fff; }
  }
}

/* ---------- 主题效果预览 ---------- */
.theme-preview {
  margin: 0.6rem 0.6rem 0;
  padding: 0.8rem 0.9rem 0.9rem;
  border-radius: 0.8rem;
  background: $surface;
  box-shadow: 0 0.1rem 0.4rem rgba(31, 35, 41, 0.05);

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  &__title { font-size: 0.72rem; font-weight: 600; color: $ink-900; }
  &__name { font-size: 0.6rem; color: $brand-600; font-weight: 600; }

  &__stage {
    margin-top: 0.6rem;
    border-radius: 0.6rem;
    overflow: hidden;
    border: 0.02rem solid $line;
    background: $surface-sunken;
  }

  /* 迷你顶栏：颜色完全由 --dress-header-bg 决定，与真实顶栏同源 */
  &__topbar {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    height: 1.5rem;
    padding: 0 0.45rem;
    background: var(--dress-header-bg, #{$brand-500});
    color: #fff;

    :deep(.van-icon) { font-size: 0.6rem; }
  }
  &__topbar-title { font-size: 0.55rem; font-weight: 600; }

  &__content {
    padding: 0.5rem;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }
  &__hero {
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    padding: 0.45rem 0.5rem;
    border-radius: 0.45rem;
    background: $brand-hero;
    color: #fff;
  }
  &__hero-title { font-size: 0.58rem; font-weight: 600; }
  &__hero-sub { font-size: 0.45rem; opacity: 0.85; }

  &__row {
    display: flex;
    gap: 0.3rem;
  }
  &__chip {
    flex: 1;
    padding: 0.22rem 0;
    border-radius: 999px;
    background: $brand-100;
    color: $brand-700;
    font-size: 0.48rem;
    text-align: center;
  }

  &__btn {
    height: 1.2rem;
    border: none;
    border-radius: 999px;
    background: $brand-gradient;
    color: #fff;
    font-size: 0.55rem;
    font-weight: 600;
  }

  /* 迷你底栏：激活项取主色，和真实 van-tabbar 的取色规则一致 */
  &__tabbar {
    display: flex;
    align-items: center;
    justify-content: space-around;
    padding: 0.25rem 0 0.3rem;
    background: #fff;
    border-top: 0.02rem solid $line;
  }
  &__tab {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.06rem;
    color: $ink-400;

    em { font-style: normal; font-size: 0.42rem; }

    &.is-active { color: $brand-500; }
  }

  &__desc {
    margin: 0.5rem 0 0;
    color: $ink-500;
    font-size: 0.55rem;
    line-height: 1.6;
  }
}

.dress-list {
  margin-top: 0.6rem;
  background: $surface;

  &__desc {
    padding: 0.6rem 0.8rem 0.1rem;

    p {
      margin: 0;
      color: $ink-500;
      font-size: 0.6rem;
    }
  }
  &__effect {
    display: inline-block;
    margin-top: 0.25rem;
    padding: 0.06rem 0.35rem;
    border-radius: 0.3rem;
    background: $brand-50;
    color: $brand-600;
    font-size: 0.5rem;
  }
}

.dress-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.5rem;
  padding: 0.5rem 0.6rem 0.8rem;
}

.dress-card {
  overflow: hidden;
  border: 0.02rem solid transparent;
  border-radius: 0.6rem;
  background: $surface-sunken;
  transition: transform 0.15s ease;

  &:active { transform: scale(0.98); }
  &.is-active { border-color: $brand-500; background: $brand-50; }

  &__cover {
    position: relative;
    height: 4rem;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  &__emoji {
    font-size: 1.9rem;
    filter: drop-shadow(0 0.1rem 0.2rem rgba(0, 0, 0, 0.15));
  }
  &__tag {
    position: absolute;
    left: 0.3rem;
    top: 0.3rem;
    padding: 0.02rem 0.28rem;
    border-radius: 0.4rem;
    background: rgba(255, 255, 255, 0.85);
    color: $ink-600;
    font-size: 0.5rem;
    &.is-vip { background: linear-gradient(135deg, #f7971e, #ffd200); color: #6b4200; }
  }
  &__wearing {
    position: absolute;
    right: 0.3rem;
    top: 0.3rem;
    padding: 0.02rem 0.3rem;
    border-radius: 0.4rem;
    background: $brand-500;
    color: #fff;
    font-size: 0.5rem;
  }
  &__body { padding: 0.4rem 0.5rem 0.5rem; }
  &__name {
    margin: 0;
    font-size: 0.7rem;
    font-weight: 600;
    color: $ink-900;
  }
  &__footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 0.25rem;
  }
  &__price {
    color: $ink-500;
    font-size: 0.58rem;
    b { color: $brand-600; font-size: 0.7rem; }
  }
  &__action { color: $brand-500; font-size: 0.6rem; font-weight: 600; }
}

.dress-sheet {
  padding-bottom: env(safe-area-inset-bottom);

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.8rem 0.9rem;
    font-size: 0.8rem;
    font-weight: 600;
  }
  &__body { padding: 0 0.9rem 0.6rem; text-align: center; }
  &__cover {
    height: 6rem;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 0.7rem;
  }
  &__emoji { font-size: 2.6rem; filter: drop-shadow(0 0.15rem 0.3rem rgba(0, 0, 0, 0.15)); }
  &__name { margin: 0.7rem 0 0; font-size: 0.9rem; }
  &__desc { margin: 0.25rem 0 0; color: $ink-500; font-size: 0.62rem; }
  &__meta {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    margin-top: 0.5rem;
    color: $brand-600;
    font-size: 0.7rem;
    font-weight: 600;
  }
  &__vip {
    padding: 0.02rem 0.3rem;
    border-radius: 0.3rem;
    background: linear-gradient(135deg, #f7971e, #ffd200);
    color: #6b4200;
    font-size: 0.52rem;
  }
  &__footer {
    display: flex;
    gap: 0.6rem;
    padding: 0.5rem 0.9rem 0.8rem;
  }
  &__cancel, &__ok {
    flex: 1;
    height: 1.9rem;
    border-radius: 1rem;
    font-size: 0.72rem;
    font-weight: 600;
  }
  &__cancel { background: $surface-sunken; color: $ink-600; }
  &__ok { background: $brand-gradient; color: #fff; }
}
</style>
