<template>
  <section class="panel panel--list media-panel">
    <div class="panel__head">
      <h2>作品</h2>
      <span class="panel__sub" v-if="items.length">
        已加载 {{ items.length }}<template v-if="total"> / 共 {{ total }} 个</template>
      </span>
    </div>

    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <van-list
          v-model:loading="loading"
          :finished="finished"
          :finished-text="items.length ? '没有更多了' : ''"
          :immediate-check="false"
          @load="loadData('load')"
      >
        <div v-for="(item, index) in items" :key="item.id" class="media-row" @click="goDetail(item)">
          <div class="media-row__cover">
            <van-image :src="item.coverUrl" :alt="item.title" fit="cover"/>
            <span class="media-row__type">
              <van-icon :name="Number(item.mediaType) === 0 ? 'video-o' : 'music-o'"/>
            </span>
          </div>

          <div class="media-row__info">
            <h3 class="media-row__title">{{ item.title || '未命名作品' }}</h3>
            <p class="media-row__album" v-if="item.albumName">
              <van-icon name="label-o"/>{{ item.albumName }}
            </p>
            <div class="media-row__meta">
              <span v-if="durationText(item)">{{ durationText(item) }}</span>
              <span><van-icon name="play-circle-o"/>{{ formatCount(item.playCount) }}</span>
              <span class="media-row__author" v-if="item.creatorNickname">{{ item.creatorNickname }}</span>
            </div>
          </div>

          <button type="button" class="row-play" @click.stop="goDetail(item)">
            <van-icon name="play"/>
          </button>
        </div>
      </van-list>

      <div v-if="!loading && finished && !items.length" class="empty-panel">
        <van-icon name="search"/>
        <p>没有找到相关作品</p>
        <span>换个关键词试试</span>
      </div>
    </van-pull-refresh>
  </section>
</template>

<script setup lang="ts">
import {ref, watch} from "vue";
import {useRouter} from "vue-router";
import {useSearchPublishedMedia, type MediaSearchItem} from "@/api/creation/media_search_api.ts";

const props = defineProps<{
  /** 已确认执行搜索的关键词（空串不查） */
  doRealQuery: string,
  /** 可选频道限定：作品表暂无频道字段，保留入参便于后续接 ES 时对齐专辑口径 */
  channelId?: string,
}>();

/**
 * 命中总数上抛：搜索结果页用它显示"作品（3）"，并和专辑命中数一起决定默认落在哪个 tab。
 */
const emit = defineEmits<{ (e: 'total', value: number): void }>();

const router = useRouter();
const items = ref<MediaSearchItem[]>([]);
const total = ref(0);
const refreshing = ref(false);
const loading = ref(false);
const finished = ref(false);
const PAGE_SIZE = 10;
let pageNum = 0;

/**
 * 拉一页作品。
 *
 * @param type refresh 表示重置分页（关键词变化/下拉刷新），load 表示下一页（列表触底）
 */
const loadData = async (type: 'refresh' | 'load' = 'refresh') => {
  if (type === 'refresh') {
    pageNum = 1;
    finished.value = false;
  } else {
    pageNum += 1;
  }
  loading.value = true;
  try {
    const res = await useSearchPublishedMedia(props.doRealQuery, pageNum, PAGE_SIZE);
    const page = res?.data;
    const list: MediaSearchItem[] = page?.list || [];
    total.value = Number(page?.total || 0);
    if (type === 'refresh') {
      emit('total', total.value);
    }
    items.value = type === 'refresh' ? list : items.value.concat(list);
    // 用后端 total 判断终止更准：结果总数不是 PAGE_SIZE 整数倍时也不会多拉一次空页
    if (!list.length || items.value.length >= total.value) {
      finished.value = true;
    }
  } catch (e) {
    console.error('作品搜索失败', e);
    if (type !== 'refresh') pageNum -= 1;
    if (type === 'refresh') emit('total', 0);
    finished.value = true;
  } finally {
    loading.value = false;
    if (type === 'refresh') refreshing.value = false;
  }
};

const onRefresh = () => {
  refreshing.value = true;
  finished.value = false;
  loading.value = false;
  loadData('refresh');
};

