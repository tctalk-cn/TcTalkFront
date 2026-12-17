<template>
  <div class="streamer-detail">
    <HeaderTop go-back="true" :head-title="headTitle"/>

    <!-- 主播资料头部：身份 + 关注 + 核心数据 -->
    <section class="streamer-hero">
      <div class="streamer-hero__top">
        <div class="streamer-hero__avatar">
          <van-image round width="4.2rem" height="4.2rem" fit="cover" :src="avatarUrl">
            <template #error>
              <div class="streamer-hero__fallback">{{ displayName.slice(0, 1) }}</div>
            </template>
          </van-image>
        </div>
        <div class="streamer-hero__info">
          <div class="streamer-hero__titlerow">
            <span class="streamer-hero__name">{{ displayName }}</span>
            <span v-if="isVerified" class="streamer-hero__verify">
              <van-icon name="shield-o" size="0.7rem"/>认证
            </span>
          </div>
          <div class="streamer-hero__sub">
            听友 {{ memberId }}
            <template v-if="profileCity"> · {{ profileCity }}</template>
          </div>
        </div>
        <!-- 关注按钮：查看自己主页时不展示；乐观更新，失败回滚 -->
        <button
            v-if="!isSelf"
            type="button"
            class="streamer-hero__follow"
            :class="{'is-followed': followed}"
            :disabled="followBusy"
            @click="toggleFollow"
        >
          <van-icon :name="followed ? 'success' : 'plus'"/>
          <span>{{ followed ? '已关注' : '关注' }}</span>
        </button>
      </div>

      <!-- 核心数据条（只读展示：粉丝/获赞/专辑/播放） -->
      <div class="streamer-hero__stats">
        <div class="streamer-hero__stat">
          <b>{{ formatViews(fansCount) }}</b><span>粉丝</span>
        </div>
        <div class="streamer-hero__stat">
          <b>{{ formatViews(praisedCount) }}</b><span>获赞</span>
        </div>
        <div class="streamer-hero__stat">
          <b>{{ albums.length }}</b><span>专辑</span>
        </div>
        <div class="streamer-hero__stat">
          <b>{{ formatViews(totalViews) }}</b><span>播放</span>
        </div>
      </div>
    </section>

    <!-- 代表作品：按播放量最高的一张专辑 -->
    <section v-if="featuredAlbum" class="streamer-block">
      <div class="streamer-block__title">代表作品</div>
      <div class="feature-card" @click="openAlbum(featuredAlbum)">
        <van-image width="4.6rem" height="4.6rem" radius="0.4rem" fit="cover" :src="featuredAlbum.coverUrl">
          <template #error>
            <div class="feature-card__cover-fallback"><van-icon name="video-o"/></div>
          </template>
        </van-image>
        <div class="feature-card__body">
          <div class="feature-card__name">{{ featuredAlbum.name }}</div>
          <div class="feature-card__desc">{{ featuredAlbum.sellPoint || featuredAlbum.description || '热门有声作品' }}</div>
          <div class="feature-card__meta">
            <span v-if="feeTypeText(featuredAlbum)" class="fee-badge">{{ feeTypeText(featuredAlbum) }}</span>
            <span>{{ formatViews(featuredAlbum.viewsCount) }} 播放</span>
            <span>{{ formatViews(featuredAlbum.subscriptionCount) }} 订阅</span>
          </div>
        </div>
        <van-icon name="play-circle-o" class="feature-card__play"/>
      </div>
    </section>

    <!-- 擅长领域：专辑分类/频道去重（纯展示，避免跳向不存在的路由） -->
    <section v-if="categoryTags.length" class="streamer-block">
      <div class="streamer-block__title">擅长领域</div>
      <div class="tag-wrap">
        <span v-for="t in categoryTags" :key="t" class="tag-chip">{{ t }}</span>
      </div>
    </section>

    <!-- 主播简介 -->
    <section class="streamer-block">
      <div class="streamer-block__title">主播简介</div>
      <p class="streamer-block__text">
        {{ signature || '这位主播还没有填写简介，先把好声音听完再说。' }}
      </p>
      <div v-if="joinDateText" class="streamer-block__join">入驻于 {{ joinDateText }}</div>
    </section>

    <!-- TA的专辑：支持最热/最新排序，超出折叠 -->
    <section class="streamer-block">
      <div class="streamer-block__head">
        <div class="streamer-block__title">TA的专辑</div>
        <div v-if="albums.length > 1" class="sort-seg">
          <span :class="{'is-on': albumSort === 'hot'}" @click="albumSort = 'hot'">最热</span>
          <span :class="{'is-on': albumSort === 'new'}" @click="albumSort = 'new'">最新</span>
        </div>
      </div>
      <div v-if="loadingAlbums" class="streamer-block__loading">加载中…</div>
      <van-empty v-else-if="!albums.length" description="还没有发布专辑" image-size="60"/>
      <div v-else class="album-grid">
        <div
            v-for="album in visibleGridAlbums"
            :key="album.id"
            class="album-grid__item"
            @click="openAlbum(album)"
        >
          <van-image width="100%" height="4.6rem" radius="0.4rem" fit="cover" :src="album.coverUrl">
            <template #error>
              <div class="album-grid__cover-fallback"><van-icon name="video-o"/></div>
            </template>
          </van-image>
          <div class="album-grid__name">{{ album.name }}</div>
          <div class="album-grid__meta">{{ formatViews(album.viewsCount) }} 播放</div>
        </div>
      </div>
      <div v-if="gridAlbums.length > ALBUM_PREVIEW" class="expand-btn" @click="showAllAlbums = !showAllAlbums">
        {{ showAllAlbums ? '收起' : `展开全部 ${gridAlbums.length} 部` }}
        <van-icon :name="showAllAlbums ? 'arrow-up' : 'arrow-down'"/>
      </div>
    </section>

    <!-- 主播的伙伴 -->
    <section class="streamer-block" v-if="partners.length">
      <div class="streamer-block__title">主播的伙伴</div>
      <div class="partner-scroll">
        <div
            v-for="item in partners"
            :key="item.memberId"
            class="partner-card"
            @click="switchStreamer(item.memberId)"
        >
          <van-image round width="2.8rem" height="2.8rem" fit="cover" :src="item.coverUrl">
            <template #error>
              <div class="partner-card__fallback">{{ item.nickname.slice(0, 1) }}</div>
            </template>
          </van-image>
          <span class="partner-card__name">{{ item.nickname }}</span>
          <span class="partner-card__meta">{{ item.albumCount }} 部专辑</span>
        </div>
      </div>
    </section>

    <div class="streamer-bottom-space"></div>
  </div>
