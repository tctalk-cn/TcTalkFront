<!-- QuickCompose.vue 一键成片：模板套用 + 多素材混剪 + 转场 + 背景音乐 -->
<template>
  <div class="quick-compose">
    <van-nav-bar
        title="一键成片"
        left-arrow
        fixed
        placeholder
        @click-left="goBack"
    />

    <!-- 顶部说明 -->
    <div class="qc-hero">
      <div class="qc-hero__text">
        <p class="qc-hero__title">选个模板，挑几个素材，一键出片</p>
        <p class="qc-hero__desc">自动统一画幅、加转场与镜头运动，铺上背景音乐，直接可发布</p>
      </div>
      <div class="qc-hero__badge">{{ clips.length }}/{{ MAX_CLIPS }}</div>
    </div>

    <!-- 成片模板：点一张卡片就把画幅/转场/调色/节奏/音乐情绪整套套上 -->
    <section class="qc-card">
      <div class="qc-card__head">
        <span class="qc-card__title">成片模板</span>
        <span class="qc-card__hint">{{ presetsLoading ? '加载中…' : `${filteredPresets.length} 个模板` }}</span>
      </div>
      <!-- 模板按适用分类过滤：运营给模板配了分类，这里就能按分类挑 -->
      <div v-if="presetCategories.length" class="qc-tpl__cats">
        <span
            class="qc-tpl__cat"
            :class="{active: !activeCategory}"
            @click="activeCategory = ''"
        >全部</span>
        <span
            v-for="cat in presetCategories"
            :key="cat"
            class="qc-tpl__cat"
            :class="{active: activeCategory === cat}"
            @click="activeCategory = cat"
        >{{ cat }}</span>
      </div>
      <div class="qc-tpl">
        <div
            class="qc-tpl__item"
            :class="{active: !selectedPresetId}"
            @click="clearPreset"
        >
          <div class="qc-tpl__cover qc-tpl__cover--none">
            <van-icon name="setting-o" size="1.1rem"/>
          </div>
          <span class="qc-tpl__name">自选</span>
          <span class="qc-tpl__tip">手动调</span>
        </div>
        <div
            v-for="tpl in filteredPresets"
            :key="tpl.id"
            class="qc-tpl__item"
            :class="{active: selectedPresetId === tpl.id}"
            @click="applyPreset(tpl)"
        >
          <div class="qc-tpl__cover" :style="coverStyle(tpl)">
            <img
                v-if="tpl.coverUrl && !coverFailures.has(tpl.id)"
                :src="tpl.coverUrl"
                alt=""
                @error="markCoverFailed(tpl.id)"
            />
            <!-- 没有封面或图片挂了就退回渐变+名字，卡片不至于开天窗 -->
            <span v-if="!tpl.coverUrl || coverFailures.has(tpl.id)" class="qc-tpl__cover-text">
              <van-icon :name="presetIcon(tpl)"/>
              {{ tpl.name }}
            </span>
            <span v-if="tpl.badge" class="qc-tpl__badge">{{ tpl.badge }}</span>
            <van-icon v-if="selectedPresetId === tpl.id" name="success" class="qc-tpl__check"/>
          </div>
          <span class="qc-tpl__name">{{ tpl.name }}</span>
          <span class="qc-tpl__tip">{{ tpl.segmentSeconds }}s · {{ lookName(tpl.look) }}</span>
        </div>
      </div>
      <p class="qc-tip">{{ activePreset ? activePreset.intro : '模板会把画幅、转场、节奏、调色和音乐情绪一次配好，挑好后下面还能继续微调' }}</p>
    </section>

    <!-- 素材 -->
    <section class="qc-card">
      <div class="qc-card__head">
        <span class="qc-card__title">素材</span>
        <span class="qc-card__hint">按顺序拼接，可左右调序</span>
      </div>
      <div class="qc-clips">
        <div v-for="(clip, index) in clips" :key="clip.uid" class="qc-clip">
          <img v-if="clip.kind === 'image'" :src="clip.url" alt=""/>
          <video v-else :src="clip.url + '#t=0.1'" preload="metadata" muted playsinline></video>
          <span class="qc-clip__index">{{ index + 1 }}</span>
          <span
              class="qc-clip__sub"
              :class="{filled: !!clip.subtitle}"
              @click.stop="openSubEditor(index)"
          >
            <van-icon name="font-o"/>
            {{ clip.subtitle ? clip.subtitle.text.slice(0, 5) : '字幕' }}
          </span>
          <span class="qc-clip__badge">{{ clipLabel(clip) }}</span>
          <span class="qc-clip__motion">{{ motionLabel(index) }}</span>
          <span class="qc-clip__del" @click="removeClip(index)"><van-icon name="cross"/></span>
          <div class="qc-clip__move">
            <van-icon name="arrow-left" @click.stop="moveClip(index, -1)"/>
            <van-icon name="arrow" @click.stop="moveClip(index, 1)"/>
          </div>
        </div>
        <van-uploader
            v-if="clips.length < MAX_CLIPS"
            multiple
            accept="video/*,image/*"
            :after-read="onPick"
        >
          <div class="qc-add">
            <van-icon name="plus" size="1.1rem"/>
            <span>添加素材</span>
            <em>视频 / 图片</em>
          </div>
        </van-uploader>
      </div>
      <p v-if="!clips.length" class="qc-empty">先加两个素材试试，图片和视频可以混着来</p>
    </section>

    <!-- 画幅与风格 -->
    <section class="qc-card">
      <div class="qc-card__head">
        <span class="qc-card__title">画面</span>
        <span class="qc-card__hint">{{ activePreset ? `${activePreset.name} · 可微调` : '比例与调色只影响成片' }}</span>
      </div>

      <div class="qc-row">
        <span class="qc-row__label">画幅</span>
        <div class="qc-chips">
          <span
              v-for="item in ratios"
              :key="item.value"
              class="qc-chip"
              :class="{active: ratio === item.value}"
              @click="ratio = item.value"
          >{{ item.label }}</span>
        </div>
      </div>

      <div class="qc-row qc-row--wrap">
        <span class="qc-row__label">风格</span>
        <div class="qc-styles">
          <div
              v-for="item in styles"
              :key="item.key"
              class="qc-style"
              :class="{active: activeStyleKey === item.key}"
              @click="applyStyle(item)"
          >
            <span class="qc-style__dot" :style="{background: item.color}"/>
            <span class="qc-style__name">{{ item.name }}</span>
          </div>
        </div>
      </div>

      <div class="qc-row">
        <span class="qc-row__label">单段时长</span>
        <van-slider
            v-model="segmentSeconds"
            class="qc-slider"
            :min="2"
            :max="8"
            :step="1"
            bar-height="3px"
            active-color="#ee5b3f"
        />
        <span class="qc-row__value">{{ segmentSeconds }}s</span>
      </div>
      <p class="qc-tip">图片按这个时长停留，视频超出部分自动裁掉；模板会给每段配上不同的镜头运动</p>
    </section>

    <!-- 背景音乐 -->
    <section class="qc-card">
      <div class="qc-card__row" @click="showBgmPicker = true">
        <span class="qc-card__title qc-card__title--inline">背景音乐</span>
        <div class="qc-card__value">
          <template v-if="selectedBgm">
            <span class="qc-dot" :style="{background: selectedBgm.coverColor}"/>
            <span class="qc-bgm-name">{{ selectedBgm.name }}</span>
            <span class="qc-bgm-mood">{{ selectedBgm.mood }}</span>
          </template>
          <span v-else-if="activePreset?.bgmCategory" class="qc-bgm-auto">自动配{{ activePreset.bgmCategory }}</span>
          <span v-else class="qc-placeholder">去音乐库挑一首</span>
          <van-icon name="arrow" class="qc-arrow"/>
        </div>
      </div>
      <div v-if="selectedBgm" class="qc-bgm-panel">
        <div class="qc-row qc-row--tight">
          <span class="qc-row__label">音乐音量</span>
          <van-slider
              v-model="bgmVolume"
              class="qc-slider"
              :min="0"
              :max="1"
              :step="0.05"
              bar-height="3px"
              active-color="#ee5b3f"
          />
          <span class="qc-row__value">{{ Math.round(bgmVolume * 100) }}%</span>
        </div>
        <div class="qc-bgm-actions">
          <span class="qc-bgm-actions__tip">音乐自动循环到成片结束</span>
          <span class="qc-bgm-actions__clear" @click.stop="selectedBgm = null">不用音乐</span>
        </div>
      </div>
      <p v-else-if="activePreset?.bgmCategory" class="qc-tip">
        没有手动选音乐时，会按模板自动挑一首「{{ activePreset.bgmCategory }}」风格的曲子，不想用的话进去挑一首或点「不用音乐」
      </p>
      <p v-else class="qc-tip">不选音乐也能出片，素材会合成一条无声成片</p>
    </section>

    <!-- 标题与字体 -->
    <section class="qc-card">
      <van-field
          v-model="title"
          label="片头标题"
          placeholder="选填，会压在画面顶部"
          maxlength="24"
          show-word-limit
      />
      <div class="qc-row qc-row--wrap">
        <span class="qc-row__label">字体</span>
        <div class="qc-fonts">
          <span
              v-for="font in fonts"
              :key="font.key"
              class="qc-font"
              :style="{fontFamily: font.family}"
              :class="{active: fontKey === font.key}"
              @click="fontKey = font.key"
          >{{ font.name }}</span>
        </div>
      </div>
      <p class="qc-tip">
        标题和没单独设字体的字幕都用这个字体；点素材上的「字幕」可以给每一段单独写文案、单独挑字体
      </p>
    </section>

    <div class="qc-summary">
      预计成片 <b>{{ estimateSeconds.toFixed(0) }} 秒</b> · {{ clips.length }} 个素材 · {{ ratioLabel }}
      <template v-if="subtitleCount"> · {{ subtitleCount }} 段字幕</template>
      <template v-if="activePreset"> · {{ activePreset.name }}</template>
    </div>

    <!-- 底部操作 -->
    <div class="qc-actions">
      <van-button
          type="primary"
          round
          block
          color="linear-gradient(135deg, #ff8a5c, #ee5b3f)"
          :disabled="clips.length === 0"
          :loading="composing"
          loading-text="正在出片…"
          @click="onCompose"
      >
        {{ clips.length ? '一键生成成片' : '请先添加素材' }}
      </van-button>
    </div>

    <!-- 单段字幕编辑 -->
    <van-popup v-model:show="showSubEditor" round position="bottom" :style="{maxHeight: '80%'}">
      <div class="qc-sub">
        <div class="qc-sub__head">
          <span class="qc-sub__title">第 {{ subIndex + 1 }} 段字幕</span>
          <span v-if="subTargetHasText" class="qc-sub__clear" @click="clearSubtitle">清除</span>
        </div>
        <div class="qc-sub__body">
          <van-field
              v-model="subDraft.text"
              type="textarea"
              rows="2"
              autosize
              maxlength="40"
              show-word-limit
              placeholder="给这一段写一句话，最多 40 字"
          />

          <p class="qc-sub__label">字体</p>
          <div class="qc-fonts">
            <span
                class="qc-font"
                :class="{active: !subDraft.fontKey}"
                @click="subDraft.fontKey = ''"
            >跟随全局</span>
            <span
                v-for="font in fonts"
                :key="font.key"
                class="qc-font"
                :style="{fontFamily: font.family}"
                :class="{active: subDraft.fontKey === font.key}"
                @click="subDraft.fontKey = font.key"
            >{{ font.name }}</span>
          </div>

          <p class="qc-sub__label">字号</p>
          <div class="qc-chips">
            <span
                v-for="size in SUB_SIZES"
                :key="size.value"
                class="qc-chip"
                :class="{active: Math.abs(subDraft.fontScale - size.value) < 0.0001}"
                @click="subDraft.fontScale = size.value"
            >{{ size.label }}</span>
          </div>

          <p class="qc-sub__label">样式</p>
          <div class="qc-style-bar">
            <div
                v-for="item in SUB_STYLES"
                :key="item.key"
                class="qc-style-card"
                :class="{active: styleActive(item)}"
                @click="applySubStyle(item)"
            >
              <span class="qc-style-card__stage">
                <span class="qc-style-card__demo" :style="styleDemo(item)">Aa</span>
              </span>
              <span class="qc-style-card__name">{{ item.label }}</span>
            </div>
          </div>

          <p class="qc-sub__label">动效</p>
          <div class="qc-chips">
            <span
                v-for="anim in SUB_ANIMATIONS"
                :key="anim.value"
                class="qc-chip"
                :class="{active: subDraft.animation === anim.value}"
                @click="subDraft.animation = anim.value"
            >{{ anim.label }}</span>
          </div>

          <p class="qc-sub__label">位置</p>
          <div class="qc-chips">
            <span
                v-for="pos in SUB_POSITIONS"
                :key="pos.label"
                class="qc-chip"
                :class="{active: Math.abs(subDraft.yPercent - pos.value) < 0.06}"
                @click="subDraft.yPercent = pos.value"
            >{{ pos.label }}</span>
          </div>

          <p class="qc-sub__label">画面预览 · 按住字上下拖也能调位置</p>
          <div
              ref="stageRef"
              class="qc-sub__stage"
              @pointerdown="startDrag"
              @pointermove="onDrag"
              @pointerup="stopDrag"
              @pointercancel="stopDrag"
              @pointerleave="stopDrag"
          >
            <span class="qc-sub__stage-line" :style="{top: `${subDraft.yPercent * 100}%`}"/>
            <span class="qc-sub__stage-text" :style="previewPosStyle">
              <span class="qc-sub__stage-chip" :style="previewStyle">{{ subDraft.text.trim() || '字幕预览' }}</span>
            </span>
            <span class="qc-sub__stage-tip">{{ dragging ? `${Math.round(subDraft.yPercent * 100)}%` : '按住可拖动' }}</span>
          </div>
        </div>
        <div class="qc-sub__footer">
          <van-button round plain block @click="showSubEditor = false">取消</van-button>
          <van-button
              round
              block
              type="primary"
              color="linear-gradient(135deg, #ff8a5c, #ee5b3f)"
              @click="saveSubtitle"
          >完成</van-button>
        </div>
      </div>
    </van-popup>

    <!-- 曲库 -->
    <BgmPicker v-model:show="showBgmPicker" v-model="selectedBgm" :preview-volume="bgmVolume" channel="video"/>

    <!-- 渲染中 -->
    <div v-if="composing" class="qc-mask">
      <div class="qc-render">
        <div class="qc-render__card">
          <div class="qc-render__bars">
            <span v-for="n in 5" :key="n" :style="{animationDelay: `${n * 0.12}s`}"/>
          </div>
          <p class="qc-render__title">正在合成成片</p>
          <p class="qc-render__tip">{{ renderTip }}</p>
          <p class="qc-render__elapsed">已用 {{ elapsed }} 秒，素材多时大约需要 30–90 秒</p>
          <div class="qc-render__bar"><i :style="{width: progressPercent + '%'}"/></div>
        </div>
      </div>
    </div>

    <!-- 结果 -->
    <van-popup v-model:show="showResult" round position="bottom" :style="{height: '88%'}" @closed="stopResultVideo">
      <div class="qc-result">
        <div class="qc-result__header">
          <span>成片预览</span>
          <van-icon name="cross" @click="showResult = false"/>
        </div>
        <div class="qc-result__body">
          <div class="qc-result__player" :class="`qc-result__player--${resultRatioClass}`">
            <video
                v-if="result.playUrl"
                ref="resultVideoRef"
                :src="result.playUrl"
                :poster="result.coverUrl"
                controls
                playsinline
                preload="metadata"
            />
          </div>
          <div class="qc-result__meta">
            <span>{{ formatDuration(result.durationInSec) }}</span>
            <span>{{ result.ratio }}</span>
            <span>{{ formatSize(result.sizeInBytes) }}</span>
            <span v-if="result.bgmName">BGM · {{ result.bgmName }}</span>
            <span v-if="activePreset">{{ activePreset.name }}</span>
          </div>

          <div class="qc-result__publish">
            <div class="qc-card__row" @click="openAlbumPicker">
              <span class="qc-row__label">发布到专辑</span>
              <div class="qc-card__value">
                <template v-if="selectedAlbum">
                  <img class="qc-album-cover" :src="selectedAlbum.coverUrl" alt=""/>
                  <span>{{ selectedAlbum.name }}</span>
                </template>
                <span v-else class="qc-placeholder">请选择专辑</span>
                <van-icon name="arrow" class="qc-arrow"/>
              </div>
            </div>
            <!-- 成片已自动存为草稿：没发布也不会丢，去稿件管理能接着发 -->
            <p class="qc-result__tip">成片已存为草稿，未发布也能在「稿件管理」里继续发布</p>
          </div>
        </div>
        <div class="qc-result__footer">
          <van-button round plain type="primary" @click="onCompose">重新生成</van-button>
          <van-button
              round
              type="primary"
              color="linear-gradient(135deg, #ff8a5c, #ee5b3f)"
              :loading="publishing"
              @click="onPublish"
          >发布成片</van-button>
        </div>
      </div>
    </van-popup>

    <!-- 专辑选择 -->
    <van-popup v-model:show="showAlbumPicker" round position="bottom" :style="{height: '60%'}">
      <div class="qc-picker">
        <div class="qc-picker__header">
          <span>选择专辑</span>
          <van-icon name="cross" @click="showAlbumPicker = false"/>
        </div>
        <div class="qc-picker__body">
          <!-- 没有专辑时不再把用户堵回去：这里直接给快捷新建入口，建完自动选中并返回发布 -->
          <div class="qc-picker__create" @click="openQuickAlbum">
            <van-icon name="plus" class="qc-picker__create-icon"/>
            <div class="qc-picker__create-text">
              <span>新建专辑</span>
              <small>默认用当前成片封面，创建后自动选中</small>
            </div>
          </div>
          <van-empty v-if="!albums.length" description="还没有专辑，点上方「新建专辑」即可创建"/>
          <div
              v-for="album in albums"
              :key="album.id"
              class="qc-picker__item"
              :class="{active: selectedAlbum?.id === album.id}"
              @click="selectAlbum(album)"
          >
            <img class="qc-picker__cover" :src="album.coverUrl" alt=""/>
            <div class="qc-picker__info">
              <div class="qc-picker__name">{{ album.name }}</div>
              <div class="qc-picker__meta">共 {{ mediaCountOf(album) }} 个作品</div>
            </div>
            <van-icon v-if="selectedAlbum?.id === album.id" name="success" class="qc-picker__check"/>
          </div>
        </div>
      </div>
    </van-popup>

    <!-- 快捷新建专辑：只填名称，其他设置后续在专辑管理补 -->
    <van-dialog
        v-model:show="showQuickAlbum"
        title="新建专辑"
        show-cancel-button
        confirm-button-text="创建并使用"
        :before-close="onQuickAlbumClose"
    >
      <div class="qc-quick-album">
        <van-field
            v-model="quickAlbumName"
            maxlength="30"
            placeholder="给专辑起个名字，例如：钢琴练习日常"
            :border="false"
        />
        <p class="qc-quick-album__tip">封面默认用当前成片封面，分类、收费等可在专辑管理里继续完善</p>
      </div>
    </van-dialog>
  </div>
