<template>
  <div class="template-apply">
    <HeaderTop go-back="true" head-title="一键成片" go-back-url="/creative/center/myTemplate"/>

    <van-loading v-if="pageLoading" class="template-apply__loading" vertical>模板加载中…</van-loading>

    <template v-else-if="template">
      <!-- 模板信息 -->
      <section class="apply-card apply-card--intro">
        <van-image
            v-if="template.coverUrl"
            class="apply-intro__cover"
            :src="template.coverUrl"
            fit="cover"
        />
        <div class="apply-intro__body">
          <div class="apply-intro__title">
            <h2>{{ template.name }}</h2>
            <span class="apply-intro__badge">{{ bizTypeText(template.bizType) }}</span>
          </div>
          <p v-if="template.intro" class="apply-intro__intro">{{ template.intro }}</p>
          <p class="apply-intro__hint">
            {{ requirementText }}
          </p>
        </div>
      </section>

      <!-- 素材选择 -->
      <section v-if="needSource" class="apply-card">
        <header class="apply-card__header">
          <h3>选择素材</h3>
          <span class="apply-card__extra">已选 {{ selected.length }} 个 · {{ selectedDurationText }}</span>
        </header>

        <div v-if="mediaList.length" class="media-strip">
          <button
              v-for="item in mediaList"
              :key="item.id"
              type="button"
              class="media-thumb"
              :class="{'media-thumb--active': isSelected(item.id)}"
              @click="toggleMedia(item)"
          >
            <van-image v-if="item.coverUrl" :src="item.coverUrl" fit="cover" width="100%" height="100%"/>
            <div v-else class="media-thumb__fallback">{{ bizTypeText(template.bizType) }}</div>
            <span v-if="isSelected(item.id)" class="media-thumb__order">{{ selectedOrder(item.id) }}</span>
            <span class="media-thumb__duration">{{ durationText(item.durationInMs) }}</span>
            <span class="media-thumb__title">{{ item.title }}</span>
          </button>
        </div>

        <van-empty v-else-if="!mediaLoading" :description="emptyMediaText"/>

        <div class="apply-card__footer">
          <span class="media-tip">{{ mediaLoading ? '加载中…' : mediaFinished ? '没有更多素材了' : '' }}</span>
          <van-button
              v-if="!mediaFinished && mediaList.length"
              size="mini"
              plain
              round
              type="primary"
              :loading="mediaLoading"
              @click="loadMedia"
          >
            加载更多
          </van-button>
        </div>
      </section>

      <!-- 槽位表单 -->
      <section class="apply-card">
        <header class="apply-card__header">
          <h3>填写内容</h3>
        </header>

        <div v-for="field in formFields" :key="field.key" class="form-row">
          <label class="form-row__label">
            {{ field.label }}
            <i v-if="field.required" class="form-row__required">*</i>
          </label>
          <van-field
              v-if="field.type === 'textarea'"
              v-model="formValues[field.key]"
              type="textarea"
              rows="2"
              autosize
              :maxlength="field.maxLength || 120"
              show-word-limit
              :placeholder="field.placeholder || `请输入${field.label}`"
          />
          <van-field
              v-else-if="field.type === 'number'"
              v-model.number="formValues[field.key]"
              type="digit"
              :placeholder="field.placeholder || `请输入${field.label}`"
          >
            <template #extra>
              <span class="form-row__unit">{{ field.unit || '' }}</span>
            </template>
          </van-field>
          <van-field
              v-else
              v-model="formValues[field.key]"
              :maxlength="field.maxLength || 60"
              :placeholder="field.placeholder || `请输入${field.label}`"
          />
        </div>

        <!-- 发布到专辑 -->
        <div class="form-row">
          <label class="form-row__label">发布到专辑</label>
          <button type="button" class="form-picker" @click="showAlbumPicker = true">
            <span :class="{'form-picker__placeholder': !selectedAlbum}">
              {{ selectedAlbum ? selectedAlbum.name : '不发布，仅生成成片' }}
            </span>
            <van-icon name="arrow"/>
          </button>
        </div>

        <!-- 高级：图文模板的图片地址 -->
        <div v-if="template.bizType === 2" class="form-row">
          <label class="form-row__label">图片地址（可选）</label>
          <van-field
              v-model="imageUrlText"
              type="textarea"
              rows="3"
              autosize
              placeholder="每行一个图片地址，留空则用模板封面生成"
          />
        </div>
      </section>

      <!-- 成片风格 -->
      <section class="apply-card">
        <header class="apply-card__header">
          <h3>成片风格与时长</h3>
          <span class="apply-card__extra">不选就按模板默认</span>
        </header>

        <div class="effect-row">
          <span class="effect-row__label">文字动效</span>
          <div class="effect-chips">
            <button
                v-for="opt in textAnimationOptions"
                :key="opt.value"
                type="button"
                class="effect-chip"
                :class="{'effect-chip--active': textAnimation === opt.value}"
                @click="textAnimation = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <div class="effect-row">
          <span class="effect-row__label">画面风格</span>
          <div class="effect-chips">
            <button
                v-for="opt in lookOptions"
                :key="opt.value"
                type="button"
                class="effect-chip"
                :class="{'effect-chip--active': look === opt.value}"
                @click="look = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <div class="effect-row">
          <span class="effect-row__label">成片时长</span>
          <div class="effect-chips">
            <button
                v-for="opt in durationOptions"
                :key="opt.label"
                type="button"
                class="effect-chip"
                :class="{'effect-chip--active': durationMs === opt.value}"
                @click="durationMs = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>
      </section>

      <div class="template-apply__submit">
        <van-button
            block
            round
            type="primary"
            :loading="submitting"
            loading-text="提交中…"
            @click="onSubmit"
        >
          一键成片
        </van-button>
        <p class="template-apply__submit-tip">生成通常需要 10~60 秒，可以先去忙别的</p>
      </div>
    </template>

    <van-empty v-else description="模板不存在或已下线"/>

    <!-- 专辑选择 -->
    <van-popup v-model:show="showAlbumPicker" position="bottom" round>
      <div class="album-picker">
        <header class="album-picker__header">
          <span>选择专辑</span>
          <van-icon name="cross" @click="showAlbumPicker = false"/>
        </header>
        <div class="album-picker__list">
          <button type="button" class="album-row" @click="pickAlbum(null)">
            <span class="album-row__name">不发布，仅生成成片</span>
            <van-icon v-if="!selectedAlbum" name="success"/>
          </button>
          <button
              v-for="item in albums"
              :key="item.id"
              type="button"
              class="album-row"
              @click="pickAlbum(item)"
          >
            <span class="album-row__name">{{ item.name }}</span>
            <van-icon v-if="selectedAlbum && String(selectedAlbum.id) === String(item.id)" name="success"/>
          </button>
        </div>
      </div>
    </van-popup>

    <!-- 渲染进度 -->
    <van-popup v-model:show="showProgress" position="bottom" round :close-on-click-overlay="false" class="progress-popup">
      <div class="progress-panel">
        <header class="progress-panel__header">
          <span>{{ jobTitle }}</span>
          <van-icon v-if="!rendering" name="cross" @click="closeProgress"/>
        </header>

        <div class="progress-panel__body">
          <van-circle
              v-if="rendering"
              :current-rate="renderRate"
              :rate="100"
              :speed="100"
              :stroke-width="70"
              size="110px"
              layer-color="#eef2f7"
              color="#1f6fd0"
          >
            <div class="progress-panel__rate">{{ renderRate }}%</div>
          </van-circle>

          <template v-if="job && job.status === RenderJobStatus.SUCCESS">
            <video
                v-if="job.outputUrl"
                class="progress-panel__video"
                :src="job.outputUrl"
                :poster="job.outputCoverUrl || undefined"
                controls
                playsinline
                preload="metadata"
            />
            <p class="progress-panel__text">成片已生成{{ job.outputMediaId ? '，并发布到所选专辑' : '' }}</p>
          </template>

          <p v-else-if="job && job.status === RenderJobStatus.FAILED" class="progress-panel__text progress-panel__text--fail">
            {{ job.failReason || '生成失败，请换个素材再试一次' }}
          </p>
          <p v-else class="progress-panel__text">{{ progressHint }}</p>
        </div>

        <div class="progress-panel__footer">
          <van-button
              v-if="job && job.status === RenderJobStatus.FAILED"
              block
              round
              type="primary"
              @click="onSubmit"
          >
            重新生成
          </van-button>
          <van-button v-else-if="rendering" block round plain type="primary" @click="closeProgress">
            收起点，稍后到「我的成片」查看
          </van-button>
          <van-button v-else block round type="primary" @click="closeProgress">完成</van-button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, onUnmounted, reactive, ref} from 'vue'
