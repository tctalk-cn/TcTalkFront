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
    <!-- 全局听书播放器：跨页面常驻 -->
    <GlobalAudioPlayer/>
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
              <van-icon v-else name="music-o" class="tab-player__placeholder"/>
              <span class="tab-player__badge">
                <van-icon :name="player.playing ? 'pause' : 'play'"/>
              </span>
            </div>
          </template>
        </van-tabbar-item>
      </van-tabbar>
    </div>
  </div>
</template>


<script setup lang="ts">
import {onMounted, ref, watch} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";
import GlobalAudioPlayer from "@/components/player/GlobalAudioPlayer.vue";
import {useAudioPlayerStore} from "@/stores/audio_player_store.ts";

const route = useRoute();
const router = useRouter();
const player = useAudioPlayerStore();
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

// 中间「播放」：没有播放记录时引导去首页挑内容，有记录时直接播放/暂停
const handlePlayerTab = async () => {
  if (!player.track) {
    showToast("还没有播放记录，去首页挑一个专辑吧");
    router.push({name: "home"});
    return;
  }
  if (player.playing) {
    player.pause();
    return;
  }
  await player.ensureSource();
  player.setPlaying(true);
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
// 监听tab变化
watch(() => route.name, () => {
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
  color: #F75B52 !important;
}

.van-tabbar-item:active {
  background: #f6f6f6;
}

/* 中间「播放」入口：封面 + 播放/暂停角标 */
.tab-player {
  position: relative;
  width: 1.55rem;
  height: 1.55rem;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #ffb27a 0%, #ff7a1a 100%);
  box-shadow: 0 0.15rem 0.4rem rgba(255, 122, 26, 0.35);
  overflow: visible;

  &__cover {
    width: 100%;
    height: 100%;
    border-radius: 50%;
    object-fit: cover;
    display: block;
  }

  &__placeholder {
    color: #fff;
    font-size: 0.9rem;
  }

  &__badge {
    position: absolute;
    right: -0.15rem;
    bottom: -0.1rem;
    width: 0.85rem;
    height: 0.85rem;
    border-radius: 50%;
    background: #fff;
    color: #ff7a1a;
    font-size: 0.5rem;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 0.05rem 0.2rem rgba(0, 0, 0, 0.2);
  }

  &.is-playing {
    animation: tab-player-pulse 1.6s ease-in-out infinite;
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