</template>

<script setup lang="ts">
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {computed, ref, watch} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";
import {format} from "date-fns";
import {Album} from "@/models/album.ts";
import {storeToRefs} from "pinia";
import {
  useLoadStreamerAlbums,
  useLoadStreamerProfile,
  useLoadStreamerSourceAlbums,
} from "@/api/creation/streamer_api.ts";
import {
  useMemberStatisticsInfoById,
  useIsMemberFollowed,
  useAddMemberFollowed,
  useDeleteMemberFollowed,
} from "@/api/member/member_api.ts";
import type {MemberStatisticsInfo} from "@/models/member_statistics_info.ts";
import {useProfileStore} from "@/stores/member_store.ts";
import {
  aggregateStreamers,
  fillStreamerAvatars,
  formatViews,
  pickStreamerPartners,
  StreamerSummary,
} from "@/utils/streamer.ts";

const route = useRoute();
const router = useRouter();
const profileStore = useProfileStore();
const {memberInfo} = storeToRefs(profileStore);

/** 专辑网格折叠预览条数，超过则出现「展开全部」 */
const ALBUM_PREVIEW = 6;

const memberId = computed(() => String(route.query.memberId || ""));

const profile = ref<any>(null);
const albums = ref<Album[]>([]);
const partners = ref<StreamerSummary[]>([]);
const allStreamers = ref<StreamerSummary[]>([]);
const loadingAlbums = ref(true);

