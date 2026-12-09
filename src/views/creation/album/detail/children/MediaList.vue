<template>
  <div class="media-list-container">
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <div class="media-toolbar">
        <p class="media-toolbar__count">
          共 <strong>{{ totalCount }}</strong> 个作品
        </p>
        <div class="sort-switch">
          <button
              class="sort-switch__item"
              :class="{ 'is-active': !isAscending }"
              @click="setSortOrder(false)"
          >
            最新
          </button>
          <button
              class="sort-switch__item"
              :class="{ 'is-active': isAscending }"
              @click="setSortOrder(true)"
          >
            最早
          </button>
        </div>
      </div>

      <van-list
          v-model:loading="loading"
          :finished="finished"
          finished-text="没有更多了"
          @load="loadMediaData('load')"
      >
        <div class="media-card-list">
        <div
            v-for="item in sortedList"
            :key="item.id"
            class="media-card"
            @click="goDetail(item)"
        >
          <div class="media-card__body">
            <div class="media-card__cover">
              <van-image
                  :src="item.coverUrl"
                  :alt="item.title"
                  fit="cover"
                  width="100%"
                  height="100%"
              />
              <span class="media-card__type">
                {{ item.mediaType === 0 ? "视频" : "音频" }}
              </span>
              <span v-if="formatDuration(item.durationInMs)" class="media-card__duration">
                {{ formatDuration(item.durationInMs) }}
              </span>
            </div>

            <div class="media-card__main">
              <h3 class="media-card__title">{{ item.title || "未命名作品" }}</h3>
              <p class="media-card__desc">{{ item.description || "暂无作品简介" }}</p>
              <div class="media-card__stats">
                <span>
                  <van-icon name="play-circle-o"/>
                  {{ formatNumber(item.playCount) }}
                </span>
                <span>
                  <van-icon name="comment-o"/>
                  {{ formatNumber(item.commentCount) }}
                </span>
                <span>
                  <van-icon name="like-o"/>
                  {{ formatNumber(item.praisedCount) }}
                </span>
              </div>
            </div>
          </div>

          <div class="media-card__foot">
            <span class="media-card__time">{{ formatDate(item.createTime) }}</span>
            <div class="media-card__actions">
              <button class="action-btn" @click.stop><van-icon name="share-o"/>分享</button>
              <button class="action-btn" @click.stop><van-icon name="chart-trending-o"/>数据</button>
              <button class="action-btn" @click.stop><van-icon name="edit"/>编辑</button>
              <button class="action-btn action-btn--icon" @click.stop><van-icon name="ellipsis"/></button>
            </div>
          </div>
        </div>

        <div v-if="finished && sortedList.length === 0" class="media-empty">
          <van-icon name="video-o"/>
          <p>这个专辑还没有发布作品</p>
        </div>
        </div>
      </van-list>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import {ref} from "vue";
import {useAlbumStore} from "@/stores/album_store.ts";
import {useRoute, useRouter} from "vue-router";
import {useNumberFormat} from "@/utils/number.ts";
import type {MediaData} from "@/models/media.ts";

const {listMediaByAlbum} = useAlbumStore();
const refreshing = ref(false);
const loading = ref(false);
const finished = ref(false);
const route = useRoute();
const router = useRouter();

const searchParam = {
  albumId: route.query.albumId as string,
  beginMediaId: "0",
  pageSize: 6,
};

// 媒体数据列表
const mediaList = ref<MediaData[]>([]);
// 总数量
const totalCount = ref(0);
// 排序状态
const isAscending = ref(false);
// 加载专辑数据
const fetchPage = async (type: string) => {
  if (type === 'refresh') {
    // 刷新时重置列表与游标
    mediaList.value = [];
    searchParam.beginMediaId = "0";
    finished.value = false;
  }

  let medias;
  try {
    medias = await listMediaByAlbum(route.query.albumId as string, searchParam.beginMediaId, searchParam.pageSize, 0);
  } catch (error) {
    // 请求失败：保持 can-load 状态，等下次滚动或下拉重试
    return;
  }

  const pageList = (medias?.list || []) as MediaData[];
  if (pageList.length > 0) {
    if (type === 'refresh') {
      mediaList.value = pageList; // 刷新时替换数据
    } else {
      // 按 id 去重后再追加：游标分页偶发会带回上一页的尾部数据，
      // 直接 concat 会产生重复 key，也让总数虚高
      const seen = new Set(mediaList.value.map((item) => String(item.id)));
      const appended = pageList.filter((item) => {
        const key = String(item.id);
        if (seen.has(key)) {
          return false;
        }
        seen.add(key);
        return true;
      });
      mediaList.value = [...mediaList.value, ...appended];
    }

    // 游标推进：接口语义是 `id < beginMediaId` 倒序返回，
    // 所以下一页起点要取本页最小的 id（不能用最大 id，否则会重复拉回同一页）
    const minId = pageList.reduce((min, item) => {
      const id = Number(item.id) || 0;
      return min === null || id < min ? id : min;
    }, null as number | null);
    if (minId !== null) {
      searchParam.beginMediaId = String(minId);
    }

    // 仅在首次加载或数据变化时更新 `totalCount`
    if (type === 'refresh' || totalCount.value === 0) {
      totalCount.value = medias.total;
    }
  }
  // 判断是否没有更多数据了（用接口原始条数判断，避免去重后误判结束）
  finished.value = pageList.length < searchParam.pageSize;
  // 每次加载完成后更新排序
  updateSortedList();
}

