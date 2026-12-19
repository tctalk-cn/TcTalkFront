<template>
  <van-popup
      :show="show"
      teleport="body"
      position="bottom"
      round
      :style="{height: '78%'}"
      @update:show="onVisibleChange"
  >
    <div class="comment-sheet">
      <header class="comment-sheet__head">
        <span class="comment-sheet__title">评论</span>
        <span class="comment-sheet__count" v-if="total > 0">{{ total }}</span>
        <button type="button" class="comment-sheet__close" @click="close">
          <van-icon name="cross" size="14"/>
        </button>
      </header>

      <div class="comment-sheet__body">
        <van-pull-refresh v-model="refreshing" @refresh="refresh">
          <van-list
              v-model:loading="loading"
              :finished="finished"
              :finished-text="list.length ? '没有更多了' : ''"
              :immediate-check="false"
              @load="loadMore"
          >
            <div v-if="list.length" class="comment-sheet__list">
              <article v-for="item in list" :key="item.id" class="cmt">
                <div class="cmt__avatar">
                  <img v-if="item.memberAvatarUrl" :src="item.memberAvatarUrl" alt=""/>
                  <span v-else>{{ firstChar(item.memberNickname) }}</span>
                </div>
                <div class="cmt__main">
                  <div class="cmt__meta">
                    <span class="cmt__name">{{ item.memberNickname || '听友' }}</span>
                    <span class="cmt__time">{{ formatTime(item.createTime) }}</span>
                  </div>
                  <p class="cmt__text">{{ item.content }}</p>
                  <div class="cmt__ops">
                    <button type="button" class="cmt__op" @click="replyTo(item)">回复</button>
                    <button type="button" class="cmt__op is-danger" v-if="item.memberId === myMemberId"
                            @click="remove(item, null)">删除
                    </button>
                  </div>

                  <!-- 一级评论下的回复：不再缩进太深，只做浅底分隔 -->
                  <div v-if="item.replies && item.replies.length" class="cmt__replies">
                    <div v-for="reply in item.replies" :key="reply.id" class="reply">
                      <div class="reply__meta">
                        <span class="reply__name">{{ reply.memberNickname || '听友' }}</span>
                        <template v-if="reply.replyNickname">
                          <span class="reply__arrow">回复</span>
                          <span class="reply__target">{{ reply.replyNickname }}</span>
                        </template>
                        <span class="reply__time">{{ formatTime(reply.createTime) }}</span>
                      </div>
                      <p class="reply__text">{{ reply.content }}</p>
                      <div class="reply__ops">
                        <button type="button" class="cmt__op" @click="replyTo(reply, item)">回复</button>
                        <button type="button" class="cmt__op is-danger" v-if="reply.memberId === myMemberId"
                                @click="remove(reply, item)">删除
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            </div>
            <van-empty v-else-if="!loading" description="还没有评论，来说两句吧"/>
          </van-list>
        </van-pull-refresh>
      </div>

      <!-- 输入区：固定在弹层底部，回复态显示「回复 某某」并可取消 -->
      <div class="comment-sheet__editor">
        <div v-if="replyTarget" class="comment-sheet__reply-tip">
          <span>回复 {{ replyTarget.memberNickname || '听友' }}</span>
          <button type="button" @click="cancelReply"><van-icon name="cross" size="12"/></button>
        </div>
        <div class="comment-sheet__bar">
          <input
              v-model="draft"
              class="comment-sheet__input"
              type="text"
              :placeholder="replyTarget ? `回复 ${replyTarget.memberNickname || '听友'}…` : '说点什么…'"
              maxlength="500"
              @keyup.enter="submit"
          />
          <button
              type="button"
              class="comment-sheet__send"
              :disabled="submitting || !draft.trim()"
              @click="submit"
          >{{ submitting ? '发送中' : '发送' }}
          </button>
        </div>
      </div>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import {ref, watch} from 'vue'
import {showConfirmDialog, showToast} from 'vant'
import {storeToRefs} from 'pinia'
import {useProfileStore} from '@/stores/member_store.ts'
import {
  useAddDynamicComment,
  useDeleteDynamicComment,
  useListDynamicComments,
} from '@/api/creation/center_tabs_api.ts'
import type {MemberDynamicComment} from '@/models/member_dynamic.ts'

const props = defineProps<{
  show: boolean
  /** 当前操作的动态ID */
  dynamicId: number | string | null
  /** 评论总数，用于标题展示与父组件回填 */
  total: number
}>()

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  /** 评论数变化，父组件据此更新卡片计数 */
  (e: 'count-change', delta: number): void
}>()

const PAGE_SIZE = 10

