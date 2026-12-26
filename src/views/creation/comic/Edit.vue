<!--
  创作中心 - 漫画作品编辑
  一个页面管三层：书籍信息 → 分话（免费/付费）→ 该话页图
  页图是覆盖式保存，前端只维护数组顺序，保存时整话重排，避免后端做增量合并
-->
<template>
  <div class="comic-edit">
    <!-- 返回落到「创作中心-我的漫画」列表：这个页面是从那里点进来的，
         /creation 不是有效路由（创作中心是 /creative/center），跳过去只会白屏 -->
    <HeaderTop go-back="true" head-title="作品管理" go-back-fallback="/creative/center/myComic"/>

    <van-loading v-if="loading" class="comic-edit__loading" size="24"/>

    <template v-else-if="book">
      <!-- 书籍信息 -->
      <section class="card">
        <div class="card__head">
          <span class="card__title">书籍信息</span>
          <div class="card__head-ops">
            <!-- 预览：直接进真实阅读器，未过审/未上架也能看，方便上线前自查排版与页序 -->
            <button type="button" class="preview-btn" @click="openPreview">
              <van-icon name="play-circle-o" size="12"/> 预览效果
            </button>
            <span class="pill" :class="auditClass(book.auditStatus)">{{ auditText(book.auditStatus) }}</span>
          </div>
        </div>

        <div class="book-base">
          <div class="book-base__cover">
            <img :src="bookForm.coverUrl" :alt="bookForm.title"/>
            <label class="book-base__cover-mask">
              {{ uploadingCover ? '上传中…' : '更换封面' }}
              <input type="file" accept="image/*" hidden @change="onPickCover"/>
            </label>
          </div>
          <div class="book-base__fields">
            <label class="field">
              <span class="field__label">书名</span>
              <input v-model="bookForm.title" class="field__input" maxlength="40" placeholder="书名"/>
              <span class="field__count">{{ bookForm.title.length }}/40</span>
            </label>
            <label class="field">
              <span class="field__label">分类</span>
              <input v-model="bookForm.category" class="field__input" maxlength="20" placeholder="如 国漫、悬疑"/>
            </label>
            <label class="field field--last">
              <span class="field__label">状态</span>
              <select v-model.number="bookForm.status" class="field__input">
                <option :value="1">连载中</option>
                <option :value="2">已完结</option>
              </select>
              <van-icon name="arrow-down" size="10" class="field__arrow"/>
            </label>
          </div>
        </div>

        <div class="intro-block">
          <div class="intro-block__head">
            <span class="intro-block__label">简介</span>
            <span class="intro-block__count">{{ (bookForm.intro || '').length }}/300</span>
          </div>
          <textarea
              v-model="bookForm.intro"
              class="intro-block__textarea"
              maxlength="300"
              placeholder="一句话讲清题材与看点，读者在详情页看到的就是这段"
          />
        </div>

        <div class="card__footer">
          <van-button block round type="primary" class="btn-primary" :loading="savingBook" @click="onSaveBook">
            保存书籍信息
          </van-button>
        </div>
      </section>

      <!-- 分话 -->
      <section class="card">
        <div class="card__head">
          <span class="card__title">分话管理</span>
          <button type="button" class="mini-btn" @click="openChapterSheet(null)">
            <van-icon name="plus" size="10"/> 新增一话
          </button>
        </div>

        <p class="card__tip">
          免费话所有人可读；付费话按「试读页数」放出前几页，读者解锁后按成交价计入收益
        </p>

        <van-empty v-if="!chapters.length" description="还没有话，先新增一话"/>
        <ul v-else class="chapter-list">
          <li v-for="chapter in chapters" :key="chapter.id" class="chapter-item">
            <div class="chapter-item__row" @click="togglePages(chapter)">
              <span class="chapter-item__no">第{{ chapter.chapterNo }}话</span>
              <span class="chapter-item__title">{{ chapter.title }}</span>
              <span class="chapter-item__badge" :class="chapter.chargeType === 1 ? 'is-paid' : 'is-free'">
                {{ chapter.chargeType === 1 ? `¥${centToYuan(chapter.price)}` : '免费' }}
              </span>
            </div>
            <p class="chapter-item__meta">
              <span>{{ chapter.pageCount }} 页</span>
              <span v-if="chapter.chargeType === 1">试读 {{ chapter.freePageCount }} 页</span>
              <span v-else>全部可读</span>
            </p>

            <div class="chapter-item__actions">
              <button type="button" class="btn" @click="togglePages(chapter)">
                {{ activeChapterId === chapter.id ? '收起页图' : '页图管理' }}
              </button>
              <button type="button" class="btn" @click="openChapterSheet(chapter)">编辑</button>
              <button type="button" class="btn btn--danger" @click="onDeleteChapter(chapter)">删除</button>
            </div>

            <!-- 页图区：仅在展开的那一话渲染，避免一次拉全部话的图 -->
            <div v-if="activeChapterId === chapter.id" class="pages">
              <van-loading v-if="pagesLoading" class="pages__loading" size="18"/>
              <template v-else>
                <div class="pages__grid">
                  <div v-for="(page, index) in pages" :key="`${page.imageUrl}-${index}`" class="page-thumb">
                    <img :src="page.imageUrl" :alt="`第${index + 1}页`" loading="lazy"/>
                    <span class="page-thumb__no">{{ index + 1 }}</span>
                    <div class="page-thumb__ops">
                      <button type="button" :disabled="index === 0" @click="movePage(index, -1)">
                        <van-icon name="arrow-up"/>
                      </button>
                      <button type="button" :disabled="index === pages.length - 1" @click="movePage(index, 1)">
                        <van-icon name="arrow-down"/>
                      </button>
                      <button type="button" class="is-danger" @click="removePage(index)">
                        <van-icon name="delete-o"/>
                      </button>
                    </div>
                  </div>

                  <label v-if="pages.length < MAX_PAGES" class="page-add">
                    <van-icon name="plus" size="18"/>
                    <span>{{ uploadingPages ? '上传中…' : '加页' }}</span>
                    <input type="file" accept="image/*" multiple hidden @change="onPickPages"/>
                  </label>
                </div>

                <div class="pages__footer">
                  <span class="pages__count">共 {{ pages.length }} 页<em>上限 {{ MAX_PAGES }} 页</em></span>
                  <van-button
                      round
                      type="primary"
                      class="btn-primary btn-primary--sm"
                      :loading="savingPages"
                      @click="onSavePages"
                  >
                    保存本话页图
                  </van-button>
                </div>
              </template>
            </div>
          </li>
        </ul>
      </section>
    </template>

    <!-- 新增/编辑一话 -->
    <van-popup v-model:show="showChapterSheet" position="bottom" round :style="{maxHeight: '88%'}">
      <div class="sheet">
        <header class="sheet__head">
          <div class="sheet__head-main">
            <p class="sheet__title">{{ chapterForm.id ? '编辑这一话' : '新增一话' }}</p>
            <p class="sheet__sub">改价不影响历史订单，已购读者按成交价锁权</p>
          </div>
          <button type="button" class="sheet__close" @click="showChapterSheet = false">
            <van-icon name="cross" size="14"/>
          </button>
        </header>

        <div class="sheet__body">
          <div class="form-card">
            <label class="field">
              <span class="field__label">话数</span>
              <input v-model.number="chapterForm.chapterNo" type="number" min="1" class="field__input"
                     placeholder="留空按最后一话自动 +1"/>
            </label>
            <label class="field">
              <span class="field__label">标题</span>
              <input v-model="chapterForm.title" class="field__input" maxlength="60" placeholder="这一话的标题"/>
            </label>
            <div class="field" :class="{'field--last': chapterForm.chargeType !== 1}">
              <span class="field__label">收费</span>
              <div class="seg">
                <button type="button" :class="{'is-active': chapterForm.chargeType === 0}"
                        @click="chapterForm.chargeType = 0">免费
                </button>
                <button type="button" :class="{'is-active': chapterForm.chargeType === 1}"
                        @click="chapterForm.chargeType = 1">付费
                </button>
              </div>
            </div>
            <template v-if="chapterForm.chargeType === 1">
              <label class="field">
                <span class="field__label">价格(元)</span>
                <input v-model="chapterForm.priceYuan" type="number" min="0" step="0.01" class="field__input"
                       placeholder="如 0.30"/>
              </label>
              <label class="field field--last">
                <span class="field__label">试读页数</span>
                <input v-model.number="chapterForm.freePageCount" type="number" min="0" class="field__input"
                       placeholder="0 表示一页都不放"/>
              </label>
            </template>
          </div>

          <p class="sheet__tip">
            价格以元填写，后端按分存储（0.30 元 = 30 分）；已购读者的权益按成交价锁定，改价不影响历史订单
          </p>
        </div>

        <footer class="sheet__footer">
          <van-button block round type="primary" class="btn-primary" :loading="savingChapter" @click="onSaveChapter">
            保存
          </van-button>
        </footer>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {onMounted, reactive, ref} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showConfirmDialog, showToast} from "vant";
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {
  deleteAuthorComicChapter,
  fetchAuthorComicBooks,
  fetchAuthorComicChapters,
  fetchAuthorComicPages,
  saveAuthorComicBook,
  saveAuthorComicChapter,
  saveAuthorComicPages,
  uploadComicImage,
  type ComicAuthorBook,
  type ComicAuthorChapter,
  type ComicAuthorPage,
} from "@/api/creation/comic_api.ts";

