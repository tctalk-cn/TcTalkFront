<template>
  <div
      class="show-card"
      :class="[`is-${layout}`, {'is-video': isVideo, 'is-active': active, 'is-playing': playing}]"
      @click="handlePlay"
  >
    <!-- 列表版：有封面就左缩略图 + 集数徽标，没有封面退回序号方块；当前曲目把徽标换成波形/暂停 -->
    <template v-if="layout === 'list'">
      <div v-if="coverUrl && !coverFailed" class="show-card__thumb">
        <img :src="coverUrl" :alt="title" loading="lazy" @error="coverFailed = true"/>
        <span class="show-card__thumb-badge">
          <span v-if="active" class="show-card__wave">
            <template v-if="playing"><i/><i/><i/></template>
            <van-icon v-else name="pause"/>
          </span>
          <template v-else-if="index !== undefined">{{ index + 1 }}</template>
        </span>
      </div>
      <div v-else class="show-card__index">
        <span v-if="active" class="show-card__wave">
          <template v-if="playing"><i/><i/><i/></template>
          <van-icon v-else name="pause"/>
        </span>
        <span v-else-if="index !== undefined" class="show-card__index-num">{{ index + 1 }}</span>
        <van-icon v-else :name="isVideo ? 'video-o' : 'music-o'"/>
      </div>
    </template>

    <!-- 封面：列表版不展示大图，卡片版封面在上 -->
    <div v-if="layout !== 'list'" class="show-card__cover">
      <img
          v-if="coverUrl && !coverFailed"
          class="show-card__img"
          :src="coverUrl"
          :alt="title"
          loading="lazy"
          @error="coverFailed = true"
      />
      <div v-else class="show-card__fallback">
        <van-icon :name="isVideo ? 'video-o' : 'music-o'"/>
      </div>

      <span v-if="durationInMs" class="show-card__duration">{{ durationText }}</span>

      <span v-if="isVideo" class="show-card__play">
        <van-icon name="play"/>
      </span>
    </div>

    <!-- 右侧信息 -->
    <div class="show-card__body">
      <div class="show-card__head">
        <h3 class="show-card__title">{{ title || '未命名节目' }}</h3>
        <span v-if="!readonly" class="show-card__more" @click.stop="showMoreDialog = true">
          <van-icon name="ellipsis"/>
        </span>
      </div>

      <p class="show-card__desc">{{ description || '暂无简介' }}</p>

      <div class="show-card__meta">
        <!-- 播放态胶囊放在 meta 行，不占标题宽度，长标题不会被挤成省略号 -->
        <span v-if="active" class="show-card__live" :class="{'is-paused': !playing}">{{ playing ? '正在播放' : '已暂停' }}</span>
        <span v-if="pin2Top" class="chip chip--pin">置顶</span>
        <span v-if="statusBadge" class="chip" :class="statusBadgeCls">{{ statusBadge }}</span>
        <span v-if="payBadge" class="chip" :class="payBadge.cls">
          <van-icon :name="payBadge.icon"/>{{ payBadge.text }}
        </span>
        <span class="chip">{{ isVideo ? '视频' : '音频' }}</span>
        <span v-if="showPlayCount" class="meta-item">
          <van-icon name="play-circle-o"/>
          {{ useNumberFormat(playCount || 0) }}
        </span>
        <span v-if="showCommentCount" class="meta-item">
          <van-icon name="chat-o"/>
          {{ useNumberFormat(commentCount || 0) }}
        </span>
        <span class="meta-item meta-item--date">{{ displayDate }}</span>
      </div>
    </div>

  <!--更多操作：底部动作面板（原来是写死 60% 高的空白弹层，只有几行字，空一大片）-->
  <van-popup
      v-if="!readonly"
      v-model:show="showMoreDialog"
      teleport="body"
      round
      position="bottom"
      safe-area-inset-bottom
      class="show-actions"
  >
    <!-- 头部交代"你正要操作哪一条"，避免列表里点错作品还不自知 -->
    <div class="show-actions__head">
      <p class="show-actions__title">{{ title || '未命名节目' }}</p>
      <div class="show-actions__sub">
        <span class="chip">{{ isVideo ? '视频' : '音频' }}</span>
        <span v-if="pin2Top" class="chip chip--pin">已置顶</span>
        <span v-if="displayDate" class="show-actions__date">{{ displayDate }}</span>
      </div>
    </div>

    <div class="show-actions__group">
      <button v-if="!hidePin && !pin2Top" type="button" class="show-actions__item" @click="handlePin2Top">
        <van-icon name="back-top" class="show-actions__icon"/>
        <span class="show-actions__label">置顶到专辑首位</span>
      </button>
      <button type="button" class="show-actions__item" @click="handleEdit">
        <van-icon name="edit" class="show-actions__icon"/>
        <span class="show-actions__label">{{ statusBadge ? '继续编辑' : '编辑作品' }}</span>
      </button>
      <button v-if="!hidePin" type="button" class="show-actions__item" :disabled="!playUrl"
              @click="handleDownload">
        <van-icon name="down" class="show-actions__icon"/>
        <span class="show-actions__label">下载原文件</span>
        <span v-if="!playUrl" class="show-actions__hint">暂无可下载文件</span>
      </button>
      <button type="button" class="show-actions__item show-actions__item--danger" @click="handleDelete">
        <van-icon name="delete-o" class="show-actions__icon"/>
        <span class="show-actions__label">删除作品</span>
      </button>
    </div>

    <button type="button" class="show-actions__cancel" @click="showMoreDialog = false">取消</button>
  </van-popup>
  </div>
