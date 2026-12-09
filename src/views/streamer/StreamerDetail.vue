<template>
  <div class="streamer-detail">
    <HeaderTop go-back="true" :head-title="headTitle"/>

    <!-- 主播资料头部 -->
    <section class="streamer-hero">
      <div class="streamer-hero__avatar">
        <van-image round width="4.2rem" height="4.2rem" fit="cover" :src="avatarUrl">
          <template #error>
            <div class="streamer-hero__fallback">{{ displayName.slice(0, 1) }}</div>
          </template>
        </van-image>
      </div>
      <div class="streamer-hero__info">
        <div class="streamer-hero__name">{{ displayName }}</div>
        <div class="streamer-hero__uid">听友 {{ memberId }}</div>
        <div class="streamer-hero__stats">
          <span><b>{{ albums.length }}</b> 专辑</span>
          <span><b>{{ formatViews(totalViews) }}</b> 播放</span>
          <span v-if="categoryName" class="streamer-hero__tag">{{ categoryName }}</span>
        </div>
      </div>
    </section>

    <!-- 主播简介 -->
    <section class="streamer-block">
      <div class="streamer-block__title">主播简介</div>
      <p class="streamer-block__text">
        {{ signature || '这位主播还没有填写简介，先把好声音听完再说。' }}
      </p>
    </section>

    <!-- 主播的专辑 -->
    <section class="streamer-block">
      <div class="streamer-block__title">主播的专辑</div>
      <div v-if="loadingAlbums" class="streamer-block__loading">加载中…</div>
      <van-empty v-else-if="!albums.length" description="还没有发布专辑" image-size="60"/>
      <div v-else class="album-grid">
        <div
            v-for="album in albums"
            :key="album.id"
            class="album-grid__item"
            @click="openAlbum(album)"
        >
          <van-image width="100%" height="4.6rem" radius="0.4rem" fit="cover" :src="album.coverUrl"/>
          <div class="album-grid__name">{{ album.name }}</div>
          <div class="album-grid__meta">{{ formatViews(album.viewsCount) }} 播放</div>
        </div>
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
import {Album} from "@/models/album.ts";
import {
  useLoadStreamerAlbums,
  useLoadStreamerProfile,
  useLoadStreamerSourceAlbums,
} from "@/api/creation/streamer_api.ts";
import {
  aggregateStreamers,
  fillStreamerAvatars,
  formatViews,
  pickStreamerPartners,
  StreamerSummary,
} from "@/utils/streamer.ts";

const route = useRoute();
const router = useRouter();

const memberId = computed(() => String(route.query.memberId || ""));

const profile = ref<any>(null);
const albums = ref<Album[]>([]);
const partners = ref<StreamerSummary[]>([]);
const allStreamers = ref<StreamerSummary[]>([]);
const loadingAlbums = ref(true);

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

const openAlbum = (album: Album) => {
  router.push({
    path: "/album/albumDetail",
    query: {albumId: album.id, albumCreatorMemberId: album.creatorMemberId},
  });
};

const switchStreamer = (targetId: string) => {
  router.replace({query: {...route.query, memberId: targetId}});
};

/** 主播资料 + 专辑 */
const loadStreamer = async () => {
  const id = memberId.value;
  if (!id) return;
  loadingAlbums.value = true;

  // 资料失败不影响页面主体
  try {
    const {data} = await useLoadStreamerProfile(id);
    profile.value = data;
  } catch (e) {
    console.warn("load streamer profile failed", e);
    profile.value = null;
  }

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
    display: flex;
    align-items: center;
    gap: 0.8rem;
    padding: 1rem 1rem 1.1rem;
    background: linear-gradient(135deg, #4aa3f5 0%, #1f6fd0 100%);
    color: #fff;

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

    &__name {
      font-size: 1.1rem;
      font-weight: 700;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    &__uid {
      margin-top: 0.1rem;
      font-size: 0.62rem;
      opacity: 0.85;
    }

    &__stats {
      display: flex;
      align-items: center;
      gap: 0.7rem;
      margin-top: 0.35rem;
      font-size: 0.68rem;

      b {
        font-size: 0.8rem;
        margin-right: 0.1rem;
      }
    }

    &__tag {
      padding: 0.02rem 0.3rem;
      border-radius: 0.5rem;
      background: rgba(255, 255, 255, 0.22);
      font-size: 0.6rem;
    }
  }

  .streamer-block {
    margin: 0.6rem 0.5rem 0;
    padding: 0.7rem 0.7rem 0.8rem;
    background: #fff;
    border-radius: 0.8rem;

    &__title {
      font-size: 0.92rem;
      font-weight: 700;
      color: #222;
      margin-bottom: 0.45rem;
    }

    &__text {
      font-size: 0.74rem;
      line-height: 1.6;
      color: #666;
    }

    &__loading {
      padding: 0.8rem 0;
      font-size: 0.72rem;
      color: #999;
      text-align: center;
    }
  }

  .album-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.55rem;

    &__item {
      cursor: pointer;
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
      background: linear-gradient(135deg, #4aa3f5, #1f6fd0);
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