<template>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
    <title>TcTalk</title>
  </head>
  <div id="app">
    <RouterView/>
    <!-- 全局播放器挂在应用根节点，详情页等不在 Root 布局下的路由也能继续播放 -->
    <GlobalAudioPlayer/>
  </div>
</template>
<script setup lang="ts">
import {onMounted} from "vue";
import GlobalAudioPlayer from "@/components/player/GlobalAudioPlayer.vue";
import {useProfileStore} from "@/stores/member_store.ts";

// 启动自举：持久化里只剩 token，资料需要按 token 重新拉一次，
// 否则刷新后顶栏/个人中心会一直显示"未设置昵称/默认头像"直到进某个会触发拉取的页面。
// 失败（未登录、token 过期）静默忽略，401 由 http 拦截器统一跳登录。
onMounted(() => {
  const {token, loadMemberInfo} = useProfileStore();
  if (token) {
    void loadMemberInfo().catch(() => { /* 未登录/接口异常时保持空资料 */ });
  }
});

window.onload = function () {
  document.addEventListener('touchstart', function (event) {
    if (event.touches.length > 1) {
      event.preventDefault();
    }
  }, {passive: false});
  document.addEventListener('gesturestart', function (event) {
    event.preventDefault();
  });
};
</script>