/** 与后端 MAX_PAGES_PER_CHAPTER 对齐，前端先挡住超限上传 */
const MAX_PAGES = 200;

const route = useRoute();
const router = useRouter();
const bookId = String(route.params.bookId || '');

const loading = ref(false);
const book = ref<ComicAuthorBook | null>(null);
const chapters = ref<ComicAuthorChapter[]>([]);

const bookForm = reactive({
  title: '',
  category: '',
  intro: '',
  coverUrl: '',
  status: 1,
});
const savingBook = ref(false);
const uploadingCover = ref(false);

const activeChapterId = ref<string | number | ''>('');
const pages = ref<ComicAuthorPage[]>([]);
const pagesLoading = ref(false);
const uploadingPages = ref(false);
const savingPages = ref(false);

const showChapterSheet = ref(false);
const savingChapter = ref(false);
const chapterForm = reactive({
  id: '' as string | number | '',
  chapterNo: undefined as number | undefined,
  title: '',
  chargeType: 0,
  priceYuan: '',
  freePageCount: 0,
});

onMounted(load);

async function load() {
  loading.value = true;
  try {
    // 后端没有单本作者详情接口，直接用列表里那一条，少一次远程往返
    const res = await fetchAuthorComicBooks();
    const found = (res?.data || []).find(item => String(item.id) === bookId);
    if (!found) {
      showToast('作品不存在或不属于你');
      return;
    }
    book.value = found;
    Object.assign(bookForm, {
      title: found.title || '',
      category: found.category || '',
      intro: (found as any).intro || '',
      coverUrl: found.coverUrl || '',
      status: found.status || 1,
    });
    await loadChapters();
  } catch (e) {
    console.warn('作品加载失败', e);
  } finally {
    loading.value = false;
  }
}

