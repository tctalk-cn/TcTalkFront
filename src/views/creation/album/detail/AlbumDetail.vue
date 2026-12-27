<template>
  <div class="album-detail-container">
    <HeaderTop go-back="true" :head-title="headerTitle" go-back-fallback="/creative/center/myAlbum">
      <!-- 其他插槽内容... -->
      <template #actions>
        <van-icon class="action-button" name="more-o" @click="showAlbumShare=true"/>
      </template>
    </HeaderTop>
    <header class="album-detail-header">
      <div class="description_header">
        <div class="description_top">
          <section class="description_left">
            <img :src="albumInfo.coverUrl" alt="">
          </section>
          <section class="description_right">
            <!-- 标题与状态同一行：完结标签原来单独占一行、还是方形描边小标签，挤在标题下面很突兀 -->
            <div class="description_title-row">
              <h4 class="description_title ellipsis">{{ albumInfo.name }}</h4>
              <!-- 完结后作者最容易困惑的是"为什么发不上去新节目"，这里把状态和后果直接写在标题旁 -->
              <span
                  v-if="albumInfo.finished"
                  class="album-status-chip"
                  :class="{'is-auditing': finishAudit?.auditStatus === 0}"
              >
                <i class="album-status-chip__dot"></i>{{ finishLabel }}
              </span>
            </div>
            <p v-if="albumInfo.finished" class="album-finished-hint">{{ finishHint }}</p>
            <!-- 被驳回要说清原因，否则作者只会一遍遍重复点"申请完结" -->
            <p v-if="finishAudit && finishAudit.auditStatus === 2 && finishAudit.rejectReason" class="album-reject-hint">
              完结申请被驳回：{{ finishAudit.rejectReason }}
            </p>
            <p class="description_text">
              <img :src="creatorAvatarSrc" alt="" @error="onCreatorAvatarError"/>
              听友 {{ creatorMember.nickname || '匿名听友' }}<template v-if="creatorMember.uid">({{ creatorMember.uid }})</template>
            </p>
            <p class="description_promotion ellipsis">{{ albumInfo.sellPoint }}</p>
            <!-- 标签在详情页全量展示：作者要能核对"我选的标签是什么"，
                 卡片上只铺 3 个是为了高度，详情页没有这个限制 -->
            <div v-if="tagList.length" class="description_tags">
              <span v-for="tag in tagList" :key="tag" class="description_tag">{{ tag }}</span>
            </div>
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
                     color="#ffede8" text-color="#b93a24"
                     type="primary">
              {{ attrWithVal.attributeValueName }}
            </van-tag>
          </div>
        </footer>
        <!-- 常驻专辑客服入口：创作者查收益/上架/播放/广告数据不必再找客服中心；非作者不展示 -->
        <button v-if="isCreator" type="button" class="album-service-pill" @click="showCustomerChat = true">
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
import {storeToRefs} from "pinia";
import {useAlbumStore} from "@/stores/album_store.ts";
import {useProfileStore} from "@/stores/member_store.ts";
import {useVideoStore} from "@/stores/video_store.ts";
import {MemberListenHistory} from "@/models/member_listen_history.ts";
import defaultAvatarUrl from "@/assets/images/avatar_default.png";
import {useAlbumFinishStatus} from "@/api/creation/album_api.ts";
import CustomerChatPopup from "@/views/order/components/CustomerChatPopup.vue";

const headerTitle = ref("专辑详情");
// 是否展示专辑的分享面板
const showAlbumShare = ref(false);
// 专辑客服对话：创作中心进线，默认由专辑运营专席接待
const showCustomerChat = ref(false);
const {albumInfo, isSubscribed} = toRefs(useAlbumStore());
/** 专辑标签（tag_names，逗号分隔），详情页全量展示供作者核对 */
const tagList = computed(() => String(albumInfo.value?.tagNames || '')
    .split(',')
    .map(name => name.trim())
    .filter(name => name));
const {queryMemberById} = useProfileStore();
// 当前登录人：用于判断"我是不是这张专辑的作者"，决定要不要渲染作者操作入口
const {memberInfo} = storeToRefs(useProfileStore());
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

/**
 * 是否专辑作者本人。
 * 创作侧链接可能被分享出去，非作者打开时只能看不能改：编辑专辑/申请完结/版权申诉等入口一律不渲染，
 * 作品层的编辑/删除/置顶由子列表按同一个 isCreator 隐藏，后端每个写接口还会再按 creatorMemberId 校验一次。
 */
