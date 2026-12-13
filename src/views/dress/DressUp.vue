<template>
  <div class="dress-page">
    <HeaderTop go-back="true" head-title="个性装扮" go-back-url="/member"/>
    <div class="dress-page__body">
      <!-- 当前装扮预览 -->
      <section class="dress-preview" :style="themeStyle">
        <div class="dress-preview__head">
          <span class="dress-preview__title">我的装扮</span>
          <span class="dress-preview__count">已穿戴 {{ equippedCount }} 件</span>
        </div>
        <div class="dress-preview__card">
          <div class="dress-preview__avatar" :class="{'has-frame': !!equipped.frame}">
            <img :src="avatar" alt="头像" @error="onAvatarError"/>
            <span v-if="frameItem" class="dress-preview__frame">{{ frameItem.emoji }}</span>
          </div>
          <div class="dress-preview__info">
            <div class="dress-preview__name">
              {{ nickname }}
              <span v-if="badgeItem" class="dress-preview__badge">{{ badgeItem.emoji }} {{ badgeItem.name }}</span>
            </div>
            <p class="dress-preview__sub">让每一次出场都与众不同</p>
          </div>
        </div>
        <div v-if="bubbleItem" class="dress-preview__bubble-row">
          <span class="dress-preview__bubble" :class="{'is-default': bubbleItem.id === 'bubble-none'}" :style="bubbleStyle">你好呀，来听节目吧～</span>
        </div>
      </section>

      <!-- 分类 + 道具列表 -->
      <section class="dress-list">
        <van-tabs v-model:active="activeCategory" shrink @change="onCategoryChange">
          <van-tab v-for="cat in DRESS_CATEGORIES" :key="cat.value" :name="cat.value" :title="cat.name"/>
        </van-tabs>

        <p class="dress-list__desc">{{ currentCategory?.desc }}</p>

        <div class="dress-grid">
          <article
              v-for="item in visibleItems"
              :key="item.id"
              class="dress-card"
              :class="{'is-active': isEquipped(item)}"
              @click="onItemClick(item)"
          >
            <div class="dress-card__cover" :style="coverStyle(item)">
              <span class="dress-card__emoji">{{ item.emoji }}</span>
              <span v-if="item.tag" class="dress-card__tag" :class="{'is-vip': item.vip}">{{ item.tag }}</span>
              <span v-if="isEquipped(item)" class="dress-card__wearing">穿戴中</span>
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

      <p class="dress-page__tip">装扮在当前设备生效，换一台设备登录后需重新设置</p>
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
          <p class="dress-sheet__desc">{{ currentCategory?.desc }}</p>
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
import {computed, reactive, ref, watch} from 'vue';
import {showToast} from 'vant';
import HeaderTop from '@/components/layout/header/HeaderTop.vue';
import {storeToRefs} from 'pinia';
import {useProfileStore} from '@/stores/member_store.ts';
import defaultAvatar from '@/assets/images/avatar_default.png';
import {
  DRESS_CATEGORIES,
  DRESS_ITEMS,
  DRESS_STORAGE_KEY,
  type DressCategory,
  type DressItem,
} from '@/constants/dress_up.ts';

type SlotKey = 'frame' | 'bubble' | 'badge' | 'theme';
type Equipped = Record<SlotKey, string>;

const {memberInfo} = storeToRefs(useProfileStore());
const nickname = computed(() => memberInfo.value?.nickname || memberInfo.value?.username || '同辰听友');

const avatarFailed = ref(false);
const avatar = computed(() => (avatarFailed.value || !memberInfo.value?.avatarUrl) ? defaultAvatar : memberInfo.value.avatarUrl);
const onAvatarError = () => { avatarFailed.value = true; };

const activeCategory = ref<string>('frame');
const currentCategory = computed<DressCategory | undefined>(() => DRESS_CATEGORIES.find((c: DressCategory) => c.value === activeCategory.value));
const visibleItems = computed<DressItem[]>(() => DRESS_ITEMS.filter((i: DressItem) => i.category === activeCategory.value));

/** 已拥有：免费道具默认拥有，付费道具兑换后记在本地 */
const defaultEquipped: Equipped = {frame: 'frame-none', bubble: 'bubble-none', badge: 'badge-none', theme: 'theme-default'};
const equipped = reactive<Equipped>({...defaultEquipped});
const owned = ref<Set<string>>(new Set());

function loadState() {
  try {
    const raw = localStorage.getItem(DRESS_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed.equipped) {
      (Object.keys(defaultEquipped) as SlotKey[]).forEach(k => {
        if (parsed.equipped[k]) equipped[k] = parsed.equipped[k];
      });
    }
    if (Array.isArray(parsed.owned)) owned.value = new Set(parsed.owned as string[]);
  } catch (e) {
    console.warn('读取装扮状态失败', e);
  }
}
function saveState() {
  localStorage.setItem(DRESS_STORAGE_KEY, JSON.stringify({
    equipped: {...equipped},
    owned: [...owned.value],
  }));
}
loadState();

watch(equipped, saveState, {deep: true});