</template>

<script setup lang="ts">
import {useFormatDuring, useNumberFormat} from "@/utils/number.ts";
import {formatDate} from "@/utils/date.ts";
import {computed, ref} from "vue";
import {showToast, closeToast} from "vant";
import {useRouter} from "vue-router";
import {Pages} from "@/router/pages.ts";
import {useMediaDownloadInfo} from "@/api/creation/media_download_api.ts";

const router = useRouter();

const props = defineProps<{
  playCount?: number
  commentCount?: number
  title?: string
  description?: string
  coverUrl?: string
  // 作品ID：下载原文件要向服务端申请短期签名地址，必须带 id（源文件在私有桶里，不能拼 URL 直连）
  mediaId?: number | string
  // 源文件地址：仅用于判断"有没有可下载的源文件"（按钮可用态），实际下载走后端签名
  playUrl?: string
  showPlayCount?: boolean
  showCommentCount?: boolean
  onPlay?: () => void,
  onPin2Top?: () => void;
  mediaType: number,
  createTime?: string,
  durationInMs?: number,
  pin2Top?: boolean,
  onEdit?: () => void;
  onDelete?: () => void;
  // C 端消费页只读展示时隐藏置顶/编辑/删除入口
  readonly?: boolean;
  // row=左图右文（默认），card=封面在上，list=序号清单
  layout?: 'row' | 'card' | 'list';
  index?: number;
  // 播放鉴权结果：FULL / TRAIL / DENY，用于展示「锁 / 试听」角标
  payAuthType?: string;
  // 稿件状态角标文案（草稿 / 上传中），由稿件管理/专辑草稿场景传入
  statusBadge?: string;
  statusBadgeCls?: string;
  // 草稿没有置顶/下载语义，隐藏这两项
  hidePin?: boolean;
  // 是否是播放器里的当前曲目（高亮整行，序号位换成波形）
  active?: boolean;
  // 当前曲目是否真在播放：true 走跳动波形，false 显示暂停图标
  playing?: boolean;
}>();

const showMoreDialog = ref(false);
const coverFailed = ref(false);

const isVideo = computed(() => props.mediaType === 0);

// 付费标识：DENY 显示锁，TRAIL 显示试听
const payBadge = computed(() => {
  if (props.payAuthType === 'DENY') {
    return {text: '付费', icon: 'lock', cls: 'chip--pay'};
  }
  if (props.payAuthType === 'TRAIL') {
    return {text: '试听', icon: 'volume-o', cls: 'chip--trial'};
  }
  return null;
});

const durationText = computed(() => useFormatDuring((props.durationInMs || 0) / 1000));

const displayDate = computed(() => {
  return props.createTime ? formatDate(new Date(props.createTime), 'yyyy-MM-dd') : '';
});

const handlePlay = () => {
  props.onPlay?.();
}

// 置顶：成功后要不要刷新列表、提示什么，交给调用方决定（只有它知道列表怎么重排），
// 这里只负责收起面板。原来的写法是无条件 toast"已置顶"，接口失败也照样提示成功，作者会以为置顶没生效
const handlePin2Top = () => {
  showMoreDialog.value = false;
  props.onPin2Top?.();
}

const handleEdit = () => {
  showMoreDialog.value = false;
  props.onEdit?.();
}

const handleDelete = () => {
  showMoreDialog.value = false;
  props.onDelete?.();
}

