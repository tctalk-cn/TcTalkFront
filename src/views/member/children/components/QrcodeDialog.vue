<template>
  <van-popup
      :show="visible"
      round
      position="bottom"
      :style="{height: '52%'}"
      @update:show="val => emit('update:visible', val)"
  >
    <div class="qr-sheet">
      <header class="qr-sheet__head">
        <h3 class="qr-sheet__title">我的二维码名片</h3>
        <p class="qr-sheet__sub">扫一扫，查看我的主页</p>
      </header>

      <div class="qr-sheet__body">
        <!-- 生成中：必须给出明确进度，否则用户看到的就是"什么都没有" -->
        <van-loading v-if="loading" size="26" vertical>二维码生成中…</van-loading>

        <template v-else-if="qrCodeUrl">
          <van-image :src="qrCodeUrl" class="qr-sheet__img" width="200" height="200" fit="contain"/>
        </template>

        <div v-else class="qr-sheet__empty">
          <van-icon name="warning-o" size="30" color="#c8c9cc"/>
          <p class="qr-sheet__empty-text">{{ failed ? '二维码生成失败，请稍后重试' : '暂未生成二维码' }}</p>
          <van-button size="small" round type="primary" :loading="loading" @click="emit('retry')">重新生成</van-button>
        </div>
      </div>

      <van-button
          type="primary"
          round
          block
          class="qr-sheet__close"
          @click="onConfirm">关闭
      </van-button>
    </div>
  </van-popup>
</template>

<script setup>
/**
 * 二维码名片弹层。
 *
 * 旧实现只做了一件事：把 store 里的 url 直接塞进 van-image。
 * 一旦生成需要几秒或失败，弹层里就是空白图片，用户看到的现象就是"二维码没有生成"。
 * 这里把「加载中 / 有图 / 失败」三种状态显式呈现出来，并支持重新生成。
 */
const props = defineProps({
  visible: Boolean,
  qrCodeUrl: {type: String, default: ''},
  loading: Boolean,
  failed: Boolean,
})
const emit = defineEmits(['update:visible', 'confirm', 'retry'])
const onConfirm = (value) => {
  emit('confirm', value)
  emit('update:visible', false)
}
</script>

<style lang="scss" scoped>
.qr-sheet {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 0.2rem 0.2rem 0.16rem;
  box-sizing: border-box;
  background: #fff;

  &__head {
    text-align: center;
  }

  &__title {
    margin: 0;
    font-size: 0.17rem;
    font-weight: 600;
    color: #1f2d3d;
  }

  &__sub {
    margin: 0.06rem 0 0;
    font-size: 0.12rem;
    color: #98a2b3;
  }

  &__body {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 0;
  }

  &__img {
    border-radius: 0.08rem;
    background: #fff;
  }

  &__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.1rem;
  }

  &__empty-text {
    margin: 0;
    font-size: 0.13rem;
    color: #7a8699;
  }

  &__close {
    flex: none;
    height: 0.44rem;
  }
}
</style>