async function loadChapters() {
  const res = await fetchAuthorComicChapters(bookId);
  chapters.value = res?.data || [];
}

async function onPickCover(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) {
    return;
  }
  uploadingCover.value = true;
  try {
    const res = await uploadComicImage(file);
    const url = (res as any)?.data;
    if (!url) {
      throw new Error('empty url');
    }
    bookForm.coverUrl = url;
  } catch (e) {
    showToast('封面上传失败');
  } finally {
    uploadingCover.value = false;
  }
}

async function onSaveBook() {
  if (!bookForm.title.trim()) {
    showToast('书名不能为空');
    return;
  }
  savingBook.value = true;
  try {
    await saveAuthorComicBook({
      id: bookId,
      title: bookForm.title.trim(),
      category: bookForm.category.trim() || undefined,
      intro: bookForm.intro.trim() || undefined,
      coverUrl: bookForm.coverUrl,
      status: bookForm.status,
    });
    showToast('已保存');
    await load();
  } catch (e: any) {
    showToast(e?.message || '保存失败');
  } finally {
    savingBook.value = false;
  }
}

function openChapterSheet(chapter: ComicAuthorChapter | null) {
  if (chapter) {
    Object.assign(chapterForm, {
      id: chapter.id,
      chapterNo: chapter.chapterNo,
      title: chapter.title || '',
      chargeType: chapter.chargeType ?? 0,
      priceYuan: chapter.chargeType === 1 ? centToYuan(chapter.price) : '',
      freePageCount: chapter.freePageCount ?? 0,
    });
  } else {
    Object.assign(chapterForm, {
      id: '',
      chapterNo: undefined,
      title: '',
      chargeType: 0,
      priceYuan: '',
      freePageCount: 0,
    });
  }
  showChapterSheet.value = true;
}

