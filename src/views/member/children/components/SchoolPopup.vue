<template>
  <van-popup
      :show="visible"
      position="bottom"
      :style="{ height: '62%' }"
      @update:show="val => emit('update:visible', val)"
  >
    <div class="school-popup">
      <div class="school-popup__bar">
        <span class="school-popup__cancel" @click="close">取消</span>
        <span class="school-popup__title">选择学校</span>
        <span class="school-popup__confirm" :class="{ 'is-disabled': !draft.trim() }" @click="confirm">保存</span>
      </div>

      <div class="school-popup__search">
        <van-icon name="search" class="school-popup__search-icon"/>
        <input
            v-model="draft"
            class="school-popup__search-input"
            type="text"
            :maxlength="maxlength"
            placeholder="搜索或直接输入你的学校"
        />
      </div>

      <div class="school-popup__list">
        <div
            v-for="opt in filtered"
            :key="opt"
            class="school-popup__item"
            :class="{ 'is-active': draft === opt }"
            @click="pick(opt)"
        >
          <span>{{ opt }}</span>
          <van-icon v-if="draft === opt" name="success" class="school-popup__check"/>
        </div>
        <p v-if="filtered.length === 0" class="school-popup__empty">未找到匹配学校，可直接在上方输入</p>
      </div>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import {computed, ref, watch} from "vue";

const props = defineProps({
  visible: Boolean,
  // 当前已填学校，打开弹层时回填
  value: {type: String, default: ''},
  maxlength: {type: Number, default: 30},
});
const emit = defineEmits(['update:visible', 'confirm']);

// 常用学校清单：后端暂无学校字典，先内置一批高频院校；不在清单内可直接在输入框手动录入
const SCHOOL_OPTIONS = [
  '清华大学', '北京大学', '复旦大学', '上海交通大学', '浙江大学', '南京大学',
  '武汉大学', '中山大学', '华中科技大学', '四川大学', '山东大学', '吉林大学',
  '湖南大学', '重庆大学', '西安交通大学', '南开大学', '天津大学', '东南大学',
  '北京师范大学', '华东师范大学', '华南师范大学', '西南大学', '中南大学', '大连理工大学',
  '哈尔滨工业大学', '厦门大学', '苏州大学', '郑州大学', '深圳大学', '广东外语外贸大学',
];

const draft = ref(props.value || '');

// 每次打开弹层时同步最新已填学校，避免残留上一次选择
watch(
  () => props.visible,
  (val) => {
    if (val) draft.value = props.value || '';
  }
);

// 输入关键字过滤常用学校；输入内容不在清单内时，保存仍以输入框文本为准
const filtered = computed(() => {
  const kw = draft.value.trim();
  if (!kw) return SCHOOL_OPTIONS;
  return SCHOOL_OPTIONS.filter((opt) => opt.includes(kw));
});

const pick = (option: string) => {
  draft.value = option;
};

const close = () => emit('update:visible', false);

const confirm = () => {
  const name = draft.value.trim();
  if (!name) return;
  emit('confirm', name);
  close();
};
</script>

<style lang="scss" scoped>
.school-popup {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: $surface;
  border-radius: $border-radius-lg $border-radius-lg 0 0;

  &__bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.5rem 0.5rem;
    border-bottom: 1px solid $line;
  }

  &__cancel {
    @include sc(0.62rem, $ink-500);
  }

  &__title {
    @include sc(0.7rem, $ink-900);
    font-weight: 600;
  }

  &__confirm {
    @include sc(0.65rem, $brand-500);
    font-weight: 600;

    &.is-disabled {
      color: $ink-300;
    }
  }

  &__search {
    display: flex;
    align-items: center;
    margin: 0.4rem 0.5rem 0.2rem;
    background: $surface-sunken;
    border-radius: $border-radius-md;
    padding: 0 0.4rem;

    &-icon {
      font-size: 0.66rem;
      color: $ink-400;
    }

    &-input {
      flex: 1;
      height: 1.4rem;
      margin-left: 0.24rem;
      background: transparent;
      @include sc(0.62rem, $ink-900);

      &::placeholder {
        color: $ink-300;
      }
    }
  }

  &__list {
    flex: 1;
    overflow-y: auto;
    padding: 0.2rem 0.5rem 0.6rem;
  }

  &__item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.44rem 0.2rem;
    @include sc(0.65rem, $ink-800);
    border-bottom: 1px solid $line;

    &:last-child {
      border-bottom: none;
    }

    &.is-active {
      color: $brand-500;
      font-weight: 600;
    }
  }

  &__check {
    font-size: 0.66rem;
    color: $brand-500;
  }

  &__empty {
    padding: 1.2rem 0.2rem;
    text-align: center;
    @include sc(0.55rem, $ink-400);
  }
}
</style>