</template>

<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref} from "vue";
import {useRouter} from "vue-router";
import {showToast} from "vant";
import BgmPicker from "@/views/creation/components/BgmPicker.vue";
import {type BgmTrack} from "@/api/creation/bgm_api.ts";
import {
  type ComposeFont,
  type ComposePreset,
  type ComposeResult,
  type ComposeSubtitle,
  fetchComposeFonts,
  fetchComposePresets,
  useQuickCompose,
} from "@/api/creation/compose_api.ts";
import {takeComposeFiles} from "@/views/creation/compose/compose_draft.ts";
import {useAlbumStore} from "@/stores/album_store.ts";
import {useVideoStore} from "@/stores/video_store.ts";
import {useManuscriptPublish} from "@/composables/useManuscriptPublish.ts";
import type {MemberManuscriptDraft} from "@/api/creation/media_api.ts";
import type {Album} from "@/models/album.ts";
import {type AlbumCreator} from "@/models/album.ts";
import {useCreateAlbum} from "@/api/creation/album_api.ts";

const router = useRouter();
const albumStore = useAlbumStore();
const videoStore = useVideoStore();

const MAX_CLIPS = 12;
const MAX_SIZE_MB = 500;
const LAST_ALBUM_KEY = "tc-last-upload-album";

interface ClipSubtitle {
  text: string;
  /** 空表示跟随全局字体 */
  fontKey: string;
  /** 字号倍率（相对画面宽度） */
  fontScale: number;
  color: string;
  /** 是否加半透明底板，深色底片上更清楚 */
  box: boolean;
  /** 底板颜色，white / black@0.55 */
  boxColor: string;
  bold: boolean;
  /** 描边粗细（相对字号比例），0 表示不描边 */
  outlineScale: number;
  /** 动效：fade / slideUp / pop / typewriter */
  animation: string;
  /** 字幕纵向位置，占画面高度的比例（0.1 顶部 ~ 0.93 底部） */
  yPercent: number;
}

