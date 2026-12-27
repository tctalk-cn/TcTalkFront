<!--
  AiCoverPanel.vue 上传页封面区的「AI 生成封面」弹层。

  为什么要有这个弹层：音频作品卡在封面这一步最常见——手头没有合适的图片，直接不传就只能沿用专辑封面，
  作品在列表里全是一个样子。这里把 AI 创作工作台的封面能力原地搬过来，用户不离开上传流程就能挑一张图。

  与 AI 创作工作台的区别只在"落点"：那边生成完要跳去上传页，这里生成完直接写回封面对应字段。
-->
<template>
  <van-popup
      :show="show"
      position="bottom"
      round
      :style="{height: '86%'}"
      @update:show="onToggle"
  >
    <div class="ai-cover">
      <div class="ai-cover__header">
        <span class="ai-cover__title">AI 生成封面</span>
        <van-icon name="cross" class="ai-cover__close" @click="onToggle(false)"/>
      </div>

      <div class="ai-cover__body">
        <!-- 标题会直接印在封面上，所以必填；默认带上传页已填的作品标题，避免为一张图重打一遍字 -->
        <div class="ai-cover__field">
          <label class="ai-cover__label">封面标题 <span class="req">*</span></label>
          <van-field
              v-model="form.title"
              placeholder="默认用作品标题，也可以改成更短的封面大字"
              maxlength="40"
              clearable
          />
        </div>
        <div class="ai-cover__field">
          <label class="ai-cover__label">一句话简介（选填）</label>
          <van-field
              v-model="form.description"
              type="textarea"
              rows="2"
              autosize
              maxlength="160"
              placeholder="补充内容或情绪，出图会更贴题"
          />
        </div>
        <div class="ai-cover__field">
          <label class="ai-cover__label">风格</label>
          <div class="ai-cover__chips">
            <span
                v-for="s in AI_COVER_STYLES"
                :key="s"
                class="ai-cover__chip"
                :class="{active: (form.style || '不限') === s}"
                @click="selectStyle(s)"
            >{{ s }}</span>
          </div>
        </div>
        <div class="ai-cover__field">
          <label class="ai-cover__label">出图方式</label>
          <div class="ai-cover__chips">
            <span class="ai-cover__chip" :class="{active: mode === 'fast'}" @click="mode = 'fast'">快速排版</span>
            <span class="ai-cover__chip" :class="{active: mode === 'ai'}" @click="mode = 'ai'">AI 插画（慢）</span>
          </div>
          <p class="ai-cover__tip">
            {{ mode === 'fast'
              ? '本机几十秒出 4 张排版封面，标题由前端排版，文字不会出错。'
              : '本机 ComfyUI 逐张绘制插画再叠字，每张要几十秒；不想等就用快速排版。' }}
          </p>
        </div>

        <van-button
            type="primary"
            block
            round
            :loading="loading"
            :loading-text="mode === 'fast' ? '生成排版方案中…' : '出图中…'"
            @click="onGenerate(false)"
        >{{ covers.length ? '重新生成 4 张' : '生成 4 张封面' }}</van-button>

        <div v-if="loading && mode === 'ai'" class="ai-cover__progress">
          <p class="ai-cover__progress-msg">{{ message || '正在准备出图…' }}</p>
          <van-progress :percentage="progress" :show-pivot="false" stroke-width="6" color="#ee5b3f"/>
        </div>
        <p v-else-if="message && !error" class="ai-cover__tip">{{ message }}</p>

        <p v-if="error" class="ai-cover__error">{{ error }}</p>
        <p v-if="broken" class="ai-cover__tip ai-cover__tip--warn">
          AI 插画已经画好了，但图片没取回来（登录态失效或图片接口报错），下面展示的是渐变兜底版。
          重新登录后再生成即可看到真实插画。
        </p>

        <div v-if="covers.length" class="ai-cover__grid">
          <div v-for="(item, index) in covers" :key="index" class="ai-cover__card">
            <div class="ai-cover__thumb">
              <img class="ai-cover__img" :src="images[index]" :alt="item.style"/>
              <!-- 风格名压在图上是半透明小标签，比单独一行文字省空间，也不和按钮抢注意力 -->
              <span v-if="item.style" class="ai-cover__badge">{{ item.style }}</span>
            </div>
            <div class="ai-cover__card-foot">
              <van-button
                  class="ai-cover__pick"
                  type="primary"
                  round
                  block
                  :loading="uploadingIndex === index"
                  loading-text="保存中…"
                  @click="onUse(index)"
              >设为封面</van-button>
            </div>
          </div>
        </div>

        <!-- 换一批做成文字操作：结果区已经有 4 个主按钮，再加一个描边按钮会显得整块很吵 -->
        <div v-if="covers.length" class="ai-cover__refresh" @click="onRefresh">
          <van-icon name="replay"/>
          <span>换一批</span>
        </div>

        <p class="ai-cover__foot">
          挑一张点「设为封面」，会直接填到上传页的封面位置；不想用 AI 也可以关掉，不传封面时沿用专辑封面。
        </p>
      </div>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import {onUnmounted, reactive, ref, watch} from 'vue';
