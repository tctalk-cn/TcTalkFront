<template>
  <div class="template-apply">
    <HeaderTop go-back="true" :head-title="isComic ? '漫画模板' : '一键成片'" go-back-fallback="/creative/center/myTemplate"/>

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

      <!-- 素材选择（漫画模板的素材是页图，见下方独立区块） -->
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

      <!-- 漫画：封面 + 书名简介 + 页图，成片结果是一本可直接连载的书 -->
      <template v-if="isComic">
        <section class="apply-card">
          <header class="apply-card__header">
            <h3>作品信息</h3>
            <span class="apply-card__extra">生成后进入作品管理继续连载</span>
          </header>

          <div class="comic-head">
            <button type="button" class="comic-cover" @click="pickComicCover">
              <img v-if="comicForm.coverUrl" :src="comicForm.coverUrl" alt="封面"/>
              <div v-else class="comic-cover__empty">
                <van-icon name="photograph" size="18"/>
                <span>{{ uploadingCover ? '上传中…' : '封面' }}</span>
              </div>
            </button>
            <div class="comic-fields">
              <van-field
                  v-model="comicForm.title"
                  label="书名"
                  maxlength="40"
                  placeholder="例如：深夜小食肆"
              />
              <van-field
                  v-model="comicForm.intro"
                  label="简介"
                  type="textarea"
                  rows="2"
                  autosize
                  maxlength="300"
                  placeholder="一句话讲清题材与看点"
              />
            </div>
          </div>

          <p v-if="!comicForm.coverUrl" class="comic-hint">
            不上传封面时先用模板封面生成，之后可在作品管理里更换
          </p>
        </section>

        <section class="apply-card">
          <header class="apply-card__header">
            <h3>页图</h3>
            <span class="apply-card__extra">
              已传 {{ comicPages.length }} 页<template v-if="comicSpec.minPages"> · 至少 {{ comicSpec.minPages }} 页</template>
              <template v-if="uploadingCount"> · 上传中 {{ uploadingCount }} 张</template>
            </span>
          </header>

          <div class="page-grid">
            <div v-for="(url, index) in comicPages" :key="`${url}-${index}`" class="page-cell">
              <img :src="url" :alt="`第${index + 1}页`" loading="lazy"/>
              <span class="page-cell__no">{{ index + 1 }}</span>
              <button type="button" class="page-cell__del" @click="comicPages.splice(index, 1)">
                <van-icon name="cross" size="10"/>
              </button>
            </div>
            <!-- 上传中的占位格：一次选多张时逐张回填，占位让用户看到还剩几张在传 -->
            <div v-for="n in uploadingCount" :key="`up-${n}`" class="page-cell page-cell--loading">
              <van-loading size="14" color="#ee5b3f"/>
            </div>
            <button type="button" class="page-cell page-cell--add" @click="pickComicPages">
              <van-icon name="plus" size="18"/>
              <span>加页</span>
            </button>
          </div>

          <p class="comic-hint">
            点「加页」可一次选多张（图片按选择顺序追加）；页序就是阅读顺序，单话最多 {{ comicSpec.maxPages }} 页
          </p>
        </section>

        <!-- 两个隐藏选择器挂在最外层：避免嵌在按钮/网格里导致点击事件与多选行为不稳定 -->
        <input
            ref="coverInputRef"
            class="file-hidden"
            type="file"
            accept="image/*"
            @change="onComicCoverChange"
        />
        <input
            ref="pagesInputRef"
            class="file-hidden"
            type="file"
            accept="image/*"
            multiple
            @change="onComicPagesChange"
        />
      </template>

      <!-- 槽位表单 -->
      <section v-if="!isComic" class="apply-card">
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

      <!-- 成片风格（漫画没有画面合成参数，直接隐藏） -->
      <section v-if="!isComic" class="apply-card">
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
          {{ isComic ? '按模板生成作品' : '一键成片' }}
        </van-button>
        <p class="template-apply__submit-tip">
          {{ isComic ? '生成后直接跳到作品管理，可继续加页与开新话' : '生成通常需要 10~60 秒，可以先去忙别的' }}
        </p>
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
              color="#ee5b3f"
          >
            <div class="progress-panel__rate">{{ renderRate }}%</div>
          </van-circle>

          <template v-if="job && job.status === RenderJobStatus.SUCCESS">
            <video
                v-if="job.outputUrl && !isComic"
                class="progress-panel__video"
                :src="job.outputUrl"
                :poster="job.outputCoverUrl || undefined"
                controls
                playsinline
                preload="metadata"
            />
            <p class="progress-panel__text">
              {{ isComic ? '作品已生成，点「完成」进入作品管理继续连载' : `成片已生成${job.outputMediaId ? '，并发布到所选专辑' : ''}` }}
            </p>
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
          <van-button v-else block round type="primary" @click="closeProgress">
            {{ isComic ? '进入作品管理' : '完成' }}
          </van-button>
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
  TemplateBizType,
  TemplateDetailResult,
  RenderApplyPayload,
  useApplyRender,
  useQueryRenderJob,
  useQueryTemplateDetail,
} from '@/api/creation/template_api.ts'
import {uploadComicImage} from '@/api/creation/comic_api.ts'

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

