<template>
  <div class="live-page">
    <div class="live-page__hero">
      <div class="live-page__hero-title">直播</div>
      <div class="live-page__hero-sub">主播实时开播内容</div>
    </div>

    <div class="live-page__empty">
      <van-empty image="network" description="直播功能尚未接入">
        <template #description>
          <p class="live-page__empty-title">直播功能尚未接入</p>
          <p class="live-page__empty-desc">
            后端目前没有直播相关接口（房间信息、开播流地址等均未提供），
            接入后此处会展示正在直播的房间列表。
          </p>
        </template>
      </van-empty>
    </div>
  </div>
</template>

<script setup lang="ts">
// 后端未提供任何直播接口：category / search / recall 三个服务里都没有
// 直播间或直播流相关的 Controller，因此这里不做假数据，只给出明确空态。
</script>

<style lang="scss" scoped>
.live-page {
  padding: 0 0.5rem 1rem;

  &__hero {
    padding: 0.7rem 0.8rem;
    border-radius: 0.8rem;
    background: linear-gradient(135deg, #722ed1 0%, #eb2f96 100%);
    color: #fff;
  }

  &__hero-title {
    font-size: 1.05rem;
    font-weight: 700;
    line-height: 1.3;
  }

  &__hero-sub {
    margin-top: 0.15rem;
    font-size: 0.68rem;
    opacity: 0.9;
  }

  &__empty {
    margin-top: 0.6rem;
    padding: 0.8rem 0.4rem;
    background: #fff;
    border-radius: 0.8rem;
  }

  &__empty-title {
    margin: 0;
    color: #323233;
    font-size: 0.85rem;
    font-weight: 600;
  }

  &__empty-desc {
    margin: 0.4rem 0 0;
    padding: 0 0.6rem;
    color: #969799;
    font-size: 0.68rem;
    line-height: 1.6;
  }
}
</style>