async function onSaveChapter() {
  let priceCent = 0;
  if (chapterForm.chargeType === 1) {
    // 元 → 分：先转 string 再 parse，规避浮点 0.1+0.2 这类误差
    const yuan = Number(chapterForm.priceYuan);
    if (!yuan || yuan <= 0) {
      showToast('付费话需要填写价格');
      return;
    }
    priceCent = Math.round(yuan * 100);
  }
  savingChapter.value = true;
  try {
    await saveAuthorComicChapter({
      id: chapterForm.id || undefined,
      bookId,
      chapterNo: chapterForm.chapterNo || undefined,
      title: chapterForm.title.trim() || undefined,
      chargeType: chapterForm.chargeType,
      price: priceCent,
      freePageCount: chapterForm.chargeType === 1 ? Number(chapterForm.freePageCount || 0) : 0,
    });
    showChapterSheet.value = false;
    showToast('已保存');
    await loadChapters();
  } catch (e: any) {
    showToast(e?.message || '保存失败');
  } finally {
    savingChapter.value = false;
  }
}

async function onDeleteChapter(chapter: ComicAuthorChapter) {
  try {
    await showConfirmDialog({
      title: '删除这一话',
      message: `删除第${chapter.chapterNo}话及它的全部页图？已购权益仍保留。`,
      confirmButtonText: '删除',
    });
  } catch {
    return;
  }
  try {
    await deleteAuthorComicChapter(chapter.id);
    if (activeChapterId.value === chapter.id) {
      activeChapterId.value = '';
      pages.value = [];
    }
    showToast('已删除');
    await loadChapters();
  } catch (e: any) {
    showToast(e?.message || '删除失败');
  }
}

/** 展开/收起页图管理：切到别的话时重新拉该话的图 */
async function togglePages(chapter: ComicAuthorChapter) {
  if (activeChapterId.value === chapter.id) {
    activeChapterId.value = '';
    pages.value = [];
    return;
  }
  activeChapterId.value = chapter.id;
  pagesLoading.value = true;
  pages.value = [];
  try {
    const res = await fetchAuthorComicPages(chapter.id);
    pages.value = (res?.data || []).map(item => ({...item}));
  } catch (e) {
    showToast('页图加载失败');
  } finally {
    pagesLoading.value = false;
  }
}