interface Clip {
  uid: string;
  file: File;
  url: string;
  kind: "video" | "image";
  duration: number;
  subtitle?: ClipSubtitle;
}

const clips = ref<Clip[]>([]);
const ratio = ref("9:16");
/** 转场与调色直接暴露在成片请求里，模板和手动风格都写这两个值 */
const transition = ref("dissolve");
const look = ref("warm");
const segmentSeconds = ref(3);
const selectedBgm = ref<BgmTrack | null>(null);
const bgmVolume = ref(0.4);
const showBgmPicker = ref(false);
const title = ref("");

/* ------------------------------ 字幕与字体 ------------------------------ */
/** 后端字体目录加载失败时的兜底，保证页面可用（族名与后端目录一致） */
const FALLBACK_FONTS: ComposeFont[] = [
  {key: "yahei", name: "微软雅黑", family: "微软雅黑", isDefault: true},
  {key: "heiti", name: "黑体", family: "黑体"},
  {key: "songti", name: "宋体", family: "宋体"},
  {key: "kaiti", name: "楷体", family: "楷体"},
  {key: "xingkai", name: "行楷", family: "华文行楷"},
  {key: "lishu", name: "隶书", family: "隶书"},
  {key: "youyuan", name: "幼圆", family: "幼圆"},
  {key: "hupo", name: "琥珀", family: "华文琥珀"},
  {key: "shuti", name: "舒体", family: "方正舒体"},
  {key: "dengxian", name: "等线", family: "等线"},
];

const fonts = ref<ComposeFont[]>(FALLBACK_FONTS);
/** 全局字体：标题 + 没有单独设字体的字幕 */
const fontKey = ref("yahei");

const SUB_SIZES = [
  {value: 0.04, label: "小"},
  {value: 0.048, label: "标准"},
  {value: 0.058, label: "大"},
];

interface SubStylePreset {
  key: string;
  label: string;
  color: string;
  box: boolean;
  boxColor: string;
  bold: boolean;
  outlineScale: number;
}

/**
 * 字幕样式库：只描述「长什么样」（颜色/底板/加粗/描边），字号与位置单独调，
 * 这样用户可以自由组合，不至于样式和字号绑死
 */
const SUB_STYLES: SubStylePreset[] = [
  {key: "white", label: "白字描边", color: "white", box: false, boxColor: "black@0.55", bold: true, outlineScale: 0.05},
  {key: "yellow", label: "黄字吸睛", color: "#FFE04D", box: false, boxColor: "black@0.55", bold: true, outlineScale: 0.055},
  {key: "red", label: "红字冲击", color: "#FF5A4E", box: false, boxColor: "black@0.55", bold: true, outlineScale: 0.06},
  {key: "mint", label: "荧光薄荷", color: "#38F2C0", box: false, boxColor: "black@0.55", bold: true, outlineScale: 0.05},
  {key: "pink", label: "粉字甜妹", color: "#FF8FC7", box: false, boxColor: "black@0.55", bold: true, outlineScale: 0.055},
  {key: "blackbox", label: "黑底白字", color: "white", box: true, boxColor: "black@0.6", bold: false, outlineScale: 0.05},
  {key: "whitebox", label: "白底黑字", color: "black", box: true, boxColor: "white@0.78", bold: true, outlineScale: 0.05},
  {key: "light", label: "轻描边", color: "white", box: false, boxColor: "black@0.55", bold: false, outlineScale: 0.028},
  {key: "flat", label: "无描边", color: "white", box: false, boxColor: "black@0.55", bold: true, outlineScale: 0},
  {key: "heavy", label: "综艺粗黑", color: "white", box: false, boxColor: "black@0.55", bold: true, outlineScale: 0.09},
  {key: "blue", label: "蓝字科技", color: "#4DB8FF", box: false, boxColor: "black@0.55", bold: true, outlineScale: 0.055},
  {key: "orange", label: "橙字活力", color: "#FF9A3D", box: false, boxColor: "black@0.55", bold: true, outlineScale: 0.055},
  {key: "purple", label: "紫字梦幻", color: "#C9A2FF", box: false, boxColor: "black@0.55", bold: true, outlineScale: 0.05},
  {key: "yellowbox", label: "黄底黑字", color: "black", box: true, boxColor: "#FFE04D@0.9", bold: true, outlineScale: 0.04},
];

/** 字幕动效 */
const SUB_ANIMATIONS = [
  {value: "fade", label: "淡入"},
  {value: "slideUp", label: "上滑"},
  {value: "pop", label: "弹出"},
  {value: "typewriter", label: "打字机"},
];

/** 常用位置：靠上的位置会避开片头标题之外的空白区，按需选 */
const SUB_POSITIONS = [
  {label: "靠上", value: 0.22},
  {label: "居中", value: 0.5},
  {label: "靠下", value: 0.8},
];

const DEFAULT_SUBTITLE: ClipSubtitle = {
  text: "",
  fontKey: "",
  fontScale: 0.048,
  color: "white",
  box: false,
  boxColor: "black@0.55",
  bold: true,
  outlineScale: 0.05,
  animation: "fade",
  yPercent: 0.8,
};

const showSubEditor = ref(false);
const subIndex = ref(-1);
const subDraft = ref<ClipSubtitle>({...DEFAULT_SUBTITLE});
const stageRef = ref<HTMLElement | null>(null);
const dragging = ref(false);

const subTargetClip = computed(() => clips.value[subIndex.value] || null);
const subTargetHasText = computed(() => !!subTargetClip.value?.subtitle?.text);

