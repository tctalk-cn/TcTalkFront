<template>
  <van-popup
      :show="visible"
      round
      position="bottom"
      :style="{ padding: '0.3rem 0.3rem 0.5rem' }"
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
const emit = defineEmits(['update:visible', 'confirm'])

const draft = ref(props.value || '')
// 打开时同步最新值，避免残留上一次编辑内容
watch(() => props.visible, (val) => {
  if (val) draft.value = props.value || ''
})

const canSubmit = computed(() => draft.value.trim().length > 0)

const close = () => emit('update:visible', false)
const confirm = () => {
  if (!canSubmit.value) return
  emit('confirm', draft.value.trim())
  emit('update:visible', false)
}
</script>

<style lang="scss" scoped>
.text-edit {
  &__bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.1rem 0.2rem 0.3rem;
  }

  &__title {
    @include sc(0.7rem, #333);
    font-weight: 600;
  }

  &__cancel {
    @include sc(0.65rem, #999);
  }

  &__confirm {
    @include sc(0.65rem, $blue);
    font-weight: 600;

    &.is-disabled {
      opacity: 0.4;
    }
  }

  &__field {
    background: #f7f8fa;
    border-radius: 0.3rem;
  }
}
</style>