import {showSuccessToast, showToast} from 'vant';
import {
  generateAiCovers,
  submitAiCovers,
  uploadAiCover,
  type AiCoverProposal,
} from '@/api/creation/ai_creation_api.ts';
import {
  AI_COVER_STYLES,
  coverDataUrlToBlob,
  renderAiCover,
  waitAiCoverTask,
} from '@/utils/ai_cover_render.ts';

const props = withDefaults(defineProps<{
  show: boolean;
  /** 上传页已填的作品标题，打开弹层时预填 */
  title?: string;
  /** 上传页已填的简介，打开弹层时预填 */
  description?: string;
  /** 作品标题还没填时用专辑名兜底：有字总比空着更容易出贴切的图 */
  albumName?: string;
}>(), {title: '', description: '', albumName: ''});

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  /** 用户选定一张封面，传出的是已经存进封面桶的可发布地址 */
  (e: 'use', url: string): void;
}>();

const form = reactive({title: '', description: '', style: ''});
/** 出图方式：fast=Canvas 排版（快、稳），ai=ComfyUI 文生图（慢但真插画） */
const mode = ref<'fast' | 'ai'>('fast');
const loading = ref(false);
const error = ref('');
const message = ref('');
const progress = ref(0);
const broken = ref(false);
const covers = ref<AiCoverProposal[]>([]);
const images = ref<string[]>([]);
const uploadingIndex = ref<number | null>(null);
/** 出图轮询的取消句柄：关弹层/组件卸载时要停，别让它在后台一直打任务接口 */
let pollAbort: AbortController | undefined;

/**
 * 选中风格。
 * 「不限」要清成空串：后端把非空 style 当关键词去命中提示词，传「不限」会变成一种具体画风，
 * 4 张方案会趋同。再点一次已选中的标签视为取消。
 */
function selectStyle(s: string) {
  const target = s === '不限' ? '' : s;
  form.style = form.style === target ? '' : target;
}

function onToggle(open: boolean) {
  // 弹层靠右上角关闭时也走这里：show 由父组件持有，必须显式回传
  emit('update:show', open);
  if (!open) {
    pollAbort?.abort();
    pollAbort = undefined;
  }
}

// 打开时把上传页已填的标题/简介带进来。
// 标题只在"用户没手改过"时跟随上传页的最新值（用 lastPrefill 判断），改过就尊重用户的输入
let lastPrefill = '';
watch(() => props.show, (open) => {
  if (!open) return;
  error.value = '';
  const titlePrefill = (props.title || props.albumName || '').slice(0, 40);
  if (!form.title.trim() || form.title === lastPrefill) {
    form.title = titlePrefill;
  }
  lastPrefill = titlePrefill;
  if (!form.description.trim()) {
    form.description = props.description || '';
  }
});

/** 统一请求体：标题已在上层校验过，风格「不限」转空串 */
function payload() {
  return {
    title: form.title.trim(),
    description: form.description.trim(),
    style: form.style,
  };
}

function resetResult() {
  pollAbort?.abort();
  pollAbort = new AbortController();
  loading.value = true;
  error.value = '';
  message.value = '';
  progress.value = 0;
  broken.value = false;
  covers.value = [];
  images.value = [];
}

/** 生成封面：快速排版一步出图，AI 插画要先提交任务再轮询（进度条给到真实百分比） */
async function onGenerate(refresh: boolean) {
  if (!form.title.trim()) {
    showToast('请先填写封面标题');
    return;
  }
  if (loading.value) return;
  resetResult();
  const controller = pollAbort;
  try {
    if (mode.value === 'fast') {
      message.value = refresh ? '正在换一批排版…' : '本地模型生成排版方案中…';
      const data = await generateAiCovers({...payload(), refresh});
      covers.value = data;
      const rendered = await Promise.all(data.map((p) => renderAiCover(p, '', 0)));
      images.value = rendered.map((r) => r.url);
      // 出图成功后把过程文案清掉，否则「生成中…」会一直挂在结果上方让人以为还在跑
      message.value = '';
      if (refresh) showSuccessToast('已换一批');
    } else {
      const task = await submitAiCovers(payload());
      progress.value = task.progress;
      message.value = task.message;
      const finished = await waitAiCoverTask(task.taskId, (p) => {
        progress.value = p.progress;
        message.value = p.message;
      }, controller?.signal);
      covers.value = finished.proposals || [];
      message.value = finished.message;
      const rendered = await Promise.all(
        (finished.proposals || []).map((p, i) => renderAiCover(p, finished.taskId, i)),
      );
      if (rendered.some((r) => r.imageMissing)) broken.value = true;
      images.value = rendered.map((r) => r.url);
    }
  } catch (e: any) {
    error.value = e?.message || '封面生成失败，请稍后重试';
  } finally {
    loading.value = false;
  }
}

