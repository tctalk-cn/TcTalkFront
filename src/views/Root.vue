<template>
  <div id="dashboard" :class="{ 'with-footer': showTabBar }">
    <div class="main">
      <!--1.缓存组件状态:使用 <keep-alive> 包裹的组件会在切换时被缓存，而不是被销毁。当切换回该组件时，它会恢复之前的状态，而不需要重新渲染
        2.性能优化： 对于频繁切换的页面或组件，使用 <keep-alive> 可以避免重复渲染，从而提高应用的性能，尤其是在大型应用中。
        3.控制哪些组件被缓存： <keep-alive> 提供了 include 和 exclude 属性，允许开发者指定哪些组件应该被缓存，哪些应该不缓存。
    -->
      <router-view v-slot="{ Component }" v-if="$route.meta.keepAlive">
        <keep-alive>
          <component :is="Component"/>
        </keep-alive>
      </router-view>
      <router-view v-slot="{ Component }" v-if="!$route.meta.keepAlive">
        <component :is="Component"/>
      </router-view>
    </div>
    <!-- 全局听书播放器已在 App.vue 挂载（详情页等非布局路由也需要常驻播放） -->
    <!-- 底部导航栏可根据路由 meta 动态控制显示 -->
    <div id="footer" class="footer" v-if="showTabBar">
      <van-tabbar v-model="currentIndex">
        <van-tabbar-item
            v-for="(item, index) in tabBars"
            :key="item.name"
            :id="item.name"
            :info="item?.info"
            :icon="item.icon"
            @click="handleTabClick(index, item.name)"
        >
          <!-- 中间「播放」：显示上次播放的封面，可直接播放/暂停 -->
          <template v-if="item.name === 'player'" #icon>
            <div class="tab-player" :class="{ 'is-playing': player.playing }">
              <img v-if="player.track?.cover" class="tab-player__cover" :src="player.track.cover"
                   :alt="player.track?.title" @error="coverFailed = true" v-show="!coverFailed"/>
              <span v-if="player.track?.cover && !coverFailed" class="tab-player__veil"/>
              <span class="tab-player__control">
                <span v-if="player.playing" class="badge-pause"><i/><i/></span>
                <span v-else class="badge-play"/>
              </span>
            </div>
          </template>
        </van-tabbar-item>
      </van-tabbar>
    </div>
    <!-- 全局消息气泡：登录后新消息/待确认团队邀请，首次进入弹出提醒 -->
    <MessageBubble/>
  </div>
</template>


<script setup lang="ts">
import {onMounted, ref, watch} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";
import {useAudioPlayerStore} from "@/stores/audio_player_store.ts";
import {useRecommendStore} from "@/stores/recommend_store.ts";
import {useListMediaByAlbum} from "@/api/creation/video_api.ts";
import {normalizeListenDuration} from "@/utils/listen_duration.ts";
import MessageBubble from "@/components/common/MessageBubble.vue";

const route = useRoute();
const router = useRouter();
const player = useAudioPlayerStore();
const recommendStore = useRecommendStore();
const currentIndex = ref(0);
const showTabBar = ref(true);
const coverFailed = ref(false);
const tabBars = ref([
  {name: "home", title: "首页", icon: "wap-home"},
  {name: "discover", title: "发现", icon: "eye-o"},
  {name: "player", title: "播放", icon: "play-circle"},
  {name: "subscriber", title: "订阅", icon: "service-o"},
  {name: "member", title: "我的", icon: "manager-o", info: 10}
]);

// 中间「播放」：没有播放记录时先按服务端收听历史恢复上次那一集和进度，再没有才引导去首页
const resumeFromHistory = async () => {
  try {
    const histories = await recommendStore.listListenHistory("0", 3);
    for (const h of histories || []) {
      if (!h?.albumId) continue;
      // beginMediaId 传空串后端 Long 转换会 400，首屏固定传 0；mediaType -1 表示音视频都要
      const {data} = await useListMediaByAlbum(String(h.albumId), "0", 20, -1);
      const list = data?.list || [];
      if (!list.length) continue;
      const tracks = list.map((m: any) => ({
        id: String(m.id),
        mediaId: String(m.id),
        albumId: String(h.albumId),
        creatorMemberId: m.creatorMemberId,
        title: m.title,
        cover: m.coverUrl,
        creator: m.creatorNickname || "",
        duration: (m.durationInMs || 0) / 1000,
      }));
      const target = tracks.find(t => t.id === String(h.mediaId)) || tracks[0];
      player.setPlaylist(tracks);
      await player.playTrack(target);
      // mediaListenTo 本身就是秒（和 total 可能是毫秒不同），再除 1000 会把续播点算到 0
      const {listened: posSec} = normalizeListenDuration(h.mediaTotalDuration, h.mediaListenTo);
      if (posSec > 0) {
        window.setTimeout(() => player.seek(posSec), 400);
      }
      return true;
    }
  } catch {
    // 未登录或接口不可用时静默失败
  }
  return false;
};

/** 进入当前曲目的播放详情页（播放不中断） */
const goPlayerDetail = () => {
  const track = player.track;
  if (!track?.mediaId || !track?.albumId) return false;
  const query: Record<string, string> = {
    albumId: String(track.albumId),
    mediaId: String(track.mediaId),
  };
  if (track.creatorMemberId) query.creatorMemberId = String(track.creatorMemberId);
  router.push({path: "/sound/audioDetail", query});
  return true;
};

