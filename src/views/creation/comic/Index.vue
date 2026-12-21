<!--
  创作中心 - 我的漫画（作者端）
  作者在这里建书、上下架、看销量；点进具体作品再管分话与页图
-->
<template>
  <div class="comic-author">
    <section class="comic-author__head">
      <div>
        <p class="comic-author__title">我的漫画</p>
        <p class="comic-author__tip">新书提交后先进入待审核，审核通过并上架后读者才能在书架看到</p>
      </div>
      <div class="comic-author__ops">
        <!-- 模板开书：从模板广场直接生成一本带第1话的书，比手工填表单快 -->
        <button type="button" class="comic-author__tpl" @click="goTemplate">
          <van-icon name="apps-o"/> 用模板开书
        </button>
        <button type="button" class="comic-author__create" @click="openCreate">
          <van-icon name="plus"/> 新建
        </button>
      </div>
    </section>

    <div class="comic-author__body">
      <van-loading v-if="loading && !books.length" class="comic-author__loading" size="24"/>
      <van-empty v-else-if="!books.length" description="还没有作品，先建一本吧"/>

      <div v-else class="book-list">
        <article v-for="book in books" :key="book.id" class="book-item">
          <div class="book-item__body">
            <div class="book-item__cover" @click="goEdit(book)">
              <img :src="book.coverUrl" :alt="book.title" loading="lazy"/>
            </div>
            <div class="book-item__main">
              <div class="book-item__title-row">
                <p class="book-item__title">{{ book.title }}</p>
                <!-- 审核与上架是两个维度：先过审才有上架的意义，所以分开打标 -->
                <span class="tag" :class="auditClass(book.auditStatus)">{{ auditText(book.auditStatus) }}</span>
                <span class="tag" :class="book.shelfStatus === 1 ? 'tag--online' : 'tag--offline'">
                  {{ book.shelfStatus === 1 ? '已上架' : '已下架' }}
                </span>
              </div>
              <p class="book-item__meta">{{ book.category || '未分类' }} · {{ book.chapterCount }}话 · {{ book.pageCount }}页</p>

              <!-- 数据做成四格小仪表盘：数字和口径分开，卡片才立得住，不会被挤成一条 -->
              <div class="book-item__stats">
                <div class="stat">
                  <b>{{ formatCount(book.viewCount) }}</b>
                  <span>阅读</span>
                </div>
                <div class="stat">
                  <b>{{ formatCount(book.favoriteCount) }}</b>
                  <span>收藏</span>
                </div>
                <div class="stat">
                  <b>{{ book.unlockCount || 0 }}</b>
                  <span>解锁次数</span>
                </div>
                <div class="stat stat--income">
                  <b>¥{{ centToYuan(book.unlockAmount) }}</b>
                  <span>已解锁收益</span>
                </div>
              </div>

              <p v-if="book.auditStatus === 2 && book.auditRemark" class="book-item__remark">
                驳回原因：{{ book.auditRemark }}
              </p>
            </div>
          </div>

          <div class="book-item__actions">
            <button type="button" class="btn btn--main" @click="goEdit(book)">管理分话</button>
            <button type="button" class="btn" @click="onToggleShelf(book)">
              {{ book.shelfStatus === 1 ? '下架' : '上架' }}
            </button>
            <button type="button" class="btn btn--danger" @click="onDelete(book)">删除</button>
          </div>
        </article>
      </div>
    </div>

    <!-- 新建书籍：字段和后台书籍表一一对应，避免多一层"草稿"概念 -->
    <van-popup v-model:show="showCreate" position="bottom" round :style="{maxHeight: '88%'}">
      <div class="sheet">
        <header class="sheet__head">
          <div class="sheet__head-main">
            <p class="sheet__title">新建漫画</p>
            <p class="sheet__sub">先建书，再进作品补分话与页图</p>
          </div>
          <button type="button" class="sheet__close" @click="showCreate = false">
            <van-icon name="cross" size="14"/>
          </button>
        </header>

        <div class="sheet__body">
          <!-- 封面：竖版 2:3 是书架里的主视觉，放最上面一眼就知道要传什么 -->
          <div class="cover-block">
            <div class="cover-block__slot">
              <div v-if="form.coverUrl" class="cover-block__preview">
                <img :src="form.coverUrl" alt="封面预览"/>
                <button type="button" class="cover-block__remove" @click="form.coverUrl = ''">
                  <van-icon name="cross" size="10"/>
                </button>
              </div>
              <label v-else class="cover-block__trigger">
                <van-icon name="photograph" size="20"/>
                <span>{{ uploading ? '上传中…' : '上传封面' }}</span>
                <input type="file" accept="image/*" hidden @change="onPickCover"/>
              </label>
            </div>
            <div class="cover-block__meta">
              <p class="cover-block__title">封面<span class="req">*</span></p>
              <p class="cover-block__tip">竖版 2:3，建议 800×1200 以上清晰图，书架里第一眼看到的就是它</p>
              <label v-if="form.coverUrl" class="cover-block__change">
                更换封面
                <input type="file" accept="image/*" hidden @change="onPickCover"/>
              </label>
            </div>
          </div>

          <div class="form-card">
            <label class="field">
              <span class="field__label">书名<span class="req">*</span></span>
              <input v-model="form.title" class="field__input" maxlength="40" placeholder="例如：深夜小食肆"/>
              <span class="field__count">{{ form.title.length }}/40</span>
            </label>
            <label class="field">
              <span class="field__label">作者名</span>
              <input v-model="form.author" class="field__input" maxlength="20" placeholder="展示在书架的署名"/>
            </label>
            <label class="field">
              <span class="field__label">分类</span>
              <input v-model="form.category" class="field__input" maxlength="20" placeholder="如 国漫、悬疑、奇幻"/>
            </label>
            <div class="chips">
              <button
                  v-for="item in categoryPresets"
                  :key="item"
                  type="button"
                  class="chip"
                  :class="{'chip--active': form.category === item}"
                  @click="pickCategory(item)"
              >
                {{ item }}
              </button>
            </div>
            <label class="field field--last">
              <span class="field__label">标签</span>
              <input v-model="form.tags" class="field__input" maxlength="60" placeholder="逗号分隔，用于搜索"/>
            </label>
          </div>

          <div class="intro-block">
            <div class="intro-block__head">
              <span class="intro-block__label">简介</span>
              <span class="intro-block__count">{{ form.intro.length }}/300</span>
            </div>
            <textarea
                v-model="form.intro"
                class="intro-block__textarea"
                maxlength="300"
                placeholder="一句话讲清题材与看点，例如：深夜开张的小店，招待的都是不肯回家的人"
            />
          </div>
        </div>

        <footer class="sheet__footer">
          <van-button block round type="primary" :loading="saving" class="sheet__submit" @click="onCreate">
            创建作品
          </van-button>
        </footer>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {onMounted, reactive, ref} from "vue";