/** "black@0.55" / "#FFE04D" / "white" → 可直接给 CSS 的颜色 */
const cssColor = (value: string | undefined, fallback = "#FFFFFF") => {
  const raw = (value || "").trim();
  if (!raw) return fallback;
  const idx = raw.indexOf("@");
  const name = idx > 0 ? raw.slice(0, idx) : raw;
  const alpha = idx > 0 ? Number(raw.slice(idx + 1)) : 1;
  const named: Record<string, string> = {
    white: "#FFFFFF",
    black: "#000000",
    yellow: "#FFE04D",
    red: "#FF5A4E",
    gray: "#808080",
  };
  let hex = named[name.toLowerCase()] || name;
  if (!hex.startsWith("#")) return hex;
  let body = hex.slice(1);
  if (body.length === 3) body = body.split("").map((c) => c + c).join("");
  const r = parseInt(body.slice(0, 2), 16);
  const g = parseInt(body.slice(2, 4), 16);
  const b = parseInt(body.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 1})`;
};

/** 预览里用多方向阴影模拟 ASS 描边，描边越粗影子越厚 */
const outlineShadow = (fontScale: number, outlineScale: number, color = "rgba(0,0,0,0.92)") => {
  const size = fontScale * 360 * outlineScale;
  if (size <= 0.2) return "0 1px 3px rgba(0, 0, 0, 0.55)";
  const d = Math.max(1, Math.round(size));
  return [
    `-${d}px 0 0 ${color}`,
    `${d}px 0 0 ${color}`,
    `0 -${d}px 0 ${color}`,
    `0 ${d}px 0 ${color}`,
    `-${d}px -${d}px 0 ${color}`,
    `${d}px -${d}px 0 ${color}`,
    `-${d}px ${d}px 0 ${color}`,
    `${d}px ${d}px 0 ${color}`,
  ].join(", ");
};

/** 字幕在预览画面里的纵向位置 */
const previewPosStyle = computed(() => ({
  top: `${subDraft.value.yPercent * 100}%`,
  transform: "translateY(-50%)",
}));

/** 预览用的样式：字体跟随选择，字号按画面比例换算，位置由外层 top 控制 */
const previewStyle = computed(() => {
  const family = fonts.value.find((item) => item.key === subDraft.value.fontKey)?.family
      || fonts.value.find((item) => item.key === fontKey.value)?.family
      || "微软雅黑";
  const boxColor = cssColor(subDraft.value.boxColor, "rgba(0,0,0,0.55)");
  return {
    fontFamily: family,
    color: cssColor(subDraft.value.color),
    fontWeight: subDraft.value.bold ? 700 : 400,
    background: subDraft.value.box ? boxColor : "transparent",
    textShadow: subDraft.value.box ? "none" : outlineShadow(subDraft.value.fontScale, subDraft.value.outlineScale),
    fontSize: `calc(${subDraft.value.fontScale} * 96vw)`,
  };
});

/** 样式卡片里的示例字，用同样的规则渲染，所见即所选 */
const styleDemo = (item: SubStylePreset) => ({
  color: cssColor(item.color),
  fontWeight: item.bold ? 700 : 400,
  background: item.box ? cssColor(item.boxColor, "rgba(0,0,0,0.55)") : "transparent",
  textShadow: item.box ? "none" : outlineShadow(0.048, item.outlineScale),
});

const styleActive = (item: SubStylePreset) =>
    subDraft.value.color === item.color
    && subDraft.value.box === item.box
    && subDraft.value.boxColor === item.boxColor
    && subDraft.value.bold === item.bold
    && Math.abs(subDraft.value.outlineScale - item.outlineScale) < 0.0001;

/** 拖动画面里的字直接调字幕高度，比记百分比直观 */
const startDrag = (event: PointerEvent) => {
  dragging.value = true;
  (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  updateDrag(event);
};

const onDrag = (event: PointerEvent) => {
  if (!dragging.value) return;
  updateDrag(event);
};

const stopDrag = () => {
  dragging.value = false;
};

const updateDrag = (event: PointerEvent) => {
  const stage = stageRef.value;
  if (!stage) return;
  const rect = stage.getBoundingClientRect();
  if (!rect.height) return;
  const ratio = (event.clientY - rect.top) / rect.height;
  subDraft.value.yPercent = Math.max(0.1, Math.min(0.93, Number(ratio.toFixed(3))));
};

/** 已配字幕的段数，右侧汇总里提示用户 */
const subtitleCount = computed(() => clips.value.filter((clip) => clip.subtitle?.text?.trim()).length);

const openSubEditor = (index: number) => {
  const clip = clips.value[index];
  if (!clip) return;
  subIndex.value = index;
  subDraft.value = {...DEFAULT_SUBTITLE, ...(clip.subtitle || {})};
  showSubEditor.value = true;
};

const applySubStyle = (item: SubStylePreset) => {
  subDraft.value.color = item.color;
  subDraft.value.box = item.box;
  subDraft.value.boxColor = item.boxColor;
  subDraft.value.bold = item.bold;
  subDraft.value.outlineScale = item.outlineScale;
};

const saveSubtitle = () => {
  const clip = clips.value[subIndex.value];
  if (!clip) return;
  const text = subDraft.value.text.trim();
  if (!text) {
    clip.subtitle = undefined;
    showToast("已清空这段字幕");
  } else {
    clip.subtitle = {...subDraft.value, text};
    showToast(`第 ${subIndex.value + 1} 段已加字幕`);
  }
  showSubEditor.value = false;
};

const clearSubtitle = () => {
  subDraft.value.text = "";
  saveSubtitle();
};

const loadFonts = async () => {
  try {
    const list = await fetchComposeFonts();
    if (list.length) {
      fonts.value = list;
      const fallback = list.find((item) => item.isDefault) || list[0];
      if (!list.some((item) => item.key === fontKey.value)) {
        fontKey.value = fallback.key;
      }
    }
  } catch (e) {
    fonts.value = FALLBACK_FONTS;
  }
};

/* ------------------------------ 成片模板 ------------------------------ */
const presets = ref<ComposePreset[]>([]);
const presetsLoading = ref(false);
const selectedPresetId = ref("");
const activePreset = computed<ComposePreset | null>(
    () => presets.value.find((item) => item.id === selectedPresetId.value) || null,
);

const coverStyle = (tpl: ComposePreset) => ({
  background: tpl.coverColor || "linear-gradient(135deg, #ff8a5c, #ee5b3f)",
});

/** 封面图加载失败的方案，失败后退回渐变底，避免出现空白卡片 */
const coverFailures = ref<Set<string>>(new Set());

const markCoverFailed = (id: string) => {
  const next = new Set(coverFailures.value);
  next.add(id);
  coverFailures.value = next;
};

/** 内置方案没配封面图时用图标区分风格，比纯渐变一眼更好认 */
const PRESET_ICONS: Record<string, string> = {
  beat: "music-o",
  travel: "location-o",
  food: "shop-o",
  pet: "like-o",
  retro: "photo-o",
  love: "like",
  memory: "clock-o",
  family: "friends-o",
  sport: "fire-o",
  unbox: "gift-o",
  citywalk: "guide-o",
  wedding: "diamond-o",
  clean: "edit",
  slowlife: "smile-o",
  festival: "bell",
  street: "star-o",
  epic: "video-o",
  square: "apps-o",
};

const presetIcon = (tpl: ComposePreset) => PRESET_ICONS[tpl.id.replace("builtin:", "")] || "play-circle-o";

const LOOK_NAMES: Record<string, string> = {
  none: "原色",
  warm: "暖调",
  film: "胶片",
  vivid: "鲜艳",
  cool: "冷调",
  diary: "日记",
  filmroll: "胶卷",
  oldmovie: "老电影",
};

const lookName = (value?: string) => LOOK_NAMES[String(value || "none")] || "原色";

/** 套用模板：把画幅、转场、调色、节奏、音乐音量一次写好，用户还能继续微调 */
const applyPreset = (tpl: ComposePreset) => {
  selectedPresetId.value = tpl.id;
  if (tpl.ratio) ratio.value = tpl.ratio;
  if (tpl.transition) transition.value = tpl.transition;
  if (tpl.look) look.value = tpl.look;
  if (tpl.segmentSeconds) segmentSeconds.value = Math.min(8, Math.max(2, tpl.segmentSeconds));
  if (tpl.bgmVolume != null) bgmVolume.value = Math.min(1, Math.max(0, tpl.bgmVolume));
  showToast(`已套用「${tpl.name}」`);
};

/** 取消模板：保留当前参数，只是不再带 presetId 请求后端默认风格 */
const clearPreset = () => {
  selectedPresetId.value = "";
};

const loadPresets = async () => {
  presetsLoading.value = true;
  try {
    presets.value = await fetchComposePresets(60);
  } catch (e: any) {
    presets.value = [];
  } finally {
    presetsLoading.value = false;
  }
};

/** 当前选中的适用分类，空串=全部 */
const activeCategory = ref("");

/** 分类筛选项：从模板自带的适用分类里聚合，不用额外再请求分类接口 */
const presetCategories = computed(() => {
  const set = new Set<string>();
  presets.value.forEach((tpl) => {
    (tpl.applyCategoryNames || "")
        .split(/[,，]/)
        .map((item) => item.trim())
        .filter(Boolean)
        .forEach((item) => set.add(item));
  });
  return Array.from(set);
});

/** 过滤后的模板：选了分类时保留"适用于该分类"和"没配分类(通用)"的模板 */
const filteredPresets = computed(() => {
  if (!activeCategory.value) {
    return presets.value;
  }
  return presets.value.filter((tpl) => {
    const names = (tpl.applyCategoryNames || "")
        .split(/[,，]/)
        .map((item) => item.trim())
        .filter(Boolean);
    return names.length === 0 || names.includes(activeCategory.value);
  });
});

/** 模板的镜头运动序列，按素材顺序循环，缩略图上标出来让用户知道这段会怎么动 */
const MOTION_NAMES: Record<string, string> = {
  zoomIn: "推近",
  zoomOut: "拉远",
  panLeft: "左移",
  panRight: "右移",
  zoomInSlow: "慢推",
  none: "静止",
};

const motionAt = (index: number) => {
  const list = activePreset.value?.motions?.length ? activePreset.value.motions : ["zoomIn", "panRight"];
  return list[index % list.length];
};

const motionLabel = (index: number) => MOTION_NAMES[motionAt(index)] || "推近";

/* ------------------------------ 渲染与结果 ------------------------------ */
const composing = ref(false);
const elapsed = ref(0);
const renderTip = ref("");
const showResult = ref(false);
const result = ref<ComposeResult>({} as ComposeResult);
const resultRatioClass = computed(() => {
  const value = result.value?.ratio || ratio.value;
  if (value === "1:1") return "square";
  if (value === "16:9") return "wide";
  return "tall";
});
const resultVideoRef = ref<HTMLVideoElement | null>(null);
/** 渲染进度只做心理预期，按素材量粗估耗时，最多到 96% 等后端返回 */
const progressPercent = computed(() => {
  const expected = 10 + clips.value.length * 7;
  return Math.min(96, Math.round((elapsed.value / expected) * 100));
});

const albums = ref<Album[]>([]);
const selectedAlbum = ref<Album | null>(null);
const showAlbumPicker = ref(false);
const publishing = ref(false);
/* 快捷新建专辑：成片预览时多数用户还没有专辑，就地建一个再发布，不打断成片 */
const showQuickAlbum = ref(false);
const quickAlbumName = ref("");
const creatingAlbum = ref(false);

/* ------------------------------ 稿件三态 ------------------------------ */
/** 把成片打包成稿件草稿字段，发布时复用同一条稿件 */
const buildDraft = (status: 2 | 3): MemberManuscriptDraft => ({
  status,
  title: (title.value.trim() || "我的成片").slice(0, 100),
  description: "",
  coverUrl: result.value?.coverUrl || selectedAlbum.value?.coverUrl || "",
  // 服务端不再下发桶地址：稿件存对象路径，发布时由后端补成对外地址
  playUrl: result.value?.objectKey || "",
  fullHlsUrl: "",
  albumId: selectedAlbum.value?.id ?? null,
  albumName: selectedAlbum.value?.name || "",
  mediaType: 0,
  durationInMs: Math.round((result.value?.durationInSec || 0) * 1000),
});
const manuscript = useManuscriptPublish(buildDraft);

const ratios = [
  {value: "9:16", label: "竖屏 9:16"},
  {value: "1:1", label: "方形 1:1"},
  {value: "16:9", label: "横屏 16:9"},
];

/** 风格 = 转场 + 调色，只给用户可感知的组合，不暴露底层参数 */
const styles = [
  {key: "fresh", name: "清新", color: "#34B3A0", transition: "dissolve", look: "warm"},
  {key: "film", name: "电影", color: "#6C7BFF", transition: "fadeblack", look: "film"},
  {key: "beat", name: "燃向", color: "#FF5A5F", transition: "zoomin", look: "vivid"},
  {key: "diary", name: "日记", color: "#FFB86B", transition: "dissolve", look: "diary"},
  {key: "filmroll", name: "胶卷", color: "#A97C50", transition: "slideup", look: "filmroll"},
  {key: "oldmovie", name: "老电影", color: "#B79A5B", transition: "fadeblack", look: "oldmovie"},
  {key: "clean", name: "简约", color: "#9AA4B2", transition: "none", look: "none"},
];

/** 当前画面对应的风格芯片，模板套用后也会落到某个芯片上 */
const activeStyleKey = computed(() => {
  const hit = styles.find((s) => s.look === look.value && s.transition === transition.value);
  return hit?.key || "";
});

const applyStyle = (item: typeof styles[number]) => {
  look.value = item.look;
  transition.value = item.transition;
};

const ratioLabel = computed(() => ratios.find((r) => r.value === ratio.value)?.label || ratio.value);

const estimateSeconds = computed(() => {
  if (!clips.value.length) return 0;
  const per = clips.value.map((clip) =>
      clip.kind === "image" ? segmentSeconds.value : Math.min(clip.duration || segmentSeconds.value, segmentSeconds.value));
  const sum = per.reduce((a, b) => a + b, 0);
  const overlap = transition.value === "none" ? 0 : 0.5 * (clips.value.length - 1);
  return Math.max(1, sum - overlap);
});

const clipLabel = (clip: Clip) => {
  if (clip.kind === "image") return "图片";
  return clip.duration ? `${clip.duration.toFixed(1)}s` : "视频";
};

const formatDuration = (seconds?: number) => {
  const total = Math.round(seconds || 0);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

const formatSize = (bytes?: number) => {
  const size = Number(bytes || 0);
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`;
  if (size >= 1024) return `${(size / 1024).toFixed(0)} KB`;
  return `${size} B`;
};