/** 多选上传：逐张串行上传，保证页序与选择顺序一致 */
async function onPickPages(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files || []);
  input.value = '';
  if (!files.length) {
    return;
  }
  const room = MAX_PAGES - pages.value.length;
  if (room <= 0) {
    showToast(`单话最多 ${MAX_PAGES} 页`);
    return;
  }
  uploadingPages.value = true;
  try {
    for (const file of files.slice(0, room)) {
      const res = await uploadComicImage(file);
      const url = (res as any)?.data;
      if (!url) {
        continue;
      }
      const size = await readImageSize(url);
      pages.value.push({
        pageNo: pages.value.length + 1,
        imageUrl: url,
        width: size.width,
        height: size.height,
      });
    }
  } catch (e) {
    showToast('部分图片上传失败');
  } finally {
    uploadingPages.value = false;
  }
}

/**
 * 读图片原始宽高：条漫页高差很大，前端传真实尺寸，阅读器才能按比例占位不抖动
 */
function readImageSize(url: string): Promise<{ width: number; height: number }> {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve({width: img.naturalWidth || 0, height: img.naturalHeight || 0});
    img.onerror = () => resolve({width: 0, height: 0});
    img.src = url;
  });
}

function movePage(index: number, delta: number) {
  const target = index + delta;
  if (target < 0 || target >= pages.value.length) {
    return;
  }
  const list = pages.value;
  [list[index], list[target]] = [list[target], list[index]];
  pages.value = [...list];
}

function removePage(index: number) {
  pages.value.splice(index, 1);
  pages.value = [...pages.value];
}

async function onSavePages() {
  if (!activeChapterId.value) {
    return;
  }
  if (!pages.value.length && chapters.value.find(c => c.id === activeChapterId.value)?.id) {
    try {
      await showConfirmDialog({
        title: '保存空页图',
        message: '当前一话没有任何页图，保存后读者会看到空内容，确认保存？',
        confirmButtonText: '确认',
      });
    } catch {
      return;
    }
  }
  savingPages.value = true;
  try {
    const payload = pages.value.map(page => ({
      imageUrl: page.imageUrl,
      width: page.width,
      height: page.height,
    }));
    await saveAuthorComicPages(activeChapterId.value, payload);
    showToast('页图已保存');
    await loadChapters();
  } catch (e: any) {
    showToast(e?.message || '页图保存失败');
  } finally {
    savingPages.value = false;
  }
}

function auditText(status: number) {
  return status === 1 ? '已通过审核' : status === 2 ? '审核驳回' : '待审核';
}

/** 审核状态胶囊配色：通过=绿、驳回=红、待审核=橙 */
function auditClass(status: number) {
  return status === 1 ? 'is-pass' : status === 2 ? 'is-reject' : 'is-pending';
}

/**
 * 预览效果：跳真实阅读器并带 preview=1
 *
 * 阅读器在预览模式下走 author/preview（不过审核/上架/购买限制，也不写进度），
 * 所以新书刚建完、还没过审也能看真实排版；没有分话时提示先去建分话。
 */
function openPreview() {
  const current = book.value;
  if (!current) {
    return;
  }
  const firstChapter = chapters.value[0];
  if (!firstChapter) {
    showToast('先添加一话页图再预览');
    return;
  }
  router.push({
    name: 'comicReader',
    params: {bookId: String(current.id), chapterId: String(firstChapter.id)},
    query: {preview: '1'},
  });
}

function centToYuan(cent?: number) {
  return (Number(cent || 0) / 100).toFixed(2);
}
</script>

<style lang="scss" scoped>
.comic-edit {
  min-height: 100vh;
  background: #f6f7f9;
  padding-bottom: 1.4rem;

  &__loading {
    display: flex;
    justify-content: center;
    padding: 3rem 0;
  }
}

