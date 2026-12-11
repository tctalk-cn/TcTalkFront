<template>
  <div class="my-courses">
    <HeaderTop head-title="我的课程" goBack="true"></HeaderTop>

    <div class="tabs-wrap">
      <van-tabs v-model:active="active" sticky shrink @change="onTabChange">
        <!-- 已购 -->
        <van-tab title="已购" name="purchased">
          <van-pull-refresh v-model="p.refreshing" @refresh="reloadPurchased">
            <div class="summary">
              <span class="summary__dot summary__dot--buy"></span>
              已购买 {{ p.list.length }} 门课程
            </div>

            <van-list
                v-model:loading="p.loading"
                :finished="p.finished"
                finished-text="没有更多了"
                @load="loadPurchased"
            >
              <div v-if="p.list.length" class="grid">
                <div
                    v-for="item in p.list"
                    :key="item.key"
                    class="card"
                    @click="goDetail(item)"
                >
                  <div class="card__cover">
                    <van-image :src="item.cover" fit="cover" width="100%" height="100%">
                      <template #error>
                        <div class="card__fallback"><van-icon name="video-o"/></div>
                      </template>
                    </van-image>
                    <button class="card__play" @click.stop="play(item)">
                      <van-icon name="play"/>
                    </button>
                    <span v-if="item.badge" class="card__badge">{{ item.badge }}</span>
                  </div>
                  <div class="card__name">{{ item.name || '未命名课程' }}</div>
                  <div class="card__meta">{{ item.meta }}</div>
                </div>
              </div>

              <van-empty
                  v-else-if="p.finished && !p.loading"
                  image="search"
                  description="还没有购买任何课程"
              >
                <van-button round type="primary" size="small" @click="goDiscover">去逛逛</van-button>
              </van-empty>
            </van-list>
          </van-pull-refresh>
        </van-tab>

        <!-- 订阅中 -->
        <van-tab title="订阅中" name="subscribe">
          <van-pull-refresh v-model="s.refreshing" @refresh="reloadSubscribe">
            <div class="summary">
              <span class="summary__dot summary__dot--sub"></span>
              已订阅 {{ s.list.length }} 个专辑
            </div>

            <van-list
                v-model:loading="s.loading"
                :finished="s.finished"
                finished-text="没有更多了"
                @load="loadSubscribe"
            >
              <div v-if="s.list.length" class="grid">
                <div
                    v-for="item in s.list"
                    :key="item.key"
                    class="card"
                    @click="goDetail(item)"
                >
                  <div class="card__cover">
                    <van-image :src="item.cover" fit="cover" width="100%" height="100%">
                      <template #error>
                        <div class="card__fallback"><van-icon name="music-o"/></div>
                      </template>
                    </van-image>
                    <button class="card__play" @click.stop="play(item)">
                      <van-icon name="play"/>
                    </button>
                    <span v-if="item.badge" class="card__badge">{{ item.badge }}</span>
                  </div>
                  <div class="card__name">{{ item.name || '未命名专辑' }}</div>
                  <div class="card__meta">{{ item.meta }}</div>
                </div>
              </div>

              <van-empty
                  v-else-if="s.finished && !s.loading"
                  image="search"
                  description="还没有订阅任何专辑"
              >
                <van-button round type="primary" size="small" @click="goDiscover">去发现好专辑</van-button>
              </van-empty>
            </van-list>
          </van-pull-refresh>
        </van-tab>
      </van-tabs>
    </div>
  </div>
</template>

<script setup lang="ts">
import {reactive, ref} from "vue";
import {useRouter} from "vue-router";
import {showToast} from "vant";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {useAudioPlayerStore} from "@/stores/audio_player_store.ts";
import {useLoadMyCourses} from "@/api/creation/charge_api.ts";
import {useListMemberAlbumSubscriptions} from "@/api/creation/album_subscription_api.ts";
import {Pages} from "@/router/pages.ts";

const router = useRouter();
const player = useAudioPlayerStore();

const active = ref('purchased');
const PAGE_SIZE = 12;

interface CourseCard {
  key: string;
  name: string;
  cover: string;
  meta: string;
  badge: string;
  albumId: string;
  creatorId: string;
}

const formatDate = (v?: string | null) => {
  if (!v) return '';
  return String(v).replace('T', ' ').slice(0, 10);
};

const sourceBadge = (source?: string) => {
  switch ((source || '').toUpperCase()) {
    case 'VIP': return '会员';
    case 'PARTNER': return '合作方';
    case 'PURCHASE':
    default: return '';
  }
};

// 已购列表：游标分页（beginId = 上一条 entitlementId）
const p = reactive({
  list: [] as CourseCard[],
  loading: false,
  finished: false,
  refreshing: false,
  beginId: 0 as number | string,
});

const mapCourse = (it: any): CourseCard => ({
  key: 'p-' + it.entitlementId,
  name: it.albumName,
  cover: it.coverUrl,
  meta: formatDate(it.buyTime) ? '购买于 ' + formatDate(it.buyTime) : '已购买',
  badge: sourceBadge(it.source),
  albumId: String(it.albumId),
  creatorId: it.creatorMemberId ? String(it.creatorMemberId) : '',
});