const readVideoDuration = (file: File): Promise<number> =>
    new Promise((resolve) => {
      const el = document.createElement("video");
      const url = URL.createObjectURL(file);
      el.preload = "metadata";
      el.onloadedmetadata = () => {
        const duration = Number.isFinite(el.duration) ? el.duration : 0;
        URL.revokeObjectURL(url);
        resolve(duration);
      };
      el.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(0);
      };
      el.src = url;
    });

/** 统一入口：上传页带过来的文件、页面里现选的文件都走这里 */
const addFiles = async (files: File[]) => {
  for (const file of files) {
    if (!file) continue;
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      showToast(`${file.name} 超过 ${MAX_SIZE_MB}MB，已跳过`);
      continue;
    }
    if (clips.value.length >= MAX_CLIPS) {
      showToast(`最多 ${MAX_CLIPS} 个素材`);
      break;
    }
    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");
    if (!isImage && !isVideo) {
      showToast(`${file.name} 不是图片或视频`);
      continue;
    }
    const duration = isVideo ? await readVideoDuration(file) : 0;
    clips.value.push({
      uid: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
      file,
      url: URL.createObjectURL(file),
      kind: isVideo ? "video" : "image",
      duration,
    });
  }
  if (!title.value && clips.value.length) {
    title.value = clips.value[0].file.name.replace(/\.[^.]+$/, "").slice(0, 24);
  }
};

const onPick = async (item: any) => {
  const items = Array.isArray(item) ? item : [item];
  await addFiles(items.map((entry: any) => entry?.file).filter(Boolean));
};

const removeClip = (index: number) => {
  const [clip] = clips.value.splice(index, 1);
  if (clip) URL.revokeObjectURL(clip.url);
};

const moveClip = (index: number, delta: number) => {
  const target = index + delta;
  if (target < 0 || target >= clips.value.length) return;
  const list = clips.value;
  [list[index], list[target]] = [list[target], list[index]];
};

const RENDER_TIPS = [
  "正在统一每个素材的画幅…",
  "正在拼接素材并加转场…",
  "正在给每段加镜头运动…",
  "正在调色并压片头标题…",
  "正在铺背景音乐…",
  "正在导出 MP4…",
];

let tipTimer: number | undefined;
let elapsedTimer: number | undefined;

const startTimers = () => {
  elapsed.value = 0;
  renderTip.value = RENDER_TIPS[0];
  elapsedTimer = window.setInterval(() => {
    elapsed.value += 1;
  }, 1000);
  let i = 0;
  tipTimer = window.setInterval(() => {
    i = Math.min(i + 1, RENDER_TIPS.length - 1);
    renderTip.value = RENDER_TIPS[i];
  }, 4500);
};

const stopTimers = () => {
  if (tipTimer) window.clearInterval(tipTimer);
  if (elapsedTimer) window.clearInterval(elapsedTimer);
  tipTimer = undefined;
  elapsedTimer = undefined;
};