const findItem = (id: string): DressItem | undefined => DRESS_ITEMS.find((i: DressItem) => i.id === id);
const frameItem = computed(() => findItem(equipped.frame));
const bubbleItem = computed(() => findItem(equipped.bubble));
const badgeItem = computed(() => findItem(equipped.badge));
const themeItem = computed(() => findItem(equipped.theme));
const equippedCount = computed(() =>
    (Object.keys(equipped) as SlotKey[]).filter(k => {
      const item = findItem(equipped[k]);
      return item && item.points > 0;
    }).length
);

const themeStyle = computed(() => {
  const t = themeItem.value;
  if (!t || t.id === 'theme-default') return {};
  return {background: `linear-gradient(135deg, ${t.color} 0%, ${t.color2 || t.color} 100%)`};
});
const bubbleStyle = computed(() => {
  const b = bubbleItem.value;
  if (!b) return {};
  return {background: `linear-gradient(135deg, ${b.color} 0%, ${b.color2 || b.color} 100%)`};
});
function coverStyle(item: DressItem) {
  return {background: `linear-gradient(135deg, ${item.color} 0%, ${item.color2 || item.color} 100%)`};
}

const isEquipped = (item: DressItem) => equipped[item.category as SlotKey] === item.id;
const isOwned = (item: DressItem) => item.points === 0 || owned.value.has(item.id);
function itemAction(item: DressItem) {
  if (isEquipped(item)) return '已穿戴';
  if (isOwned(item)) return '穿戴';
  return '兑换';
}

const showConfirm = ref(false);
const activeItem = ref<DressItem | null>(null);
const confirmText = computed(() => {
  if (!activeItem.value) return '确定';
  if (isEquipped(activeItem.value)) return '取消穿戴';
  return isOwned(activeItem.value) ? '立即穿戴' : `${activeItem.value.points} 积分兑换`;
});

function onCategoryChange() {
  activeItem.value = null;
  showConfirm.value = false;
}

function onItemClick(item: DressItem) {
  if (isEquipped(item)) {
    // 已穿戴：直接脱下（回到默认）
    equipped[item.category as SlotKey] = defaultEquipped[item.category as SlotKey];
    showToast('已恢复默认');
    return;
  }
  activeItem.value = item;
  showConfirm.value = true;
}

function confirmEquip() {
  const item = activeItem.value;
  if (!item) return;
  const slot = item.category as SlotKey;
  if (!isOwned(item)) {
    owned.value = new Set([...owned.value, item.id]);
    showToast(`已用 ${item.points} 积分兑换 ${item.name}`);
  } else {
    showToast(`已穿戴 ${item.name}`);
  }
  equipped[slot] = item.id;
  showConfirm.value = false;
}
</script>

<style lang="scss" scoped>
.dress-page {
  min-height: 100vh;
  background: #f5f6f8;

  &__body { padding-bottom: 1.5rem; }

  &__tip {
    margin: 0;
    padding: 0.6rem 1rem 1.2rem;
    color: #b0aec0;
    font-size: 0.58rem;
    text-align: center;
    line-height: 1.6;
  }
}

.dress-preview {
  margin: 0.6rem 0.6rem 0;
  padding: 0.8rem 0.9rem 0.9rem;
  border-radius: 0.8rem;
  background: linear-gradient(135deg, #4a90e2 0%, #7b5cff 100%);
  color: #fff;
  box-shadow: 0 0.2rem 0.6rem rgba(74, 144, 226, 0.2);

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

    &.is-default { color: #5a4a7a; border: 0.02rem solid rgba(255, 255, 255, 0.6); }
  }
}

.dress-list {
  margin-top: 0.6rem;
  background: #fff;

  &__desc {
    margin: 0;
    padding: 0.6rem 0.8rem 0.1rem;
    color: #969799;
    font-size: 0.6rem;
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
  background: #fafbfc;
  transition: transform 0.15s ease;

  &:active { transform: scale(0.98); }
  &.is-active { border-color: #7b5cff; background: #f8f5ff; }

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
    color: #646566;
    font-size: 0.5rem;
    &.is-vip { background: linear-gradient(135deg, #f7971e, #ffd200); color: #6b4200; }
  }
  &__wearing {
    position: absolute;
    right: 0.3rem;
    top: 0.3rem;
    padding: 0.02rem 0.3rem;
    border-radius: 0.4rem;
    background: #7b5cff;
    color: #fff;
    font-size: 0.5rem;
  }
  &__body { padding: 0.4rem 0.5rem 0.5rem; }
  &__name {
    margin: 0;
    font-size: 0.7rem;
    font-weight: 600;
    color: #323233;
  }
  &__footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 0.25rem;
  }
  &__price { color: #969799; font-size: 0.58rem; b { color: #ff7d41; font-size: 0.7rem; } }
  &__action { color: #7b5cff; font-size: 0.6rem; font-weight: 600; }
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
  &__desc { margin: 0.25rem 0 0; color: #969799; font-size: 0.62rem; }
  &__meta {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    margin-top: 0.5rem;
    color: #ff7d41;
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
  &__cancel { background: #f2f3f5; color: #646566; }
  &__ok { background: linear-gradient(135deg, #7b5cff, #e0479e); color: #fff; }
}
</style>
