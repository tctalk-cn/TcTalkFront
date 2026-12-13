<template>
  <div class="album-detail-container">
    <HeaderTop go-back="true" :head-title="headerTitle" go-back-url="/creative/center/myAlbum">
      <!-- 其他插槽内容... -->
      <template #actions>
        <van-icon class="action-button" name="more-o" @click="showAlbumShare=true"/>
      </template>
    </HeaderTop>
    <header class="album-detail-header">
      <div class="header_cover_img_con">
        <img :src="albumInfo.coverUrl" class="header_cover_img" alt=""/>
      </div>
      <div class="description_header">
        <div class="description_top">
          <section class="description_left">
            <img :src="albumInfo.coverUrl" alt="">
          </section>
          <section class="description_right">
            <h4 class="description_title ellipsis">{{ albumInfo.name }}</h4>
            <p class="description_text">
              <img :src="creatorAvatarSrc" alt="" @error="onCreatorAvatarError"/>
              听友 {{ creatorMember.nickname || '匿名听友' }}<template v-if="creatorMember.uid">({{ creatorMember.uid }})</template>
            </p>
            <p class="description_promotion ellipsis">{{ albumInfo.sellPoint }}</p>
          </section>
        </div>
        <div class="description_statistics">
          <p>{{ albumInfo.commentCount }}<span>评论数</span></p>
          <p>{{ albumInfo.shareCount }}<span>分享数</span></p>
          <p>{{ albumInfo.viewsCount }}<span>播放量</span></p>
          <p>{{ albumInfo.subscriptionCount }}<span>订阅量</span></p>
        </div>
        <footer class="description_footer">
          <div class="flex flex-wrap gap-1">
            <van-tag v-for="(attrWithVal, index) in albumInfo.attributeValues"
                     :key="index"
                     class="ml-1"
                     mark
                     color="#ffe1e1" text-color="#ad0000"
                     type="primary">
              {{ attrWithVal.attributeValueName }}
            </van-tag>
          </div>
        </footer>
        <!-- 常驻专辑客服入口：创作者查收益/上架/播放/广告数据不必再找客服中心 -->
        <button type="button" class="album-service-pill" @click="showCustomerChat = true">
          <van-icon name="service-o"/>
          <span class="album-service-pill__label">专辑客服</span>
          <span class="album-service-pill__desc">收益 · 上架 · 播放 · 广告</span>
        </button>
      </div>
    </header>
    <div class="album-detail-content">
      <h2 class="album-detail-title">{{ albumInfo.name }}</h2>
      <h3 class="album-detail-text">{{ albumInfo.description }}</h3>
    </div>
    <div class="album-creator-team">
      <span>创作团队</span>
      <p class="creator-team-text">
        <img :src="creatorAvatarSrc" alt="" @error="onCreatorAvatarError"/>
        听友 {{ creatorMember.nickname || '匿名听友' }}<template v-if="creatorMember.uid">({{ creatorMember.uid }})</template>
      </p>
    </div>
    <!--浮动面板-->
    <van-floating-panel v-model:height="height" :anchors="anchors">
      <div class="media-container">
        <div class="media-container__header">
          <button class="action-btn action-btn--play" type="button" @click="onPlayClick">
            <van-icon name="play" class="icon"/>
            <span class="text">{{ latestListenHistory?.mediaTitle ? '继续播放' : '开始播放' }}</span>
            <span v-if="latestListenHistory?.mediaTitle" class="sub ellipsis">{{ latestListenHistory.mediaTitle }}</span>
          </button>
          <button
              v-if="!isSubscribed"
              class="action-btn action-btn--sub"
              type="button"
              @click="addSubscription(albumInfo.creatorMemberId, albumInfo.id)"
          >
            <van-icon name="plus" class="icon"/>
            <span class="text">免费订阅</span>
          </button>
          <button
              v-else
              class="action-btn action-btn--subbed"
              type="button"
              @click="cancelSubscription(albumInfo.creatorMemberId, albumInfo.id)"
          >
            <van-icon name="success" class="icon"/>
            <span class="text">已订阅</span>
          </button>
        </div>
        <div class="media-container__tabs">
          <!-- 内容 -->
          <van-tabs
              v-model:active="currentActivity"
              class="media-tabs"
              lazy-render
              shrink
              @clickTab="onTabClick"
              animated
              :scrollspy="false"
          >
            <van-tab v-for="(item) in mediaMenus" :key="item.name" :name="item.name">
              <template #title>
                <span class="tab-title">
                  <van-icon v-if="item.icon" :name="item.icon"/>
                  <template v-else>{{ item.label }}</template>
                </span>
              </template>
            </van-tab>
          </van-tabs>
          <div class="media-container__content">
            <RouterView/>
          </div>
        </div>
      </div>
    </van-floating-panel>
    <van-share-sheet
        v-model:show="showAlbumShare"
        title="分享至"
        :options="shareOptions"
        @select="onAlbumShareSelect"
    />

    <!-- 创作中心进线：带专辑上下文，由专辑运营专席承接收益/上架/播放/广告类问题 -->
    <CustomerChatPopup
        v-model:show="showCustomerChat"
        order-type="ALBUM"
        entry-source="creator_center"
        :product-name="albumInfo.name || ''"
        :product-img-url="albumInfo.coverUrl || ''"
    />
  </div>