/** 主播公开统计（粉丝/获赞等），拉取失败时为 null 并按 0 展示 */
const stats = ref<MemberStatisticsInfo | null>(null);
const followed = ref(false);
const followBusy = ref(false);

const displayName = computed(
    () => profile.value?.nickname || albums.value[0]?.creatorNickname || `听友${memberId.value}`,
);
const avatarUrl = computed(
    () => profile.value?.avatarUrl || profile.value?.icon || albums.value[0]?.coverUrl || "",
);
const signature = computed(
    () => profile.value?.signature || profile.value?.personalizedSignature || profile.value?.description || "",
);
const totalViews = computed(() =>
    albums.value.reduce((sum, item) => sum + Number(item.viewsCount ?? 0), 0),
);
const categoryName = computed(() => albums.value[0]?.categoryLevel1Name || "");
const headTitle = computed(() => (displayName.value ? displayName.value : "主播主页"));

// 认证徽标以会员中心字段为准，避免前端凭等级臆断
const isVerified = computed(() => !!profile.value?.authenticated);
const profileCity = computed(() => profile.value?.city || "");
const joinDateText = computed(() => {
  const t = profile.value?.createTime;
  if (!t) return "";
  const d = new Date(t);
  return isNaN(d.getTime()) ? "" : format(d, "yyyy-MM-dd");
});

/** 正在查看的是否为本人主页：本人不显示关注按钮 */
const isSelf = computed(
    () => !!memberInfo.value && String(memberInfo.value.id ?? "") === memberId.value,
);

const fansCount = computed(() => Number(stats.value?.fansCount ?? 0));
const praisedCount = computed(() => Number(stats.value?.praisedCount ?? 0));

/** 代表作：播放量最高的专辑；无专辑时为空 */
const featuredAlbum = computed<Album | null>(() => {
  if (!albums.value.length) return null;
  return [...albums.value].sort(
      (a, b) => Number(b.viewsCount ?? 0) - Number(a.viewsCount ?? 0),
  )[0];
});

/** 擅长领域：合并一级分类与频道名并去重，最多 6 个 */
const categoryTags = computed(() => {
  const names = new Set<string>();
  for (const a of albums.value) {
    if (a.categoryLevel1Name) names.add(a.categoryLevel1Name);
    if (a.channelName) names.add(a.channelName);
  }
  return Array.from(names).slice(0, 6);
});

const albumSort = ref<'hot' | 'new'>('hot');
const showAllAlbums = ref(false);

/** 专辑网格按排序后的列表，且剔除已在「代表作品」展示的那张，避免重复 */
const gridAlbums = computed(() => {
  const arr = [...albums.value];
  if (albumSort.value === 'hot') {
    arr.sort((a, b) => Number(b.viewsCount ?? 0) - Number(a.viewsCount ?? 0));
  } else {
    arr.sort(
        (a, b) => toTime(b.createTime) - toTime(a.createTime),
    );
  }
  const featId = featuredAlbum.value?.id;
  return featId ? arr.filter((a) => a.id !== featId) : arr;
});
const visibleGridAlbums = computed(() =>
    showAllAlbums.value ? gridAlbums.value : gridAlbums.value.slice(0, ALBUM_PREVIEW),
);

/** 把专辑创建时间安全地转成毫秒数，非法值按 0（排最后） */
function toTime(v?: string | number): number {
  if (v === null || v === undefined || v === "") return 0;
  const t = new Date(v).getTime();
  return isNaN(t) ? 0 : t;
}

/** 费用类型文案：与专辑详情口径一致（付费/VIP/免费） */
function feeTypeText(album: Album): string {
  if (album.feeType) return String(album.feeType);
  if (album.paid) return '付费';
  return '';
}

