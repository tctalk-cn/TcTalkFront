<template>
  <div class="album-detail-container">
    <HeaderTop go-back="true" variant="dark" :head-title="headerTitle" >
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
              <img :src="creatorMember.avatarUrl" alt=""/>
              听友 {{ creatorMember.nickname }}({{ creatorMember.uid }})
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
      </div>
    </header>
    <div class="album-detail-content">
      <h2 class="album-detail-title">{{ albumInfo.name }}</h2>
      <h3 class="album-detail-text" :style="{fontFamily: descriptionFontFamily}">{{ albumInfo.description }}</h3>
    </div>
    <div class="album-creator-team">
      <span>创作团队</span>
      <p class="creator-team-text">
        <img :src="creatorMember.avatarUrl" alt=""/>
        听友 {{ creatorMember.nickname }}({{ creatorMember.uid }})
      </p>
    </div>
    <!--浮动面板-->
    <van-floating-panel v-model:height="height" :anchors="anchors">
      <div class="media-container">
        <div class="media-container__header">
          <button class="album-action album-action--primary">
            <van-icon name="play"/>
            <span>{{ latestListenHistory?.mediaTitle ? '继续播放' : '开始播放' }}</span>
          </button>
          <button v-if="!isSubscribed"
                  class="album-action album-action--ghost"
                  @click="addSubscription(albumInfo.creatorMemberId,albumInfo.id)">
            <van-icon name="plus"/>
            <span>免费订阅</span>
          </button>
          <button v-else
                  class="album-action album-action--ghost is-subscribed"
                  @click="cancelSubscription(albumInfo.creatorMemberId,albumInfo.id)">
            <van-icon name="success"/>
            <span>已订阅</span>
          </button>
        </div>
        <div class="media-container__tabs">
          <!-- 内容 -->
          <div class="media-container__tabbar">
            <van-tabs v-model:active="currentActivity" lazy-render @clickTab="onTabClick" animated
                      :scrollspy="false" class="media-container__tabbar-tabs">
              <van-tab v-for="(item) in mediaMenus" :key="item.name" :name="item.name">
                <template #title>
                  <van-icon v-if="item.icon" :name="item.icon"/>
                  <div v-if="!item.icon"> {{ item.label }}</div>
                </template>
              </van-tab>
            </van-tabs>
            <!-- 「更多」不是页面，点开后在当前页弹出操作面板 -->
            <button type="button" class="media-container__more" aria-label="更多操作" @click="showMoreActions = true">
              <van-icon name="ellipsis" size="18"/>
            </button>
          </div>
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

    <!-- 「更多」不是独立页面，点开后在当前页弹出操作面板 -->
    <van-popup v-model:show="showMoreActions" position="bottom" round class="album-more-sheet">
      <div class="album-more-sheet__head">
        <p class="album-more-sheet__title">{{ albumInfo.name || '专辑' }}</p>
        <p class="album-more-sheet__sub">更多操作</p>
      </div>
      <div class="album-more-sheet__grid">
        <button
            v-for="action in moreActions"
            :key="action.key"
            type="button"
            class="more-item"
            @click="onMoreAction(action.key)"
        >
          <span class="more-item__icon">
            <van-icon :name="action.icon" size="20"/>
          </span>
          <span class="more-item__text">{{ action.text }}</span>
        </button>
      </div>
      <div class="album-more-sheet__foot">
        <van-button block round @click="showMoreActions = false">取消</van-button>
      </div>
    </van-popup>
  </div>
</template>
<script setup lang="ts">
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {computed, onMounted, onUnmounted, ref, toRefs, watch} from "vue";
import {showConfirmDialog, showDialog, showToast} from "vant";
import {UmsMember} from "@/models/member.ts";
import {useRoute, useRouter} from "vue-router";
import {useAlbumStore} from "@/stores/album_store.ts";
import {useProfileStore} from "@/stores/member_store.ts";
import {MemberListenHistory} from "@/models/member_listen_history.ts";
import {getDescriptionFontFamily} from "@/constants/description_fonts.ts";

// 读者端简介字体：按作者选择的字体 key 还原
const descriptionFontFamily = computed(() => getDescriptionFontFamily(albumInfo.value?.descriptionFont));