const {memberInfo} = storeToRefs(useProfileStore())
const myMemberId = ref<number | null>(null)
watch(memberInfo, (info) => {
  myMemberId.value = info?.id ? Number(info.id) : null
}, {immediate: true, deep: true})

const list = ref<MemberDynamicComment[]>([])
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)
const cursor = ref(0)

const draft = ref('')
const submitting = ref(false)
const replyTarget = ref<MemberDynamicComment | null>(null)
/** 回复挂到哪条一级评论下：回复一级评论时 parentId 就是它自己，回复回复时沿用其 parentId */
const replyParentId = ref(0)

const firstChar = (name?: string) => (name ? name.slice(0, 1) : '友')

const formatTime = (time?: string) => {
  if (!time) return ''
  const ts = new Date(time.replace(/-/g, '/')).getTime()
  if (isNaN(ts)) return ''
  const diffMin = (Date.now() - ts) / 60000
  if (diffMin < 1) return '刚刚'
  if (diffMin < 60) return `${Math.floor(diffMin)}分钟前`
  if (diffMin < 1440) return `${Math.floor(diffMin / 60)}小时前`
  if (diffMin < 43200) return `${Math.floor(diffMin / 1440)}天前`
  const d = new Date(ts)
  return `${d.getMonth() + 1}-${String(d.getDate()).padStart(2, '0')}`
}