// 单飞控制：同一时刻只允许一个请求，且必须复位 van-list 的 loading，
// 否则并发触发时 loading 会一直保持 true，转圈停不下来
let pending: Promise<void> | null = null;

const loadMediaData = async (type = 'refresh') => {
  if (pending) {
    await pending;
    loading.value = false;
    refreshing.value = false;
    return;
  }
  pending = fetchPage(type);
  try {
    await pending;
  } finally {
    pending = null;
    loading.value = false;
    refreshing.value = false;
  }
}

// 刷新
const onRefresh = () => {
  // 清空数据
  finished.value = false;
  // 重新加载
  loading.value = false;
  // 刷新
  refreshing.value = true;
  loadMediaData();
}

const sortedList = ref<MediaData[]>([]); // 用 ref 存储已排序的列表

// 更新排序后的列表
const updateSortedList = () => {
  sortedList.value = mediaList.value.slice().sort((a, b) => {
    // 置顶的项始终在前面
    // 先按 position 降序排序
    if (a.position !== b.position) {
      return b.position - a.position; // position 越大，越靠前
    }
    const aId = Number(a.id);
    const bId = Number(b.id);
    return isAscending.value ? aId - bId : bId - aId;
  });
};

// 切换排序（最新 / 最早）
const setSortOrder = (ascending: boolean) => {
  if (isAscending.value === ascending) {
    return;
  }
  isAscending.value = ascending;
  updateSortedList();
};

// 打开作品详情
const goDetail = (item: MediaData) => {
  router.push({
    path: item.mediaType === 0 ? '/sound/soundDetail' : '/sound/audioDetail',
    query: {
      albumId: route.query.albumId as string,
      mediaId: item.id,
      creatorMemberId: item.creatorMemberId,
    },
  });
};

// 数字口径统一（万 / 亿）
const formatNumber = (value?: number) => useNumberFormat(value || 0);

// 时长：毫秒 -> mm:ss / hh:mm:ss
const formatDuration = (ms?: number) => {
  if (!ms || ms <= 0) {
    return "";
  }
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
};

// 发布时间：2026-12-08 09:30:00 -> 12-08 09:30
const formatDate = (value?: string) => {
  if (!value) {
    return "";
  }
  const matched = value.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  if (!matched) {
    return value;
  }
  const [, year, month, day, hour, minute] = matched;
  const isThisYear = year === String(new Date().getFullYear());
  return isThisYear ? `${month}-${day} ${hour}:${minute}` : `${year}-${month}-${day}`;
};
</script>

