<template>
  <div class="service-center">
    <!-- 服务中心可从会员页/权益页/积分页等多个入口进入，返回跟随来源页 history.back，不写死落地页 -->
    <HeaderTop go-back="true" head-title="服务中心"/>

    <!-- 搜索 -->
    <section class="service-search">
      <van-search
          v-model="keyword"
          shape="round"
          placeholder="搜索问题关键词，如「退款」「会员」"
          background="transparent"
      />
    </section>

    <!-- 快捷入口 -->
    <section class="service-entries">
      <div
          v-for="entry in serviceEntries"
          :key="entry.text"
          class="entry-item"
          @click="onEntryClick(entry.action)"
      >
        <span class="entry-item__icon">
          <van-icon :name="entry.icon" size="18"/>
        </span>
        <span class="entry-item__text">{{ entry.text }}</span>
      </div>
    </section>

    <!-- 打赏 / 未成年人消费申诉：打赏默认不可退，入口只放在服务中心，不在订单列表做主按钮 -->
    <section class="service-appeal" @click="showRewardAppeal = true">
      <span class="service-appeal__icon">
        <van-icon name="shield-o" size="18"/>
      </span>
      <div class="service-appeal__main">
        <p class="service-appeal__title">打赏 / 未成年人消费申诉</p>
        <p class="service-appeal__desc">打赏默认不支持退款，未成年人误消费等特殊情形可提交举证申诉</p>
      </div>
      <van-icon name="arrow" class="service-appeal__arrow"/>
    </section>

    <!-- 常见问题 -->
    <section ref="faqRef" class="service-faq">
      <div class="service-faq__header">
        <h3>常见问题</h3>
        <span>共 {{ visibleFaqs.length }} 条</span>
      </div>

      <van-tabs v-if="!keyword" v-model:active="activeCategory" shrink>
        <van-tab v-for="item in SERVICE_FAQ_CATEGORIES" :key="item.value" :name="item.value" :title="item.name"/>
      </van-tabs>

      <van-collapse v-if="visibleFaqs.length" v-model="activeFaq" accordion class="faq-collapse">
        <van-collapse-item
            v-for="faq in visibleFaqs"
            :key="faq.id"
            :name="faq.id"
            :title="faq.question"
        >
          <p class="faq-answer">{{ faq.answer }}</p>
        </van-collapse-item>
      </van-collapse>
      <van-empty v-else :description="keyword ? '没有找到相关问题，试试换个关键词' : '暂无问题'"/>
    </section>

    <!-- 联系客服 -->
    <section class="service-contact">
      <div class="service-contact__main">
        <p class="service-contact__title">没找到答案？联系人工客服</p>
        <p class="service-contact__time">服务时间：{{ SERVICE_CONTACT.workTime }}</p>
        <p class="service-contact__phone">{{ SERVICE_CONTACT.hotline }}</p>
      </div>
      <div class="service-contact__actions">
        <button type="button" class="service-contact__btn" @click="onCallHotline">复制热线</button>
        <button type="button" class="service-contact__btn service-contact__btn--primary" @click="openChat">
          在线客服
        </button>
      </div>
    </section>

    <!-- 意见反馈 -->
    <van-popup v-model:show="showFeedback" position="bottom" round :style="{maxHeight: '80%'}">
      <div class="feedback-panel">
        <div class="feedback-panel__header">
          <span>意见反馈</span>
          <van-icon name="cross" size="16" @click="showFeedback = false"/>
        </div>
        <div class="feedback-panel__body">
          <van-field
              v-model="feedback.content"
              type="textarea"
              rows="4"
              maxlength="300"
              show-word-limit
              autosize
              placeholder="请描述你遇到的问题或建议，我们会尽快跟进"
          />
          <van-field
              v-model="feedback.contact"
              label="联系方式"
              placeholder="手机号或邮箱（选填）"
              maxlength="50"
          />
          <p class="feedback-panel__tip">提交后客服会在 1 个工作日内通过站内消息回复</p>
        </div>
        <div class="feedback-panel__footer">
          <button type="button" class="feedback-panel__submit" :disabled="feedbackSubmitting" @click="onSubmitFeedback">
            {{ feedbackSubmitting ? '提交中…' : '提交反馈' }}
          </button>
        </div>
      </div>
    </van-popup>

    <!-- 在线客服：服务中心进线不带商品/订单上下文，由 AI 先应答，需要时转人工 -->
    <CustomerChatPopup v-model:show="showChat" entry-source="service_center"/>

    <!-- 打赏申诉：先选一笔打赏订单，再进举证表单 -->
    <RewardAppealSheet v-model:show="showRewardAppeal"/>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue'