import {useRoute, useRouter} from 'vue-router'
import {showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {useLoadMediaByType} from '@/api/creation/media_api.ts'
import {useListMemberAlbums} from '@/api/creation/album_api.ts'
import type {MediaData} from '@/models/media.ts'
import type {Album} from '@/models/album.ts'
import {
  bizTypeText,
  RenderJobResult,
  RenderJobStatus,
  TemplateDetailResult,
  RenderApplyPayload,
  useApplyRender,
  useQueryRenderJob,
  useQueryTemplateDetail,
} from '@/api/creation/template_api.ts'

interface SlotField {
  key: string
  label: string
  type: 'text' | 'textarea' | 'number'
  required?: boolean
  maxLength?: number
  placeholder?: string
  unit?: string
}

const route = useRoute()
const router = useRouter()

const templateId = computed(() => String(route.query.templateId || ''))

const pageLoading = ref(true)
const detail = ref<TemplateDetailResult | null>(null)
const template = computed(() => detail.value?.template ?? null)
const version = computed(() => detail.value?.currentVersion ?? null)

const needSource = computed(() => (template.value?.bizType ?? 1) !== 2)

/** 成片风格选择，空字符串表示跟模板 */
const textAnimation = ref('')
const look = ref('')

const textAnimationOptions = [
  {value: '', label: '跟模板'},
  {value: 'fade', label: '淡入'},
  {value: 'slideUp', label: '上浮'},
  {value: 'pop', label: '弹入'},
  {value: 'typewriter', label: '打字机'},
  {value: 'karaoke', label: '逐字高亮'},
]

const lookOptions = [
  {value: '', label: '跟模板'},
  {value: 'vivid', label: '鲜艳'},
  {value: 'film', label: '胶片'},
  {value: 'cool', label: '冷调'},
  {value: 'warm', label: '暖调'},
]

/** 成片时长，0 表示跟随模板/素材 */
const durationMs = ref(0)
const durationOptions = [
  {value: 0, label: '跟模板'},
  {value: 10000, label: '10秒'},
  {value: 20000, label: '20秒'},
  {value: 30000, label: '30秒'},
  {value: 60000, label: '60秒'},
]

/** 素材 */
const mediaList = ref<MediaData[]>([])
const mediaCursor = ref<number | string>(0)
const mediaLoading = ref(false)
const mediaFinished = ref(false)
const selected = ref<MediaData[]>([])

/** 表单 */
const formValues = reactive<Record<string, any>>({})
const imageUrlText = ref('')
const albums = ref<Album[]>([])
const selectedAlbum = ref<Album | null>(null)
const showAlbumPicker = ref(false)

/** 提交与轮询 */
const submitting = ref(false)
const showProgress = ref(false)
const job = ref<RenderJobResult | null>(null)
const renderRate = ref(0)
let pollTimer: number | null = null

const defaultFields: SlotField[] = [
  {key: 'title', label: '标题', type: 'text', required: true, maxLength: 60},
  {key: 'subtitle', label: '副标题 / 作者名', type: 'text', maxLength: 40, placeholder: '会出现在画面里'},
]

const formFields = computed<SlotField[]>(() => {
  const raw = version.value?.slotSchemaJson
  if (!raw) {
    return defaultFields
  }
  try {
    const parsed = JSON.parse(raw)
    const fields = Array.isArray(parsed) ? parsed : parsed?.fields
    if (!Array.isArray(fields) || !fields.length) {
      return defaultFields
    }
    return fields
        .map((item: any): SlotField => ({
          key: item.key || item.field || item.name,
          label: item.label || item.title || item.key,
          type: (item.type === 'textarea' ? 'textarea' : item.type === 'number' ? 'number' : 'text') as SlotField['type'],
          required: !!item.required,
          maxLength: item.maxLength || item.max,
          placeholder: item.placeholder,
          unit: item.unit,
        }))
        .filter((item: SlotField) => !!item.key)
  } catch (e) {
    console.warn('槽位声明解析失败，使用默认表单', e)
    return defaultFields
  }
})

const requirementText = computed(() => {
  if (!template.value) {
    return ''
  }
  const type = template.value.bizType
  const parts: string[] = []
  if (type === 1) {
    parts.push('选你的声音作品，模板会自动配音效与字幕')
  } else if (type === 3) {
    parts.push('选你的视频作品，模板会套上片头片尾与转场')
  } else {
    parts.push('图文模板按模板封面与标题出片')
  }
  const v = version.value
  if (v?.minMediaMs) {
    parts.push(`素材总时长不少于 ${Math.round(v.minMediaMs / 1000)} 秒`)
  }
  if (v?.maxMediaMs) {
    parts.push(`不超过 ${Math.round(v.maxMediaMs / 1000)} 秒`)
  }
  return parts.join('，')
})

const emptyMediaText = computed(() =>
    template.value?.bizType === 1 ? '还没有声音作品，先去创作中心上传一条吧' : '还没有视频作品，先去创作中心上传一条吧')

const selectedDurationText = computed(() => {
  const total = selected.value.reduce((sum, item) => sum + (item.durationInMs || 0), 0)
  return durationText(total)
})

const rendering = computed(() => {
  const status = job.value?.status
  return status === RenderJobStatus.PENDING || status === RenderJobStatus.RENDERING
})

const jobTitle = computed(() => {
  if (!job.value) {
    return '正在生成成片'
  }
  if (job.value.status === RenderJobStatus.SUCCESS) {
    return '成片完成'
  }
  if (job.value.status === RenderJobStatus.FAILED) {
    return '生成失败'
  }
  return '正在生成成片'
})

const progressHint = computed(() => {
  const status = job.value?.status
  if (status === RenderJobStatus.PENDING) {
    return '排队中，马上开始渲染'
  }
  return '正在合成画面与音轨，请稍候'
})

const durationText = (ms?: number) => {
  if (!ms || ms <= 0) {
    return '未知时长'
  }
  const totalSeconds = Math.round(ms / 1000)
  const minute = Math.floor(totalSeconds / 60)
  const second = totalSeconds % 60
  return minute > 0 ? `${minute}分${second}秒` : `${second}秒`
}

const isSelected = (id: string) => selected.value.some((item) => String(item.id) === String(id))
const selectedOrder = (id: string) => selected.value.findIndex((item) => String(item.id) === String(id)) + 1

const toggleMedia = (item: MediaData) => {
  const index = selected.value.findIndex((row) => String(row.id) === String(item.id))
  if (index >= 0) {
    selected.value.splice(index, 1)
    return
  }
  if (selected.value.length >= 20) {
    showToast('最多选择 20 个素材')
    return
  }
  selected.value.push(item)
  if (!formValues.title) {
    formValues.title = item.title
  }
}

const loadMedia = async () => {
  if (mediaLoading.value || mediaFinished.value || !template.value) {
    return
  }
  mediaLoading.value = true
  try {
    const mediaType = template.value.bizType === 1 ? 1 : 0
    const res = await useLoadMediaByType(mediaType, mediaCursor.value, 12)
    const rows = res?.data ?? []
    mediaList.value = [...mediaList.value, ...rows]
    if (rows.length) {
      mediaCursor.value = rows[rows.length - 1].id
    }
    mediaFinished.value = rows.length < 12
  } catch (e) {
    console.warn('素材加载失败', e)
    showToast('素材加载失败')
    mediaFinished.value = true
  } finally {
    mediaLoading.value = false
  }
}

const loadAlbums = async () => {
  try {
    const res = await useListMemberAlbums(1, 50)
    // 后端 CommonResult 的 code 是字符串 "200"，必须转数字再比较
    albums.value = Number(res?.code) === 200 ? (res.data ?? []) : []
  } catch (e) {
    console.warn('专辑列表加载失败', e)
  }
}

const pickAlbum = (album: Album | null) => {
  selectedAlbum.value = album
  showAlbumPicker.value = false
}

const loadDetail = async () => {
  pageLoading.value = true
  try {
    const res = await useQueryTemplateDetail(templateId.value)
    if (Number(res.code) !== 200 || !res.data) {
      showToast(res.message || '模板不存在或已下线')
      detail.value = null
      return
    }
    detail.value = res.data
    formFields.value.forEach((field) => {
      if (formValues[field.key] === undefined) {
        formValues[field.key] = ''
      }
    })
    if (needSource.value) {
      await loadMedia()
    }
  } catch (e) {
    console.warn('模板详情加载失败', e)
    showToast('模板详情加载失败')
  } finally {
    pageLoading.value = false
  }
}

const onSubmit = async () => {
  if (!template.value || submitting.value) {
    return
  }
  if (needSource.value && !selected.value.length) {
    showToast('请先选择素材')
    return
  }
  const missing = formFields.value.find((field) => field.required && !String(formValues[field.key] ?? '').trim())
  if (missing) {
    showToast(`请填写${missing.label}`)
    return
  }

  const payload: RenderApplyPayload = {
    templateId: template.value.id,
    sourceMediaIds: selected.value.map((item) => item.id),
    title: formValues.title || undefined,
    subtitle: formValues.subtitle || undefined,
    albumId: selectedAlbum.value ? selectedAlbum.value.id : null,
  }
  if (textAnimation.value) {
    payload.textAnimation = textAnimation.value
  }
  if (look.value) {
    payload.look = look.value
  }
  if (durationMs.value > 0) {
    payload.durationMs = durationMs.value
  }
  if (template.value.bizType === 2) {
    const urls = imageUrlText.value
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => !!line)
    if (urls.length) {
      payload.imageUrls = urls
    }
    payload.coverUrl = payload.coverUrl || template.value.coverUrl || undefined
  }

  submitting.value = true
  try {
    const res = await useApplyRender(payload)
    if (Number(res.code) !== 200 || !res.data) {
      showToast(res.message || '发起成片失败')
      return
    }
    job.value = {jobNo: res.data, templateId: template.value.id, templateVersion: 0, status: RenderJobStatus.PENDING}
    renderRate.value = 0
    showProgress.value = true
    startPolling(res.data)
  } catch (e: any) {
    showToast(e?.message || '发起成片失败')
  } finally {
    submitting.value = false
  }
}