const openAlbum = (album: Album) => {
  router.push({
    path: "/album/albumDetail",
    query: {albumId: album.id, albumCreatorMemberId: album.creatorMemberId},
  });
};

const switchStreamer = (targetId: string) => {
  router.replace({query: {...route.query, memberId: targetId}});
};

/** 查询当前登录用户对目标主播的关注状态；本人或非登录时按未关注处理 */
const loadFollowState = async () => {
  if (isSelf.value || !memberInfo.value) {
    followed.value = false;
    return;
  }
  try {
    const {data} = await useIsMemberFollowed(memberId.value);
    followed.value = !!data;
  } catch (e) {
    console.warn("load follow state failed", e);
    followed.value = false;
  }
};

/** 关注/取关：乐观更新按钮与粉丝数，接口失败时回滚 */
const toggleFollow = async () => {
  if (followBusy.value || isSelf.value) return;
  followBusy.value = true;
  const prev = followed.value;
  followed.value = !prev;
  bumpFans(prev ? -1 : 1);
  try {
    if (prev) {
      await useDeleteMemberFollowed(memberId.value);
      showToast("已取消关注");
    } else {
      await useAddMemberFollowed(memberId.value);
      showToast("关注成功");
    }
  } catch (e) {
    console.warn("toggle follow failed", e);
    followed.value = prev;
    bumpFans(prev ? 1 : -1);
    showToast("操作失败，请稍后重试");
  } finally {
    followBusy.value = false;
  }
};

/** 粉丝数乐观加减（不低于 0），仅影响本地展示的统计对象 */
function bumpFans(delta: number) {
  if (!stats.value) return;
  const next = Math.max(0, Number(stats.value.fansCount ?? 0) + delta);
  stats.value = {...stats.value, fansCount: next};
}

/** 主播资料 + 专辑 + 统计 */
const loadStreamer = async () => {
  const id = memberId.value;
  if (!id) return;
  loadingAlbums.value = true;
  showAllAlbums.value = false;
  albumSort.value = "hot";

  // 资料失败不影响页面主体
  try {
    const {data} = await useLoadStreamerProfile(id);
    profile.value = data;
  } catch (e) {
    console.warn("load streamer profile failed", e);
    profile.value = null;
  }

  // 统计与关注态各自独立兜底，任一失败都不阻断专辑列表渲染
  loadStats(id);
  loadFollowState();

  let list: Album[] = [];
  try {
    const {data} = await useLoadStreamerAlbums(id, 12);
    list = data || [];
  } catch (e) {
    console.warn("load streamer albums failed, fallback to aggregate", e);
  }

  // 兜底：接口不可用时，从全站专辑里筛出该主播的作品
  if (!list.length) {
    try {
      const {data} = await useLoadStreamerSourceAlbums(200);
      list = (data || []).filter((item) => String(item.creatorMemberId) === id);
    } catch (e) {
      console.warn("fallback albums failed", e);
    }
  }

  albums.value = list;
  loadingAlbums.value = false;
  syncPartners();
};

/** 拉取主播公开统计（失败按 null，展示为 0） */
const loadStats = async (id: string) => {
  try {
    const {data} = await useMemberStatisticsInfoById(id);
    stats.value = data || null;
  } catch (e) {
    console.warn("load streamer stats failed", e);
    stats.value = null;
  }
};

/** 伙伴列表只需要拉一次全站主播，切换主播时本地重算 */
const loadPartners = async () => {
  try {
    const {data} = await useLoadStreamerSourceAlbums(200);
    const list = aggregateStreamers(data || [], 24);
    // 只给前 12 位主播补真实头像，其余保留专辑封面兜底，避免一次发太多会员请求
    const withAvatar = await fillStreamerAvatars(list.slice(0, 12), async (id) => {
      const {data: item} = await useLoadStreamerProfile(id);
      return item;
    });
    allStreamers.value = [...withAvatar, ...list.slice(12)];
    syncPartners();
  } catch (e) {
    console.warn("load partners failed", e);
    allStreamers.value = [];
  }
};

