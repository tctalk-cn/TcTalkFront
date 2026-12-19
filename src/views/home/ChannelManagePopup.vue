<template>
  <!--
    首页「全部频道」管理面板。
    三段式：固定频道（前端导航页，不可取消）/ 我的频道（已选真实频道，可取消）/ 更多频道（可添加）。
    旧实现把两类频道混在一个 van-grid 里，用 disabled 红框按钮表示"固定"，既分不清语义也难点击，这里按语义分区。
  -->
  <van-popup
      :show="show"
      round
      position="bottom"
      class="channel-manager"
      :style="{maxHeight: '78%'}"
      @update:show="(v: boolean) => emit('update:show', v)"
  >
    <div class="cm-grabber"></div>

    <header class="cm-head">
      <div class="cm-head__main">
        <p class="cm-head__title">全部频道</p>
        <p class="cm-head__desc">固定频道不可取消，真实频道最多选 {{ MAX_REAL_CHANNELS }} 个</p>
      </div>
      <button type="button" class="cm-head__close" aria-label="关闭" @click="close">
        <van-icon name="cross"/>
      </button>
    </header>

    <div class="cm-body">
      <!-- 固定频道：只是告知用户"这些去不掉"，所以用低调的锁定态，不参与交互 -->
      <section class="cm-section">
        <div class="cm-section__head">
          <span class="cm-section__title">固定频道</span>
          <span class="cm-section__tip">{{ NAV_CHANNELS.length }} 个 · 不可取消</span>
        </div>
        <div class="cm-chips">
          <span v-for="nav in NAV_CHANNELS" :key="nav.key" class="cm-chip cm-chip--locked">
            <van-icon name="lock" class="cm-chip__icon"/>
            {{ nav.label }}
          </span>
        </div>
      </section>

      <!-- 我的频道：即已保存的定制频道，点 × 取消 -->
      <section class="cm-section">
        <div class="cm-section__head">
          <span class="cm-section__title">我的频道</span>
          <span class="cm-section__tip">已选 {{ draft.length }}/{{ MAX_REAL_CHANNELS }} · 顺序即 Tab 顺序</span>
        </div>
        <div v-if="draft.length" class="cm-chips">
          <button
              v-for="channel in draft"
              :key="`mine-${channel.channelId}`"
              type="button"
              class="cm-chip cm-chip--on"
              @click="removeDraft(channel)"
          >
            {{ channel.channelName }}
            <van-icon name="cross" class="cm-chip__icon"/>
          </button>
        </div>
        <p v-else class="cm-empty">还没有自定义频道，从下面的「更多频道」里挑几个吧</p>
      </section>

      <!-- 更多频道：未选中的真实频道，点一下加入「我的频道」 -->
      <section class="cm-section">
        <div class="cm-section__head">
          <span class="cm-section__title">更多频道</span>
          <span class="cm-section__tip">{{ available.length }} 个可选</span>
        </div>

        <!-- 频道少的时候搜索框是噪音，超过 10 个才出现 -->
        <div v-if="realChannels.length > 10" class="cm-search">
          <van-search v-model="keyword" placeholder="搜索频道" shape="round"/>
        </div>

        <p v-if="loading" class="cm-empty">频道加载中…</p>
        <p v-else-if="loadFailed" class="cm-empty">
          频道加载失败，<span class="cm-empty__link" @click="reload">点这里重试</span>
        </p>
        <div v-else-if="available.length" class="cm-chips">
          <button
              v-for="channel in available"
              :key="`more-${channel.id}`"
              type="button"
              class="cm-chip cm-chip--add"
              :class="{'cm-chip--dim': !canAdd}"
              @click="addDraft(channel)"
          >
            <span class="cm-chip__plus">+</span>
            {{ channel.name }}
          </button>
        </div>
        <p v-else class="cm-empty">{{ keyword.trim() ? '没有匹配的频道' : '频道已经全部加进「我的频道」了' }}</p>
      </section>
    </div>

    <footer class="cm-foot">
      <button type="button" class="cm-foot__btn" @click="resetDraft">重置</button>
      <button
          type="button"
          class="cm-foot__btn cm-foot__btn--primary"
          :disabled="saving"
          @click="save"
      >
        {{ saving ? '保存中…' : '完成' }}
      </button>
    </footer>
  </van-popup>