.card {
  margin: 0.5rem 0.55rem 0;
  padding: 0.6rem 0.6rem 0.55rem;
  border-radius: 0.65rem;
  background: #fff;
  box-shadow: 0 2px 10px rgba(31, 36, 48, 0.06);

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.3rem;
    margin-bottom: 0.42rem;
  }

  /* 标题右侧的操作区：预览按钮 + 审核胶囊，两者都不换行 */
  &__head-ops {
    display: flex;
    align-items: center;
    gap: 0.24rem;
    flex: none;
  }

  /* 标题前一条品牌色竖条，和创作中心其它页面统一 */
  &__title {
    position: relative;
    padding-left: 0.42rem;
    font-size: 0.76rem;
    font-weight: 700;
    color: #1f2430;

    &::before {
      content: "";
      position: absolute;
      left: 0;
      top: 50%;
      width: 0.14rem;
      height: 0.6rem;
      border-radius: 0.07rem;
      background: #ee5b3f;
      transform: translateY(-50%);
    }
  }

  /* 说明文字放进浅灰说明条，比一行裸文字更有层次 */
  &__tip {
    margin: 0 0 0.4rem;
    padding: 0.3rem 0.4rem;
    border-radius: 0.4rem;
    background: #f7f8fb;
    font-size: 0.54rem;
    line-height: 1.6;
    color: #8b93a1;
  }

  &__footer {
    margin-top: 0.5rem;
  }
}

/* 审核状态胶囊 */
.pill {
  flex: none;
  padding: 0.06rem 0.34rem;
  border-radius: 999px;
  font-size: 0.52rem;
  font-weight: 500;

  &.is-pending {
    background: #fff4e0;
    color: #b5791c;
  }

  &.is-pass {
    background: #e8f7ef;
    color: #2f9e6b;
  }

  &.is-reject {
    background: #fdecea;
    color: #d3564a;
  }
}

/* 卡片右上角的小动作按钮 */
.mini-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.1rem;
  flex: none;
  padding: 0.24rem 0.5rem;
  border: none;
  border-radius: 999px;
  background: rgba(238, 91, 63, 0.1);
  color: #ee5b3f;
  font-size: 0.56rem;
  font-weight: 600;
}

.book-base {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;

  &__cover {
    position: relative;
    flex: none;
    align-self: flex-start;
    width: 2.9rem;
    aspect-ratio: 2 / 3;
    border-radius: 0.4rem;
    overflow: hidden;
    background: #eceff3;
    box-shadow: 0 2px 8px rgba(31, 36, 48, 0.12);

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }

  &__cover-mask {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 0.14rem 0;
    text-align: center;
    font-size: 0.5rem;
    color: #fff;
    background: linear-gradient(to top, rgba(0, 0, 0, 0.62), rgba(0, 0, 0, 0.12));
  }

  &__fields {
    flex: 1;
    min-width: 0;
  }
}

.field {
  display: flex;
  align-items: center;
  gap: 0.2rem;
  padding: 0.34rem 0;
  border-bottom: 1px solid #f2f4f7;

  &--last {
    border-bottom: none;
  }

  &:focus-within &__label {
    color: #ee5b3f;
  }

  &__label {
    flex: none;
    /* em 定宽 + nowrap：字号变化也不会把「试读页数」挤成两行 */
    width: 4.3em;
    font-size: 0.66rem;
    color: #5a6072;
    white-space: nowrap;
  }

  &__input {
    flex: 1;
    min-width: 0;
    padding: 0.1rem 0;
    border: none;
    outline: none;
    background: transparent;
    font-family: inherit;
    font-size: 0.72rem;
    color: #1f2430;
    appearance: none; // select 去掉系统箭头，统一用自己的

    &::placeholder {
      color: #c2c8d2;
    }
  }

  &__count {
    flex: none;
    font-size: 0.54rem;
    color: #c2c8d2;
    font-variant-numeric: tabular-nums;
  }

  &__arrow {
    flex: none;
    color: #b3bac5;
  }
}

