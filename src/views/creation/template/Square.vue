<template>
  <div class="template-square">
    <!-- 形态切换 -->
    <div class="template-square__biz">
      <button
          v-for="item in bizOptions"
          :key="item.value"
          type="button"
          class="biz-chip"
          :class="{'biz-chip--active': bizType === item.value}"
          @click="onBizChange(item.value)"
      >
        {{ item.label }}
      </button>
    </div>

    <!-- 分类 -->
    <div v-if="categories.length" class="template-square__categories">
      <button
          type="button"
          class="category-chip"
          :class="{'category-chip--active': !category}"
          @click="onCategoryChange('')"
      >
        全部
      </button>
      <button
          v-for="item in categories"
          :key="item"
          type="button"
          class="category-chip"
          :class="{'category-chip--active': category === item}"
          @click="onCategoryChange(item)"
      >
        {{ item }}
      </button>
    </div>

    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <van-list
          v-model:loading="loading"
          :finished="finished"
          finished-text="没有更多模板了"
          :immediate-check="false"
          @load="loadData('load')"
      >
        <div v-if="list.length" class="template-square__grid">
          <article
              v-for="item in list"
              :key="item.id"
              class="template-card"
              @click="openTemplate(item)"
          >
            <div class="template-card__cover">
              <van-image v-if="item.coverUrl" :src="item.coverUrl" fit="cover" width="100%" height="100%"/>
              <div v-else class="template-card__cover-fallback">{{ bizTypeText(item.bizType) }}</div>
              <span class="template-card__badge">{{ bizTypeText(item.bizType) }}</span>
              <span class="template-card__action">{{ item.bizType === 4 ? '去连载' : '一键成片' }}</span>
            </div>
            <div class="template-card__body">
              <h3 class="template-card__name">{{ item.name }}</h3>
              <p v-if="item.intro" class="template-card__intro">{{ item.intro }}</p>
              <div class="template-card__meta">
                <span>{{ formatUseCount(item.useCount) }}人用过</span>
                <span v-if="item.category" class="template-card__category">{{ item.category }}</span>
              </div>
            </div>
          </article>
        </div>
        <van-empty
            v-else-if="!loading"
            description="该形态还没有上线的模板，去管理端发布一个吧"
        />
      </van-list>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import {onMounted, ref} from 'vue'
import {useRoute, useRouter} from 'vue-router'
import {showToast} from 'vant'
import {bizTypeText, TemplateItem, useListTemplateCategories, useListTemplates} from '@/api/creation/template_api.ts'

const PAGE_SIZE = 8

const router = useRouter()

const bizOptions = [
  {label: '全部', value: 0},
  {label: '音频模板', value: 1},
  {label: '图文模板', value: 2},
  {label: '视频模板', value: 3},
  {label: '漫画模板', value: 4},
]

const initialBizType = Number(useRoute().query.bizType || 0)
const bizType = ref(Number.isFinite(initialBizType) && initialBizType > 0 ? initialBizType : 0)
const category = ref('')
const categories = ref<string[]>([])

const list = ref<TemplateItem[]>([])
const pageNum = ref(1)
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)

