<template>
  <!-- 空串时整块不渲染：隐藏模式下不留「IP属地：」这种空壳 -->
  <span v-if="text" class="ip-location" @click.stop="openPicker">
    <span class="ip-location__text">{{ prefix }}{{ text }}</span>
    <van-icon name="question-o" class="ip-location__hint" size="0.6rem"/>
  </span>

  <!-- 选择弹层：三选一，点一下就能改，改完对所有评论列表生效 -->
  <van-action-sheet
      v-model:show="pickerVisible"
      :actions="actions"
      cancel-text="取消"
      close-on-click-action
      title="IP 属地怎么显示"
      @select="onSelect"
  >
    <template #description>
      <p class="ip-location__tip">
        属地由评论发布时的 IP 决定，本地/内网环境常常取不到，所以这里可以自己决定展示什么。
      </p>
    </template>
  </van-action-sheet>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { showToast } from 'vant'
import {
  COMMENT_LOCATION_OPTIONS,
  useCommentLocationStore,
  type CommentLocationMode,
} from '@/stores/comment_location_store.ts'

/**
 * 评论 IP 属地文案 + 展示方式选择入口。
 *
 * 为什么做成组件：同一条「IP属地：xxx」在声音详情、专辑详情、创作中心三处评论列表里都有，
 * 用户的选择必须是同一个偏好，所以逻辑收在 store，这里只负责渲染与唤起选择。
 */
const props = withDefaults(defineProps<{
  /** 后端返回的属地原值 */
  location?: string | null
  /** 前缀文案，专辑页是「· IP属地 」，声音页是「IP属地：」 */
  prefix?: string
}>(), {
  location: '',
  prefix: 'IP属地：',
})

const store = useCommentLocationStore()
const pickerVisible = ref(false)

/** 选择项带上当前勾选态，用户一眼能看到现在用的是哪种 */
const actions = computed(() =>
    COMMENT_LOCATION_OPTIONS.map((option) => ({
      name: option.name,
      description: option.desc,
      value: option.value,
      color: option.value === store.mode ? '#ee5b3f' : undefined,
    })),
)

const text = computed(() => store.resolve(props.location))

const openPicker = () => {
  pickerVisible.value = true
}

const onSelect = (action: { value: CommentLocationMode }) => {
  store.setMode(action.value)
  // 隐藏模式下组件会整体消失，给一句反馈，避免用户以为点坏了
  showToast(store.resolve(props.location) ? `已切换为「${store.currentOption?.name}」` : '已隐藏 IP 属地')
}
</script>

<style scoped>
.ip-location {
  display: inline-flex;
  align-items: center;
  gap: 0.1rem;
  /* 降低存在感：属地是辅助信息，不该比评论正文更抢眼 */
  color: #9a9a9a;
  cursor: pointer;
}

.ip-location__text {
  text-decoration: underline dotted rgba(154, 154, 154, 0.6);
  text-underline-offset: 0.12rem;
}

.ip-location__hint {
  color: #b9b9b9;
}

.ip-location__tip {
  margin: 0.2rem 0.9rem 0.4rem;
  font-size: 0.66rem;
  line-height: 1.5;
  color: #8d8d8d;
  text-align: left;
}
</style>