/** 漫画模板：素材是页图而不是作品，填槽与提交都走独立分支 */
const isComic = computed(() => template.value?.bizType === TemplateBizType.COMIC)

/** 漫画模板配置（来自 DSL 的 comic 段），缺省按"至少1页、免费话"兜底 */
const comicSpec = computed(() => {
  const raw = version.value?.dslJson
  if (!raw) {
    return {chapterTitle: '', minPages: 1, maxPages: 200, chargeType: 0, price: 0, freePageCount: 0}
  }
  try {
    const comic = JSON.parse(raw)?.comic ?? {}
    return {
      chapterTitle: comic.chapterTitle || '',
      minPages: Number(comic.minPages) > 0 ? Number(comic.minPages) : 1,
      maxPages: Number(comic.maxPages) > 0 ? Number(comic.maxPages) : 200,
      chargeType: comic.chargeType === 1 ? 1 : 0,
      price: Number(comic.price) || 0,
      freePageCount: Number(comic.freePageCount) || 0,
    }
  } catch (e) {
    console.warn('漫画模板配置解析失败，按默认值处理', e)
    return {chapterTitle: '', minPages: 1, maxPages: 200, chargeType: 0, price: 0, freePageCount: 0}
  }
})

/** 漫画表单：书名 + 简介 + 封面 + 页图 */
const comicForm = reactive({title: '', intro: '', coverUrl: ''})
const comicPages = ref<string[]>([])
const coverInputRef = ref<HTMLInputElement | null>(null)
const pagesInputRef = ref<HTMLInputElement | null>(null)
const uploadingCover = ref(false)
/** 正在上传的页图张数：既驱动骨架占位，也用来拦住重复点 */
const uploadingCount = ref(0)

const pickComicCover = () => {
  if (uploadingCover.value) {
    return
  }
  coverInputRef.value?.click()
}

const pickComicPages = () => {
  // 不拦上传中：用户连点只是再开一次选择器，已传的张数由 remain 兜住
  pagesInputRef.value?.click()
}

const onComicCoverChange = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) {
    return
  }
  uploadingCover.value = true
  try {
    const res = await uploadComicImage(file)
    const url = res?.data
    if (!url) {
      throw new Error('empty url')
    }
    comicForm.coverUrl = url
  } catch (e) {
    showToast('封面上传失败，请重试')
  } finally {
    uploadingCover.value = false
  }
}

const onComicPagesChange = async (event: Event) => {
  const input = event.target as HTMLInputElement
  // FileList 是实时对象，先转数组再清空 input，否则第二次选同一张图不会触发 change
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (!files.length) {
    return
  }
  const remain = Math.max(comicSpec.value.maxPages - comicPages.value.length, 0)
  if (remain <= 0) {
    showToast(`最多 ${comicSpec.value.maxPages} 页`)
    return
  }
  const batch = files.slice(0, remain)
  if (files.length > remain) {
    showToast(`超出上限，本次只传前 ${remain} 张`)
  }

  uploadingCount.value += batch.length
  // 并发上传但按选择顺序回填：每张写入自己的槽位，回来一张填一格，避免顺序错乱或一张失败拖垮整批
  const slots: Array<string | null> = batch.map(() => null)
  const tasks = batch.map(async (file, index) => {
    try {
      const res = await uploadComicImage(file)
      const url = res?.data
      if (!url) {
        return false
      }
      slots[index] = url
      return true
    } catch (e) {
      return false
    } finally {
      uploadingCount.value = Math.max(uploadingCount.value - 1, 0)
    }
  })
  const results = await Promise.all(tasks)
  // 按 slots 顺序拼进列表，保持页序 = 选择顺序
  slots.forEach((url) => {
    if (url) {
      comicPages.value.push(url)
    }
  })
  const failed = results.filter((ok) => !ok).length
  if (failed) {
    showToast(`${failed} 张上传失败，请重试`)
  }
}

const needSource = computed(() => {
  const biz = template.value?.bizType ?? 1
  // 图文(2)靠贴图 URL、漫画(4)靠上传页图，都不需要选已有作品当素材
  return biz !== 2 && biz !== TemplateBizType.COMIC
})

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
  const doneText = isComic.value ? '作品已生成' : '成片完成'
  if (!job.value) {
    return isComic.value ? '正在生成作品' : '正在生成成片'
  }
  if (job.value.status === RenderJobStatus.SUCCESS) {
    return doneText
  }
  if (job.value.status === RenderJobStatus.FAILED) {
    return '生成失败'
  }
  return isComic.value ? '正在生成作品' : '正在生成成片'
})