</template>

<script setup lang="ts">
import {computed, ref, watch} from "vue";
import {storeToRefs} from "pinia";
import {showToast} from "vant";
import {useChannelStore} from "@/stores/channel_store.ts";
import {CustomizedMediaChannel, CustomizedMediaChannelCreator, MediaChannel} from "@/models/media_channel.ts";
import {MAX_REAL_CHANNELS, NAV_CHANNELS} from "@/constants/channels.ts";

const props = defineProps<{ show: boolean }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  /** 保存成功后抛出，父组件据此刷新 Tab（store 已更新，父组件只需重算高亮） */
  (e: 'saved'): void;
}>();

const channelStore = useChannelStore();
const {realChannels, selectedRealChannels} = storeToRefs(channelStore);

/** 草稿：弹窗内的勾选状态，点「完成」才落库，取消关闭不影响线上已保存的定制 */
const draft = ref<CustomizedMediaChannel[]>([]);
const keyword = ref('');
const loading = ref(false);
const loadFailed = ref(false);
const saving = ref(false);

const close = () => emit('update:show', false);

const selectedIds = computed(() => new Set(draft.value.map((c) => String(c.channelId))));

/** 未选中的真实频道；已选中的会出现在「我的频道」，这里不重复展示 */
const available = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return realChannels.value
    .filter((c) => !selectedIds.value.has(String(c.id)))
    .filter((c) => !kw || (c.name || '').toLowerCase().includes(kw));
});

const canAdd = computed(() => draft.value.length < MAX_REAL_CHANNELS);

/**
 * 拉取全部真实频道。
 * store.listAllChannel 内部吞掉了异常并保留空数组，所以这里用「结果是否为空」判断失败，
 * 而不是靠 catch —— 否则接口 500 时页面会显示成"没有可选频道"。
 */
const reload = async () => {
  loading.value = true;
  loadFailed.value = false;
  try {
    await channelStore.listAllChannel();
    loadFailed.value = realChannels.value.length === 0;
  } finally {
    loading.value = false;
  }
};

const addDraft = (channel: MediaChannel) => {
  if (!canAdd.value) {
    showToast(`最多选 ${MAX_REAL_CHANNELS} 个频道`);
    return;
  }
  draft.value.push({
    channelId: String(channel.id),
    channelName: channel.name,
    urlPath: channel.urlPath ?? '',
    sort: draft.value.length,
  });
};

const removeDraft = (channel: CustomizedMediaChannel) => {
  draft.value = draft.value.filter((c) => String(c.channelId) !== String(channel.channelId));
};

const resetDraft = () => {
  draft.value = [];
  showToast('已清空，点「完成」后生效');
};

/**
 * 保存定制频道。
 * 后端 create 是「先按 memberId 清空再逐条插入」的整体覆盖语义：
 * - 空数组 = 清空全部定制，是合法操作，不需要拦截；
 * - 失败时**不能**关弹窗，否则用户会以为已保存（旧实现就是 finally 里无条件关闭）。
 */
const save = async () => {
  if (saving.value) return;
  saving.value = true;
  try {
    const payload: CustomizedMediaChannelCreator[] = draft.value.map((c, index) => ({
      channelId: c.channelId,
      sort: index,
    }));
    await channelStore.createCustomizedChannels(payload);
    await channelStore.listCustomizedChannels();
    draft.value = selectedRealChannels.value.slice();
    showToast('频道已更新');
    emit('saved');
    close();
  } catch (err) {
    console.error('保存定制频道失败', err);
    showToast('保存失败，请稍后重试');
  } finally {
    saving.value = false;
  }
};

// 每次打开都以后端已保存的定制为准重算草稿；频道列表为空（首次或上次失败）时才重新拉取
watch(
  () => props.show,
  async (open) => {
    if (!open) {
      keyword.value = '';
      return;
    }
    draft.value = selectedRealChannels.value.slice();
    if (!realChannels.value.length) {
      await reload();
    }
  },
);
</script>

