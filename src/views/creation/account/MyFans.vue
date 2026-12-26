<template>
  <div class="my-fans">
    <HeaderTop go-back="true" head-title="我的粉丝" go-back-fallback="/creative/center/myVideo"/>
    <RelationList mode="fans"/>
  </div>
</template>

<script setup lang="ts">
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import RelationList from "@/views/creation/account/components/RelationList.vue";
</script>

<style lang="scss" scoped>
.my-fans {
  min-height: 100vh;
  background: var(--body-bg, #f7f8fa);
}
</style>