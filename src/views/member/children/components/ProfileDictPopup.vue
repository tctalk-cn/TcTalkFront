<template>
  <van-popup
      :show="visible"
      position="bottom"
      :style="{ height: '62%' }"
      @update:show="val => emit('update:visible', val)"
  >
    <div class="dict-popup">
      <div class="dict-popup__bar">
        <span class="dict-popup__cancel" @click="close">取消</span>
        <span class="dict-popup__title">{{ title }}</span>
        <span class="dict-popup__confirm" :class="{ 'is-disabled': !draft.trim() }" @click="confirm">保存</span>
      </div>

      <div class="dict-popup__search">
        <van-icon name="search" class="dict-popup__search-icon"/>
        <input
            v-model="draft"
            class="dict-popup__search-input"
            type="text"
            :maxlength="maxlength"
            :placeholder="placeholder"
        />
      </div>

      <div class="dict-popup__list">
        <div
            v-for="opt in filtered"
            :key="opt"
            class="dict-popup__item"
            :class="{ 'is-active': draft === opt }"
            @click="pick(opt)"
        >
          <span>{{ opt }}</span>
          <van-icon v-if="draft === opt" name="success" class="dict-popup__check"/>
        </div>
        <p v-if="!loading && filtered.length === 0" class="dict-popup__empty">未找到匹配项，可直接在上方输入</p>
        <p v-if="loading" class="dict-popup__empty">加载中…</p>
      </div>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import {computed, ref, watch} from "vue";
import {useProfileDictList} from "@/api/member/member_api.ts";

const props = defineProps({
  visible: Boolean,
  // 当前已填值，打开弹层时回填
  value: {type: String, default: ''},
  // 字典类型：school-学校，job-职业
  dictType: {type: String, required: true},
  title: {type: String, default: '选择'},
  placeholder: {type: String, default: '搜索或直接输入'},
  maxlength: {type: Number, default: 30},
});
const emit = defineEmits(['update:visible', 'confirm']);

// 后台配置的可选项清单；不在清单内的值仍允许手动录入
const items = ref<string[]>([]);
const loading = ref(false);
const draft = ref(props.value || '');

// 每次打开重新拉取最新清单并回填当前值，避免残留上次选择或旧配置
watch(
  () => props.visible,
  (val) => {
    if (val) {
      draft.value = props.value || '';
      loadItems();
    }
  }
);

const loadItems = async () => {
  loading.value = true;
  try {
    const {data} = await useProfileDictList(props.dictType);
    items.value = Array.isArray(data) ? data : [];
  } catch (e) {
    // 清单拉取失败不阻塞手动录入：保留空清单，用户仍可直接输入
    items.value = [];
  } finally {
    loading.value = false;
  }
};

// 输入关键字过滤后台清单；最终保存以输入框文本为准，因此手动录入不在清单内的内容也可提交
const filtered = computed(() => {
  const kw = draft.value.trim();
  if (!kw) return items.value;
  return items.value.filter((opt) => opt.includes(kw));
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
.dict-popup {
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