/* 简介单独成块：多行输入挤在密集输入行里会很压抑 */
.intro-block {
  margin-top: 0.4rem;
  padding: 0.45rem 0.45rem 0.5rem;
  border-radius: 0.5rem;
  background: #fafbfd;
  border: 1px solid #f1f3f8;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__label {
    font-size: 0.66rem;
    color: #5a6072;
  }

  &__count {
    font-size: 0.54rem;
    color: #c2c8d2;
    font-variant-numeric: tabular-nums;
  }

  &__textarea {
    width: 100%;
    min-height: 2.1rem;
    margin-top: 0.28rem;
    padding: 0.3rem 0.4rem;
    border: 1px solid #eef1f6;
    border-radius: 0.4rem;
    background: #fff;
    font-family: inherit;
    font-size: 0.66rem;
    line-height: 1.7;
    color: #1f2430;
    resize: none;
    box-sizing: border-box;
    transition: border-color 0.2s ease;

    &::placeholder {
      color: #c2c8d2;
    }

    &:focus {
      border-color: rgba(238, 91, 63, 0.45);
    }
  }
}

.chapter-list {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  list-style: none;
  margin: 0;
  padding: 0;
}

/* 每一话做成浅底小卡：话数用品牌色角标，价格用胶囊，操作按钮单独一行等宽 */
.chapter-item {
  padding: 0.45rem 0.45rem 0.42rem;
  border: 1px solid #f0f2f7;
  border-radius: 0.5rem;
  background: #f8f9fc;

  &__row {
    display: flex;
    align-items: center;
    gap: 0.24rem;
  }

  &__no {
    flex: none;
    padding: 0.04rem 0.26rem;
    border-radius: 0.3rem;
    background: rgba(238, 91, 63, 0.1);
    color: #ee5b3f;
    font-size: 0.52rem;
    font-weight: 600;
  }

  &__title {
    flex: 1;
    min-width: 0;
    font-size: 0.68rem;
    font-weight: 600;
    color: #1f2430;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__badge {
    flex: none;
    padding: 0.04rem 0.22rem;
    border-radius: 999px;
    font-size: 0.52rem;
    font-weight: 500;

    &.is-paid {
      background: #fff4e0;
      color: #b5791c;
    }

    &.is-free {
      background: #e8f7ef;
      color: #2f9e6b;
    }
  }

  &__meta {
    display: flex;
    gap: 0.4rem;
    margin: 0.2rem 0 0;
    font-size: 0.54rem;
    color: #9aa2af;
  }

  &__actions {
    display: flex;
    gap: 0.26rem;
    margin-top: 0.34rem;

    .btn {
      flex: 1;
    }
  }
}

.btn {
  padding: 0.28rem 0.36rem;
  border: 1px solid #e6eaf0;
  border-radius: 0.42rem;
  background: #fff;
  color: #4a5160;
  font-size: 0.58rem;
  line-height: 1.2;

  &:active {
    background: #f4f6f9;
  }

  &--danger {
    border-color: #f6ded9;
    background: #fff9f8;
    color: #d3564a;
  }
}

/* 主按钮统一走品牌渐变 */
.btn-primary {
  border: none;
  height: 1.75rem;
  font-size: 0.72rem;
  font-weight: 600;
  background: linear-gradient(135deg, #ff8b5c 0%, #ee5b3f 100%);
  box-shadow: 0 0.16rem 0.45rem rgba(238, 91, 63, 0.26);

  /* 嵌在卡片里的小号版本：胶囊、左右留白、不和整行按钮抢视线 */
  &--sm {
    flex: none;
    height: 1.24rem;
    padding: 0 0.72rem;
    font-size: 0.62rem;
    box-shadow: 0 0.1rem 0.3rem rgba(238, 91, 63, 0.22);
  }
}

.pages {
  margin-top: 0.4rem;
  padding: 0.4rem;
  border: 1px solid #f0f2f7;
  border-radius: 0.45rem;
  background: #fff;

  &__loading {
    display: flex;
    justify-content: center;
    padding: 0.6rem 0;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.26rem;
  }

  &__footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.3rem;
    margin-top: 0.4rem;
    padding-top: 0.38rem;
    border-top: 1px solid #f2f4f7;
  }

  /* 页数用主数字 + 次级说明，和右侧按钮形成左右平衡 */
  &__count {
    display: flex;
    align-items: baseline;
    gap: 0.18rem;
    font-size: 0.58rem;
    font-weight: 600;
    color: #4a5160;

    em {
      font-style: normal;
      font-size: 0.52rem;
      font-weight: 400;
      color: #b3bac5;
    }
  }
}