/** 换一批：沿用当前标题/风格重生成，正在出图时忽略点击（避免用户连点排队） */
function onRefresh() {
  if (loading.value) return;
  void onGenerate(true);
}

/** 选定某张候选：转 Blob 存进封面桶，回传可发布地址后由上传页填进封面字段 */
async function onUse(index: number) {
  const url = images.value[index];
  if (!url) return;
  uploadingIndex.value = index;
  try {
    const blob = await coverDataUrlToBlob(url);
    const finalUrl = await uploadAiCover(blob);
    emit('use', finalUrl);
    showSuccessToast('已设为封面');
    onToggle(false);
  } catch (e: any) {
    showToast(e?.message || '封面保存失败，请重试');
  } finally {
    uploadingIndex.value = null;
  }
}

onUnmounted(() => {
  pollAbort?.abort();
});
</script>

<style scoped lang="scss">
.ai-cover {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #fff;

  &__header {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.85rem 1rem;
    border-bottom: 1px solid #f2f2f2;
  }

  &__title {
    font-size: 0.95rem;
    font-weight: 600;
    color: #222;
  }

  &__close {
    font-size: 1rem;
    color: #999;
  }

  &__body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0.8rem 1rem 1.4rem;
  }

  &__field {
    margin-bottom: 0.9rem;

    .van-cell {
      padding: 0.5rem 0.6rem;
      border-radius: 0.5rem;
      background: #f8f8f8;
    }
  }

  &__label {
    display: block;
    margin-bottom: 0.35rem;
    font-size: 0.78rem;
    color: #666;

    .req {
      color: #ee5b3f;
    }
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }

  &__chip {
    padding: 0.3rem 0.7rem;
    border-radius: 1rem;
    border: 1px solid #ececec;
    background: #fafafa;
    color: #666;
    font-size: 0.72rem;

    &.active {
      border-color: #ee5b3f;
      background: #fff3ec;
      color: #ee5b3f;
      font-weight: 500;
    }
  }

  &__tip {
    margin: 0.45rem 0 0;
    font-size: 0.66rem;
    line-height: 1.5;
    color: #a8a8a8;

    &--warn {
      color: #d9822b;
    }
  }

  &__error {
    margin: 0.5rem 0 0;
    font-size: 0.72rem;
    color: #e34d59;
    line-height: 1.5;
  }

  &__progress {
    margin-top: 0.6rem;
  }

  &__progress-msg {
    margin: 0 0 0.4rem;
    font-size: 0.7rem;
    color: #999;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 0.75rem 0.6rem;
    margin-top: 0.9rem;
  }

  &__card {
    display: flex;
    flex-direction: column;
    border-radius: 0.7rem;
    overflow: hidden;
    background: #fff;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.07);
  }

  &__thumb {
    position: relative;
    line-height: 0;
  }

  &__img {
    display: block;
    width: 100%;
    aspect-ratio: 3 / 4;
    object-fit: cover;
    background: #eee;
  }

  // 风格名做成图上小标签：白字压在插画上要底衬，否则亮色封面看不清
  &__badge {
    position: absolute;
    left: 0.45rem;
    top: 0.45rem;
    padding: 0.12rem 0.45rem;
    border-radius: 1rem;
    background: rgba(0, 0, 0, 0.38);
    color: #fff;
    font-size: 0.62rem;
    line-height: 1.5;
    backdrop-filter: blur(2px);
  }

  &__card-foot {
    padding: 0.4rem 0.45rem 0.45rem;
  }

  // 整张卡片只有一个主操作：按钮铺满卡宽，高度和字号都比 size=mini 大一档，避免"小红块"式的局促感
  &__pick {
    height: 1.7rem;
    font-size: 0.74rem;
    border: none;
  }

  &__refresh {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    margin-top: 0.9rem;
    padding: 0.3rem;
    font-size: 0.76rem;
    color: #ee5b3f;
  }

  &__foot {
    margin: 0.8rem 0 0;
    font-size: 0.68rem;
    line-height: 1.5;
    color: #b0b0b0;
  }
}
</style>
