<template>
  <div class="album-transcript">
    <!-- 页头：集数 + 作者批量转写入口 -->
    <div class="tx-header">
      <div class="tx-header__left">
        <span class="tx-header__title">逐字稿</span>
        <span class="tx-header__count">共 {{ filterRows.length }} 集</span>
      </div>
      <van-button
          v-if="isCreator"
          class="tx-header__btn"
          size="small"
          round
          type="primary"
          :loading="batching"
          loading-text="提交中…"
          @click="onBatchSubmit"
      >一键转写</van-button>
    </div>

    <van-search
        v-model="keyword"
        shape="round"
        background="transparent"
        placeholder="搜索本专辑逐字稿内容"
        @search="onSearch"
        @clear="onSearch"
    />

    <!-- 创作者工具条：四个状态计数，点击无跳转，只做概览 -->
    <div v-if="isCreator" class="creator-bar">
      <span class="creator-bar__item"><b class="is-ok">{{ stat.success }}</b>已生成</span>
      <span class="creator-bar__item"><b class="is-run">{{ stat.processing }}</b>转写中</span>
      <span class="creator-bar__item"><b class="is-fail">{{ stat.failed }}</b>失败</span>
      <span class="creator-bar__item"><b class="is-none">{{ stat.none }}</b>未转写</span>
    </div>

    <van-pull-refresh v-model="refreshing" @refresh="load(true)">
      <div v-if="loading && !rows.length" class="state">
        <van-loading size="20" vertical>正在加载逐字稿…</van-loading>
      </div>

      <van-empty
          v-else-if="!filterRows.length"
          :description="rows.length ? '没有匹配的内容' : '本专辑还没有逐字稿'"
      >
        <van-button
            v-if="isCreator && !rows.length"
            round
            type="primary"
            size="small"
            @click="onBatchSubmit"
        >立即生成</van-button>
      </van-empty>

      <div v-else class="list">
        <div
            v-for="row in filterRows"
            :key="row.mediaId"
            class="ep"
            :class="{'ep--open': expanded.has(String(row.mediaId))}"
        >
          <!-- 头部：集数 + 标题 + 状态/字数/时长 -->
          <div class="ep__head" @click="toggle(row)">
            <span class="ep__idx">{{ row.order }}</span>
            <div class="ep__titles">
              <p class="ep__name ellipsis">{{ row.mediaTitle || '未命名' }}</p>
              <p class="ep__sub">
                <span class="ep__status" :class="statusCls(row.status)">{{ row.statusText }}</span>
                <span v-if="row.charCount">{{ row.charCount }} 字</span>
                <span v-if="row.durationText">{{ row.durationText }}</span>
              </p>
            </div>
            <van-icon class="ep__caret" name="arrow" :class="{'is-open': expanded.has(String(row.mediaId))}"/>
          </div>

          <!-- 收起态预览：两行截断，点开看全文 -->
          <div v-if="!expanded.has(String(row.mediaId)) && row.preview" class="ep__preview">
            {{ row.preview }}
          </div>

          <!-- 展开态：失败 / 处理中 / 正文 -->
          <div v-if="expanded.has(String(row.mediaId))" class="ep__body">
            <div v-if="row.status === TRANSCRIPT_STATUS.FAILED" class="ep__msg">
              <span>{{ row.errorMsg || '转写失败' }}</span>
              <button v-if="isCreator" type="button" class="ep__retry" @click.stop="retry(row)">重新转写</button>
            </div>
            <div v-else-if="row.status === TRANSCRIPT_STATUS.PROCESSING || row.status === TRANSCRIPT_STATUS.PENDING"
                 class="ep__msg ep__msg--run">
              <van-loading size="16"/>
              <span>正在生成逐字稿，稍后刷新…</span>
            </div>
            <div v-else-if="row.status !== TRANSCRIPT_STATUS.SUCCESS" class="ep__msg">
              <span>{{ row.errorMsg || '本集暂无逐字稿' }}</span>
              <button v-if="isCreator" type="button" class="ep__retry" @click.stop="retry(row)">立即转写</button>
            </div>

            <template v-else>
              <div v-if="row.segments.length" class="ep__lines">
                <div
                    v-for="(seg, si) in row.segments"
                    :key="si"
                    class="line"
                    @click="playAt(row, seg.start)"
                >
                  <em class="line__time">{{ formatTime(seg.start) }}</em>
                  <span class="line__text">{{ seg.text }}</span>
                </div>
              </div>
              <p v-else-if="row.fullText" class="ep__full">{{ row.fullText }}</p>

              <div class="ep__foot">
                <van-button size="mini" round type="primary" icon="play" @click.stop="playAt(row, 0)">
                  播放本集
                </van-button>
                <span class="ep__foot-tip">点任意一句，从该时间点开始播放</span>
              </div>
            </template>
          </div>
        </div>
      </div>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, onUnmounted, reactive, ref} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";