import {useRouter} from "vue-router";
import {showConfirmDialog, showToast} from "vant";
import {
  changeAuthorComicShelf,
  deleteAuthorComicBook,
  fetchAuthorComicBooks,
  saveAuthorComicBook,
  uploadComicImage,
  type ComicAuthorBook,
} from "@/api/creation/comic_api.ts";

const router = useRouter();

const books = ref<ComicAuthorBook[]>([]);
const loading = ref(false);
const showCreate = ref(false);
const saving = ref(false);
const uploading = ref(false);

const form = reactive({
  title: '',
  author: '',
  category: '',
  tags: '',
  intro: '',
  coverUrl: '',
});

// 常见题材做成一排快捷标签，比让作者手动敲分类省事，点一下就是同一个字段值
const categoryPresets = ['国漫', '悬疑', '奇幻', '恋爱', '热血'];

function pickCategory(value: string) {
  form.category = form.category === value ? '' : value;
}

onMounted(load);

async function load() {
  loading.value = true;
  try {
    const res = await fetchAuthorComicBooks();
    books.value = res?.data || [];
  } catch (e) {
    console.warn('作者漫画列表加载失败', e);
  } finally {
    loading.value = false;
  }
}

function openCreate() {
  Object.assign(form, {title: '', author: '', category: '', tags: '', intro: '', coverUrl: ''});
  showCreate.value = true;
}