const headerTitle = ref("专辑详情");
// 是否展示专辑的分享面板
const showAlbumShare = ref(false);
// 是否展示「更多」操作面板
const showMoreActions = ref(false);
const {albumInfo, isSubscribed} = toRefs(useAlbumStore());
const {queryMemberById} = useProfileStore();
const {memberInfo} = toRefs(useProfileStore());
const {
  queryAlbum,
  isSubscribedByMember,
  addSubscription,
  cancelSubscription,
  lastListenHistory,
  applyCompleted
} = useAlbumStore();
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
    {name: '搜索声音', icon: 'search'},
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
    name: 'albumShowList',
  },
  {
    id: 5,
    label: '逐字稿',
    name: 'albumTranscriptList',
  },
  {
    id: 2,
    label: '视频',
    name: 'albumVideoList',
  },
  {
    id: 3,
    label: '评价',
    name: 'albumCommentList',
  },
  {
    id: 4,
    label: '找相似',
    name: 'albumSimilarRecommendListForRecall',
  }
];

const currentActivity = ref<string>(route.meta.menu as string ?? "albumVideoList");
watch(
    () => route.meta.menu,
    (menu) => {
      currentActivity.value = menu as string;
    }
);
// tab点击切换页面
const onTabClick = (tab) => {
  currentActivity.value = tab.name;
  if (route.name === tab.name) {
    return;
  }
  // 详情页内部 Tab 切换不产生新的历史记录，返回时直接回到进入详情页前的页面
  router.replace({
    name: tab.name,
    query:
        {
          albumId: albumId,
          albumCreatorMemberId: albumCreatorMemberId,
        },
  }).catch(() => {
    // 路由未注册时不要让 tab 停在空白页
    currentActivity.value = (route.meta.menu as string) ?? 'albumShowList';
    showToast('该功能暂未开放');
  });
}
const latestListenHistory = ref<MemberListenHistory>(null);
// 初始化加载
onMounted(async () => {
  window.addEventListener('resize', updateAnchors);
  // 根据当前路由的 meta 信息设置 currentActivity
  if (route.meta.menu) {
    currentActivity.value = route.meta.menu as string;
  }
  await queryAlbum(albumCreatorMemberId, albumId);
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

// ---- 「更多」面板：只放当前确实能落地的操作 ----
// 是否是本专辑作者，决定「申请完结」是否出现
const isCreator = computed(() =>
    !!memberInfo.value?.id && String(memberInfo.value.id) === String(albumInfo.value?.creatorMemberId ?? '')
);

const moreActions = computed(() => {
  const actions = [
    {key: 'share', text: '分享专辑', icon: 'share-o'},
    {key: 'copy', text: '复制链接', icon: 'link-o'},
    {
      key: 'subscribe',
      text: isSubscribed.value ? '取消订阅' : '订阅专辑',
      icon: isSubscribed.value ? 'star' : 'star-o',
    },
  ];
  if (isCreator.value) {
    actions.push({key: 'complete', text: '申请完结', icon: 'passed'});
  }
  actions.push({key: 'service', text: '联系客服', icon: 'service-o'});
  return actions;
});

const buildAlbumLink = () => {
  const {origin, pathname} = window.location;
  return `${origin}${pathname}#/album/albumDetail/albumShowList?albumId=${albumId}&albumCreatorMemberId=${albumCreatorMemberId}`;
};

const copyAlbumLink = async () => {
  const url = buildAlbumLink();
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(url);
      showToast('链接已复制');
      return;
    }
  } catch (e) {
    // 走下面的兜底方案
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = url;
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    if (ok) {
      showToast('链接已复制');
      return;
    }
  } catch (e) {
    // 落到手动复制兜底
  }
  // 浏览器不给剪贴板权限时，把链接给出来让用户手动复制
  showDialog({
    title: '请手动复制链接',
    message: url,
    messageAlign: 'left',
  });
};