import {storeToRefs} from "pinia";
import {
  useBatchSubmitAlbumTranscript,
  useListAlbumTranscripts,
  useRetryTranscript,
} from "@/api/creation/transcript_api.ts";
import {
  parseTranscriptSegments,
  TRANSCRIPT_STATUS,
  type AlbumTranscriptItem,
} from "@/models/media_transcript.ts";
import {useProfileStore} from "@/stores/member_store.ts";

const route = useRoute();
const router = useRouter();
const {memberInfo} = storeToRefs(useProfileStore());

const albumId = (route.query.albumId as string) || "";
const albumCreatorMemberId = (route.query.albumCreatorMemberId as string) || "";

const isCreator = computed(() =>
    !!memberInfo.value?.id && String(memberInfo.value.id) === String(albumCreatorMemberId)
);

const rawList = ref<AlbumTranscriptItem[]>([]);
const loading = ref(false);
const refreshing = ref(false);
const batching = ref(false);
const keyword = ref("");
const expanded = reactive(new Set<string>());

interface RowView {
  mediaId: string
  order: number
  mediaTitle: string
  status: number
  statusText: string
  charCount: number
  durationText: string
  errorMsg: string
  fullText: string
  segments: { start: number; end: number; text: string }[]
  preview: string
}

const formatDuration = (ms?: number) => {
  if (!ms || ms <= 0) return "";
  const s = Math.round(ms / 1000);
  const m = Math.floor(s / 60);
  return `${m}′${String(s % 60).padStart(2, "0")}″`;
};

const formatTime = (ms: number) => {
  const total = Math.floor((ms || 0) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
};

const statusTextOf = (status: number) => {
  switch (status) {
    case TRANSCRIPT_STATUS.SUCCESS: return "已生成";
    case TRANSCRIPT_STATUS.PROCESSING: return "转写中";
    case TRANSCRIPT_STATUS.PENDING: return "排队中";
    case TRANSCRIPT_STATUS.FAILED: return "失败";
    case TRANSCRIPT_STATUS.SKIPPED: return "已跳过";
    default: return "未转写";
  }
};

/** 状态对应的配色 class：成功绿、进行中橙、失败红、未转写灰 */
const statusCls = (status: number) => {
  switch (status) {
    case TRANSCRIPT_STATUS.SUCCESS: return "is-ok";
    case TRANSCRIPT_STATUS.PROCESSING:
    case TRANSCRIPT_STATUS.PENDING: return "is-run";
    case TRANSCRIPT_STATUS.FAILED: return "is-fail";
    default: return "is-none";
  }
};

const rows = computed<RowView[]>(() =>
    rawList.value.map((it, idx) => {
      const segments = parseTranscriptSegments({mediaId: it.mediaId, status: it.status, segments: it.segments} as any);
      const fullText = (it.fullText || "").trim();
      const previewSource = segments.length ? segments.map(x => x.text).join(" ") : fullText;
      return {
        mediaId: String(it.mediaId),
        order: idx + 1,
        mediaTitle: it.mediaTitle || "",
        status: it.status,
        statusText: statusTextOf(it.status),
        charCount: it.charCount || 0,
        durationText: formatDuration(it.durationInMs || it.audioDurationMs),
        errorMsg: it.errorMsg || "",
        fullText,
        segments,
        preview: previewSource ? (previewSource.length > 60 ? previewSource.slice(0, 60) + "…" : previewSource) : "",
      };
    })
);

const filterRows = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return rows.value;
  return rows.value.filter(r =>
      (r.mediaTitle || "").toLowerCase().includes(kw) ||
      (r.fullText || "").toLowerCase().includes(kw) ||
      r.segments.some(s => (s.text || "").toLowerCase().includes(kw))
  );
});

