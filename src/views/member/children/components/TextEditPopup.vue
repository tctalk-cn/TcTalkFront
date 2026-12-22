<template>
  <van-popup
      :show="visible"
      round
      position="bottom"
      class="text-edit-sheet"
      @update:show="val => emit('update:visible', val)"
  >
    <div class="text-edit">
      <div class="text-edit__bar">
        <span class="text-edit__cancel" @click="close">取消</span>
        <span class="text-edit__title">{{ title }}</span>
        <span class="text-edit__confirm" :class="{ 'is-disabled': !canSubmit }" @click="confirm">保存</span>
      </div>
      <van-field
          v-model="draft"
          class="text-edit__field"
          :placeholder="placeholder"
          rows="2"
          autosize
          type="textarea"
          :maxlength="maxlength"
          show-word-limit
          clearable
      />
      <!-- 输入框下方的扩展区：所在地用它放「定位到 xx / 重新定位」 -->
      <div v-if="$slots.footer" class="text-edit__footer">
        <slot name="footer"/>
      </div>
    </div>
  </van-popup>
</template>

<script setup>
import {computed, ref, watch} from "vue";

const props = defineProps({
  visible: Boolean,
  title: {type: String, default: '编辑'},
  value: {type: String, default: ''},
  placeholder: {type: String, default: '请输入'},
  maxlength: {type: Number, default: 30},
})
const emit = defineEmits(['update:visible', 'confirm', 'change'])

const draft = ref(props.value || '')
// 打开时同步最新值，避免残留上一次编辑内容
watch(() => props.visible, (val) => {
  if (val) draft.value = props.value || ''
})
// 把当前内容回抛给父组件：所在地用它判断「定位结果是否已填入」，避免显示无意义的「填入」按钮
watch(draft, (val) => emit('change', val || ''))

const canSubmit = computed(() => draft.value.trim().length > 0)

const close = () => emit('update:visible', false)
const confirm = () => {
  if (!canSubmit.value) return
  emit('confirm', draft.value.trim())
  emit('update:visible', false)
}

/**
 * 由父组件直接改写输入内容。
 * 用途：所在地弹层打开后才异步拿到定位结果，需要把城市回填进输入框让用户接着补全。
 */
const setValue = (value) => {
  draft.value = value || ''
}
defineExpose({setValue})
</script>

<style lang="scss" scoped>
/* 底部编辑弹层：左右留出安全边距，文字不再贴着屏幕边缘 */
.text-edit-sheet {
  /* 底部再兜一层 iPhone 手势区，避免「保存」被系统横条压住 */
  padding: 0 0.7rem calc(0.7rem + env(safe-area-inset-bottom));
}

.text-edit {
  &__bar {
    /* 三列 grid：取消靠左、标题真正居中（左右文字宽度不同也不会偏）、保存靠右 */
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    padding: 0.7rem 0 0.55rem;
  }

  &__title {
    @include sc(0.72rem, #333);
    justify-self: center;
    font-weight: 600;
    white-space: nowrap;
  }

  &__cancel {
    @include sc(0.68rem, #999);
    justify-self: start;
    /* 加大点击热区，文字本身不变 */
    padding: 0.2rem 0.2rem 0.2rem 0;
  }

  &__confirm {
    @include sc(0.68rem, $blue);
    justify-self: end;
    font-weight: 600;
    padding: 0.2rem 0 0.2rem 0.2rem;

    &.is-disabled {
      opacity: 0.4;
    }
  }

  &__field {
    /* 输入区做成浅灰卡片，和白色弹层底拉开层级，不再是"一大块白" */
    padding: 0.5rem 0.6rem;
    background: #f5f6f8;
    border-radius: 0.35rem;
    line-height: 1.55;
    min-height: 2.5rem;

    :deep(.van-field__body) {
      min-height: 1.6rem;
    }

    :deep(.van-field__control) {
      @include sc(0.7rem, #333);
      line-height: 1.55;
    }

    :deep(.van-field__control::placeholder) {
      color: #b8bcc4;
    }

    :deep(.van-field__word-limit) {
      @include sc(0.58rem, #b8bcc4);
      margin-top: 0.35rem;
      text-align: right;
    }
  }

  &__footer {
    margin-top: 0.45rem;
  }
}
</style>