const startPolling = (jobNo: string) => {
  stopPolling()
  const tick = async () => {
    try {
      const res = await useQueryRenderJob(jobNo)
      if (Number(res.code) !== 200 || !res.data) {
        return
      }
      job.value = res.data
      const progress = res.data.progress ?? 0
      renderRate.value = res.data.status === RenderJobStatus.SUCCESS ? 100 : Math.min(99, Math.max(progress, renderRate.value + 3))
      if (res.data.status === RenderJobStatus.SUCCESS || res.data.status === RenderJobStatus.FAILED
          || res.data.status === RenderJobStatus.CANCELED) {
        stopPolling()
      }
    } catch (e) {
      console.warn('成片进度查询失败', e)
    }
  }
  tick()
  pollTimer = window.setInterval(tick, 2000)
}

const stopPolling = () => {
  if (pollTimer !== null) {
    window.clearInterval(pollTimer)
    pollTimer = null
  }
}

const closeProgress = () => {
  showProgress.value = false
  if (job.value?.status === RenderJobStatus.SUCCESS) {
    router.replace({path: '/creative/templateWorks'})
  }
}

onMounted(async () => {
  await loadDetail()
  await loadAlbums()
})

onUnmounted(() => {
  stopPolling()
})
</script>

<style lang="scss" scoped>
.template-apply {
  min-height: 100vh;
  padding: 0.5rem 0.6rem 6rem;
  background: #f5f7fa;
  box-sizing: border-box;

  &__loading {
    padding: 4rem 0;
  }

  &__submit {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 0.6rem 0.8rem calc(0.6rem + env(safe-area-inset-bottom));
    background: rgba(255, 255, 255, 0.96);
    box-shadow: 0 -0.1rem 0.4rem rgba(17, 34, 61, 0.08);
    z-index: 10;
  }

  &__submit-tip {
    margin: 0.35rem 0 0;
    text-align: center;
    font-size: 0.55rem;
    color: #9aa5b2;
  }
}