const stat = computed(() => {
  const acc = {success: 0, processing: 0, failed: 0, none: 0};
  rows.value.forEach(r => {
    if (r.status === TRANSCRIPT_STATUS.SUCCESS) acc.success++;
    else if (r.status === TRANSCRIPT_STATUS.PROCESSING || r.status === TRANSCRIPT_STATUS.PENDING) acc.processing++;
    else if (r.status === TRANSCRIPT_STATUS.FAILED) acc.failed++;
    else acc.none++;
  });
  return acc;
});

const load = async (silent = false) => {
  if (!albumId) {
    rawList.value = [];
    return;
  }
  if (!silent) loading.value = true;
  try {
    const {data} = await useListAlbumTranscripts(albumId, 200);
    rawList.value = Array.isArray(data) ? data : [];
    schedulePoll();
  } catch (e) {
    if (!silent) showToast("逐字稿加载失败");
  } finally {
    loading.value = false;
    refreshing.value = false;
  }
};

// 有处理中的集时，轮询刷新（最多持续一段时间，避免无限轮询）
let pollTimer: number | undefined;
let pollCount = 0;
const schedulePoll = () => {
  const hasRunning = rawList.value.some(
      it => it.status === TRANSCRIPT_STATUS.PROCESSING || it.status === TRANSCRIPT_STATUS.PENDING
  );
  if (!hasRunning || pollCount > 20) {
    clearTimeout(pollTimer);
    return;
  }
  pollCount++;
  clearTimeout(pollTimer);
  pollTimer = window.setTimeout(() => load(true), 5000);
};

const toggle = (row: RowView) => {
  const key = String(row.mediaId);
  if (expanded.has(key)) expanded.delete(key);
  else expanded.add(key);
};

const onSearch = () => {
  // 命中搜索时自动展开有匹配文本的集
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return;
  filterRows.value.forEach(r => expanded.add(String(r.mediaId)));
};

const playAt = (row: RowView, startMs: number) => {
  if (row.status !== TRANSCRIPT_STATUS.SUCCESS) {
    showToast("本集还没有可用的逐字稿/音频");
    return;
  }
  router.push({
    path: "/sound/audioDetail",
    query: {
      albumId,
      mediaId: row.mediaId,
      creatorMemberId: albumCreatorMemberId,
      t: startMs || 0,
    },
  });
};

const onBatchSubmit = async () => {
  if (!isCreator.value) {
    showToast("仅专辑作者可触发批量转写");
    return;
  }
  batching.value = true;
  try {
    const {data} = await useBatchSubmitAlbumTranscript(albumId);
    const n = Number(data || 0);
    showToast(n > 0 ? `已提交 ${n} 集转写` : "没有需要转写的集");
    pollCount = 0;
    await load(true);
  } catch (e) {
    showToast("提交失败，请稍后重试");
  } finally {
    batching.value = false;
  }
};

const retry = async (row: RowView) => {
  try {
    await useRetryTranscript(row.mediaId);
    showToast("已重新提交转写");
    pollCount = 0;
    await load(true);
  } catch (e) {
    showToast("重试失败");
  }
};

onMounted(() => load());
onUnmounted(() => clearTimeout(pollTimer));
</script>

<style lang="scss" scoped>
/* 本项目 1rem = 16px，统一用 px：标题 15px、正文 13.5px、辅助 12px */
.album-transcript {
  padding: 0 0 24px;
}

/* 页头：和「节目列表」保持同一套标题层级 */
.tx-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 4px 12px 0;

  &__left {
    display: flex;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
  }

  &__title {
    font-size: 15px;
    font-weight: 700;
    color: #1f2329;
  }

  &__count {
    font-size: 12px;
    color: #9aa0aa;
  }

  &__btn {
    flex: none;
    height: 30px;
    padding: 0 14px;
    font-size: 12.5px;
  }
}