const onCompose = async () => {
  if (!clips.value.length) {
    showToast("请先添加素材");
    return;
  }
  if (composing.value) return;
  composing.value = true;
  showResult.value = false;
  startTimers();
  // 开始合成即落一条「上传中」稿件，刷新后稿件页还能看到状态并继续编辑
  await manuscript.saveDraft(3, true);
  try {
    const subtitles: ComposeSubtitle[] = [];
    clips.value.forEach((clip, index) => {
      const text = clip.subtitle?.text?.trim();
      if (!text) return;
      subtitles.push({
        index,
        text,
        fontKey: clip.subtitle?.fontKey || undefined,
        fontScale: clip.subtitle?.fontScale,
        color: clip.subtitle?.color,
        yPercent: clip.subtitle?.yPercent,
        box: clip.subtitle?.box,
        boxColor: clip.subtitle?.boxColor,
        bold: clip.subtitle?.bold,
        outlineScale: clip.subtitle?.outlineScale,
        animation: clip.subtitle?.animation,
      });
    });
    const res = await useQuickCompose({
      files: clips.value.map((c) => c.file),
      ratio: ratio.value,
      transition: transition.value,
      look: look.value,
      segmentSeconds: segmentSeconds.value,
      bgmId: selectedBgm.value?.id,
      bgmVolume: bgmVolume.value,
      title: title.value.trim(),
      presetId: selectedPresetId.value || undefined,
      subtitles,
      fontKey: fontKey.value || undefined,
    });
    if (Number(res.code) !== 200 || !res.data?.objectKey) {
      throw new Error(res.message || "成片失败，请重试");
    }
    result.value = res.data;
    showResult.value = true;
    await manuscript.saveDraft(2, true);
    showToast("成片已生成");
  } catch (e: any) {
    const message = e?.response?.data?.message || e?.message || "成片失败，请重试";
    showToast(message);
  } finally {
    composing.value = false;
    stopTimers();
  }
};

const stopResultVideo = () => {
  resultVideoRef.value?.pause();
};

const loadAlbums = async () => {
  try {
    const data = await albumStore.loadAlbums("0", 30);
    albums.value = Array.isArray(data) ? data : [];
  } catch (e) {
    albums.value = [];
  }
};

const initDefaultAlbum = async () => {
  const localLast = localStorage.getItem(LAST_ALBUM_KEY) || "";
  let serverLast: Album | null = null;
  try {
    serverLast = await albumStore.queryLastSelected();
  } catch (e) {
    serverLast = null;
  }
  const lastId = String(serverLast?.id || localLast || "");
  selectedAlbum.value = albums.value.find((a) => String(a.id) === lastId) || albums.value[0] || null;
};

const openAlbumPicker = async () => {
  // 以前没有专辑时只弹一句「请先创建专辑」就退出，用户没有出路；
  // 现在始终打开选择器，里面带着快捷新建入口
  if (!albums.value.length) {
    await loadAlbums();
  }
  showAlbumPicker.value = true;
};

const selectAlbum = (album: Album) => {
  selectedAlbum.value = album;
  showAlbumPicker.value = false;
};

const mediaCountOf = (album: Album) => Number((album as any).mediaCount ?? (album as any).mediaNum ?? 0);

const openQuickAlbum = () => {
  quickAlbumName.value = (title.value.trim() || "我的成片") + "专辑";
  showQuickAlbum.value = true;
};

/**
 * 快捷创建专辑：只要求名称，封面沿用当前成片封面。
 *
 * 只传必要字段：后端 add 参数全部可选，费用类型按免费、权限按无限制落库，
 * 分类/收费等丰富信息留给专辑管理后续完善。
 */
const onQuickAlbumClose = async (action: string): Promise<boolean> => {
  if (action !== "confirm") return true;
  const name = quickAlbumName.value.trim();
  if (!name) {
    showToast("请填写专辑名称");
    return false;
  }
  if (creatingAlbum.value) return false;
  creatingAlbum.value = true;
  try {
    const res = await useCreateAlbum({
      name,
      coverUrl: result.value?.coverUrl || "",
      feeType: "FREE",
      permissions: 0,
    } as unknown as AlbumCreator);
    if (String(res?.code) !== "200") {
      showToast(res?.message || "创建专辑失败，请稍后再试");
      return false;
    }
    await loadAlbums();
    // add 接口只返回空串，按 id 取刚建的那条（列表按创建时间倒序）
    const created = albums.value.reduce<Album | null>(
        (newest, item) => (!newest || Number(item.id) > Number(newest.id) ? item : newest),
        null,
    );
    if (created) selectedAlbum.value = created;
    showToast("专辑已创建");
    return true;
  } catch (e: any) {
    showToast(e?.message || "创建专辑失败，请稍后再试");
    return false;
  } finally {
    creatingAlbum.value = false;
  }
};

const onPublish = async () => {
  if (!result.value?.objectKey) {
    showToast("还没有成片");
    return;
  }
  if (!selectedAlbum.value) {
    showToast("先选择或新建一个专辑");
    void openAlbumPicker();
    return;
  }
  publishing.value = true;
  try {
    const album = selectedAlbum.value;
    // 统一走稿件三态：复用同一条稿件与作品，不再只建作品不留稿件
    await manuscript.publishWithManuscript({
      title: (title.value.trim() || "我的成片").slice(0, 40),
      description: "",
      coverUrl: result.value.coverUrl || album.coverUrl || "",
      playUrl: result.value.objectKey,
      height: result.value.height || 0,
      width: result.value.width || 0,
      sizeInBytes: result.value.sizeInBytes || 0,
      durationInMs: Math.round((result.value.durationInSec || 0) * 1000),
      permissions: 0,
      albumId: String(album.id),
      albumName: album.name,
      mediaType: 0,
      tags: "",
    });
    localStorage.setItem(LAST_ALBUM_KEY, String(album.id));
    showResult.value = false;
    showToast("成片已发布");
    // 发布完回稿件页：三态都在同一处管理
    setTimeout(() => router.replace({name: "manuscripts"}), 600);
  } catch (e: any) {
    showToast(e?.message || "发布失败，请重试");
  } finally {
    publishing.value = false;
  }
};

const goBack = () => {
  // 用 vue-router 记录的上一页判断，而不是 window.history.length：
  // 后者含浏览器外部历史，新标签直接打开时也会 >1，back() 会退出应用到空白页
  if (window.history.state?.back) {
    router.back();
    return;
  }
  router.replace({name: "home"});
};

onMounted(async () => {
  // 上传页已经选过素材时直接带进来，用户不用再挑一遍
  const incoming = takeComposeFiles();
  if (incoming.length) {
    await addFiles(incoming);
    showToast(`已带入 ${incoming.length} 个素材，选个模板就能出片`);
  }
  loadPresets();
  loadFonts();
  await loadAlbums();
  await initDefaultAlbum();
});

onBeforeUnmount(() => {
  stopTimers();
  clips.value.forEach((clip) => URL.revokeObjectURL(clip.url));
});
</script>

<style lang="scss" scoped>
.quick-compose {
  min-height: 100%;
  background: #f5f6f8;
  padding-bottom: 5.5rem;
  box-sizing: border-box;
}

.qc-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0.6rem 0.6rem 0;
  padding: 0.8rem 0.9rem;
  border-radius: 0.8rem;
  color: #fff;
  background: linear-gradient(135deg, #ff8a5c 0%, #ee5b3f 55%, #d94a8c 100%);
  box-shadow: 0 0.3rem 0.9rem rgba(238, 91, 63, 0.24);

  &__title {
    margin: 0;
    font-size: 0.95rem;
    font-weight: 700;
  }

  &__desc {
    margin: 0.25rem 0 0;
    font-size: 0.68rem;
    line-height: 1.5;
    opacity: 0.9;
  }

  &__badge {
    flex-shrink: 0;
    margin-left: 0.6rem;
    padding: 0.15rem 0.5rem;
    border-radius: 999px;
    font-size: 0.7rem;
    font-weight: 600;
    background: rgba(255, 255, 255, 0.24);
  }
}

.qc-card {
  margin: 0.6rem;
  padding: 0.7rem 0.8rem;
  background: #fff;
  border-radius: 0.7rem;

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 0.55rem;
  }

  &__title {
    font-size: 0.85rem;
    font-weight: 600;
    color: #222;

    &--inline {
      margin: 0;
    }
  }

  &__hint {
    font-size: 0.66rem;
    color: #b3b8c2;
  }

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.35rem 0;
  }

  &__value {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    max-width: 72%;
    font-size: 0.8rem;
    color: #333;
  }
}

/* 模板分类筛选条：横向滑动的小胶囊 */
.qc-tpl__cats {
  display: flex;
  gap: 0.3rem;
  overflow-x: auto;
  padding: 0.15rem 0 0.3rem;

  &::-webkit-scrollbar {
    display: none;
  }
}

.qc-tpl__cat {
  flex: 0 0 auto;
  padding: 0.12rem 0.42rem;
  border-radius: 0.3rem;
  background: #f4f6f9;
  font-size: 0.62rem;
  color: #7a838f;
  white-space: nowrap;

  &.active {
    background: #fff1ea;
    color: #ee5b3f;
    font-weight: 600;
  }
}