</template>
<script setup lang="ts">
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {onMounted, onUnmounted, ref, toRefs, watch, computed} from "vue";
import {showToast} from "vant";
import {UmsMember} from "@/models/member.ts";
import {useRoute, useRouter} from "vue-router";
import {useAlbumStore} from "@/stores/album_store.ts";
import {useProfileStore} from "@/stores/member_store.ts";
import {useVideoStore} from "@/stores/video_store.ts";
import {MemberListenHistory} from "@/models/member_listen_history.ts";
import defaultAvatarUrl from "@/assets/images/avatar_default.png";
import CustomerChatPopup from "@/views/order/components/CustomerChatPopup.vue";

const headerTitle = ref("专辑详情");
// 是否展示专辑的分享面板
const showAlbumShare = ref(false);
// 专辑客服对话：创作中心进线，默认由专辑运营专席接待
const showCustomerChat = ref(false);
const {albumInfo, isSubscribed} = toRefs(useAlbumStore());
const {queryMemberById} = useProfileStore();
const {
  queryAlbum,
  isSubscribedByMember,
  addSubscription,
  cancelSubscription,
  lastListenHistory,
  listMediaByAlbum,
  applyCompleted
} = useAlbumStore();
const {queryMediaById} = useVideoStore();
const route = useRoute();
const router = useRouter();
const anchors = [
  Math.round(0.2 * window.innerHeight),
  Math.round(0.3 * window.innerHeight),
  Math.round(0.4 * window.innerHeight),
  Math.round(0.5 * window.innerHeight),
  Math.round(0.6 * window.innerHeight),
  Math.round(0.7 * window.innerHeight),
  Math.round(0.8 * window.innerHeight),
];
const height = ref(anchors[4]);
const creatorMember = ref({} as UmsMember)
// 创作团队头像：未设置头像或图片加载失败时统一回退到默认头像
const creatorAvatarFailed = ref(false);
const creatorAvatarSrc = computed(() => {
  const url = creatorMember.value?.avatarUrl;
  if (creatorAvatarFailed.value || !url) {
    return defaultAvatarUrl;
  }
  return url;
});
const onCreatorAvatarError = () => {
  creatorAvatarFailed.value = true;
};
const albumId = route.query.albumId as string;
const albumCreatorMemberId = route.query.albumCreatorMemberId as string;
const shareOptions = [
  [
    {name: '微信', icon: 'wechat'},
    {name: '朋友圈', icon: 'wechat-moments'},
    {name: '微博', icon: 'weibo'},
    {name: 'QQ', icon: 'qq'},
    {name: '私信好友', icon: 'friends-o'},
    {name: '我的动态', icon: 'manager-o'},
  ],
  [
    {name: '复制链接', icon: 'link'},
    {name: '分享海报', icon: 'poster'},
    {name: '二维码', icon: 'qrcode'},
    {name: '小程序码', icon: 'weapp-qrcode'},
    {name: '添加到桌面', icon: 'tv-o'},
  ],
  [
    {name: '申请完结', icon: 'completed', event: 'applyCompleted'},
    {name: '搜索声音', icon: 'search'},
    {name: '编辑专辑', icon: 'edit'},
    {name: '版权申诉', icon: 'shield-o'},
    {name: '跳过头尾', icon: 'arrow-double-right'},
    {name: '举报', icon: 'warning-o'},
    {name: '加到听单', icon: 'add-o'},
  ],
];
const mediaMenus: MenuItem[] = [
  {
    id: 1,
    label: '节目',
    name: 'albumCreativeShowList',
  },
  {
    id: 2,
    label: '视频',
    name: 'albumCreativeVideoList',
  },
  {
    id: 3,
    label: '评价',
    name: 'albumCreativeCommentList',
  },
  {
    id: 4,
    label: '更多',
    name: 'more',
    icon: 'more-o',
  }
];