const fetchPurchased = async (reset = false) => {
  if (reset) {
    p.beginId = 0;
    p.list = [];
    p.finished = false;
  }
  try {
    const {data} = await useLoadMyCourses(PAGE_SIZE, p.beginId);
    const rows: any[] = Array.isArray(data) ? data : (data as any)?.list ?? [];
    if (reset) {
      p.list = rows.map(mapCourse);
    } else {
      p.list = p.list.concat(rows.map(mapCourse));
    }
    if (rows.length < PAGE_SIZE) {
      p.finished = true;
    } else {
      const last = rows[rows.length - 1];
      p.beginId = last?.entitlementId ?? p.beginId;
    }
  } catch (e) {
    p.finished = true;
    if (reset) showToast('课程加载失败');
  } finally {
    p.loading = false;
    p.refreshing = false;
  }
};

const loadPurchased = () => fetchPurchased(false);
const reloadPurchased = async () => {
  p.refreshing = true;
  p.loading = true;
  await fetchPurchased(true);
};

// 订阅列表：页码分页
const s = reactive({
  list: [] as CourseCard[],
  loading: false,
  finished: false,
  refreshing: false,
  pageNum: 0,
});

const mapSubscription = (it: any): CourseCard => ({
  key: 's-' + it.id,
  name: it.subscribedAlbumName,
  cover: it.subscribedAlbumCoverUrl,
  meta: formatDate(it.subscriptionDate || it.createTime) ? '订阅于 ' + formatDate(it.subscriptionDate || it.createTime) : '已订阅',
  badge: '',
  albumId: String(it.subscribedAlbumId),
  creatorId: it.subscribedCreatorMemberId ? String(it.subscribedCreatorMemberId) : '',
});

const fetchSubscribe = async (reset = false) => {
  if (reset) {
    s.pageNum = 0;
    s.list = [];
    s.finished = false;
  }
  try {
    const next = s.pageNum + 1;
    const {data} = await useListMemberAlbumSubscriptions(next, PAGE_SIZE);
    const rows: any[] = Array.isArray(data) ? data : (data as any)?.list ?? [];
    s.list = s.list.concat(rows.map(mapSubscription));
    s.pageNum = next;
    if (rows.length < PAGE_SIZE) {
      s.finished = true;
    }
  } catch (e) {
    s.finished = true;
    if (reset) showToast('订阅加载失败');
  } finally {
    s.loading = false;
    s.refreshing = false;
  }
};

const loadSubscribe = () => fetchSubscribe(false);
const reloadSubscribe = async () => {
  s.refreshing = true;
  s.loading = true;
  await fetchSubscribe(true);
};

const onTabChange = (name: string) => {
  if (name === 'subscribe' && !s.list.length && !s.finished) {
    s.loading = true;
    fetchSubscribe(true);
  }
};

const goDetail = (item: CourseCard) => {
  router.push({
    path: '/album/albumDetail',
    query: {albumId: item.albumId, albumCreatorMemberId: item.creatorId},
  });
};

const play = (item: CourseCard) => {
  void player.playAlbum({
    albumId: item.albumId,
    creatorMemberId: item.creatorId || undefined,
    title: item.name || '未知课程',
    cover: item.cover || '',
  });
  showToast(`开始播放：${item.name || '未知课程'}`);
};

const goDiscover = () => router.push({name: Pages.discover});

// 首屏加载已购
p.loading = true;
fetchPurchased(true);
</script>

<style lang="scss" scoped>
.my-courses {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 202;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  background-color: #f2f3f5;
}

.tabs-wrap {
  :deep(.van-tabs__wrap) {
    background: #fff;
  }
}

.summary {
  display: flex;
  align-items: center;
  padding: 0.3rem 0.5rem;
  @include sc(0.55rem, #999);

  &__dot {
    width: 0.24rem;
    height: 0.24rem;
    border-radius: 50%;
    margin-right: 0.2rem;

    &--buy {
      background: #ff7a45;
    }

    &--sub {
      background: $blue;
    }
  }
}

.grid {
  display: flex;
  flex-wrap: wrap;
  padding: 0.1rem 0.3rem 1rem;
}

.card {
  width: calc(50% - 0.3rem);
  margin: 0.15rem;
  box-sizing: border-box;
  padding: 0.3rem;
  background: #fff;
  border-radius: 0.4rem;
  box-shadow: 0 0.08rem 0.24rem rgba(0, 0, 0, 0.04);

  &:active {
    opacity: 0.85;
  }

  &__cover {
    position: relative;
    width: 100%;
    padding-top: 100%; /* 1:1 */
    border-radius: 0.3rem;
    overflow: hidden;
    background: #f0f0f0;

    :deep(.van-image) {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
    }
  }

  &__fallback {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #ccc;
    font-size: 1.6rem;
    background: #f0f0f0;
  }

  &__play {
    position: absolute;
    right: 0.2rem;
    bottom: 0.2rem;
    @include wh(1.1rem, 1.1rem);
    border: none;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.45);
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.6rem;
    padding-left: 0.04rem;
  }

  &__badge {
    position: absolute;
    top: 0.2rem;
    left: 0.2rem;
    padding: 0.04rem 0.18rem;
    border-radius: 0.4rem;
    @include sc(0.42rem, #fff);
    background: linear-gradient(135deg, #ff9a4d 0%, #ff6a2c 100%);
  }

  &__name {
    margin-top: 0.24rem;
    @include sc(0.62rem, #222);
    font-weight: 600;
    line-height: 0.85rem;
    height: 0.85rem;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__meta {
    margin-top: 0.1rem;
    @include sc(0.5rem, #999);
    height: 0.7rem;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
}
</style>