const onMoreAction = async (key: string) => {
  switch (key) {
    case 'share':
      showMoreActions.value = false;
      showAlbumShare.value = true;
      return;
    case 'copy':
      await copyAlbumLink();
      showMoreActions.value = false;
      return;
    case 'subscribe':
      showMoreActions.value = false;
      try {
        if (isSubscribed.value) {
          await cancelSubscription(albumInfo.value.creatorMemberId, albumInfo.value.id);
          isSubscribed.value = false;
          showToast('已取消订阅');
        } else {
          await addSubscription(albumInfo.value.creatorMemberId, albumInfo.value.id);
          isSubscribed.value = true;
          showToast('订阅成功');
        }
      } catch (e) {
        showToast('操作失败，请稍后重试');
      }
      return;
    case 'complete':
      try {
        await showConfirmDialog({
          title: '申请完结',
          message: '提交后专辑将进入完结审核，通过后不能再新增节目，确定提交吗？',
        });
      } catch (e) {
        return;
      }
      try {
        await applyCompleted(albumId);
        showToast('申请已提交');
      } catch (e) {
        showToast('提交失败，请稍后重试');
      }
      showMoreActions.value = false;
      return;
    case 'service':
      showMoreActions.value = false;
      router.push('/service');
      return;
  }
};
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
        margin-top: 1.5rem;
        margin-bottom: 1rem;
        width: 100%;
        display: flex;
        justify-content: space-evenly;

        p {
          @include sc(1rem, #dfe2e8);

          span {
            margin-left: 0.2rem;
            font-weight: bold; // 设置字体加粗
          }
        }
      }

      .description_footer {
        @include fj;
        margin-top: 0.8rem;
        padding-right: 1rem;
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
    top: 0;
    left: 1rem;
    margin-right: 2rem;
    bottom: 0;
    padding: 0.25rem;
    background-color: rgba(237, 237, 237, 0.8); /* 0.8 为透明度，可根据需要调整 */
    border-radius: 0.5rem; /* 设置圆角 */

    span {
      text-align: left;
      font-weight: bold;
      @include sc(1rem, #fff);
      margin-bottom: 0.4rem;
    }

    .creator-team-text {
      @include sc(.8rem, #fff);
      margin-bottom: 0.3rem;

      img {
        @include wh(4rem, 4rem);
        display: inline-block;
        border-radius: 50%;
        vertical-align: middle;
        margin-right: 0.2rem;
      }

    }
  }

}

.media-container {

  &__header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    max-width: 26rem;
    margin: 0 auto;
    padding: 0.2rem 0.6rem 0.6rem;
  }

  &__tabs {
    margin-bottom: 0.5rem;
  }

  &__tabbar {
    position: relative;
    display: flex;
    align-items: center;
    padding-right: 0.2rem;
  }

  &__tabbar-tabs {
    flex: 1;
    min-width: 0;
  }

  &__more {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.8rem;
    height: 1.8rem;
    margin-left: 0.1rem;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: #f6f7f9;
    color: #666;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    transition: transform 0.12s ease, background-color 0.12s ease;

    &:active {
      transform: scale(0.92);
      background: #eceef2;
    }
  }

  &__content {
    padding: 0 0.5rem;
  }
}

.album-action {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  height: 2.15rem;
  padding: 0 0.5rem;
  border: none;
  border-radius: 1.08rem;
  font-size: 0.72rem;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  transition: transform 0.12s ease, box-shadow 0.12s ease;
  -webkit-tap-highlight-color: transparent;

  .van-icon {
    font-size: 0.85rem;
  }

  &:active {
    transform: scale(0.98);
  }

  &--primary {
    flex: 1.25;
    color: #fff;
    background: linear-gradient(135deg, #ff8a4c 0%, #ee5b3f 100%);
    box-shadow: 0 0.2rem 0.6rem rgba(238, 91, 63, 0.28);
  }

  &--ghost {
    color: #ee5b3f;
    background: #fff4ef;
    border: 1px solid #ffd9cc;

    &.is-subscribed {
      color: #8a9099;
      background: #f6f7f9;
      border-color: #eceef2;
    }
  }
}

// 「更多」操作面板
.album-more-sheet {
  padding: 1rem 0.8rem calc(0.8rem + env(safe-area-inset-bottom));
  background: #fff;

  &__head {
    text-align: center;
    margin-bottom: 0.9rem;
  }

  &__title {
    font-size: 0.9rem;
    font-weight: 700;
    color: #242424;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__sub {
    margin-top: 0.2rem;
    font-size: 0.62rem;
    color: #969799;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(3.6rem, 1fr));
    row-gap: 0.9rem;
  }

  &__foot {
    margin-top: 1rem;
  }

  .more-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.3rem;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;

    &__icon {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 2.4rem;
      height: 2.4rem;
      border-radius: 0.8rem;
      background: #f1f5fb;
      color: $blue;
      transition: transform 0.15s ease;
    }

    &:active &__icon {
      transform: scale(0.92);
    }

    &__text {
      font-size: 0.62rem;
      color: #555;
      white-space: nowrap;
    }
  }
}
</style>