<style lang="scss" scoped>
.media-list-container {
  padding: 0.7rem 0.6rem 0.2rem;
  box-sizing: border-box;
  background: #f7f9fc;
  min-height: 100%;

  .media-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 0.15rem 0.7rem;

    &__count {
      font-size: 0.75rem;
      color: $text-secondary;

      strong {
        font-size: 0.95rem;
        font-weight: 600;
        color: $text;
        margin: 0 0.15rem;
      }
    }
  }

  .sort-switch {
    display: flex;
    padding: 0.14rem;
    border-radius: 1.2rem;
    background-color: rgba(0, 0, 0, 0.04);

    &__item {
      min-width: 2.6rem;
      height: 1.5rem;
      padding: 0 0.5rem;
      border: none;
      border-radius: 1.2rem;
      background: transparent;
      font-size: 0.72rem;
      color: $text-secondary;
      transition: all 0.2s;

      &.is-active {
        background-color: #fff;
        color: $text;
        font-weight: 600;
        box-shadow: 0 0.06rem 0.24rem rgba(0, 0, 0, 0.1);
      }
    }
  }

  .media-card-list {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.65rem;
  }

  .media-card {
    margin-bottom: 0;
    padding: 0.6rem;
    border-radius: 0.6rem;
    background-color: #fff;
    border: 1px solid rgba(0, 0, 0, 0.055);
    box-shadow: 0 0.12rem 0.5rem rgba(17, 24, 39, 0.05);
    transition: box-shadow 0.2s, transform 0.2s;
    cursor: pointer;

    &:hover {
      box-shadow: 0 0.35rem 1rem rgba(17, 24, 39, 0.09);
    }

    &:active {
      transform: scale(0.995);
      box-shadow: 0 0.05rem 0.24rem rgba(17, 24, 39, 0.1);
    }

    &__body {
      display: flex;
      gap: 0.65rem;
      align-items: center;
    }

    &__cover {
      position: relative;
      flex: 0 0 24%;
      max-width: 10.5rem;
      min-width: 6.4rem;
      aspect-ratio: 16 / 9;
      border-radius: 0.4rem;
      overflow: hidden;
      background: linear-gradient(135deg, #eef1f5, #e3e8ef);
      box-shadow: 0 0.08rem 0.3rem rgba(17, 24, 39, 0.12);
    }

    &__type {
      position: absolute;
      top: 0.3rem;
      left: 0.3rem;
      padding: 0 0.28rem;
      height: 1.05rem;
      line-height: 1.05rem;
      border-radius: 0.22rem;
      background-color: rgba(0, 0, 0, 0.42);
      backdrop-filter: blur(2px);
      font-size: 0.62rem;
      font-weight: 500;
      color: #fff;
    }

    &__duration {
      position: absolute;
      right: 0.3rem;
      bottom: 0.3rem;
      padding: 0 0.26rem;
      height: 1.05rem;
      line-height: 1.05rem;
      border-radius: 0.22rem;
      background-color: rgba(0, 0, 0, 0.55);
      font-size: 0.62rem;
      color: #fff;
      font-variant-numeric: tabular-nums;
    }

    &__main {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
    }

    &__title {
      font-size: 0.85rem;
      font-weight: 600;
      line-height: 1.35;
      color: $text;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      overflow: hidden;
      word-break: break-all;
    }

    &__desc {
      font-size: 0.72rem;
      line-height: 1.4;
      color: $text-secondary;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    &__stats {
      display: flex;
      align-items: center;
      gap: 0.85rem;
      font-size: 0.68rem;
      color: $text-secondary;
      font-variant-numeric: tabular-nums;

      span {
        display: inline-flex;
        align-items: center;
        gap: 0.18rem;

        .van-icon {
          font-size: 0.82rem;
          opacity: 0.75;
        }
      }
    }

    &__foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 0.55rem;
      padding-top: 0.45rem;
      border-top: 1px solid rgba(0, 0, 0, 0.05);
    }

    &__time {
      font-size: 0.64rem;
      color: $text-secondary;
      font-variant-numeric: tabular-nums;
    }

    &__actions {
      display: flex;
      align-items: center;
      gap: 0.3rem;
    }
  }

  .action-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.16rem;
    height: 1.45rem;
    padding: 0 0.55rem;
    border: none;
    border-radius: 0.75rem;
    background-color: rgba(0, 0, 0, 0.035);
    font-size: 0.68rem;
    color: $text-secondary;
    transition: background-color 0.2s, color 0.2s;

    .van-icon {
      font-size: 0.8rem;
    }

    &:active {
      background-color: rgba(49, 144, 232, 0.12);
      color: #3190e8;
    }

    &--icon {
      padding: 0 0.4rem;
    }
  }

  .media-empty {
    padding: 2.6rem 0;
    text-align: center;
    color: $text-secondary;
    grid-column: 1 / -1;

    .van-icon {
      font-size: 1.8rem;
      opacity: 0.3;
    }

    p {
      margin-top: 0.5rem;
      font-size: 0.75rem;
    }
  }

  // 宽屏（桌面浏览器 / 平板横屏）：多列竖版卡片，避免横版卡片被拉成长条
  @media (min-width: 40em) {
    .media-card-list {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.8rem;
    }

    .media-card {
      display: flex;
      flex-direction: column;

      &__body {
        flex-direction: column;
        align-items: stretch;
        gap: 0.5rem;
      }

      &__cover {
        flex: none;
        width: 100%;
        max-width: none;
        min-width: 0;
      }

      &__main {
        gap: 0.28rem;
      }

      &__stats {
        margin-top: 0.1rem;
      }

      &__foot {
        margin-top: auto;
      }
    }
  }

  @media (min-width: 56em) {
    .media-card-list {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
}
</style>