const syncPartners = () => {
  const current: StreamerSummary = {
    memberId: memberId.value,
    nickname: displayName.value,
    coverUrl: avatarUrl.value,
    albumCount: albums.value.length,
    viewsCount: totalViews.value,
    categoryLevel1Id: albums.value[0]?.categoryLevel1Id || "",
    categoryLevel1Name: categoryName.value,
    albums: albums.value,
  };
  partners.value = pickStreamerPartners(allStreamers.value, current, 8);
};

watch(
    memberId,
    async () => {
      albums.value = [];
      partners.value = [];
      stats.value = null;
      followed.value = false;
      await loadStreamer();
      if (!allStreamers.value.length) {
        await loadPartners();
      }
    },
    {immediate: true},
);
</script>

<style scoped lang="scss">
.streamer-detail {
  min-height: 100vh;
  background: #f5f6f8;
  padding-bottom: 1rem;

  .streamer-hero {
    padding: 1rem 1rem 1.05rem;
    background: $brand-hero;
    color: #fff;

    &__top {
      display: flex;
      align-items: center;
      gap: 0.8rem;
    }

    &__avatar {
      flex: 0 0 auto;
      border: 2px solid rgba(255, 255, 255, 0.85);
      border-radius: 50%;
      line-height: 0;
    }

    &__fallback {
      width: 4.2rem;
      height: 4.2rem;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.25);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.5rem;
      color: #fff;
    }

    &__info {
      flex: 1;
      min-width: 0;
    }

    &__titlerow {
      display: flex;
      align-items: center;
      gap: 0.35rem;
    }

    &__name {
      font-size: 1.1rem;
      font-weight: 700;
      max-width: 8rem;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    &__verify {
      display: inline-flex;
      align-items: center;
      gap: 0.1rem;
      flex: 0 0 auto;
      padding: 0.02rem 0.3rem;
      border-radius: 0.5rem;
      background: rgba(255, 255, 255, 0.22);
      font-size: 0.55rem;
    }

    &__sub {
      margin-top: 0.18rem;
      font-size: 0.62rem;
      opacity: 0.85;
    }

    &__follow {
      flex: 0 0 auto;
      display: inline-flex;
      align-items: center;
      gap: 0.15rem;
      padding: 0.36rem 0.9rem;
      border: none;
      border-radius: 999px;
      background: #fff;
      color: $brand-600;
      font-size: 0.74rem;
      font-weight: 700;
      transition: transform $transition-time-fast ease;

      &:active {
        transform: scale(0.94);
      }

      &:disabled {
        opacity: 0.7;
      }

      /* 已关注：半透明白描边，弱化为可取消态 */
      &.is-followed {
        background: rgba(255, 255, 255, 0.16);
        border: 1px solid rgba(255, 255, 255, 0.7);
        color: #fff;
        font-weight: 500;
      }
    }

    &__stats {
      display: flex;
      margin-top: 1rem;
      padding-top: 0.7rem;
      border-top: 1px solid rgba(255, 255, 255, 0.18);
    }

    &__stat {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.1rem;

      & + & {
        border-left: 1px solid rgba(255, 255, 255, 0.16);
      }

      b {
        font-size: 1rem;
        font-weight: 700;
      }

      span {
        font-size: 0.6rem;
        opacity: 0.82;
      }
    }
  }

  .streamer-block {
    margin: 0.6rem 0.5rem 0;
    padding: 0.7rem 0.7rem 0.8rem;
    background: #fff;
    border-radius: 0.8rem;

    &__head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 0.15rem;
    }

    &__title {
      font-size: 0.92rem;
      font-weight: 700;
      color: #222;
      margin-bottom: 0.45rem;
    }

    &__head &__title {
      margin-bottom: 0.3rem;
    }

    &__text {
      font-size: 0.74rem;
      line-height: 1.6;
      color: #666;
    }

    &__join {
      margin-top: 0.4rem;
      font-size: 0.6rem;
      color: #aaa;
    }

    &__loading {
      padding: 0.8rem 0;
      font-size: 0.72rem;
      color: #999;
      text-align: center;
    }
  }

  .feature-card {
    position: relative;
    display: flex;
    gap: 0.6rem;
    padding: 0.55rem;
    border-radius: 0.6rem;
    background: linear-gradient(135deg, rgba(var(--dress-brand-400-rgb, 255, 122, 69), 0.1), rgba(var(--dress-brand-500-rgb, 238, 91, 63), 0.04));
    cursor: pointer;

    &:active {
      opacity: 0.85;
    }

    &__body {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 0.22rem;
    }

    &__name {
      font-size: 0.85rem;
      font-weight: 700;
      color: #222;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    &__desc {
      font-size: 0.66rem;
      line-height: 1.45;
      color: #777;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    &__meta {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-top: auto;
      font-size: 0.6rem;
      color: #999;
    }

    &__play {
      position: absolute;
      right: 0.7rem;
      bottom: 0.7rem;
      font-size: 1.4rem;
      color: $brand-500;
    }

    &__cover-fallback {
      width: 4.6rem;
      height: 4.6rem;
      border-radius: 0.4rem;
      background: #f0f1f3;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #bbb;
      font-size: 1.2rem;
    }
  }

  .fee-badge {
    padding: 0.02rem 0.34rem;
    border-radius: 0.4rem;
    background: rgba(var(--dress-brand-500-rgb, 238, 91, 63), 0.12);
    color: $brand-600;
    font-weight: 600;
  }

  .tag-wrap {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }

  .tag-chip {
    padding: 0.16rem 0.55rem;
    border-radius: 999px;
    background: rgba(var(--dress-brand-500-rgb, 238, 91, 63), 0.08);
    color: $brand-600;
    font-size: 0.62rem;
  }

  .sort-seg {
    display: inline-flex;
    padding: 0.1rem;
    border-radius: 999px;
    background: #f2f3f5;

    span {
      padding: 0.12rem 0.6rem;
      border-radius: 999px;
      font-size: 0.64rem;
      color: #888;
      cursor: pointer;

      &.is-on {
        background: #fff;
        color: $brand-600;
        font-weight: 600;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
      }
    }
  }

  .album-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.55rem;
    margin-top: 0.35rem;

    &__item {
      cursor: pointer;
    }

    &__cover-fallback {
      width: 100%;
      height: 4.6rem;
      border-radius: 0.4rem;
      background: #f0f1f3;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #bbb;
      font-size: 1.2rem;
    }

    &__name {
      margin-top: 0.25rem;
      font-size: 0.7rem;
      font-weight: 600;
      color: #333;
      line-height: 1.3;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    &__meta {
      margin-top: 0.1rem;
      font-size: 0.6rem;
      color: #999;
    }
  }

  .expand-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.2rem;
    margin-top: 0.7rem;
    padding: 0.3rem 0;
    font-size: 0.68rem;
    color: $brand-500;
    cursor: pointer;
  }

  .partner-scroll {
    display: flex;
    gap: 0.7rem;
    overflow-x: auto;
    scrollbar-width: none;
    padding-bottom: 0.2rem;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  .partner-card {
    flex: 0 0 auto;
    width: 3.2rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    cursor: pointer;

    &__fallback {
      width: 2.8rem;
      height: 2.8rem;
      border-radius: 50%;
      background: linear-gradient(135deg, #ff7a45, #ee5b3f);
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1rem;
    }

    &__name {
      margin-top: 0.25rem;
      width: 3.2rem;
      font-size: 0.64rem;
      color: #333;
      text-align: center;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    &__meta {
      font-size: 0.55rem;
      color: #999;
    }
  }
}
</style>