:deep(.van-search) {
  padding: 10px 12px 6px;

  .van-search__content {
    background: #fff;
    border: 1px solid #eceef2;
    border-radius: 12px;
  }

  .van-field__control {
    font-size: 13.5px;
  }
}

/* 状态概览：四等分小卡，数字比文字重 */
.creator-bar {
  display: flex;
  gap: 8px;
  margin: 0 12px 12px;
  padding: 10px 8px;
  border-radius: 12px;
  background: #fff;
  border: 1px solid #eceef2;

  &__item {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    font-size: 11px;
    color: #8b929e;

    b {
      font-size: 16px;
      font-weight: 700;
      line-height: 1.2;
      font-variant-numeric: tabular-nums;
    }

    .is-ok { color: #0e9f5d; }
    .is-run { color: #f79009; }
    .is-fail { color: #d92d20; }
    .is-none { color: #9aa0aa; }
  }
}

.state {
  display: flex;
  justify-content: center;
  padding: 40px 0;
  font-size: 13px;
}

.list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 0 12px;
}

.ep {
  background: #fff;
  border: 1px solid #eceef2;
  border-radius: 14px;
  overflow: hidden;
  box-shadow: 0 2px 10px rgba(17, 35, 60, 0.05);
  transition: box-shadow 0.2s ease;

  &--open {
    box-shadow: 0 6px 18px rgba(17, 35, 60, 0.08);
  }

  &__head {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 14px 14px;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;

    &:active {
      background: #fafbfc;
    }
  }

  &__idx {
    flex: none;
    width: 32px;
    height: 32px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 10px;
    background: #fff5f1;
    color: #ee5b3f;
    font-size: 13px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  &__titles {
    flex: 1;
    min-width: 0;
  }

  &__name {
    margin: 0;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.4;
    color: #1f2329;
  }

  &__sub {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 5px 0 0;
    font-size: 12px;
    color: #9aa0aa;

    > span + span::before {
      content: "·";
      margin-right: 8px;
      color: #d4d7dd;
    }
  }

  &__status {
    font-weight: 600;

    &.is-ok { color: #0e9f5d; }
    &.is-run { color: #f79009; }
    &.is-fail { color: #d92d20; }
    &.is-none { color: #9aa0aa; }
  }

  &__caret {
    flex: none;
    color: #c8ccd4;
    font-size: 14px;
    transform: rotate(90deg);
    transition: transform 0.2s;

    &.is-open {
      transform: rotate(-90deg);
    }
  }

  &__preview {
    margin: 0 14px 14px;
    padding: 10px 12px;
    border-radius: 10px;
    background: #f7f8fa;
    font-size: 13px;
    line-height: 1.7;
    color: #6b7280;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__body {
    padding: 12px 14px 14px;
    border-top: 1px solid #f2f3f5;
  }

  &__msg {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-size: 13px;
    color: #8b929e;

    &--run {
      justify-content: flex-start;
      gap: 8px;
      color: #f79009;
    }
  }

  &__retry {
    flex: none;
    border: none;
    padding: 6px 14px;
    border-radius: 999px;
    background: #fff1e8;
    color: #ee5b3f;
    font-size: 12px;
    font-weight: 600;
  }

  &__lines {
    max-height: 260px;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    margin: -4px -4px 0;
  }

  &__full {
    margin: 0;
    font-size: 13.5px;
    line-height: 1.8;
    color: #4e5461;
    white-space: pre-wrap;
  }

  &__foot {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 12px;

    &-tip {
      font-size: 11.5px;
      color: #b0b6be;
    }
  }
}

/* 逐句：时间码做成等宽小标签，正文 13.5px 便于长文阅读 */
.line {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 7px 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.15s ease;

  &:active {
    background: #fff5f1;
  }

  &__time {
    flex: none;
    min-width: 44px;
    padding: 1px 6px;
    border-radius: 5px;
    background: #eef4fd;
    color: #3f7fe0;
    font-style: normal;
    font-family: Menlo, Consolas, monospace;
    font-size: 11px;
    line-height: 1.7;
    text-align: center;
  }

  &__text {
    font-size: 13.5px;
    line-height: 1.75;
    color: #3b4250;
  }
}

.ellipsis {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
