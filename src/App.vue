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
import GlobalAudioPlayer from "@/components/player/GlobalAudioPlayer.vue";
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