/** 点击作品直接进声音详情页播放：作品是播放粒度，没必要先跳专辑再找这一集 */
const goDetail = (item: MediaSearchItem) => {
  const mediaId = item?.id;
  if (!mediaId) return;
  router.push({
    path: '/sound/audioDetail',
    query: {
      albumId: item.albumId ? String(item.albumId) : '',
      mediaId: String(mediaId),
      creatorMemberId: String(item.creatorMemberId || ''),
    },
  });
};

const formatCount = (value: any): string => {
  const count = Number(value) || 0;
  if (count >= 100000000) return `${(count / 100000000).toFixed(1).replace(/\.0$/, '')}亿`;
  if (count >= 10000) return `${(count / 10000).toFixed(1).replace(/\.0$/, '')}万`;
  return String(count);
};

/** 毫秒转 mm:ss（超过 1 小时补 hh:） */
const durationText = (item: MediaSearchItem): string => {
  const ms = Number(item?.durationInMs) || 0;
  if (ms <= 0) return '';
  const seconds = Math.round(ms / 1000);
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
};

// 关键词变化：清空后重查（组件挂在结果页，切 tab 时保持已有结果，不重复请求）
watch(
    () => props.doRealQuery,
    (keyword) => {
      if (!keyword) {
        items.value = [];
        total.value = 0;
        finished.value = true;
        emit('total', 0);
        return;
      }
      items.value = [];
      total.value = 0;
      loadData('refresh');
    },
    {immediate: true}
);
</script>

<style lang="scss" scoped>
.panel {
  padding: 0.75rem 0.8rem 0.4rem;
  border-radius: 1rem;
  background: #fff;
  box-shadow: 0 2px 10px rgba(23, 28, 38, 0.04);

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 0.6rem;

    h2 {
      margin: 0;
      font-size: 0.86rem;
      font-weight: 700;
      color: #1f2b3d;
    }
  }

  &__sub {
    font-size: 0.64rem;
    color: #9aa4b2;
  }
}

.media-row {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.6rem 0.05rem;
  border-bottom: 1px solid #f4f6f9;

  &:last-child {
    border-bottom: none;
  }

  &:active {
    background: #fafbfd;
  }

  &__cover {
    position: relative;
    flex: none;
    width: 3.6rem;
    height: 3.6rem;
    border-radius: 0.6rem;
    overflow: hidden;
    background: #eef1f6;

    :deep(.van-image) {
      width: 100%;
      height: 100%;
      display: block;
    }
  }

  /* 音/视频角标：列表里一眼区分单集类型 */
  &__type {
    position: absolute;
    right: 0.12rem;
    bottom: 0.12rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 0.9rem;
    height: 0.9rem;
    border-radius: 50%;
    background: rgba(31, 43, 61, 0.55);
    color: #fff;

    .van-icon {
      font-size: 0.55rem;
    }
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: 0.8rem;
    font-weight: 600;
    line-height: 1.35;
    color: #1f2b3d;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__album {
    display: flex;
    align-items: center;
    gap: 0.16rem;
    margin: 0.2rem 0 0;
    font-size: 0.64rem;
    color: #9aa4b2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;

    .van-icon {
      font-size: 0.62rem;
    }
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-top: 0.22rem;
    font-size: 0.62rem;
    color: #9aa4b2;

    span {
      display: inline-flex;
      align-items: center;
      gap: 0.14rem;
    }

    .van-icon {
      font-size: 0.7rem;
      color: #b6bfcc;
    }
  }

  &__author {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.row-play {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.8rem;
  height: 1.8rem;
  border: none;
  border-radius: 50%;
  background: linear-gradient(135deg, #ffb27a 0%, #ff7a1a 100%);
  color: #fff;
  box-shadow: 0 0.14rem 0.34rem rgba(255, 122, 26, 0.26);

  .van-icon {
    font-size: 0.74rem;
    margin-left: 0.06rem;
  }
}

.empty-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  padding: 1.8rem 0 1.4rem;
  color: #9aa4b2;

  .van-icon {
    font-size: 1.6rem;
    color: #dfe4ec;
  }

  p {
    margin: 0.2rem 0 0;
    font-size: 0.8rem;
    color: #5d6a7e;
  }

  span {
    font-size: 0.66rem;
  }
}
</style>