/* 模板卡片：横向滑动，卡片窄一点一屏能看到三张半，方便横向比较 */
.qc-tpl {
  display: flex;
  gap: 0.45rem;
  overflow-x: auto;
  padding-bottom: 0.15rem;
  scroll-snap-type: x proximity;
  -webkit-overflow-scrolling: touch;

  &::-webkit-scrollbar {
    display: none;
  }

  &__item {
    flex: 0 0 5.1rem;
    scroll-snap-align: start;
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    padding: 0.2rem;
    border-radius: 0.55rem;
    border: 1px solid transparent;

    &.active {
      border-color: #ffc9b6;
      background: #fff7f3;
    }
  }

  &__cover {
    position: relative;
    width: 100%;
    aspect-ratio: 3 / 4;
    border-radius: 0.45rem;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    &--none {
      color: #b6bdc9;
      background: #f3f5f8;
      border: 1px dashed #dde2ea;
    }
  }

  &__cover-text {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.12rem;
    font-size: 0.72rem;
    font-weight: 700;
    color: #fff;
    letter-spacing: 0.04rem;
    text-align: center;
    padding: 0 0.2rem;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.18);

    .van-icon {
      font-size: 1.05rem;
    }
  }

  &__badge {
    position: absolute;
    top: 0.2rem;
    left: 0.2rem;
    padding: 0 0.25rem;
    border-radius: 0.35rem;
    font-size: 0.55rem;
    line-height: 1rem;
    color: #fff;
    background: rgba(0, 0, 0, 0.38);
  }

  &__check {
    position: absolute;
    right: 0.2rem;
    bottom: 0.2rem;
    width: 1rem;
    height: 1rem;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.62rem;
    color: #fff;
    background: #ee5b3f;
  }

  &__name {
    font-size: 0.72rem;
    color: #222;
    text-align: center;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__tip {
    font-size: 0.58rem;
    color: #aab2bf;
    text-align: center;
    white-space: nowrap;
  }

  &__loading {
    flex: 0 0 5.1rem;
    display: flex;
    align-items: center;
    justify-content: center;
  }
}

.qc-clips {
  display: grid;
  /* 用 auto-fill + 固定下限：手机上是 3 列缩略图，宽屏也不会把单块放大到半屏 */
  grid-template-columns: repeat(auto-fill, minmax(6rem, 1fr));
  gap: 0.4rem;

  :deep(.van-uploader),
  :deep(.van-uploader__wrapper) {
    width: 100%;
    height: 100%;
  }
}

.qc-clip {
  position: relative;
  aspect-ratio: 3 / 4;
  border-radius: 0.5rem;
  overflow: hidden;
  background: #1c1f26;

  img,
  video {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  &__index {
    position: absolute;
    top: 0.2rem;
    left: 0.2rem;
    width: 1.05rem;
    height: 1.05rem;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.6rem;
    font-weight: 600;
    color: #fff;
    background: rgba(0, 0, 0, 0.45);
  }

  &__badge {
    position: absolute;
    left: 0.2rem;
    bottom: 0.2rem;
    padding: 0.02rem 0.28rem;
    border-radius: 0.4rem;
    font-size: 0.58rem;
    color: #fff;
    background: rgba(0, 0, 0, 0.45);
  }

  &__motion {
    position: absolute;
    left: 0.2rem;
    bottom: 1.2rem;
    padding: 0.02rem 0.26rem;
    border-radius: 0.4rem;
    font-size: 0.55rem;
    color: #fff;
    background: rgba(238, 91, 63, 0.72);
  }

  /* 字幕入口贴在缩略图上沿中间，左右两侧分别被序号和删除占了 */
  &__sub {
    position: absolute;
    top: 0.22rem;
    left: 50%;
    transform: translateX(-50%);
    max-width: calc(100% - 2.6rem);
    display: flex;
    align-items: center;
    gap: 0.12rem;
    padding: 0.04rem 0.3rem;
    border-radius: 999px;
    font-size: 0.56rem;
    line-height: 1.4;
    color: #fff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    background: rgba(0, 0, 0, 0.42);
    border: 1px solid rgba(255, 255, 255, 0.28);

    &.filled {
      color: #fff;
      background: rgba(238, 91, 63, 0.86);
      border-color: rgba(255, 255, 255, 0.45);
    }

    .van-icon {
      font-size: 0.6rem;
    }
  }

  &__del {
    position: absolute;
    top: 0.15rem;
    right: 0.15rem;
    width: 1.05rem;
    height: 1.05rem;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.6rem;
    color: #fff;
    background: rgba(0, 0, 0, 0.5);
  }

  &__move {
    position: absolute;
    right: 0.15rem;
    bottom: 0.15rem;
    display: flex;
    gap: 0.15rem;

    .van-icon {
      width: 1.05rem;
      height: 1.05rem;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.6rem;
      color: #fff;
      background: rgba(0, 0, 0, 0.5);
    }
  }
}

.qc-add {
  width: 100%;
  aspect-ratio: 3 / 4;
  border: 1px dashed #d8dde6;
  border-radius: 0.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.15rem;
  background: #fafbfd;
  color: #8d97a6;
  font-size: 0.72rem;

  em {
    font-style: normal;
    font-size: 0.6rem;
    color: #b9c0cb;
  }
}

.qc-empty {
  margin: 0.4rem 0 0;
  font-size: 0.68rem;
  color: #b3b8c2;
}

.qc-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.3rem 0;

  &--wrap {
    align-items: flex-start;
  }

  &--tight {
    padding: 0.1rem 0 0.25rem;
  }

  &__label {
    flex-shrink: 0;
    font-size: 0.78rem;
    color: #444;
  }

  &__value {
    width: 2.2rem;
    text-align: right;
    font-size: 0.72rem;
    color: #888;
  }
}

.qc-chips {
  display: flex;
  gap: 0.35rem;
  flex-wrap: wrap;
}