/** 封面走 MinIO 直传，拿到 URL 再随表单一起提交 */
async function onPickCover(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) {
    return;
  }
  uploading.value = true;
  try {
    const res = await uploadComicImage(file);
    const url = (res as any)?.data;
    if (!url) {
      throw new Error('empty url');
    }
    form.coverUrl = url;
  } catch (e) {
    showToast('封面上传失败，请重试');
  } finally {
    uploading.value = false;
  }
}

async function onCreate() {
  if (!form.title.trim()) {
    showToast('请填写书名');
    return;
  }
  if (!form.coverUrl) {
    showToast('请先上传封面');
    return;
  }
  saving.value = true;
  try {
    const res = await saveAuthorComicBook({
      title: form.title.trim(),
      author: form.author.trim() || undefined,
      category: form.category.trim() || undefined,
      tags: form.tags.trim() || undefined,
      intro: form.intro.trim() || undefined,
      coverUrl: form.coverUrl,
      status: 1,
    });
    const created = (res as any)?.data as ComicAuthorBook | undefined;
    showCreate.value = false;
    showToast('已创建，等待审核');
    await load();
    if (created?.id) {
      goEdit(created);
    }
  } catch (e: any) {
    showToast(e?.message || '创建失败');
  } finally {
    saving.value = false;
  }
}

async function onToggleShelf(book: ComicAuthorBook) {
  const online = book.shelfStatus !== 1;
  try {
    await changeAuthorComicShelf(book.id, online);
    book.shelfStatus = online ? 1 : 0;
    showToast(online ? '已上架' : '已下架');
  } catch (e: any) {
    showToast(e?.message || '操作失败');
  }
}

async function onDelete(book: ComicAuthorBook) {
  try {
    await showConfirmDialog({
      title: '移入回收站',
      message: `「${book.title}」将移入回收站，7 天内可恢复，到期后自动彻底删除。读者已购权益会保留。`,
      confirmButtonText: '移入回收站',
    });
  } catch {
    return;
  }
  try {
    await deleteAuthorComicBook(book.id);
    showToast('已移入回收站');
    await load();
  } catch (e: any) {
    showToast(e?.message || '删除失败');
  }
}

function goEdit(book: ComicAuthorBook) {
  router.push({name: 'comicAuthorEdit', params: {bookId: String(book.id)}});
}

/** 去模板广场并锁定漫画档：模板广场按 query.bizType 初始化筛选项 */
function goTemplate() {
  router.push({path: '/creative/center/myTemplate', query: {bizType: '4'}});
}

function auditText(status: number) {
  return status === 1 ? '已通过' : status === 2 ? '已驳回' : '待审核';
}

function auditClass(status: number) {
  return status === 1 ? 'tag--pass' : status === 2 ? 'tag--reject' : 'tag--pending';
}

function centToYuan(cent?: number) {
  return (Number(cent || 0) / 100).toFixed(2);
}

function formatCount(value?: number) {
  const num = Number(value || 0);
  return num >= 10000 ? `${(num / 10000).toFixed(1)}万` : String(num);
}
</script>

<style lang="scss" scoped>
.comic-author {
  min-height: 100vh;
  background: #f6f7f9;
  padding-bottom: 1.2rem;

  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.4rem;
    padding: 0.6rem 0.55rem 0.3rem;
  }

  &__title {
    margin: 0;
    font-size: 0.86rem;
    font-weight: 700;
    color: #1f2430;
  }

  &__tip {
    margin: 0.18rem 0 0;
    font-size: 0.54rem;
    line-height: 1.5;
    color: #9aa2af;
  }

  &__ops {
    display: flex;
    align-items: center;
    gap: 0.24rem;
    flex: none;
  }

  &__tpl {
    display: inline-flex;
    align-items: center;
    gap: 0.1rem;
    flex: none;
    padding: 0.28rem 0.46rem;
    border: 1px solid rgba(238, 91, 63, 0.35);
    border-radius: 999px;
    background: #fff;
    color: #ee5b3f;
    font-size: 0.6rem;
  }

  &__create {
    display: inline-flex;
    align-items: center;
    gap: 0.1rem;
    flex: none;
    padding: 0.28rem 0.5rem;
    border: none;
    border-radius: 999px;
    background: #1f2430;
    color: #fff;
    font-size: 0.62rem;
  }

  &__body {
    padding: 0.2rem 0.55rem 0;
  }

  &__loading {
    display: flex;
    justify-content: center;
    padding: 2.4rem 0;
  }
}