const loadPage = async (reset: boolean) => {
  if (!props.dynamicId) return
  if (reset) {
    cursor.value = 0
    finished.value = false
    // 首屏/刷新时先占住 loading，避免数据回来前闪一下「还没有评论」空态
    loading.value = true
  }
  try {
    const res = await useListDynamicComments(props.dynamicId, cursor.value, PAGE_SIZE)
    const rows = res?.data ?? []
    list.value = reset ? rows : list.value.concat(rows)
    if (rows.length < PAGE_SIZE) {
      finished.value = true
    } else {
      cursor.value = rows[rows.length - 1].id
    }
  } catch (e) {
    finished.value = true
    showToast('评论加载失败，请稍后重试')
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

const loadMore = () => loadPage(false)

const refresh = () => {
  refreshing.value = true
  loadPage(true)
}

// 每次打开弹层都从第一页重新拉，保证看到最新评论
watch(() => props.show, (visible) => {
  if (visible) {
    list.value = []
    cursor.value = 0
    finished.value = false
    cancelReply()
    loadPage(true)
  }
})

const close = () => emit('update:show', false)

const onVisibleChange = (value: boolean) => {
  if (!value) close()
}

const replyTo = (target: MemberDynamicComment, parent?: MemberDynamicComment) => {
  replyTarget.value = target
  // 回复二级评论时，parentId 仍然指向它所属的一级评论
  replyParentId.value = parent ? Number(parent.id) : Number(target.id)
}

const cancelReply = () => {
  replyTarget.value = null
  replyParentId.value = 0
  draft.value = ''
}

const submit = async () => {
  const content = draft.value.trim()
  if (!content) {
    showToast('说点什么再发送吧')
    return
  }
  if (!props.dynamicId) return
  submitting.value = true
  try {
    const res = await useAddDynamicComment({
      dynamicId: props.dynamicId,
      content,
      parentId: replyTarget.value ? replyParentId.value : 0,
      replyMemberId: replyTarget.value ? replyTarget.value.memberId : undefined,
    })
    const created = res?.data
    if (created) {
      insertLocally(created)
    } else {
      await loadPage(true)
    }
    emit('count-change', 1)
    cancelReply()
    showToast('评论成功')
  } catch (e) {
    showToast('发送失败，请稍后重试')
  } finally {
    submitting.value = false
  }
}

/**
 * 本地插入刚发的评论，避免整页重拉导致滚动位置丢失。
 * 一级评论插到最前（列表按 id 倒序），回复追加到对应一级评论的 replies 末尾。
 */
const insertLocally = (created: MemberDynamicComment) => {
  const parentId = Number(created.parentId || 0)
  if (parentId === 0) {
    list.value.unshift({...created, replies: []})
    return
  }
  const parent = list.value.find((item) => Number(item.id) === parentId)
  if (parent) {
    parent.replies = [...(parent.replies || []), created]
  } else {
    loadPage(true)
  }
}

const remove = async (target: MemberDynamicComment, parent: MemberDynamicComment | null) => {
  try {
    await showConfirmDialog({
      title: '删除评论',
      message: '确定删除这条评论吗？',
      confirmButtonColor: '#ee5b3f',
    })
  } catch (e) {
    return
  }
  try {
    await useDeleteDynamicComment(target.id)
    if (parent) {
      parent.replies = (parent.replies || []).filter((item) => item.id !== target.id)
    } else {
      list.value = list.value.filter((item) => item.id !== target.id)
    }
    emit('count-change', -1)
    showToast('已删除')
  } catch (e) {
    showToast('删除失败，请稍后重试')
  }
}
</script>

<style lang="scss" scoped>
/* 本项目 1rem = 16px，统一用 px：评论正文 14px、昵称 13.5px、时间 11.5px */
.comment-sheet {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #fff;

  &__head {
    position: relative;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 14px 8px 10px;
    border-bottom: 1px solid #f0f2f5;
  }

  &__title {
    font-size: 16px;
    font-weight: 600;
    color: #1f2329;
  }

  &__count {
    font-size: 12.5px;
    color: #9aa4b2;
  }

  &__close {
    position: absolute;
    right: 10px;
    top: 50%;
    transform: translateY(-50%);
    width: 28px;
    height: 28px;
    padding: 0;
    border: none;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #f4f5f8;
    color: #6b7686;
  }

  &__body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    background: #f7f8fa;
  }

  &__list {
    padding: 10px 12px 4px;
  }

  &__editor {
    flex: none;
    border-top: 1px solid #f0f2f5;
    background: #fff;
  }

  &__reply-tip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 14px 0;
    color: #8b929e;
    font-size: 12px;

    button {
      border: none;
      background: transparent;
      color: #9aa4b2;
      padding: 2px;
      line-height: 1;
    }
  }

  &__bar {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
  }

  &__input {
    flex: 1;
    min-width: 0;
    height: 38px;
    padding: 0 14px;
    border: none;
    outline: none;
    border-radius: 19px;
    background: #f4f5f8;
    color: #1f2329;
    font-size: 13.5px;
    font-family: inherit;

    &::placeholder {
      color: #b6bcc6;
    }
  }

  &__send {
    flex: none;
    height: 38px;
    padding: 0 16px;
    border: none;
    border-radius: 19px;
    background: linear-gradient(135deg, #ff8a4c, #ee5b3f);
    color: #fff;
    font-size: 13.5px;
    font-weight: 600;

    &:disabled {
      background: #f0f1f4;
      color: #b6bcc6;
      font-weight: 400;
    }
  }
}

/* 评论卡：白底 + 描边，一级评论与回复共用排版 */
.cmt {
  display: flex;
  gap: 10px;
  padding: 12px;
  margin-bottom: 10px;
  background: #fff;
  border: 1px solid #eceef2;
  border-radius: 14px;
  box-shadow: 0 2px 10px rgba(17, 35, 60, 0.04);

  &__avatar {
    flex: none;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    overflow: hidden;
    background: linear-gradient(135deg, #ff7a45, #ee5b3f);
    color: #fff;
    font-size: 14px;
    font-weight: 600;
    line-height: 34px;
    text-align: center;

    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__meta {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }

  &__name {
    font-size: 13.5px;
    font-weight: 600;
    color: #1f2329;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__time {
    flex: none;
    font-size: 11.5px;
    color: #9aa0a8;
  }

  &__text {
    margin: 6px 0 0;
    font-size: 14px;
    line-height: 1.7;
    color: #303540;
    word-break: break-word;
    white-space: pre-wrap;
  }

  &__ops {
    display: flex;
    gap: 14px;
    margin-top: 6px;
  }

  &__op {
    padding: 0;
    border: none;
    background: transparent;
    color: #8b929e;
    font-size: 12px;
    line-height: 1.4;

    &.is-danger {
      color: #ee5b3f;
    }
  }

  &__replies {
    margin-top: 10px;
    padding: 10px 12px;
    border-radius: 10px;
    background: #f7f8fa;
  }
}

.reply {
  & + & {
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px dashed #e9ebef;
  }

  &__meta {
    display: flex;
    align-items: baseline;
    gap: 5px;
    flex-wrap: wrap;
  }

  &__name {
    color: #3b6fb6;
    font-size: 12.5px;
    font-weight: 600;
  }

  &__arrow {
    color: #9aa0a8;
    font-size: 11.5px;
  }

  &__target {
    color: #3b6fb6;
    font-size: 12px;
  }

  &__time {
    color: #a8aeb8;
    font-size: 11px;
  }

  &__text {
    margin: 4px 0 0;
    color: #4e5461;
    font-size: 13px;
    line-height: 1.65;
    word-break: break-word;
    white-space: pre-wrap;
  }

  &__ops {
    display: flex;
    gap: 12px;
    margin-top: 4px;
  }
}
</style>