const currentActivity = ref<string>(route.meta.menu as string ?? "albumCreativeShowList");
watch(
    () => route.meta.menu,
    (menu) => {
      currentActivity.value = menu as string;
    }
);
// tab点击切换页面
const onTabClick = (tab) => {
  // “更多”等未注册的子页面不做跳转，避免 No match 报错
  if (!router.hasRoute(tab.name)) {
    showToast('该功能暂未开放');
    currentActivity.value = (route.meta.menu as string) ?? 'albumCreativeShowList';
    return;
  }
  currentActivity.value = tab.name;
  router.push({
    name: tab.name,
    query:
        {
          albumId: albumId,
          albumName: albumInfo.value.name,
          albumCreatorMemberId: albumCreatorMemberId,
          commentCount: albumInfo.value.commentCount,
          recommendPercent: albumInfo.value.recommendPercent,
          averagePercent: albumInfo.value.averagePercent,
          poorPercent: albumInfo.value.poorPercent,
        },
  });
}
const latestListenHistory = ref<MemberListenHistory>(null);
// 媒体归属的创作者：优先用专辑创建者
const ownerMemberId = () => String(albumInfo.value.creatorMemberId ?? albumCreatorMemberId ?? '');
// 统一跳转作品详情：mediaType=0 走视频详情，其余走音频详情
const openMediaDetail = (mediaId: string, mediaType: number, creatorMemberId?: string) => {
  router.push({
    path: Number(mediaType) === 0 ? '/sound/soundDetail' : '/sound/audioDetail',
    query: {
      albumId,
      mediaId,
      creatorMemberId: creatorMemberId ?? ownerMemberId(),
    },
  }).catch((e) => {
    console.warn('跳转作品详情失败：', e);
  });
};
// 播放按钮：有收听历史则续播，否则从专辑第一个节目开始
const onPlayClick = async () => {
  const history = latestListenHistory.value;
  if (history?.mediaId) {
    const media = await queryMediaById(ownerMemberId(), String(history.mediaId));
    openMediaDetail(String(history.mediaId), Number(media?.mediaType ?? 0), ownerMemberId());
    return;
  }
  try {
    const page = await listMediaByAlbum(albumId, '0', 1, null);
    const first = page?.list?.[0];
    if (!first) {
      showToast('该专辑还没有节目');
      return;
    }
    openMediaDetail(String(first.id), Number(first.mediaType ?? 0), String(first.creatorMemberId ?? ownerMemberId()));
  } catch (e) {
    console.warn('获取专辑节目失败：', e);
    showToast('获取节目失败，请稍后重试');
  }
};
// 初始化加载
onMounted(async () => {
  window.addEventListener('resize', updateAnchors);
  // 根据当前路由的 meta 信息设置 currentActivity
  if (route.meta.menu) {
    currentActivity.value = route.meta.menu as string;
  }
  await queryAlbum(albumCreatorMemberId, albumId);
  // 从专辑列表直接进入时 query 只有 albumId，这里补齐评价页/统计卡需要的字段
  const album = albumInfo.value;
  if (album && route.name) {
    try {
      await router.replace({
        name: route.name as string,
        query: {
          ...route.query,
          albumId,
          albumName: album.name,
          albumCreatorMemberId: album.creatorMemberId ?? albumCreatorMemberId,
          commentCount: String(album.commentCount ?? 0),
          recommendPercent: String(album.recommendPercent ?? 0),
          averagePercent: String(album.averagePercent ?? 0),
          poorPercent: String(album.poorPercent ?? 0),
        },
      });
    } catch (e) {
      // 仅用于补全展示参数，失败不影响主流程
      console.warn('补全专辑详情 query 失败：', e);
    }
  }
  isSubscribed.value = await isSubscribedByMember(albumCreatorMemberId, albumId);
  creatorMember.value = await queryMemberById(albumInfo.value.creatorMemberId);
  latestListenHistory.value = await lastListenHistory(albumId);
});