.book-list {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.book-item {
  padding: 0.55rem 0.55rem 0;
  border-radius: 0.6rem;
  background: #fff;
  box-shadow: 0 2px 10px rgba(31, 36, 48, 0.06);

  /* 封面和文字分两列，align-items: flex-start 让封面保持 2:3，
     否则 flex 默认 stretch 会把封面拉成和右侧文字一样高，看着又扁又变形 */
  &__body {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
  }

  &__cover {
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

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__title-row {
    display: flex;
    align-items: center;
    gap: 0.14rem;

    .tag {
      flex: none;
    }
  }

  &__title {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: 0.76rem;
    font-weight: 600;
    line-height: 1.3;
    color: #1f2430;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__meta {
    margin: 0.18rem 0 0;
    font-size: 0.56rem;
    color: #9aa2af;
  }

  /* 数据条：四等分小格子，数字上、口径下，比挤成一行「x 阅读 y 收藏」好读也撑得起卡片高度 */
  &__stats {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.08rem;
    margin-top: 0.34rem;
    padding: 0.32rem 0.08rem;
    border-radius: 0.45rem;
    background: #f7f8fb;

    .stat {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.08rem;
      min-width: 0;

      b {
        max-width: 100%;
        font-size: 0.68rem;
        font-weight: 700;
        color: #1f2430;
        font-variant-numeric: tabular-nums;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      span {
        font-size: 0.5rem;
        color: #9aa2af;
        white-space: nowrap;
      }
    }

    .stat--income b {
      color: #c8912f;
    }
  }

  &__remark {
    margin: 0.24rem 0 0;
    font-size: 0.54rem;
    line-height: 1.5;
    color: #d3564a;
  }

  /* 操作区独占一行，和上面的数据隔一条线，不再和封面抢横向空间 */
  &__actions {
    display: flex;
    gap: 0.3rem;
    margin-top: 0.42rem;
    padding: 0.38rem 0 0.45rem;
    border-top: 1px solid #f2f4f7;

    .btn {
      flex: 1;
    }
  }
}

.tag {
  padding: 0.04rem 0.22rem;
  border-radius: 999px;
  font-size: 0.52rem;
  line-height: 1.4;

  &--pending {
    background: #fff4e0;
    color: #b5791c;
  }

  &--pass {
    background: #e8f7ef;
    color: #2f9e6b;
  }

  &--reject {
    background: #fdecea;
    color: #d3564a;
  }

  &--online {
    background: #eef3ff;
    color: #3f6ad8;
  }

  &--offline {
    background: #f1f2f5;
    color: #8b919c;
  }
}

.btn {
  padding: 0.3rem 0.4rem;
  border: 1px solid #e6eaf0;
  border-radius: 0.44rem;
  background: #fff;
  color: #4a5160;
  font-size: 0.6rem;
  line-height: 1.2;
  transition: background-color 0.15s ease, border-color 0.15s ease;

  &:active {
    background: #f4f6f9;
  }

  &--main {
    border-color: #1f2430;
    background: #1f2430;
    color: #fff;
  }

  &--danger {
    border-color: #f6ded9;
    color: #d3564a;
    background: #fff9f8;
  }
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
    letter-spacing: 0.01rem;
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

  &__footer {
    padding: 0.4rem 0.6rem calc(0.55rem + env(safe-area-inset-bottom));
    background: rgba(255, 255, 255, 0.96);
    box-shadow: 0 -0.12rem 0.4rem rgba(31, 36, 48, 0.06);
  }

  /* 主 CTA 走品牌橙红渐变，和创作中心整体色调一致 */
  &__submit {
    border: none;
    height: 1.9rem;
    font-size: 0.76rem;
    font-weight: 600;
    letter-spacing: 0.02rem;
    background: linear-gradient(135deg, #ff8b5c 0%, #ee5b3f 100%);
    box-shadow: 0 0.18rem 0.5rem rgba(238, 91, 63, 0.28);
  }
}

/* 必填星号 */
.req {
  margin-left: 0.08rem;
  color: #ee5b3f;
}

/* 封面：左侧竖版占位/预览，右侧说明，视觉重心比一行输入更清楚 */
.cover-block {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  padding: 0.6rem;
  border-radius: 0.6rem;
  background: #fff;
  box-shadow: 0 1px 4px rgba(31, 36, 48, 0.04);

  &__slot {
    flex: none;
  }

  &__trigger {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.16rem;
    width: 2.7rem;
    aspect-ratio: 2 / 3;
    border: 1px dashed #d9dfe8;
    border-radius: 0.4rem;
    background: linear-gradient(180deg, #fbfcfe 0%, #f2f5f9 100%);
    color: #97a0ae;
    font-size: 0.54rem;
  }

  &__preview {
    position: relative;
    width: 2.7rem;
    aspect-ratio: 2 / 3;
    border-radius: 0.4rem;
    overflow: hidden;
    background: #eceff3;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }

  &__remove {
    position: absolute;
    right: 0.08rem;
    top: 0.08rem;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 0.72rem;
    height: 0.72rem;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: rgba(17, 20, 26, 0.55);
    color: #fff;
  }

  &__meta {
    flex: 1;
    min-width: 0;
    padding-top: 0.06rem;
  }

  &__title {
    margin: 0;
    font-size: 0.72rem;
    font-weight: 600;
    color: #1f2430;
  }

  &__tip {
    margin: 0.24rem 0 0;
    font-size: 0.56rem;
    line-height: 1.65;
    color: #9aa2af;
  }

  &__change {
    display: inline-flex;
    align-items: center;
    margin-top: 0.34rem;
    padding: 0.16rem 0.5rem;
    border-radius: 999px;
    background: rgba(238, 91, 63, 0.1);
    color: #ee5b3f;
    font-size: 0.56rem;
    font-weight: 500;
  }
}

/* 一组白底表单行：靠分隔线和等宽标签保证整齐，不用再靠 1.5rem 硬套 */
.form-card {
  margin-top: 0.4rem;
  padding: 0 0.55rem;
  border-radius: 0.6rem;
  background: #fff;
  box-shadow: 0 1px 4px rgba(31, 36, 48, 0.04);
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
    /* 用 em 而不是 rem 固定宽度：字号一变也不会把「作者名」挤成两行 */
    width: 3.9em;
    font-size: 0.68rem;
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
    font-size: 0.72rem;
    color: #1f2430;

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
}

/* 分类快捷选择 */
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.2rem;
  /* 与输入框左边缘对齐：标签 3.9em × 0.68rem ≈ 2.65rem，再加 0.2rem 间距 */
  margin-left: 2.85rem;
  padding: 0 0 0.34rem;
  border-bottom: 1px solid #f2f4f7;
}

.chip {
  padding: 0.16rem 0.44rem;
  border: 1px solid #eaeef4;
  border-radius: 999px;
  background: #fff;
  color: #6b7280;
  font-size: 0.54rem;
  line-height: 1.2;

  &--active {
    border-color: rgba(238, 91, 63, 0.5);
    background: rgba(238, 91, 63, 0.08);
    color: #ee5b3f;
    font-weight: 600;
  }
}

/* 简介单独成卡：多行输入放在密集的输入行里会很挤 */
.intro-block {
  margin-top: 0.4rem;
  padding: 0.55rem 0.55rem 0.6rem;
  border-radius: 0.6rem;
  background: #fff;
  box-shadow: 0 1px 4px rgba(31, 36, 48, 0.04);

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__label {
    font-size: 0.68rem;
    color: #5a6072;
  }

  &__count {
    font-size: 0.54rem;
    color: #c2c8d2;
    font-variant-numeric: tabular-nums;
  }

  &__textarea {
    width: 100%;
    min-height: 2.3rem;
    margin-top: 0.28rem;
    padding: 0.32rem 0.4rem;
    border: 1px solid #eef1f6;
    border-radius: 0.4rem;
    background: #fafbfd;
    font-family: inherit;
    font-size: 0.66rem;
    line-height: 1.7;
    color: #1f2430;
    resize: none;
    box-sizing: border-box;
    transition: border-color 0.2s ease, background-color 0.2s ease;

    &::placeholder {
      color: #c2c8d2;
    }

    &:focus {
      border-color: rgba(238, 91, 63, 0.45);
      background: #fff;
    }
  }
}
</style>