// 中间「播放」：正在播放时点一下就地暂停；暂停时点一下进播放详情页并开始播放
const handlePlayerTab = async () => {
  if (player.track && player.playing) {
    player.pause();
    return;
  }
  if (!player.track) {
    // 没有本地记录时先按服务端收听历史恢复上次那一集和进度
    if (!(await resumeFromHistory())) {
      showToast("还没有播放记录，去首页挑一个专辑吧");
      router.push({name: "home"});
      return;
    }
  }
  await player.ensureSource();
  player.setPlaying(true);
  // 缺 albumId 的演示数据没法进详情页，就地兜底
  if (!goPlayerDetail()) {
    player.toggleExpanded(true);
  }
};

// tab点击切换页面
const handleTabClick = (index: number, tabName: string) => {
  if (tabName === "player") {
    void handlePlayerTab();
    return;
  }
  // 避免重复跳转
  if (route.name === tabName) {
    return;
  }
  currentIndex.value = index;
  router.push({name: tabName, replace: true,});
}

// 更新索引
const updateCurrentIndex = () => {
  const index = tabBars.value.findIndex(tab => tab.name === route.name);
  if (index !== -1) {
    currentIndex.value = index;
  } else {
    currentIndex.value = 0; // 或者不处理
  }
};
const updateTabBarVisibility = () => {
  // 只要有一层 route 明确要求隐藏 tabbar，就隐藏它
  showTabBar.value = !route.matched.some(record => record.meta.showTabBar === false);
};
onMounted(() => {
  updateCurrentIndex();
  updateTabBarVisibility();
});
// 监听路由变化：用 fullPath 而不是 name——同一路由换参数（如书籍详情 replace 到另一本书）、
// 或只改 meta 时 name 不变，用 name 监听会漏掉，导致 tabbar 显隐不更新（要手动刷新才好）
watch(() => route.fullPath, () => {
  updateCurrentIndex();
  updateTabBarVisibility();
});
// 换曲后重新尝试加载封面
watch(() => player.track?.cover, () => {
  coverFailed.value = false;
});
</script>

<style lang="scss" scoped>
#dashboard {
  width: 100%;
  background-color: #f5f5f5;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  height: 100vh;
}

#dashboard.with-footer {
  padding-bottom: 5rem;
}

.header {
  flex: 0 0 auto;
}

.main {
  flex: 1 1 auto;
  overflow: auto;
}

.content {
  padding: 0.1rem;
}

.footer {
  flex: 0 0 auto;
  position: fixed;
  bottom: 0;
  left: 0;
  width: 100%;
  z-index: 1;
  background-color: white;
}


.van-tabbar-item--active {
  color: $brand-500 !important;
}

.van-tabbar-item:active {
  background: #f6f6f6;
}

/* 所有 tab 图标统一成同一高度的盒子，避免中间「播放」比其它项高导致整排错位 */
:deep(.van-tabbar-item__icon) {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 1.375rem;
  margin-bottom: 0.12rem;
}

/* 中间「播放」入口：圆形按钮，播放/暂停图形居中在圆内（有封面时压一层暗色蒙版保证对比度） */
.tab-player {
  position: relative;
  // 与 vant 默认 tabbar 图标同尺寸（22px）
  width: 1.375rem;
  height: 1.375rem;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: $brand-gradient;
  box-shadow: 0 0.15rem 0.4rem rgba(240, 68, 42, 0.35);
  overflow: hidden;

  &__cover {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border-radius: 50%;
    object-fit: cover;
    display: block;
  }

  &__veil {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.32);
  }

  // 绝对定位 + 位移居中，避免 flex 受伪元素/字体影响产生 1px 偏差
  &__control {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    line-height: 0;
  }

  // 播放三角 / 暂停双竖条用纯 CSS 绘制，几何尺寸可控，能精确居中
  .badge-play {
    width: 0;
    height: 0;
    // 右向三角形的视觉重心偏左，补偿 1px 让它在圆里看起来居中
    margin-left: 0.06rem;
    border-left: 0.44rem solid currentColor;
    border-top: 0.26rem solid transparent;
    border-bottom: 0.26rem solid transparent;
    filter: drop-shadow(0 0.05rem 0.1rem rgba(0, 0, 0, 0.25));
  }

  .badge-pause {
    display: flex;
    align-items: center;
    gap: 0.1rem;

    i {
      display: block;
      width: 0.1rem;
      height: 0.42rem;
      border-radius: 0.03rem;
      background: currentColor;
    }
  }

  &.is-playing {
    animation: tab-player-pulse 1.6s ease-in-out infinite;

    // 播放中封面缓慢旋转，作为“正在播放”的标识
    .tab-player__cover {
      animation: tab-player-rotate 8s linear infinite;
    }
  }
}

@keyframes tab-player-rotate {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@keyframes tab-player-pulse {
  0%, 100% {
    box-shadow: 0 0.15rem 0.4rem rgba(255, 122, 26, 0.35);
  }
  50% {
    box-shadow: 0 0.15rem 0.7rem rgba(255, 122, 26, 0.75);
  }
}
</style>