.apply-card {
  margin-bottom: 0.6rem;
  padding: 0.6rem;
  border-radius: 0.6rem;
  background: #fff;
  box-shadow: 0 0.1rem 0.35rem rgba(17, 34, 61, 0.05);

  &--intro {
    display: flex;
    gap: 0.6rem;
  }

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.5rem;

    h3 {
      margin: 0;
      font-size: $font-size-sm;
      font-weight: 600;
      color: #1b222c;
    }
  }

  &__extra {
    font-size: 0.55rem;
    color: #8a94a1;
  }

  &__footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 0.4rem;
    min-height: 1.4rem;
  }
}

.apply-intro {
  &__cover {
    flex: none;
    width: 3.6rem;
    height: 4.8rem;
    border-radius: 0.4rem;
    overflow: hidden;
    background: #eef2f7;
  }

  &__body {
    flex: 1;
    min-width: 0;
  }

  &__title {
    display: flex;
    align-items: center;
    gap: 0.35rem;

    h2 {
      margin: 0;
      font-size: $font-size-mx;
      font-weight: 700;
      color: #1b222c;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  &__badge {
    flex: none;
    padding: 0.05rem 0.3rem;
    border-radius: 0.3rem;
    background: #e6f0ff;
    color: #1f6fd0;
    font-size: 0.55rem;
    font-weight: 600;
  }

  &__intro {
    margin: 0.3rem 0 0;
    font-size: $font-size-xs;
    color: #6b7683;
    line-height: 1.45;
  }

  &__hint {
    margin: 0.35rem 0 0;
    font-size: 0.55rem;
    color: #9aa5b2;
    line-height: 1.5;
  }
}

.media-strip {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.4rem;
}

.media-thumb {
  position: relative;
  padding: 0;
  border: 0;
  border-radius: 0.4rem;
  overflow: hidden;
  background: #eef2f7;
  font-family: inherit;
  text-align: left;

  &--active {
    outline: 2px solid #1f6fd0;
    outline-offset: -2px;
  }

  .van-image,
  &__fallback {
    display: block;
    width: 100%;
    height: 2.6rem;
  }

  &__fallback {
    display: flex;
    align-items: center;
    justify-content: center;
    color: #9aa5b2;
    font-size: 0.55rem;
    background: linear-gradient(160deg, #eef4fb, #dfe9f6);
  }

  &__order {
    position: absolute;
    top: 0.2rem;
    left: 0.2rem;
    width: 0.9rem;
    height: 0.9rem;
    border-radius: 50%;
    background: #1f6fd0;
    color: #fff;
    font-size: 0.5rem;
    line-height: 0.9rem;
    text-align: center;
  }

  &__duration {
    position: absolute;
    right: 0.15rem;
    top: 0.2rem;
    padding: 0 0.2rem;
    border-radius: 0.2rem;
    background: rgba(15, 28, 48, 0.55);
    color: #fff;
    font-size: 0.45rem;
  }

  &__title {
    display: block;
    padding: 0.2rem 0.25rem 0.3rem;
    font-size: 0.55rem;
    color: #3d4753;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.media-tip {
  font-size: 0.55rem;
  color: #9aa5b2;
}

.effect-row {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  margin-bottom: 0.45rem;

  &__label {
    flex: 0 0 3.4rem;
    padding-top: 0.28rem;
    font-size: $font-size-xs;
    color: #5b6572;
  }
}

.effect-chips {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: 0.28rem;
}

.effect-chip {
  padding: 0.24rem 0.5rem;
  border: 1px solid #e4e9f0;
  border-radius: 0.5rem;
  background: #f7f9fc;
  font-size: 0.62rem;
  line-height: 1.1;
  color: #5b6572;
  transition: all 0.15s ease;

  &--active {
    border-color: transparent;
    background: linear-gradient(135deg, #3d8bfd, #1f6fd0);
    color: #fff;
    font-weight: 600;
    box-shadow: 0 4px 10px rgba(31, 111, 208, 0.24);
  }
}

.form-row {
  margin-bottom: 0.5rem;

  &__label {
    display: block;
    margin-bottom: 0.2rem;
    font-size: $font-size-xs;
    color: #5b6572;
  }

  &__required {
    color: #f2534d;
    font-style: normal;
    margin-left: 0.1rem;
  }

  &__unit {
    font-size: 0.55rem;
    color: #9aa5b2;
  }

  :deep(.van-field) {
    padding: 0.4rem 0.5rem;
    border-radius: 0.4rem;
    background: #f7f9fc;
  }
}

.form-picker {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 0.5rem 0.55rem;
  border: 0;
  border-radius: 0.4rem;
  background: #f7f9fc;
  color: #3d4753;
  font-size: $font-size-xs;
  font-family: inherit;

  &__placeholder {
    color: #a1aab6;
  }
}

.album-picker {
  max-height: 60vh;
  display: flex;
  flex-direction: column;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.6rem 0.7rem;
    font-size: $font-size-sm;
    font-weight: 600;
    border-bottom: 1px solid #f0f3f7;
  }

  &__list {
    overflow-y: auto;
  }
}

.album-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 0.65rem 0.7rem;
  border: 0;
  background: #fff;
  font-family: inherit;
  font-size: $font-size-xs;
  color: #3d4753;

  &__name {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    padding-right: 0.5rem;
  }

  .van-icon {
    color: #1f6fd0;
  }
}

.progress-popup {
  width: 100%;
}

.progress-panel {
  padding: 0.7rem 0.8rem calc(0.8rem + env(safe-area-inset-bottom));

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: $font-size-sm;
    font-weight: 600;
    color: #1b222c;
  }

  &__body {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 1rem 0 0.8rem;
  }

  &__rate {
    font-size: $font-size-mx;
    font-weight: 700;
    color: #1f6fd0;
  }

  &__video {
    width: 60%;
    max-height: 14rem;
    border-radius: 0.5rem;
    background: #000;
  }

  &__text {
    margin: 0.6rem 0 0;
    font-size: $font-size-xs;
    color: #6b7683;
    text-align: center;
    line-height: 1.5;

    &--fail {
      color: #d9534f;
    }
  }

  &__footer {
    padding-top: 0.4rem;
  }
}
</style>