const progressHint = computed(() => {
  const status = job.value?.status
  if (status === RenderJobStatus.PENDING) {
    return isComic.value ? '排队中，马上开始建书' : '排队中，马上开始渲染'
  }
  return isComic.value ? '正在建书、写入第1话与页图，请稍候' : '正在合成画面与音轨，请稍候'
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
    // 漫画书名默认给模板名，用户可改，省得从空输入框开始
    if (isComic.value && !comicForm.title) {
      comicForm.title = template.value?.name ?? ''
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
  // 漫画走独立校验：书名 + 页数下限，不校验素材/槽位
  if (isComic.value) {
    if (!comicForm.title.trim()) {
      showToast('请填写书名')
      return
    }
    if (comicPages.value.length < comicSpec.value.minPages) {
      showToast(`请至少上传 ${comicSpec.value.minPages} 页页图`)
      return
    }
    const comicPayload: RenderApplyPayload = {
      templateId: template.value.id,
      title: comicForm.title.trim(),
      intro: comicForm.intro.trim() || undefined,
      // 不传封面时后端回落模板封面，保证建书必填的 coverUrl 有值
      coverUrl: comicForm.coverUrl || template.value.coverUrl || undefined,
      imageUrls: [...comicPages.value],
    }
    submitting.value = true
    try {
      const res = await useApplyRender(comicPayload)
      if (Number(res.code) !== 200 || !res.data) {
        showToast(res.message || '生成失败')
        return
      }
      job.value = {jobNo: res.data, templateId: template.value.id, templateVersion: 0, status: RenderJobStatus.PENDING}
      renderRate.value = 0
      showProgress.value = true
      startPolling(res.data)
    } catch (e: any) {
      showToast(e?.message || '生成失败')
    } finally {
      submitting.value = false
    }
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
  if (job.value?.status !== RenderJobStatus.SUCCESS) {
    return
  }
  // 漫画成书的 outputMediaId 存的是 bookId，直接进作品管理继续连载
  if (isComic.value) {
    const bookId = job.value?.outputMediaId
    router.replace(bookId ? {path: `/creation/comic/edit/${bookId}`} : {path: '/creative/center/myComic'})
    return
  }
  router.replace({path: '/creative/templateWorks'})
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
    color: #ee5b3f;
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
    outline: 2px solid #ee5b3f;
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
    background: #ee5b3f;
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
    background: linear-gradient(135deg, #3d8bfd, #ee5b3f);
    color: #fff;
    font-weight: 600;
    box-shadow: 0 4px 10px rgba(31, 111, 208, 0.24);
  }
}

/* 漫画：封面与字段并排，避免整块表单过长 */
.comic-head {
  display: flex;
  gap: 0.5rem;
  align-items: stretch;
}

.comic-cover {
  flex: 0 0 2.1rem;
  width: 2.1rem;
  height: 3.15rem;
  padding: 0;
  border: 1px dashed #d7dee8;
  border-radius: 0.4rem;
  background: #f7f9fc;
  overflow: hidden;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  &__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.16rem;
    height: 100%;
    color: #9aa5b2;
    font-size: 0.5rem;
  }
}

.comic-fields {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.36rem;

  :deep(.van-field) {
    padding: 0.38rem 0.5rem;
    border-radius: 0.4rem;
    background: #f7f9fc;
  }

  :deep(.van-field__label) {
    flex: 0 0 2.2em;
    margin-right: 0.3rem;
    color: #5b6572;
    font-size: $font-size-xs;
  }
}

.comic-hint {
  margin: 0.4rem 0 0;
  font-size: 0.5rem;
  line-height: 1.5;
  color: #9aa5b2;
}

/* 页图网格：aspect-ratio 定高，比 padding-top 撑高更稳，图片不会溢出到相邻格 */
.page-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.36rem;
}

.page-cell {
  position: relative;
  aspect-ratio: 3 / 4;
  border-radius: 0.36rem;
  overflow: hidden;
  background: #f7f9fc;
  border: 1px solid #edf1f6;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  &__no {
    position: absolute;
    left: 0.14rem;
    top: 0.14rem;
    min-width: 0.62rem;
    padding: 0 0.12rem;
    border-radius: 0.2rem;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
    font-size: 0.46rem;
    line-height: 1.5;
    text-align: center;
  }

  &__del {
    position: absolute;
    right: 0.1rem;
    top: 0.1rem;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 0.8rem;
    height: 0.8rem;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
  }

  &--loading {
    display: flex;
    align-items: center;
    justify-content: center;
    border-style: dashed;
    border-color: rgba(238, 91, 63, 0.35);
  }

  &--add {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.16rem;
    border: 1px dashed #d7dee8;
    background: #fff;
    color: #9aa5b2;
    font-size: 0.5rem;
    transition: border-color 0.2s ease, color 0.2s ease;

    &:active {
      border-color: rgba(238, 91, 63, 0.5);
      color: #ee5b3f;
    }
  }
}

/* 隐藏的文件选择器：不能用 hidden 属性之外的 display 干扰，这里统一 visually-hidden */
.file-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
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
    color: #ee5b3f;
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
    color: #ee5b3f;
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