onUnmounted(() => {
  window.removeEventListener('resize', updateAnchors);
});

const updateAnchors = () => {
  const h = window.innerHeight;
  anchors.splice(0, anchors.length,
      Math.round(0.2 * h), Math.round(0.3 * h), Math.round(0.4 * h),
      Math.round(0.5 * h), Math.round(0.6 * h), Math.round(0.7 * h), Math.round(0.8 * h)
  );
};


const onAlbumShareSelect = (option) => {
  switch (option.event) {
    case 'applyCompleted':
      applyCompleted(albumId).then((res) => {
        showAlbumShare.value = false;
        showToast('申请已提交');
      });

  }
}
</script>

<style lang="scss" scoped>
.album-detail-container {
  padding-bottom: 3rem;
  background-color: #202020;
  height: 100vh;

  .album-detail-header {
    position: relative;

    .header_cover_img_con {
      height: 100%;
      overflow: hidden;
      position: absolute;
      width: 100%;

      .header_cover_img {
        width: 100%;
        position: absolute;
        top: 0;
        left: 0;
        z-index: 9;
        filter: blur(10px);
      }
    }

    .description_header {
      position: relative;
      z-index: 10;
      background-color: rgba(119, 103, 137, .43);
      padding: 0.4rem 0 0.4rem 0.4rem;
      width: 100%;
      overflow: hidden;

      .description_top {
        display: flex;

        .description_left {
          margin-right: 0.3rem;

          img {
            @include wh(5.9rem, 5.9rem);
            display: block;
            border-radius: 0.15rem;
            box-shadow: 0 0.3rem 0.8rem rgba(0, 0, 0, 0.1);
          }
        }

        .description_right {
          flex: 1;
          margin-left: 0.5rem;

          .description_title {
            @include sc(1rem, #fff);
            font-weight: bold;
            width: 100%;
            margin-bottom: 0.3rem;
          }

          .description_text {

            img {
              @include wh(1.5rem, 1.5rem);
              display: inline-block;
              border-radius: 50%;
              vertical-align: middle;
              margin-right: 0.2rem;
            }

            @include sc(.8rem, #fff);
            margin-bottom: 0.3rem;
          }

          .description_promotion {
            @include sc(.5rem, #fff);
            width: 11.5rem;
          }
        }

        .description_arrow {
          @include ct;
          right: 0.3rem;
          z-index: 11;
        }
      }

      .description_statistics {
        position: relative;
        margin-top: 1.2rem;
        margin-bottom: 0.8rem;
        width: 100%;
        display: flex;
        justify-content: space-between;
        gap: 0.4rem;

        p {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          @include sc(1rem, #fff);
          font-weight: 700;

          span {
            margin-left: 0;
            margin-top: 0.15rem;
            font-size: 0.6rem;
            font-weight: 400;
            color: rgba(255, 255, 255, 0.65);
          }
        }
      }

      .description_footer {
        @include fj;
        margin-top: 0.8rem;
        padding-right: 1rem;
      }

      // 专辑客服常驻入口：浅色胶囊，弱化于播放按钮但不隐藏
      .album-service-pill {
        display: inline-flex;
        align-items: center;
        gap: 0.12rem;
        margin-top: 0.4rem;
        padding: 0.14rem 0.34rem;
        border: 1px solid rgba(160, 200, 255, 0.35);
        border-radius: 999px;
        background: rgba(120, 175, 255, 0.14);
        color: #cfe2ff;
        line-height: 1.2;
        cursor: pointer;

        &:active {
          background: rgba(120, 175, 255, 0.26);
        }

        .van-icon {
          font-size: 0.5rem;
          color: #9fc7ff;
        }

        &__label {
          @include sc(0.46rem, #e6f0ff);
          font-weight: 600;
        }

        &__desc {
          @include sc(0.38rem, #93b3dd);
        }
      }
    }
  }

  .album-detail-content {
    position: relative;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 1.25rem;

    .album-detail-title {
      text-align: left;
      font-size: $font-size-lg;
      font-weight: bold;
      color: #fff;
    }

    .album-detail-text {
      margin-top: 0.5rem;
      text-align: left;
      font-size: $font-size-md;
      color: #f8f8f8;
    }
  }

  .album-creator-team {
    position: relative;
    margin: 0 1rem 0.5rem;
    padding: 0.6rem 0.8rem;
    background-color: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 0.6rem;

    span {
      display: block;
      text-align: left;
      font-weight: 600;
      @include sc(0.8rem, #fff);
      margin-bottom: 0.4rem;
    }

    .creator-team-text {
      display: flex;
      align-items: center;
      @include sc(0.75rem, rgba(255, 255, 255, 0.85));
      margin-bottom: 0;

      img {
        @include wh(2rem, 2rem);
        display: inline-block;
        border-radius: 50%;
        vertical-align: middle;
        margin-right: 0.4rem;
        flex: none;
      }
    }
  }

}

/* Vant 浮动面板把插槽包在 __content 里，需让它成为可约束的 flex 列，
   否则 .media-container 的 flex:1 不生效、列表无法滚动 */
:deep(.van-floating-panel__content) {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.media-container {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: #fff;

  &__header {
    flex: none;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.9rem 0.8rem 0.7rem;
  }

  &__tabs {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    margin-bottom: 0;

    :deep(.van-tabs) {
      flex: none;
    }
  }

  &__content {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    padding: 0 0.2rem 0.5rem;
  }
}

/* 播放 / 订阅按钮 */
.action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  height: 2.4rem;
  padding: 0 0.9rem;
  border: none;
  border-radius: 1.2rem;
  font-size: $font-size;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease;
  -webkit-tap-highlight-color: transparent;

  .icon {
    flex: none;
    font-size: 0.9rem;
  }

  .text {
    flex: none;
    white-space: nowrap;
  }

  .sub {
    flex: 1;
    min-width: 0;
    max-width: 6rem;
    font-size: $font-size-sm;
    font-weight: 400;
    opacity: 0.85;
    padding-left: 0.4rem;
    border-left: 1px solid rgba(255, 255, 255, 0.4);
  }

  &:active {
    transform: scale(0.97);
  }

  &--play {
    flex: 1;
    min-width: 0;
    color: #fff;
    background: linear-gradient(135deg, #4a8cf7 0%, #3182e8 100%);
    box-shadow: 0 2px 8px rgba(49, 144, 232, 0.35);
  }

  &--sub {
    flex: none;
    color: #3182e8;
    background: #eef5fe;
    box-shadow: inset 0 0 0 1px rgba(49, 130, 232, 0.25);
  }

  &--subbed {
    flex: none;
    color: #969799;
    background: #f5f6f8;
    box-shadow: inset 0 0 0 1px #ebedf0;
  }
}

/* tab 栏 */
.media-tabs {
  :deep(.van-tabs__wrap) {
    height: 2.4rem;
    padding: 0 0.8rem;
    margin-bottom: 0.5rem;

    &::after {
      display: none;
    }
  }

  :deep(.van-tab) {
    flex: none;
    padding: 0 0.9rem;
    border-radius: 1rem;
    transition: background 0.2s ease;
  }

  :deep(.van-tab__text) {
    font-size: $font-size;
    color: #646566;
  }

  :deep(.van-tab--active) {
    background: #eef5fe;

    .van-tab__text {
      font-weight: 600;
      color: #3182e8;
    }

    .tab-title .van-icon {
      color: #3182e8;
    }
  }

  :deep(.van-tabs__line) {
    display: none;
  }

  :deep(.van-tabs__nav) {
    gap: 0.4rem;
    padding-bottom: 0;
  }
}

.tab-title {
  display: inline-flex;
  align-items: center;
  gap: 0.15rem;

  .van-icon {
    font-size: 1rem;
    color: #969799;
  }
}

</style>