// 下载原文件（会员专享，只有作者本人能走通）
// 流程：先向后端申请签名地址 → 拿到短时效 URL 再取 blob 落盘。
// 为什么不直接用 playUrl：源文件在私有桶里，裸地址直连会 403；后端还要校验作者身份与会员权益。
// 也不直接用 a[href]：对象存储与站点不同源，a[download] 会被忽略、变成导航播放，所以先 fetch 成 blob。
const downloading = ref(false);

/**
 * 兜底文件名：后端没给 fileName 时按 URL 扩展名 + 作品标题拼一个。
 *
 * @param url 下载地址
 */
const fileNameOf = (url: string) => {
  const matched = /\.([A-Za-z0-9]{1,8})(?:[?#]|$)/.exec(url || '');
  const ext = (matched ? matched[1] : (isVideo.value ? 'mp4' : 'mp3')).toLowerCase();
  // 文件名里不能有路径分隔符和 Windows 保留字符，标题里的斜杠/冒号一律替换掉
  const base = (props.title || '作品').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 60);
  return `${base}.${ext}`;
}

const handleDownload = async () => {
  if (downloading.value) {
    return;
  }
  // 没有作品 id 就没法申请签名地址（草稿、外部调用方可能没传）
  if (props.mediaId === undefined || props.mediaId === null || props.mediaId === '') {
    showToast('缺少作品信息，无法下载');
    return;
  }
  downloading.value = true;
  showToast({type: 'loading', message: '正在准备文件…', duration: 0});
  try {
    const res = await useMediaDownloadInfo(props.mediaId);
    const info = res?.data;
    if (!info?.allowed || !info.downloadUrl) {
      closeToast();
      // needVip=true 表示"不是会员"：直接引导去购买会员页，而不是让他反复点
      if (info?.needVip) {
        showMoreDialog.value = false;
        showToast(info.message || '源文件下载为会员专享');
        router.push({name: Pages.vipCard});
        return;
      }
      showToast(info?.message || '暂时无法下载该文件');
      return;
    }
    const resp = await fetch(info.downloadUrl);
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const blob = await resp.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    // 文件名由后端按"作品标题 + 源文件扩展名"给出，前端不再猜
    link.download = info.fileName || fileNameOf(info.downloadUrl);
    document.body.appendChild(link);
    link.click();
    link.remove();
    // 立刻 revoke 会让部分浏览器取消下载，等下载真正开始后再释放
    setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
    showMoreDialog.value = false;
    closeToast();
    showToast('已开始下载');
  } catch (e) {
    // 签名地址本身可直连，取 blob 失败（多为对象存储未配 CORS）就交给浏览器处理
    console.warn('下载失败：', e);
    closeToast();
    showToast('下载失败，请稍后重试');
  } finally {
    downloading.value = false;
  }
}
</script>

<style lang="scss" scoped>
/* 说明：本项目 1rem = 16px，故统一用 px：标题 14~15px、正文 12.5~13px、角标 11px */
.show-card {
  display: flex;
  align-items: stretch;
  gap: 12px;
  padding: 12px;
  margin: 0 12px 10px;
  background: #fff;
  border-radius: 14px;
  border: 1px solid #eceef2;
  box-shadow: 0 2px 10px rgba(17, 35, 60, 0.05);
  transition: transform 0.12s ease, box-shadow 0.12s ease;

  &:active {
    transform: scale(0.995);
    box-shadow: 0 1px 6px rgba(17, 35, 60, 0.06);
  }

  &__cover {
    position: relative;
    flex: none;
    width: 96px;
    aspect-ratio: 16 / 9;
    align-self: center;
    border-radius: 10px;
    overflow: hidden;
    background: linear-gradient(135deg, #eef4fd, #e2ebfa);
    box-shadow: 0 2px 8px rgba(31, 35, 41, 0.1);

    .show-card__img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }

  &__fallback {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;

    .van-icon {
      color: #a8c6ee;
      font-size: 20px;
    }
  }

  &__duration {
    position: absolute;
    right: 4px;
    bottom: 4px;
    padding: 0 5px;
    border-radius: 5px;
    background: rgba(17, 24, 39, 0.66);
    color: #fff;
    font-size: 10.5px;
    line-height: 16px;
    font-variant-numeric: tabular-nums;
    backdrop-filter: blur(2px);
  }

  &__play {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 26px;
    height: 26px;
    margin: -13px 0 0 -13px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: rgba(17, 24, 39, 0.42);
    border: 1px solid rgba(255, 255, 255, 0.65);
    backdrop-filter: blur(2px);

    .van-icon {
      color: #fff;
      font-size: 12px;
      margin-left: 1px;
    }
  }

  &__body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  &__head {
    display: flex;
    align-items: flex-start;
    gap: 6px;
  }

  &__title {
    flex: 1;
    min-width: 0;
    margin: 0;
    color: #1f2329;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.45;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }

  &__more {
    flex: none;
    padding: 0 2px;
    margin: -2px -2px 0 0;
    color: #aab0b8;
    cursor: pointer;

    .van-icon {
      font-size: 16px;
    }

    &:active {
      color: #6b7280;
    }
  }

  &__desc {
    margin: 5px 0 0;
    color: #8b929e;
    font-size: 12.5px;
    line-height: 1.5;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: auto;
    padding-top: 8px;
    overflow: hidden;
  }
}

.chip {
  flex: none;
  padding: 1px 6px;
  border-radius: 5px;
  background: #f4f6f9;
  color: #8b929e;
  font-size: 11px;
  line-height: 1.6;

  &--pin {
    background: #fff1ea;
    color: #ee5b3f;
    font-weight: 600;
  }

  /* 付费专享：锁标识 */
  &--pay {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    background: #fff4e6;
    color: #d9822b;
  }

  /* 可试听：试听标识 */
  &--trial {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    background: #eaf5ff;
    color: #2f7fd8;
  }

  /* 草稿：灰底；上传中：橙底 */
  &--draft {
    background: #f2f3f5;
    color: #86909c;
  }

  &--uploading {
    background: #fff4e6;
    color: #d9822b;
  }

  /* 上次听到：比播放中更弱的一档，提示"可以接着这里听" */
  &--last {
    background: #eef4fb;
    color: #4a6a8a;
  }
}

.meta-item {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: #9aa0a8;
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;

  .van-icon {
    font-size: 13px;
    color: #b6bcc4;
  }

  &--date {
    margin-left: auto;
    color: #b0b6be;
  }
}

@media (max-width: 360px) {
  .meta-item--date {
    display: none;
  }
}

/* 列表版缩略图：有封面时用 44px 小图 + 左下角集数徽标，比纯数字序号更有内容感 */
.show-card__thumb {
  position: relative;
  flex: none;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  overflow: hidden;
  background: linear-gradient(135deg, #eef4fd, #e2ebfa);
  box-shadow: 0 3px 10px rgba(31, 35, 41, 0.12);

  img {
    width: 100%;
    height: 100%;
    display: block;
    object-fit: cover;
  }

  &-badge {
    position: absolute;
    left: 0;
    top: 0;
    min-width: 16px;
    height: 16px;
    padding: 0 3px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 0 0 8px 0;
    background: rgba(17, 24, 39, 0.62);
    color: #fff;
    font-size: 9.5px;
    font-weight: 700;
    line-height: 1;
    font-variant-numeric: tabular-nums;
    backdrop-filter: blur(2px);
  }

  .show-card__wave {
    height: 9px;

    i {
      width: 2px;
    }
  }
}

/* 正在播放那一集的缩略图：品牌描边 + 暖光，整行里最亮的一点 */
.show-card.is-active .show-card__thumb {
  box-shadow: 0 4px 12px rgba(238, 91, 63, 0.35), 0 0 0 2px rgba(238, 91, 63, 0.55);

  .show-card__thumb-badge {
    background: linear-gradient(140deg, #ff8a4c 0%, #ee5b3f 100%);
  }
}

/* 列表版序号：有 index 时显示集数，否则显示媒介图标；当前曲目整块换成品牌渐变 + 波形 */
.show-card__index {
  position: relative;
  flex: none;
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  background: linear-gradient(140deg, #fff6f2 0%, #fff0e9 100%);
  color: #ee5b3f;
  transition: background 0.16s ease, color 0.16s ease;

  .van-icon {
    font-size: 15px;
  }
}

.show-card__index-num {
  font-size: 13.5px;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

/* 播放中波形：三根竖条错峰跳动，比一个静态喇叭更有"正在响"的感觉 */
.show-card__wave {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 2px;
  height: 14px;

  i {
    width: 2.5px;
    height: 100%;
    border-radius: 2px;
    background: currentColor;
    transform-origin: bottom center;
    animation: show-wave 0.9s ease-in-out infinite;

    &:nth-child(1) { animation-delay: -0.2s; }
    &:nth-child(2) { animation-delay: -0.5s; }
    &:nth-child(3) { animation-delay: -0.05s; }
  }

  .van-icon {
    font-size: 13px;
  }
}

@keyframes show-wave {
  0%, 100% { transform: scaleY(0.4); }
  50% { transform: scaleY(1); }
}

.show-card.is-card {
  flex-direction: column;
  gap: 8px;
  height: 100%;
  padding: 10px 10px 12px;

  & .show-card__cover {
    width: 100%;
    align-self: stretch;
    border-radius: 10px;
  }

  & .show-card__title {
    flex: 1;
    min-width: 0;
    min-height: 2.8em;
    font-size: 14px;
  }

  & .show-card__desc {
    font-size: 12px;
    margin-top: 4px;
  }
}

.show-card.is-list {
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 16px;
  border-color: #eef0f4;
  box-shadow: 0 3px 14px rgba(17, 35, 60, 0.05);

  & .show-card__title {
    font-size: 15px;
    font-weight: 600;
    letter-spacing: 0.1px;
    -webkit-line-clamp: 1;
  }

  & .show-card__desc {
    display: none;
  }

  & .show-card__meta {
    padding-top: 6px;
  }
}

/* 正在播放这一集：左侧品牌竖条 + 暖色渐变底 + 序号位换成波形，一眼能从列表里挑出来 */
.show-card.is-list.is-active {
  background: linear-gradient(100deg, #fff7f3 0%, #fffdfb 62%, #ffffff 100%);
  border-color: #ffdccf;
  box-shadow: 0 6px 18px rgba(238, 91, 63, 0.14);

  &::before {
    content: '';
    position: absolute;
    left: 0;
    top: 14px;
    bottom: 14px;
    width: 3px;
    border-radius: 0 3px 3px 0;
    background: linear-gradient(180deg, #ff9a5c 0%, #ee5b3f 100%);
  }

  & .show-card__index {
    background: linear-gradient(140deg, #ff8a4c 0%, #ee5b3f 100%);
    color: #fff;
    box-shadow: 0 4px 10px rgba(238, 91, 63, 0.3);
  }

  & .show-card__title {
    color: #d9432c;
    font-weight: 700;
  }
}

/* 列表行需要相对定位，左侧竖条才能贴边 */
.show-card.is-list {
  position: relative;
}

/* 标题右侧的状态胶囊：正在播放用品牌色，"已暂停"退成中性灰蓝，不让人误以为出问题 */
.show-card__live {
  flex: none;
  padding: 1px 7px;
  border-radius: 999px;
  background: #ffece4;
  color: #ee5b3f;
  font-size: 10.5px;
  font-weight: 700;
  line-height: 16px;
  white-space: nowrap;

  &.is-paused {
    background: #eef1f6;
    color: #6b7381;
  }
}

/* 底部动作面板：头部说明 + 分组列表 + 独立取消按钮。
   高度随内容走（原来写死 60%，4 行字占满一屏，下面全空），危险操作用红色单列一行 */
.show-actions {
  background: #f5f6f8;
  overflow: hidden;
  /* 底部留安全区，iPhone 上没有这条,"取消"会被小白条压住 */
  padding-bottom: calc(8px + env(safe-area-inset-bottom));

  &__head {
    padding: 16px 18px 12px;
    background: #fff;
    border-bottom: 1px solid #f0f1f4;
  }

  &__title {
    margin: 0;
    color: #1f2329;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.4;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }

  &__sub {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 8px;
  }

  &__date {
    margin-left: auto;
    color: #b0b6be;
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
  }

  &__group {
    margin-top: 8px;
    background: #fff;
    border-radius: 14px;
    overflow: hidden;
  }

  &__item {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 0 18px;
    height: 52px;
    border: 0;
    border-bottom: 1px solid #f4f5f7;
    background: #fff;
    color: #1f2329;
    font-size: 15px;
    text-align: left;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;

    &:last-child {
      border-bottom: 0;
    }

    &:active {
      background: #f7f8fa;
    }

    &:disabled {
      color: #b7bcc3;
      cursor: not-allowed;
    }

    &--danger {
      color: #e5484d;
    }
  }

  &__icon {
    flex: none;
    font-size: 18px;
    color: #6b7280;
  }

  &__item--danger &__icon {
    color: #e5484d;
  }

  &__label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__hint {
    flex: none;
    color: #b7bcc3;
    font-size: 12px;
  }

  &__cancel {
    width: 100%;
    height: 50px;
    margin-top: 8px;
    padding: 0 18px;
    border: 0;
    background: #fff;
    color: #4e5969;
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;

    &:active {
      background: #f7f8fa;
    }
  }
}
</style>
