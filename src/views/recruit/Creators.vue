<template>
  <div class="creators">
    <HeaderTop go-back="true" head-title="达人专区" go-back-fallback="/discover" variant="light"/>

    <div class="creators__intro">
      <h2>入驻创作者</h2>
      <p>这些是被平台认证的入驻达人，作品在搜索与推荐中享受加权。</p>
    </div>

    <!-- 讲解类型筛选：类型来自达人档案里的 content_type_names，点一下按关键词过滤 -->
    <div class="creators__chips">
      <button type="button" class="creators__chip" :class="{'is-active': activeType === ''}"
              @click="selectType('')">全部
      </button>
      <button v-for="t in typeOptions" :key="t" type="button" class="creators__chip"
              :class="{'is-active': activeType === t}" @click="selectType(t)">
        {{ t }}
      </button>
    </div>

    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <div class="creators__body">
        <van-loading v-if="loading && !list.length" class="creators__loading" size="22px">加载中</van-loading>

        <template v-else-if="list.length">
          <article v-for="item in list" :key="item.id" class="creator-card">
            <div class="creator-card__avatar">{{ (item.partnerName || '达').slice(0, 1) }}</div>
            <div class="creator-card__main">
              <div class="creator-card__name">
                {{ item.partnerName || '未命名达人' }}
                <span v-if="item.partnerLevel" class="creator-card__level">{{ item.partnerLevel }}</span>
              </div>
              <p class="creator-card__meta">
                <span>{{ typeText(item.partnerType) }}</span>
                <span v-if="item.contentTypeNames">· {{ item.contentTypeNames }}</span>
              </p>
              <p class="creator-card__fans">粉丝 {{ formatFans(item.fansCount) }}</p>
            </div>
            <div class="creator-card__tag" :class="{'is-signed': item.signStatus === 'SIGNED'}">
              {{ item.signStatus === 'SIGNED' ? '已签约' : '入驻中' }}
            </div>
          </article>
        </template>

        <van-empty v-else description="还没有入驻达人，先来申请成为第一批吧"/>
      </div>
    </van-pull-refresh>
  </div>
</template>

<script setup lang="ts">
import {onMounted, ref} from 'vue'
import {showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {useCreatorList, type CreatorCard} from '@/api/recruit/creator_api.ts'

const list = ref<CreatorCard[]>([])
const loading = ref(true)
const refreshing = ref(false)
const activeType = ref('')

/** 筛选类型从返回数据里反推，避免再维护一份类型字典和招商配置对不上 */
const typeOptions = ref<string[]>([])

const typeText = (type?: string) => {
  switch (type) {
    case 'PERSON': return '个人主播'
    case 'TEAM': return '团队'
    case 'ORG': return '机构'
    case 'BLOG': return '博主'
    default: return '达人'
  }
}

const formatFans = (fans?: string | number) => {
  const n = Number(fans || 0)
  if (!n) return '0'
  if (n >= 10000) return (n / 10000).toFixed(1) + ' 万'
  return String(n)
}

const load = async () => {
  loading.value = true
  try {
    const res = await useCreatorList(activeType.value || undefined, 50)
    list.value = res?.data ?? []
    if (!typeOptions.value.length) {
      const set = new Set<string>()
      list.value.forEach((item) => {
        (item.contentTypeNames || '').split(',').filter(Boolean).forEach((n) => set.add(n))
      })
      typeOptions.value = Array.from(set).slice(0, 8)
    }
  } catch (e: any) {
    list.value = []
    showToast(e?.message || '加载失败，请稍后再试')
  } finally {
    loading.value = false
  }
}

const selectType = async (type: string) => {
  if (activeType.value === type) return
  activeType.value = type
  await load()
}

const onRefresh = async () => {
  await load()
  refreshing.value = false
}

onMounted(load)
</script>

<style lang="scss" scoped>
.creators {
  min-height: 100vh;
  background: #f6f7f9;
  padding-bottom: 1.2rem;
  box-sizing: border-box;

  &__intro {
    padding: 0.8rem 0.9rem 0.4rem;

    h2 {
      margin: 0 0 0.25rem;
      font-size: 1rem;
      color: #23262e;
    }

    p {
      margin: 0;
      font-size: 0.7rem;
      color: #969799;
    }
  }

  &__chips {
    display: flex;
    gap: 0.4rem;
    padding: 0.4rem 0.9rem 0.6rem;
    overflow-x: auto;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  &__chip {
    flex-shrink: 0;
    padding: 0.25rem 0.7rem;
    font-size: 0.72rem;
    color: #4b5059;
    background: #fff;
    border: 1px solid transparent;
    border-radius: 1rem;
    cursor: pointer;

    &.is-active {
      color: #ee5b3f;
      border-color: #ee5b3f;
      background: #fff3ef;
    }
  }

  &__loading {
    display: flex;
    justify-content: center;
    padding: 2rem 0;
  }

  &__body {
    padding: 0 0.6rem;
  }
}

.creator-card {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-bottom: 0.45rem;
  padding: 0.65rem 0.7rem;
  background: #fff;
  border-radius: 0.7rem;
  box-shadow: 0 0.08rem 0.26rem rgba(0, 0, 0, 0.04);

  &__avatar {
    flex-shrink: 0;
    width: 2.4rem;
    height: 2.4rem;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.95rem;
    font-weight: 700;
    color: #fff;
    border-radius: 50%;
    background: linear-gradient(135deg, #ff9d5c 0%, #f7622f 100%);
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__name {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    font-size: 0.82rem;
    font-weight: 600;
    color: #23262e;
  }

  &__level {
    padding: 0 0.25rem;
    font-size: 0.6rem;
    font-weight: 700;
    color: #8a5a00;
    background: #ffe6ad;
    border-radius: 0.2rem;
  }

  &__meta {
    margin: 0.15rem 0 0;
    font-size: 0.66rem;
    color: #969799;
  }

  &__fans {
    margin: 0.1rem 0 0;
    font-size: 0.66rem;
    color: #ee5b3f;
  }

  &__tag {
    flex-shrink: 0;
    padding: 0.12rem 0.4rem;
    font-size: 0.62rem;
    color: #8a5a00;
    background: #fff4e0;
    border-radius: 0.3rem;

    &.is-signed {
      color: #1a7f37;
      background: #e8f7ec;
    }
  }
}
</style>