.page-thumb {
  position: relative;
  border-radius: 0.3rem;
  overflow: hidden;
  background: #eceff3;
  aspect-ratio: 3 / 4;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  &__no {
    position: absolute;
    left: 0.1rem;
    top: 0.1rem;
    padding: 0 0.16rem;
    border-radius: 999px;
    background: rgba(17, 20, 26, 0.55);
    color: #fff;
    font-size: 0.46rem;
    line-height: 1.5;
  }

  &__ops {
    position: absolute;
    right: 0.08rem;
    bottom: 0.08rem;
    display: flex;
    gap: 0.1rem;

    button {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 0.58rem;
      height: 0.58rem;
      border: none;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.92);
      color: #3d444f;
      font-size: 0.42rem;

      &.is-danger {
        color: #d3564a;
      }

      &:disabled {
        opacity: 0.4;
      }
    }
  }
}

.page-add {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.1rem;
  aspect-ratio: 3 / 4;
  border: 1px dashed #d9dfe8;
  border-radius: 0.3rem;
  background: linear-gradient(180deg, #fbfcfe 0%, #f2f5f9 100%);
  color: #97a0ae;
  font-size: 0.52rem;
}

.sheet {
  display: flex;
  flex-direction: column;
  max-height: 88vh;
  background: #f6f7f9;

  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.4rem;
    padding: 0.7rem 0.7rem 0.35rem;
  }

  &__head-main {
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: 0.86rem;
    font-weight: 700;
    color: #1f2430;
  }

  &__sub {
    margin: 0.16rem 0 0;
    font-size: 0.58rem;
    color: #9aa2af;
  }

  &__close {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.2rem;
    height: 1.2rem;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: #eceff3;
    color: #6b7280;
  }

  &__body {
    flex: 1;
    overflow-y: auto;
    padding: 0.15rem 0.6rem 0.3rem;
  }

  &__tip {
    margin: 0.35rem 0 0;
    padding: 0 0.1rem;
    font-size: 0.52rem;
    line-height: 1.6;
    color: #9aa2af;
  }

  &__footer {
    padding: 0.4rem 0.6rem calc(0.55rem + env(safe-area-inset-bottom));
    background: rgba(255, 255, 255, 0.96);
    box-shadow: 0 -0.12rem 0.4rem rgba(31, 36, 48, 0.06);
  }
}

/* 弹层里的表单组，和新建漫画弹层保持一致 */
.form-card {
  padding: 0 0.55rem;
  border-radius: 0.6rem;
  background: #fff;
  box-shadow: 0 1px 4px rgba(31, 36, 48, 0.04);
}

.seg {
  display: flex;
  gap: 0.16rem;
  padding: 0.06rem;
  border-radius: 999px;
  background: #f2f4f8;

  button {
    padding: 0.16rem 0.5rem;
    border: none;
    border-radius: 999px;
    background: transparent;
    color: #6b7280;
    font-size: 0.6rem;
    transition: background-color 0.15s ease, color 0.15s ease;

    &.is-active {
      background: #fff;
      color: #1f2430;
      font-weight: 600;
      box-shadow: 0 1px 4px rgba(31, 36, 48, 0.12);
    }
  }
}

/* 预览入口：浅底描边胶囊，弱于主按钮但比纯文字更可点 */
.preview-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.12rem;
  padding: 0.18rem 0.44rem;
  border: 1px solid rgba(238, 91, 63, 0.4);
  border-radius: 999px;
  background: rgba(238, 91, 63, 0.06);
  color: #ee5b3f;
  font-size: 0.56rem;
  line-height: 1.4;

  &:active {
    background: rgba(238, 91, 63, 0.14);
  }
}
</style>