const loadData = async (type: 'load' | 'refresh' = 'load') => {
  if (type === 'refresh') {
    pageNum.value = 1
    finished.value = false
  }
  try {
    const res = await useListTemplates(bizType.value, category.value, pageNum.value, PAGE_SIZE)
    // 后端 CommonResult 的 code 是字符串 "200"，必须转数字再比较
    if (Number(res.code) !== 200) {
      showToast(res.message || '模板加载失败')
      finished.value = true
      return
    }
    const rows = res.data?.list ?? []
    list.value = type === 'refresh' ? rows : [...list.value, ...rows]
    const total = res.data?.total ?? list.value.length
    finished.value = list.value.length >= total || rows.length < PAGE_SIZE
    pageNum.value += 1
  } catch (e) {
    console.warn('模板列表加载失败', e)
    showToast('模板加载失败，请稍后重试')
    finished.value = true
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const loadCategories = async () => {
  try {
    const res = await useListTemplateCategories()
    categories.value = Number(res.code) === 200 ? (res.data ?? []) : []
  } catch (e) {
    console.warn('模板分类加载失败', e)
  }
}

const onRefresh = () => {
  loadData('refresh')
}

const resetAndLoad = () => {
  list.value = []
  pageNum.value = 1
  finished.value = false
  loading.value = true
  loadData('refresh')
}

const onBizChange = (value: number) => {
  if (bizType.value === value) {
    return
  }
  bizType.value = value
  resetAndLoad()
}

const onCategoryChange = (value: string) => {
  if (category.value === value) {
    return
  }
  category.value = value
  resetAndLoad()
}

const openTemplate = (item: TemplateItem) => {
  router.push({path: '/creative/templateApply', query: {templateId: String(item.id)}})
}

const formatUseCount = (count?: number) => {
  if (!count) {
    return 0
  }
  return count >= 10000 ? (count / 10000).toFixed(1) + '万' : count
}

onMounted(() => {
  loadCategories()
  loading.value = true
  loadData('refresh')
})
</script>

<style lang="scss" scoped>
.template-square {
  padding-bottom: 1rem;

  &__biz {
    display: flex;
    gap: 0.4rem;
    padding: 0.5rem 0.2rem 0.4rem;
    overflow-x: auto;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  &__categories {
    display: flex;
    gap: 0.35rem;
    padding: 0 0.2rem 0.5rem;
    overflow-x: auto;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 0.55rem;
    padding: 0 0.2rem;
  }
}

.biz-chip {
  flex: none;
  height: 1.7rem;
  padding: 0 0.75rem;
  border: 1px solid #e4e9f0;
  border-radius: 0.85rem;
  background: #fff;
  color: #5b6572;
  font-size: $font-size-sm;
  font-family: inherit;
  transition: all 0.18s ease;

  &--active {
    border-color: transparent;
    background: linear-gradient(135deg, #ff7a45, #ee5b3f);
    color: #fff;
    font-weight: 600;
    box-shadow: 0 0.15rem 0.4rem rgba(31, 111, 208, 0.28);
  }
}

.category-chip {
  flex: none;
  height: 1.4rem;
  padding: 0 0.55rem;
  border: 0;
  border-radius: 0.7rem;
  background: #f2f5f9;
  color: #6b7683;
  font-size: $font-size-xs;
  font-family: inherit;

  &--active {
    background: #e6f0ff;
    color: #ee5b3f;
    font-weight: 600;
  }
}

.template-card {
  border-radius: 0.6rem;
  background: #fff;
  box-shadow: 0 0.1rem 0.4rem rgba(17, 34, 61, 0.06);
  overflow: hidden;
  transition: transform 0.15s ease;

  &:active {
    transform: scale(0.97);
  }

  &__cover {
    position: relative;
    width: 100%;
    height: 6.8rem;
    background: #eef2f7;
  }

  &__cover-fallback {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    color: #9aa5b2;
    font-size: $font-size-sm;
    background: linear-gradient(160deg, #eef4fb, #dfe9f6);
  }

  &__badge {
    position: absolute;
    top: 0.3rem;
    left: 0.3rem;
    padding: 0.05rem 0.35rem;
    border-radius: 0.5rem;
    background: rgba(15, 28, 48, 0.55);
    color: #fff;
    font-size: 0.55rem;
    backdrop-filter: blur(2px);
  }

  &__action {
    position: absolute;
    right: 0.3rem;
    bottom: 0.3rem;
    padding: 0.1rem 0.4rem;
    border-radius: 0.5rem;
    background: rgba(255, 255, 255, 0.92);
    color: #ee5b3f;
    font-size: 0.55rem;
    font-weight: 600;
  }

  &__body {
    padding: 0.4rem 0.45rem 0.5rem;
  }

  &__name {
    margin: 0;
    font-size: $font-size-sm;
    font-weight: 600;
    color: #1b222c;
    line-height: 1.35;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__intro {
    margin: 0.2rem 0 0;
    font-size: $font-size-xs;
    color: #8a94a1;
    line-height: 1.4;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    min-height: 1.6em;
  }

  &__meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 0.3rem;
    font-size: 0.55rem;
    color: #a1aab6;
  }

  &__category {
    padding: 0 0.25rem;
    border-radius: 0.3rem;
    background: #f2f5f9;
    color: #7c8794;
  }
}
</style>