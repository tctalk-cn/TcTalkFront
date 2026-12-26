<template>
  <div class="all-category">
    <!-- 全部分类页从分类页/频道宫格多入口进入：有来源就 back()，只在深链打开时兜底回首页推荐 -->
    <HeaderTop
        go-back="true"
        variant="light"
        head-title="全部分类"
        go-back-fallback="/home/recommend"
    />

    <div class="all-category__body">
      <!-- 左侧一级分类树：男频/女频等，点击切换右侧题材分组 -->
      <aside class="all-category__tree">
        <button
            v-for="node in treeNodes"
            :key="node.id"
            type="button"
            class="all-category__tree-item"
            :class="{'is-active': activeL1Id === node.id}"
            @click="activeL1Id = node.id"
        >
          {{ node.name }}
        </button>
        <van-empty v-if="!treeNodes.length" description="暂无分类" image-size="60"/>
      </aside>

      <!-- 右侧题材网格：当前一级分类下的二级题材，三级细分作为子标签 -->
      <section class="all-category__panel">
        <template v-if="activeGroup">
          <h3 class="all-category__group-title">{{ activeGroup.name }}</h3>
          <div class="all-category__grid">
            <button
                v-for="sub in activeGroup.children"
                :key="sub.id"
                type="button"
                class="all-category__cell"
                @click="goAlbums(sub)"
            >
              <span class="all-category__cell-name">{{ sub.name }}</span>
              <span v-if="sub.children?.length" class="all-category__cell-tags">
                {{ sub.children.map(c => c.name).join(' · ') }}
              </span>
            </button>
          </div>
        </template>
        <van-empty v-else-if="!loading" description="该分类下暂无题材"/>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import HeaderTop from '@/components/layout/header/HeaderTop.vue';
import {useGetAllChildrenCategoryWithTagByChannel} from '@/api/category/category_api.ts';
import type {CategoryWithChildrenItem} from '@/models/category.ts';

const route = useRoute();
const router = useRouter();

/** 路由参数携带的频道 id；非法时置空，页面做空态兜底 */
const channelId = computed(() => {
  const raw = String(route.params.channelId || '');
  return /^[1-9]\d*$/.test(raw) ? raw : '';
});

const tree = ref<CategoryWithChildrenItem[]>([]);
const loading = ref(false);
const activeL1Id = ref('');

/** 左侧一级节点：接口返回的根节点（虚拟分类）的直接孩子 */
const treeNodes = computed<CategoryWithChildrenItem[]>(() => {
  const root = tree.value[0];
  return root?.children ?? [];
});

/** 当前选中一级分组下的题材列表 */
const activeGroup = computed<CategoryWithChildrenItem | undefined>(() =>
  treeNodes.value.find((node) => node.id === activeL1Id.value),
);

/** 拉取频道分类树；接口失败时留空，不抛白屏 */
const loadTree = async () => {
  if (!channelId.value) return;
  loading.value = true;
  try {
    const {data} = await useGetAllChildrenCategoryWithTagByChannel(channelId.value, '0');
    tree.value = data ?? [];
    const first = treeNodes.value[0];
    activeL1Id.value = first?.id ?? '';
  } catch (e) {
    tree.value = [];
    activeL1Id.value = '';
  } finally {
    loading.value = false;
  }
};

/**
 * 点击题材：进入独立的频道题材落地页，按 channelId + categoryId 展示作品。
 * URL 只传 id，不传中文分类名，标题在落地页反查；三级分类也带自己的 id。
 */
const goAlbums = (node: CategoryWithChildrenItem) => {
  router.push({
    path: '/category-channel',
    query: {channelId: channelId.value, categoryId: node.id},
  });
};

onMounted(loadTree);
</script>

<style lang="scss">
.all-category {
  display: flex;
  flex-direction: column;
  height: 100%;

  &__body {
    display: flex;
    flex: 1;
    min-height: 0;
  }

  /* 左侧树：窄列竖滚，当前选中项橙色竖条 + 浅橙底 */
  &__tree {
    flex: 0 0 5.2rem;
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    overflow-y: auto;
    padding: 0.5rem 0.35rem;
    background: #f5f6f8;

    &-item {
      position: relative;
      padding: 0.6rem 0.3rem;
      border: 0;
      border-radius: 0.5rem;
      background: transparent;
      color: #4a5563;
      font-size: 0.72rem;
      line-height: 1.3;
      text-align: center;
      cursor: pointer;

      &.is-active {
        background: #fff;
        color: #ff7a45;
        font-weight: 600;

        &::before {
          content: '';
          position: absolute;
          left: 0;
          top: 50%;
          transform: translateY(-50%);
          width: 0.18rem;
          height: 1rem;
          border-radius: 0.2rem;
          background: #ff7a45;
        }
      }
    }
  }

  /* 右侧题材网格 */
  &__panel {
    flex: 1;
    min-width: 0;
    padding: 0.6rem 0.6rem 1rem;
    overflow-y: auto;
  }

  &__group-title {
    margin: 0 0.1rem 0.5rem;
    font-size: 0.78rem;
    font-weight: 700;
    color: #8d97a6;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
  }

  &__cell {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    padding: 0.6rem 0.6rem;
    border: 1px solid #f0f1f4;
    border-radius: 0.6rem;
    background: #fff;
    text-align: left;
    cursor: pointer;

    &:active {
      background: #f7f8fa;
    }
  }

  &__cell-name {
    font-size: 0.78rem;
    font-weight: 600;
    color: #212121;
  }

  &__cell-tags {
    font-size: 0.6rem;
    color: #8d97a6;
    line-height: 1.4;
  }
}
</style>
