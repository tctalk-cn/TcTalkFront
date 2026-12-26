<template>
  <div class="my-following">
    <HeaderTop go-back="true" head-title="我的关注" go-back-fallback="/creative/center/myVideo"/>
    <RelationList mode="following"/>
  </div>
</template>

<script setup lang="ts">
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import RelationList from "@/views/creation/account/components/RelationList.vue";
</script>

<style lang="scss" scoped>
.my-following {
  min-height: 100vh;
  background: var(--body-bg, #f7f8fa);
}
</style>