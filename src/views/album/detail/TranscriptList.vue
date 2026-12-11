<template>
  <div class="album-transcript">
    <!-- 顶部：搜索 -->
    <van-search
        v-model="keyword"
        shape="round"
        background="transparent"
        placeholder="搜索本专辑逐字稿内容"
        @search="onSearch"
        @clear="onSearch"
    />

    <!-- 创作者工具条 -->
    <div v-if="isCreator" class="creator-bar">
      <div class="creator-bar__stat">
        <span class="st st--ok">成功 {{ stat.success }}</span>
        <span class="st st--run">转写中 {{ stat.processing }}</span>
        <span class="st st--fail">失败 {{ stat.failed }}</span>
        <span class="st st--none">未转写 {{ stat.none }}</span>
      </div>
      <van-button
          type="primary"
          size="small"
          round
          :loading="batching"
          loading-text="提交中…"
          @click="onBatchSubmit"
      >一键转写本专辑</van-button>
    </div>

    <van-pull-refresh v-model="refreshing" @refresh="load(true)">
      <div v-if="loading && !rows.length" class="state">
        <van-loading size="1.2rem" vertical>正在加载逐字稿…</van-loading>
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
          <!-- 头部 -->
          <div class="ep__head" @click="toggle(row)">
            <span class="ep__idx">{{ row.order }}</span>
            <div class="ep__titles">
              <p class="ep__name ellipsis">{{ row.mediaTitle || '未命名' }}</p>
              <p class="ep__sub">
                <span>{{ row.statusText }}</span>
                <span v-if="row.charCount">· {{ row.charCount }}字</span>
                <span v-if="row.durationText">· {{ row.durationText }}</span>
              </p>
            </div>
            <van-icon class="ep__caret" name="arrow" :class="{'is-open': expanded.has(String(row.mediaId))}"/>
          </div>

          <!-- 收起态预览 -->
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
              <van-loading size="0.8rem"/>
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
                <span class="ep__foot-tip">点击任意一句，从该时间点开始播放</span>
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
.album-transcript {
  padding: 0.1rem 0.3rem 1rem;

  .creator-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.3rem;
    margin: 0 0.1rem 0.3rem;
    padding: 0.3rem 0.4rem;
    background: #eef4ff;
    border-radius: 0.4rem;

    &__stat {
      display: flex;
      flex-wrap: wrap;
      gap: 0.3rem;
      @include sc(0.55rem, #5b6270);

      .st--ok { color: #07c160; }
      .st--run { color: #ff9a45; }
      .st--fail { color: #ee0a24; }
      .st--none { color: #999; }
    }
  }

  .state {
    display: flex;
    justify-content: center;
    padding: 2.4rem 0;
  }

  .list {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }
}

.ep {
  background: #fff;
  border-radius: 0.4rem;
  overflow: hidden;
  box-shadow: 0 0.08rem 0.24rem rgba(31, 45, 61, 0.04);

  &__head {
    display: flex;
    align-items: center;
    padding: 0.34rem 0.34rem;
  }

  &__idx {
    flex: none;
    @include wh(1.1rem, 1.1rem);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 0.3rem;
    background: #f2f6ff;
    color: $blue;
    font-size: 0.6rem;
    font-weight: 700;
    margin-right: 0.3rem;
  }

  &__titles {
    flex: 1;
    min-width: 0;
  }

  &__name {
    @include sc(0.66rem, #222);
    font-weight: 600;
  }

  &__sub {
    margin-top: 0.08rem;
    @include sc(0.5rem, #999);
  }

  &__caret {
    flex: none;
    color: #c8c9cc;
    transform: rotate(90deg);
    transition: transform 0.2s;

    &.is-open {
      transform: rotate(-90deg);
    }
  }

  &__preview {
    padding: 0 0.34rem 0.34rem;
    @include sc(0.55rem, #888);
    line-height: 0.82rem;
  }

  &__body {
    padding: 0 0.34rem 0.34rem;
    border-top: 1px solid #f4f4f5;
    padding-top: 0.3rem;
  }

  &__msg {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.3rem;
    @include sc(0.56rem, #999);

    &--run {
      justify-content: flex-start;
      gap: 0.24rem;
      color: #ff9a45;
    }
  }

  &__retry {
    flex: none;
    border: none;
    padding: 0.12rem 0.4rem;
    border-radius: 0.5rem;
    background: #fff1e8;
    color: #ff7a45;
    font-size: 0.54rem;
  }

  &__lines {
    max-height: 16rem;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
  }

  &__full {
    @include sc(0.6rem, #444);
    line-height: 0.95rem;
    white-space: pre-wrap;
  }

  &__foot {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    margin-top: 0.3rem;

    &-tip {
      @include sc(0.5rem, #bbb);
    }
  }
}

.line {
  display: flex;
  gap: 0.3rem;
  padding: 0.12rem 0;
  align-items: baseline;

  &:active {
    background: #f7f8fa;
  }

  &__time {
    flex: none;
    font-style: normal;
    font-family: Menlo, Consolas, monospace;
    font-size: 0.5rem;
    color: $blue;
    min-width: 1.2rem;
  }

  &__text {
    @include sc(0.58rem, #333);
    line-height: 0.85rem;
  }
}

.ellipsis {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