.qc-chip {
  padding: 0.22rem 0.6rem;
  border-radius: 999px;
  font-size: 0.7rem;
  color: #5d6a7e;
  background: #f3f5f8;

  &.active {
    color: #fff;
    background: linear-gradient(135deg, #ff8a5c, #ee5b3f);
  }
}

.qc-slider {
  flex: 1;
  margin: 0 0.2rem;
}

/* 字体芯片：横向滑动，字号用该字体渲染，用户能直接看出来字形差别 */
.qc-fonts {
  display: flex;
  gap: 0.3rem;
  flex: 1;
  overflow-x: auto;
  padding-bottom: 0.1rem;

  &::-webkit-scrollbar {
    display: none;
  }
}

.qc-font {
  flex: 0 0 auto;
  padding: 0.22rem 0.55rem;
  border-radius: 0.5rem;
  border: 1px solid #eceff4;
  font-size: 0.74rem;
  line-height: 1.3;
  color: #4b5768;
  background: #fff;

  &.active {
    border-color: #ffc9b6;
    color: #ee5b3f;
    background: #fff7f3;
  }
}

/* 字幕样式库：横向滑动的小卡，卡里放着深色底 + 实际效果的字样 */
.qc-style-bar {
  display: flex;
  gap: 0.4rem;
  overflow-x: auto;
  padding-bottom: 0.15rem;

  &::-webkit-scrollbar {
    display: none;
  }
}

.qc-style-card {
  flex: 0 0 auto;
  width: 3.4rem;
  padding: 0.22rem 0.22rem 0.3rem;
  border: 1px solid #eceff4;
  border-radius: 0.5rem;
  background: #fff;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.18rem;

  &__stage {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 1.9rem;
    border-radius: 0.35rem;
    background: linear-gradient(135deg, #3c4351 0%, #2b313c 100%);
    overflow: hidden;
  }

  &__demo {
    font-size: 0.86rem;
    line-height: 1;
    padding: 0.02rem 0.16rem;
    border-radius: 0.18rem;
  }

  &__name {
    font-size: 0.58rem;
    color: #8d97a6;
    white-space: nowrap;
  }

  &.active {
    border-color: #ffc9b6;
    background: #fff7f3;

    .qc-style-card__name {
      color: #ee5b3f;
    }
  }
}

/* 单段字幕编辑弹层 */
.qc-sub {
  display: flex;
  flex-direction: column;
  max-height: 80vh;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.85rem 0.9rem 0.5rem;
    border-bottom: 1px solid #f2f3f5;
  }

  &__title {
    font-size: 0.92rem;
    font-weight: 600;
    color: #222;
  }

  &__clear {
    font-size: 0.72rem;
    color: #ee5b3f;
  }

  &__body {
    flex: 1;
    overflow-y: auto;
    padding: 0.2rem 0.9rem 0.6rem;

    :deep(.van-field) {
      padding: 0.5rem 0;
    }

    :deep(.van-field__body) {
      background: #f6f7f9;
      border-radius: 0.5rem;
      padding: 0.45rem 0.55rem;
    }
  }

  &__label {
    margin: 0.75rem 0 0.35rem;
    font-size: 0.72rem;
    color: #8d97a6;
  }

  &__stage {
    position: relative;
    height: 8.6rem;
    border-radius: 0.55rem;
    overflow: hidden;
    background: linear-gradient(135deg, #2f3540 0%, #3b4250 50%, #2a3038 100%);
    touch-action: none;
    user-select: none;

    /* 安全区参考线：中间一条横线，方便目测字幕与画面中线的距离 */
    &::before {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      top: 50%;
      border-top: 1px dashed rgba(255, 255, 255, 0.14);
    }
  }

  &__stage-line {
    position: absolute;
    left: 50%;
    width: 62%;
    transform: translate(-50%, -50%);
    border-top: 1px solid rgba(238, 91, 63, 0.6);
    pointer-events: none;
  }

  &__stage-text {
    position: absolute;
    left: 0;
    right: 0;
    padding: 0 0.4rem;
    text-align: center;
    line-height: 1.25;
    pointer-events: none;
  }

  &__stage-chip {
    display: inline-block;
    max-width: 100%;
    padding: 0.06rem 0.3rem;
    border-radius: 0.2rem;
    word-break: break-all;
  }

  &__stage-tip {
    position: absolute;
    right: 0.4rem;
    bottom: 0.3rem;
    padding: 0.02rem 0.3rem;
    border-radius: 999px;
    font-size: 0.56rem;
    color: rgba(255, 255, 255, 0.72);
    background: rgba(0, 0, 0, 0.32);
    pointer-events: none;
  }

  &__footer {
    display: flex;
    gap: 0.6rem;
    padding: 0.6rem 0.9rem calc(0.6rem + env(safe-area-inset-bottom));
    border-top: 1px solid #f2f3f5;

    .van-button {
      flex: 1;
    }
  }
}

.qc-styles {
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
  flex: 1;
}

.qc-style {
  display: flex;
  align-items: center;
  gap: 0.28rem;
  padding: 0.24rem 0.55rem;
  border: 1px solid #eceff4;
  border-radius: 999px;
  font-size: 0.7rem;
  color: #5d6a7e;
  background: #fff;

  &__dot {
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
  }

  &.active {
    border-color: #ffc9b6;
    color: #ee5b3f;
    background: #fff7f3;
  }
}

.qc-tip {
  margin: 0.3rem 0 0;
  font-size: 0.66rem;
  color: #a9b1bd;
  line-height: 1.5;
}

.qc-dot {
  width: 1.1rem;
  height: 1.1rem;
  border-radius: 50%;
  flex-shrink: 0;
}

.qc-bgm-name {
  font-weight: 500;
  color: #222;
}

.qc-bgm-mood {
  padding: 0.05rem 0.3rem;
  border-radius: 0.6rem;
  font-size: 0.64rem;
  color: #ee5b3f;
  background: #fff1eb;
}

.qc-bgm-auto {
  padding: 0.05rem 0.35rem;
  border-radius: 0.6rem;
  font-size: 0.68rem;
  color: #ee5b3f;
  background: #fff1eb;
}

.qc-placeholder {
  font-size: 0.78rem;
  color: #bbb;
}

.qc-arrow {
  color: #ccc;
}

.qc-bgm-panel {
  margin-top: 0.3rem;
  padding: 0.5rem 0.55rem;
  border-radius: 0.55rem;
  background: #fbfbfd;
}

.qc-bgm-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.66rem;

  &__tip {
    color: #a2a2a2;
  }

  &__clear {
    color: #ee5b3f;
  }
}

.qc-summary {
  margin: 0.2rem 0.8rem 0;
  font-size: 0.68rem;
  color: #8d97a6;

  b {
    color: #ee5b3f;
  }
}

.qc-actions {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 0.6rem 0.8rem calc(0.6rem + env(safe-area-inset-bottom));
  background: #fff;
  box-shadow: 0 -0.1rem 0.4rem rgba(0, 0, 0, 0.06);
}

/* 渲染中 */
.qc-mask {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(17, 20, 26, 0.72);
  backdrop-filter: blur(6px);
}

.qc-render {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 1.6rem;
  text-align: center;
  color: #fff;

  &__card {
    width: 100%;
    max-width: 20rem;
    padding: 1.6rem 1.2rem 1.4rem;
    border-radius: 1.2rem;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.16);
    box-shadow: 0 1.2rem 3rem rgba(0, 0, 0, 0.35);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.42rem;
  }

  &__bar {
    width: 100%;
    height: 0.3rem;
    margin-top: 0.7rem;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.16);
    overflow: hidden;

    i {
      display: block;
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #ffb38a, #ee5b3f);
      transition: width 0.6s ease;
    }
  }

  &__bars {
    display: flex;
    align-items: flex-end;
    gap: 0.25rem;
    height: 2.4rem;
    margin-bottom: 0.4rem;

    span {
      width: 0.32rem;
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(180deg, #ffd0b8, #ee5b3f);
      transform-origin: bottom;
      animation: qc-beat 1s ease-in-out infinite;
    }
  }

  &__title {
    margin: 0;
    font-size: 0.98rem;
    font-weight: 600;
  }

  &__tip {
    margin: 0;
    font-size: 0.74rem;
    opacity: 0.85;
  }

  &__elapsed {
    margin: 0.2rem 0 0;
    font-size: 0.66rem;
    opacity: 0.6;
  }
}

@keyframes qc-beat {
  0%, 100% {
    transform: scaleY(0.35);
  }
  50% {
    transform: scaleY(1);
  }
}

/* 结果 */
.qc-result {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #f7f8fa;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.8rem 1rem 0.5rem;
    font-size: 0.95rem;
    font-weight: 600;
    color: #222;
  }

  &__body {
    flex: 1;
    overflow-y: auto;
    padding: 0 0.8rem 0.6rem;
  }

  &__player {
    margin: 0 auto 0.6rem;
    border-radius: 0.7rem;
    overflow: hidden;
    background: #000;

    video {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: contain;
    }

    &--tall {
      width: 62%;
      aspect-ratio: 9 / 16;
    }

    &--square {
      width: 82%;
      aspect-ratio: 1 / 1;
    }

    &--wide {
      width: 100%;
      aspect-ratio: 16 / 9;
    }
  }

  &__meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin-bottom: 0.6rem;

    span {
      padding: 0.1rem 0.45rem;
      border-radius: 999px;
      font-size: 0.64rem;
      color: #5d6a7e;
      background: #eef1f6;
    }
  }

  &__publish {
    padding: 0.1rem 0.6rem;
    background: #fff;
    border-radius: 0.7rem;
  }

  /* 草稿提示：没发布也不会丢，弱化字号但保证可读 */
  &__tip {
    margin: 0.15rem 0 0.45rem;
    font-size: 0.62rem;
    color: #9aa4b2;
    line-height: 1.5;
  }

  &__footer {
    display: flex;
    gap: 0.6rem;
    padding: 0.6rem 0.8rem calc(0.6rem + env(safe-area-inset-bottom));
    background: #fff;

    .van-button {
      flex: 1;
    }
  }
}

.qc-album-cover {
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 0.25rem;
  object-fit: cover;
}

/* 快捷新建专辑弹窗 */
.qc-quick-album {
  padding: 0.3rem 0.2rem 0.6rem;

  &__tip {
    margin: 0.2rem 0.6rem 0;
    font-size: 0.64rem;
    color: #9aa4b2;
    line-height: 1.5;
  }
}

.qc-picker {
  height: 100%;
  display: flex;
  flex-direction: column;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.8rem 1rem;
    font-size: 0.9rem;
    font-weight: 600;
    border-bottom: 1px solid #f2f2f2;
  }

  &__body {
    flex: 1;
    overflow-y: auto;
    padding: 0.4rem 0.6rem 1rem;
  }

  /* 快捷新建专辑入口：虚线卡片，和下面的专辑卡片区分开 */
  &__create {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    margin: 0.2rem 0.4rem 0.5rem;
    padding: 0.6rem 0.55rem;
    border: 1px dashed #ffb199;
    border-radius: 0.5rem;
    background: #fff8f5;
    color: #ee5b3f;
  }

  &__create-icon {
    font-size: 1rem;
  }

  &__create-text {
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    font-size: 0.8rem;
    font-weight: 600;

    small {
      font-size: 0.62rem;
      font-weight: 400;
      color: #a08a83;
    }
  }

  &__item {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    padding: 0.55rem 0.4rem;
    border-radius: 0.5rem;

    &.active {
      background: #fff5ec;
    }
  }

  &__cover {
    width: 2.6rem;
    height: 2.6rem;
    border-radius: 0.35rem;
    object-fit: cover;
    flex-shrink: 0;
    background: #eee;
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__name {
    font-size: 0.85rem;
    color: #222;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__meta {
    font-size: 0.68rem;
    color: #999;
  }

  &__check {
    color: #ee5b3f;
  }
}
</style>