const isCreator = computed(() => {
  const selfId = memberInfo.value?.id;
  const owner = albumInfo.value?.creatorMemberId ?? albumCreatorMemberId;
  return !!selfId && !!owner && String(selfId) === String(owner);
});

/**
 * 完结审核态。
 *
 * album.finished 只说明“已停止接收新内容”，但作者要知道到底是在等审核还是平台已经认可；
 * 这个结论只存在后台台账里，所以进页面单独拉一次。
 */
const finishAudit = ref<{ auditStatus: number; rejectReason?: string } | null>(null);

/** 完结标签文案：审核中要说清楚“还没定”，否则作者会以为已经结案 */
const finishLabel = computed(() => {
  const status = finishAudit.value?.auditStatus;
  if (status === 0) {
    return '完结审核中';
  }
  return '已完结';
});

const finishHint = computed(() => {
  const status = finishAudit.value?.auditStatus;
  if (status === 0) {
    return '已提交完结申请，审核期间暂不可新增节目';
  }
  return '专辑已完结，不再接收新节目';
});

/** 拉完结审核态：失败不打断页面，只当作“未申请过”处理 */
const loadFinishStatus = async () => {
  try {
    const res = await useAlbumFinishStatus(albumId);
    finishAudit.value = res.data ?? null;
  } catch (e) {
    finishAudit.value = null;
  }
};
const shareOptionsBase = [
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

/**
 * 已完结的专辑不再出现「申请完结」入口：完结是不可逆的，重复给入口只会让作者反复点、反复弹失败。
 * 另外，作者专属的管理项（申请完结 / 编辑专辑 / 版权申诉 / 跳过头尾）只有作者本人能看到：
 * 创作侧链接被分享后，别人打开只能看分享/举报这类通用操作。
 */
const AUTHOR_ONLY_EVENTS = ['applyCompleted', 'albumEdit', 'copyright', 'skipIntro'];
const AUTHOR_ONLY_NAMES = ['申请完结', '编辑专辑', '版权申诉', '跳过头尾'];
const shareOptions = computed(() =>
    shareOptionsBase.map((group) =>
        group.filter((option: any) => {
            if (albumInfo.value.finished && option.event === 'applyCompleted') {
                return false;
            }
            if (isCreator.value) {
                return true;
            }
            return !AUTHOR_ONLY_EVENTS.includes(option.event) && !AUTHOR_ONLY_NAMES.includes(option.name);
        })
    )
);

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
  // 完结审核态只在有完结标记/被驳回时影响展示，不阻塞首屏
  loadFinishStatus();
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
  background-color: $page-bg;
  min-height: 100vh;

  .album-detail-header {
    position: relative;

    .description_header {
      position: relative;
      z-index: 10;
      background: $brand-gradient-soft;
      border-radius: 0 0 1rem 1rem;
      padding: 0.75rem 0.75rem 0.7rem;
      width: 100%;
      overflow: hidden;

      .description_top {
        display: flex;

        .description_left {
          margin-right: 0.3rem;

          img {
            @include wh(5.4rem, 5.4rem);
            display: block;
            border-radius: 0.5rem;
            box-shadow: 0 0.25rem 0.6rem rgba(31, 41, 55, 0.14);
          }
        }

        .description_right {
          flex: 1;
          min-width: 0;
          margin-left: 0.35rem;

          // 标题行：标题吃掉剩余宽度，状态胶囊跟在后面不换行
          .description_title-row {
            display: flex;
            align-items: center;
            gap: 0.18rem;
            width: 100%;
            margin-bottom: 0.28rem;
          }

          .description_title {
            @include sc(0.95rem, $ink-900);
            font-weight: 700;
            flex: 1 1 auto;
            min-width: 0;
            margin-bottom: 0;
            line-height: 1.32;
          }

          /* 完结状态胶囊：品牌色浅底 + 圆点，比方形描边的 van-tag 更像一个状态徽标；
             审核中用琥珀色区分，避免作者把"等审核"看成"已结案" */
          .album-status-chip {
            flex: 0 0 auto;
            display: inline-flex;
            align-items: center;
            gap: 0.12rem;
            height: 0.86rem;
            padding: 0 0.3rem;
            border-radius: 999px;
            border: 1px solid rgba(238, 91, 63, 0.22);
            background: rgba(238, 91, 63, 0.1);
            font-size: 0.5rem;
            font-weight: 600;
            line-height: 1;
            letter-spacing: 0.02rem;
            white-space: nowrap;
            color: $brand-600;

            &__dot {
              width: 0.12rem;
              height: 0.12rem;
              border-radius: 50%;
              background: currentColor;
              opacity: 0.85;
            }

            &.is-auditing {
              border-color: rgba(214, 141, 22, 0.26);
              background: rgba(245, 166, 35, 0.14);
              color: #b4761a;
            }
          }

          .album-finished-hint {
            @include sc(0.7rem, $ink-500);
            margin-bottom: 0.2rem;
          }

          /* 驳回原因用警示色：作者需要明确知道"卡在哪"，而不是重复申请 */
          .album-reject-hint {
            @include sc(0.7rem, #e5473c);
            margin-bottom: 0.2rem;
            line-height: 1.4;
          }

          .description_text {

            img {
              @include wh(1.4rem, 1.4rem);
              display: inline-block;
              border-radius: 50%;
              vertical-align: middle;
              margin-right: 0.2rem;
              background: $surface;
            }

            @include sc(.72rem, $ink-600);
            margin-bottom: 0.24rem;
          }

          .description_promotion {
            @include sc(.66rem, $ink-400);
            line-height: 1.4;
          }

          // 标签行：中性浅底胶囊，弱于标题和卖点文字，但要和下方属性标签(橙)区分开
          .description_tags {
            display: flex;
            flex-wrap: wrap;
            gap: 0.24rem;
            margin-top: 0.34rem;
          }

          .description_tag {
            padding: 0 0.44rem;
            height: 1.04rem;
            line-height: 1.04rem;
            border-radius: 0.28rem;
            background-color: rgba(17, 24, 39, 0.045);
            color: $ink-600;
            font-size: .62rem;
            white-space: nowrap;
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
        margin-top: 0.55rem;
        margin-bottom: 0;
        padding-top: 0.5rem;
        border-top: 1px solid rgba(238, 91, 63, 0.14);
        width: 100%;
        display: flex;
        justify-content: space-between;
        gap: 0.4rem;

        p {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          @include sc(0.92rem, $ink-900);
          font-weight: 700;

          span {
            margin-left: 0;
            margin-top: 0.12rem;
            font-size: 0.6rem;
            font-weight: 400;
            color: $ink-400;
          }
        }
      }

      .description_footer {
        @include fj;
        margin-top: 0.55rem;
        padding-right: 0;
      }

      // 专辑客服常驻入口：浅品牌胶囊，弱化于主按钮但不隐藏
      .album-service-pill {
        display: inline-flex;
        align-items: center;
        gap: 0.12rem;
        margin-top: 0.45rem;
        padding: 0.16rem 0.36rem;
        border: 1px solid $brand-100;
        border-radius: 999px;
        background: $surface;
        color: $brand-700;
        line-height: 1.2;
        cursor: pointer;

        &:active {
          background: $brand-50;
        }

        .van-icon {
          font-size: 0.5rem;
          color: $brand-500;
        }

        &__label {
          @include sc(0.6rem, $brand-700);
          font-weight: 600;
        }

        &__desc {
          @include sc(0.56rem, $ink-400);
        }
      }
    }
  }

  .album-detail-content {
    position: relative;
    margin: 0.4rem 0.6rem 0;
    padding: 0.7rem 0.75rem;
    background: $surface;
    border-radius: 0.7rem;
    box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);

    .album-detail-title {
      text-align: left;
      font-size: 0.9rem;
      font-weight: 700;
      color: $ink-900;
    }

    .album-detail-text {
      margin-top: 0.35rem;
      text-align: left;
      font-size: 0.72rem;
      line-height: 1.55;
      color: $ink-600;
      font-weight: 400;
    }
  }

  .album-creator-team {
    position: relative;
    margin: 0.4rem 0.6rem 0.5rem;
    padding: 0.6rem 0.7rem;
    background: $surface;
    border-radius: 0.7rem;
    box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);

    span {
      display: block;
      text-align: left;
      font-weight: 700;
      @include sc(0.74rem, $ink-900);
      margin-bottom: 0.4rem;
    }

    .creator-team-text {
      display: flex;
      align-items: center;
      @include sc(0.7rem, $ink-600);
      margin-bottom: 0;

      img {
        @include wh(1.9rem, 1.9rem);
        display: inline-block;
        border-radius: 50%;
        vertical-align: middle;
        margin-right: 0.4rem;
        flex: none;
        background: $surface-sunken;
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
    background: $brand-gradient;
    box-shadow: 0 2px 8px rgba(238, 91, 63, 0.28);
  }

  &--sub {
    flex: none;
    color: $brand-600;
    background: $brand-50;
    box-shadow: inset 0 0 0 1px $brand-200;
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
    background: $brand-100;

    .van-tab__text {
      font-weight: 600;
      color: $brand-600;
    }

    .tab-title .van-icon {
      color: $brand-600;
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