<style lang="scss" scoped>
.channel-manager {
  display: flex;
  flex-direction: column;
  background: #f6f7f9;

  .cm-grabber {
    flex: none;
    width: 2rem;
    height: 0.2rem;
    margin: 0.5rem auto 0;
    border-radius: 0.1rem;
    background: #e6e8eb;
  }

  .cm-head {
    flex: none;
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
    padding: 0.55rem 0.9rem 0.75rem;
    background: #fff;

    &__main {
      flex: 1;
      min-width: 0;
    }

    &__title {
      font-size: 0.92rem;
      font-weight: 700;
      color: #242424;
      line-height: 1.3;
    }

    &__desc {
      margin-top: 0.2rem;
      font-size: 0.58rem;
      line-height: 1.5;
      color: #b3b7c7;
    }

    &__close {
      flex: none;
      width: 1.6rem;
      height: 1.6rem;
      border: 0;
      border-radius: 50%;
      background: #f4f5f7;
      color: #969799;
      font-size: 0.72rem;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;

      &:active {
        background: #ebedf0;
      }
    }
  }

  .cm-body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0.7rem 0.7rem 0.9rem;
    -webkit-overflow-scrolling: touch;
  }

  .cm-section {
    background: #fff;
    border-radius: 0.7rem;
    padding: 0.7rem 0.7rem 0.8rem;
    box-shadow: 0 0.1rem 0.35rem rgba(0, 0, 0, 0.04);

    & + & {
      margin-top: 0.55rem;
    }

    &__head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
    }

    &__title {
      font-size: 0.75rem;
      font-weight: 700;
      color: #242424;
    }

    &__tip {
      flex: none;
      font-size: 0.58rem;
      color: #b3b7c7;
    }
  }

  .cm-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    margin-top: 0.6rem;
  }

  .cm-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    max-width: 100%;
    height: 1.85rem;
    padding: 0 0.68rem;
    border: 0;
    border-radius: 0.93rem;
    background: #f4f5f7;
    color: #3d3d3d;
    font-size: 0.7rem;
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
    transition: transform 0.12s, background 0.18s, color 0.18s, box-shadow 0.18s;

    &:active {
      transform: scale(0.95);
    }

    &__icon {
      font-size: 0.6rem;
      opacity: 0.75;
    }

    &__plus {
      color: #ee5b3f;
      font-size: 0.8rem;
      font-weight: 700;
      line-height: 1;
    }

    /* 固定频道：只读，压低对比度，避免和可点的 chip 抢注意力 */
    &--locked {
      background: #f7f8fa;
      color: #8d9099;
      cursor: default;

      &:active {
        transform: none;
      }
    }

    /* 我的频道：品牌色实心，一眼看出哪些已生效 */
    &--on {
      background: linear-gradient(135deg, #ff7a45 0%, #ee5b3f 100%);
      color: #fff;
      box-shadow: 0 0.12rem 0.3rem rgba(238, 91, 63, 0.28);
    }

    /* 已到上限时未选中的 chip 变淡，点击会提示上限 */
    &--dim {
      opacity: 0.5;
    }
  }

  .cm-search {
    margin-top: 0.45rem;

    :deep(.van-search) {
      padding: 0;
      background: transparent;
    }

    :deep(.van-search__content) {
      background: #f2f3f5;
      border-radius: 1rem;
      min-height: 1.75rem;
      align-items: center;
    }

    :deep(.van-field__control) {
      font-size: 0.68rem;
    }
  }

  .cm-empty {
    margin-top: 0.55rem;
    font-size: 0.62rem;
    line-height: 1.6;
    color: #b3b7c7;

    &__link {
      color: #ee5b3f;
      cursor: pointer;
    }
  }

  .cm-foot {
    flex: none;
    display: flex;
    gap: 0.5rem;
    padding: 0.5rem 0.8rem calc(0.5rem + env(safe-area-inset-bottom));
    background: #fff;
    border-top: 1px solid #ebedf0;

    &__btn {
      flex: 1;
      height: 2.3rem;
      border: 0;
      border-radius: 1.15rem;
      background: #f2f3f5;
      color: #323233;
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;

      &:active {
        opacity: 0.88;
      }

      &--primary {
        flex: 2;
        background: linear-gradient(135deg, #ff7a45 0%, #ee5b3f 100%);
        color: #fff;
        box-shadow: 0 0.15rem 0.35rem rgba(238, 91, 63, 0.3);
      }

      &:disabled {
        opacity: 0.7;
        cursor: not-allowed;
      }
    }
  }
}
</style>