import {Collapse as VanCollapse, CollapseItem as VanCollapseItem, showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import CustomerChatPopup from '@/views/order/components/CustomerChatPopup.vue'
import RewardAppealSheet from '@/views/order/components/RewardAppealSheet.vue'
import {SERVICE_CONTACT, SERVICE_FAQ, SERVICE_FAQ_CATEGORIES} from '@/constants/service_center.ts'
import {useFaqHot, useFaqSearch, useSubmitFeedback} from '@/api/customer/customer_api.ts'
import type {FaqItem} from '@/models/customer.ts'

type EntryAction = 'chat' | 'feedback' | 'hotline' | 'account' | 'vip' | 'pay' | 'creation' | 'faq'

const keyword = ref('')
const activeCategory = ref('common')
const activeFaq = ref<number | undefined>(undefined)
const faqRef = ref<HTMLElement | null>(null)
const showFeedback = ref(false)
// 在线客服对话（服务中心入口，无订单上下文）
const showChat = ref(false)
// 打赏申诉弹层
const showRewardAppeal = ref(false)

const feedback = reactive({content: '', contact: ''})
/** 反馈提交中：防止连点重复提交 */
const feedbackSubmitting = ref(false)

/** 后端 FAQ 列表（已发布生效）；为空时回退到本地常量兜底 */
const faqList = ref<FaqItem[]>([])
/** 搜索防抖定时器 */
let faqSearchTimer: number | undefined

/** 本地常量兜底：后端暂无 FAQ 时保证页面不空 */
const fallbackFaqs: FaqItem[] = SERVICE_FAQ.map((item) => ({
    id: item.id,
    category: item.category,
    question: item.question,
    answer: item.answer,
}))

const serviceEntries: { text: string; icon: string; action: EntryAction }[] = [
    {text: '在线客服', icon: 'service-o', action: 'chat'},
    {text: '意见反馈', icon: 'comment-o', action: 'feedback'},
    {text: '账号安全', icon: 'shield-o', action: 'account'},
    {text: '会员权益', icon: 'vip-card-o', action: 'vip'},
    {text: '支付退款', icon: 'gold-coin-o', action: 'pay'},
    {text: '创作审核', icon: 'edit', action: 'creation'},
    {text: '客服热线', icon: 'phone-o', action: 'hotline'},
    {text: '常见问题', icon: 'question-o', action: 'faq'},
];

const visibleFaqs = computed(() => {
    const source = faqList.value.length ? faqList.value : fallbackFaqs
    const kw = keyword.value.trim()
    if (kw) {
        return source.filter((item) => item.question.includes(kw) || (item.answer || '').includes(kw))
    }
    return source.filter((item) => item.category === activeCategory.value)
})

/** 进页面先拉热门问题作为默认展示；后端无数据时页面自动回退本地常量 */
async function loadHotFaq() {
    try {
        const res = await useFaqHot(0, 20)
        if (String(res?.code) === '200' && Array.isArray(res.data)) {
            faqList.value = res.data
        }
    } catch (e) {
        console.debug('热门问题加载失败', e)
    }
}

/** 关键词防抖搜索：有输入走后端检索，清空时回到热门/分类列表 */
watch(keyword, (value) => {
    window.clearTimeout(faqSearchTimer)
    const kw = value.trim()
    if (!kw) {
        return
    }
    faqSearchTimer = window.setTimeout(async () => {
        try {
            const res = await useFaqSearch(kw, 20)
            if (String(res?.code) === '200' && Array.isArray(res.data)) {
                faqList.value = res.data
            }
        } catch (e) {
            console.debug('FAQ 搜索失败', e)
        }
    }, 200)
})

onMounted(loadHotFaq)

const scrollToFaq = () => {
    faqRef.value?.scrollIntoView({behavior: 'smooth', block: 'start'})
}

const onEntryClick = (action: EntryAction) => {
    switch (action) {
        case 'chat':
            openChat()
            break
        case 'feedback':
            openFeedback()
            break
        case 'hotline':
            onCallHotline()
            break
        case 'faq':
            keyword.value = ''
            activeCategory.value = 'common'
            scrollToFaq()
            break
        default:
            keyword.value = ''
            activeCategory.value = action
            scrollToFaq()
    }
}

const openFeedback = () => {
    showFeedback.value = true
}

// 打开在线客服：与订单/专辑入口共用同一个对话组件，便于后端统一接待
const openChat = () => {
    showChat.value = true
}

const onCallHotline = async () => {
    try {
        await navigator.clipboard.writeText(SERVICE_CONTACT.hotline)
        showToast('客服热线已复制')
    } catch (e) {
        showToast(`客服热线：${SERVICE_CONTACT.hotline}`)
    }
}

const onSubmitFeedback = async () => {
    const content = feedback.content.trim()
    if (content.length < 5) {
        showToast('请至少输入 5 个字的反馈内容')
        return
    }
    if (feedbackSubmitting.value) {
        return
    }
    feedbackSubmitting.value = true
    try {
        const res = await useSubmitFeedback({
            content,
            contact: feedback.contact.trim(),
        })
        if (String(res?.code) !== '200') {
            showToast(res?.message || '提交失败，请稍后再试')
            return
        }
        feedback.content = ''
        feedback.contact = ''
        showFeedback.value = false
        showToast('反馈已提交，感谢你的建议')
    } catch (e: any) {
        showToast(e?.message || '提交失败，请稍后再试')
    } finally {
        feedbackSubmitting.value = false
    }
}
</script>

<style lang="scss" scoped>
.service-center {
    min-height: 100vh;
    padding-bottom: 1.5rem;
    background: var(--body-bg, #f5f5f5);
}

.service-search {
    margin: 0.5rem 0.6rem 0;
    border-radius: 0.8rem;
    background: var(--module-bg, #fff);
    overflow: hidden;

    :deep(.van-search) {
        padding: 0.45rem 0.55rem;
    }

    :deep(.van-search__content) {
        background: var(--body-bg, #f3f4f6);
    }
}

.service-entries {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.35rem 0;
    margin: 0.5rem 0.6rem 0;
    padding: 0.75rem 0.3rem;
    border-radius: 0.8rem;
    background: var(--module-bg, #fff);
}

.entry-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.35rem;
    padding: 0.25rem 0;
    cursor: pointer;

    &:active {
        opacity: 0.7;
    }

    &__icon {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 2.1rem;
        height: 2.1rem;
        border-radius: 50%;
        background: rgba(49, 144, 232, 0.1);
        color: $blue;
    }

    &__text {
        color: var(--text, #333);
        font-size: 0.6rem;
        line-height: 1.2;
        text-align: center;
    }
}

// 打赏申诉卡片：与快捷入口同宽，但排版更"条目化"，暗示这是一个需要提交材料的流程
.service-appeal {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    margin: 0.5rem 0.6rem 0;
    padding: 0.65rem 0.7rem;
    border: 1px solid #f0f1f3;
    border-radius: 0.8rem;
    background: var(--module-bg, #fff);

    &:active {
        opacity: 0.85;
    }

    &__icon {
        display: flex;
        align-items: center;
        justify-content: center;
        flex: none;
        width: 1.9rem;
        height: 1.9rem;
        border-radius: 50%;
        background: rgba(238, 91, 63, 0.09);
        color: #ee5b3f;
    }

    &__main {
        flex: 1;
        min-width: 0;
    }

    &__title {
        margin: 0;
        color: var(--text, #333);
        font-size: 0.72rem;
        font-weight: 600;
    }

    &__desc {
        margin: 0.15rem 0 0;
        color: var(--text-secondary, #999);
        font-size: 0.58rem;
        line-height: 1.4;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    &__arrow {
        flex: none;
        color: #c8c9cc;
        font-size: 0.7rem;
    }
}

.service-faq {    margin: 0.5rem 0.6rem 0;
    padding: 0.5rem 0.6rem 0.4rem;
    border-radius: 0.8rem;
    background: var(--module-bg, #fff);

    &__header {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        padding: 0.15rem 0.1rem 0.35rem;

        h3 {
            margin: 0;
            color: var(--text, #333);
            font-size: 0.8rem;
            font-weight: 600;
        }

        span {
            color: var(--text-secondary, #999);
            font-size: 0.58rem;
        }
    }

    :deep(.van-tabs__wrap) {
        height: 2rem;
    }

    :deep(.van-tab) {
        font-size: 0.66rem;
    }
}

.faq-collapse {
    margin-top: 0.3rem;

    :deep(.van-collapse-item__title) {
        color: var(--text, #333);
        font-size: 0.72rem;
        line-height: 1.45;
    }

    :deep(.van-cell) {
        padding-left: 0.1rem;
        padding-right: 0.1rem;
    }
}

.faq-answer {
    margin: 0;
    color: var(--text-secondary, #666);
    font-size: 0.68rem;
    line-height: 1.6;
    text-align: left;
}

.service-contact {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    margin: 0.5rem 0.6rem 0;
    padding: 0.8rem 0.75rem;
    border-radius: 0.8rem;
    color: #fff;
    background: linear-gradient(135deg, #ff7a45 0%, #2f86db 100%);
    box-shadow: 0 0.15rem 0.5rem rgba(47, 134, 219, 0.25);

    &__main {
        flex: 1;
        min-width: 0;
    }

    &__title {
        margin: 0;
        font-size: 0.74rem;
        font-weight: 600;
    }

    &__time {
        margin: 0.2rem 0 0;
        font-size: 0.56rem;
        opacity: 0.85;
    }

    &__phone {
        margin: 0.15rem 0 0;
        font-size: 0.95rem;
        font-weight: 700;
        letter-spacing: 0.03em;
    }

    &__actions {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
        flex: none;
    }

    &__btn {
        height: 1.55rem;
        padding: 0 0.6rem;
        border: 1px solid rgba(255, 255, 255, 0.7);
        border-radius: 999px;
        background: transparent;
        color: #fff;
        font-size: 0.6rem;
        line-height: 1;
        white-space: nowrap;

        &:active {
            opacity: 0.8;
        }

        &--primary {
            border-color: #fff;
            background: #fff;
            color: $blue;
            font-weight: 600;
        }
    }
}

.feedback-panel {
    display: flex;
    flex-direction: column;
    max-height: 80vh;
    padding-bottom: env(safe-area-inset-bottom);

    &__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0.9rem 0.9rem 0.6rem;
        color: var(--text, #333);
        font-size: 0.85rem;
        font-weight: 600;
        border-bottom: 1px solid rgba(0, 0, 0, 0.06);
    }

    &__body {
        flex: 1;
        overflow-y: auto;
        padding: 0.2rem 0.4rem 0;
    }

    &__tip {
        margin: 0.5rem 0.9rem;
        color: var(--text-secondary, #999);
        font-size: 0.58rem;
        line-height: 1.5;
    }

    &__footer {
        padding: 0.5rem 0.9rem 0.9rem;
    }

    &__submit {
        width: 100%;
        height: 2.2rem;
        border: none;
        border-radius: 999px;
        background: $blue;
        color: #fff;
        font-size: 0.78rem;
        font-weight: 600;

        &:active {
            opacity: 0.85;
        }
    }
}

:global(#root-body.dark) .entry-item__icon {
    background: rgba(73, 160, 240, 0.18);
}
</style>