<template>
  <div class="recruit-apply" :class="{'has-bar': phase === 'form'}">
    <!-- 返回交给 history：入驻页现在有首页面板、我的页、站内消息三条入口，
         写死 go-back-url=/discover 会让用户从消息点进来后退回发现页 -->
    <HeaderTop go-back="true" head-title="招商入驻" variant="brand"/>

    <!-- 顶部说明：把"入驻能拿到什么"讲清楚，否则作者不知道为什么要点进来 -->
    <section class="apply-hero">
      <span class="apply-hero__glow"/>
      <h2 class="apply-hero__title">成为入驻创作者</h2>
      <p class="apply-hero__desc">
        入驻后获得平台流量扶持、专属分成方案与达人标识，作品更容易被搜到和推荐。
      </p>
      <div class="apply-hero__benefits">
        <div v-for="b in benefits" :key="b.text" class="benefit">
          <span class="benefit__icon"><van-icon :name="b.icon"/></span>
          <b>{{ b.text }}</b>
          <em>{{ b.desc }}</em>
        </div>
      </div>
    </section>

    <!-- 入驻流程：让作者知道要经历几步、大概多久，减少反复询问 -->
    <section class="flow-card">
      <div class="flow-card__head">
        <h3>入驻流程</h3>
        <span>通常 3～7 个工作日</span>
      </div>
      <div class="flow-track">
        <div v-for="(f, i) in flowSteps" :key="f.title" class="flow-item"
             :class="{'is-active': i < flowActive}">
          <span class="flow-item__dot">{{ i + 1 }}</span>
          <span class="flow-item__text">{{ f.title }}</span>
        </div>
      </div>
    </section>

    <van-loading v-if="loading" class="recruit-apply__loading" size="22px">加载中</van-loading>

    <template v-else>
      <!-- ① 未申请 / 已撤回 / 被拒：展示表单（被拒时顶部给出原因） -->
      <section v-if="phase === 'form'" class="panel">
        <div v-if="app && app.status === RECRUIT_STATUS.rejected" class="notice notice--warn">
          <van-icon name="warning-o"/>
          <div>
            <strong>上次申请未通过</strong>
            <p>{{ app.rejectReason || '暂未填写原因，可修改资料后重新提交' }}</p>
          </div>
        </div>

        <div class="panel__head">
          <h3>{{ editMode ? '修改入驻资料' : '填写入驻资料' }}</h3>
          <span><i class="req">*</i> 为必填项</span>
        </div>

        <div class="field">
          <span class="field__label">名称<i class="req">*</i></span>
          <input v-model="form.applicantName" class="field__input" maxlength="100"
                 placeholder="主播 / 团队 / 机构名称"/>
        </div>

        <div class="field field--block">
          <span class="field__label">主体类型<i class="req">*</i></span>
          <div class="chips chips--grid">
            <button v-for="t in applicantTypes" :key="t.value" type="button"
                    class="chip" :class="{'is-active': form.applicantType === t.value}"
                    @click="form.applicantType = t.value">
              {{ t.label }}
            </button>
          </div>
        </div>

        <div class="field">
          <span class="field__label">联系人</span>
          <input v-model="form.contactName" class="field__input" maxlength="50" placeholder="真实姓名"/>
        </div>

        <div class="field">
          <span class="field__label">手机号<i class="req">*</i></span>
          <input v-model="form.phone" class="field__input" type="tel" inputmode="numeric"
                 maxlength="11" placeholder="便于运营联系你"/>
        </div>

        <div class="field">
          <span class="field__label">微信</span>
          <input v-model="form.wechat" class="field__input" maxlength="50" placeholder="选填"/>
        </div>

        <div class="field">
          <span class="field__label">粉丝量</span>
          <input v-model="fansCountText" class="field__input" type="tel" inputmode="numeric"
                 placeholder="全平台粉丝量合计"/>
        </div>

        <div class="field field--block">
          <span class="field__label">主营平台</span>
          <div class="chips">
            <button v-for="p in platforms" :key="p.value" type="button"
                    class="chip" :class="{'is-active': selectedPlatforms.includes(p.value)}"
                    @click="togglePlatform(p.value)">
              {{ p.label }}
            </button>
          </div>
        </div>

        <div class="field field--block">
          <span class="field__label">擅长的讲解类型</span>
          <div class="chips">
            <button v-for="c in contentTypeNames" :key="c" type="button"
                    class="chip" :class="{'is-active': selectedContentTypes.includes(c)}"
                    @click="toggleContentType(c)">
              {{ c }}
            </button>
          </div>
        </div>

        <div class="field field--block">
          <span class="field__label">简介</span>
          <div class="editor">
            <textarea v-model="form.intro" placeholder="代表作、内容方向、更新频率等" maxlength="500"/>
            <span class="editor__count">{{ (form.intro || '').length }}/500</span>
          </div>
        </div>

        <!-- 提交栏固定在底部，长表单不用滚到底才找到按钮 -->
        <div class="apply-bar">
          <p class="apply-bar__tip">提交后资料仅用于入驻审核，不会对外展示联系方式</p>
          <button type="button" class="apply-bar__btn" :disabled="submitting" @click="onSubmit">
            {{ submitting ? '提交中…' : (editMode ? '保存修改' : '提交入驻申请') }}
          </button>
          <button v-if="editMode" type="button" class="apply-bar__cancel" @click="cancelEdit">取消修改</button>
        </div>
      </section>

      <!-- ② 审核中（待审 / 初审通过 / 面谈试播）：进度 + 撤回 -->
      <section v-else-if="phase === 'auditing'" class="panel">
        <div class="status">
          <span class="status__icon"><van-icon name="underway-o"/></span>
          <div class="status__main">
            <strong>{{ statusText(app?.status) }}</strong>
            <p>{{ statusHint(app?.status) }}</p>
          </div>
        </div>

        <ol class="timeline">
          <li v-for="(s, i) in steps" :key="s.key" class="timeline__item"
              :class="{'is-done': i < stepActive - 1, 'is-current': i === stepActive - 1}">
            <span class="timeline__dot"/>
            <div class="timeline__main">
              <p class="timeline__title">{{ s.title }}</p>
              <p class="timeline__desc">{{ s.desc }}</p>
            </div>
          </li>
        </ol>

        <!-- 初审通过 / 面谈阶段：把"接下来要我做什么"写清楚。
             用户从站内消息点「继续」进来，最想看到的就是这一步能干什么 -->
        <div v-if="nextTips.length" class="next">
          <h4 class="next__title">{{ nextTitle }}</h4>
          <ul class="next__tips">
            <li v-for="t in nextTips" :key="t">
              <van-icon name="passed" class="next__tick"/>
              <span>{{ t }}</span>
            </li>
          </ul>
          <div class="next__ops">
            <button v-if="canBookInterview" type="button" class="btn-primary" @click="openBooking">
              {{ (app?.status ?? 0) === RECRUIT_STATUS.interview ? '改约面谈时间' : '预约面谈 / 试播' }}
            </button>
            <button v-if="(app?.status ?? 0) === RECRUIT_STATUS.firstPass" type="button"
                    class="btn-ghost" @click="startEdit">完善入驻资料</button>
            <button type="button" class="btn-ghost btn-ghost--weak" @click="goService">联系招商运营</button>
          </div>
        </div>

        <!-- 面谈阶段：把约好的时间摊开，用户和运营对时间不用再翻聊天记录 -->
        <div v-if="app?.interviewTime && (app?.status ?? 0) >= RECRUIT_STATUS.interview" class="interview">
          <div class="interview__row">
            <span>面谈时间</span>
            <b>{{ formatTime(app.interviewTime) }}</b>
          </div>
          <div class="interview__row">
            <span>面谈形式</span>
            <b>{{ interviewTypeText(app.interviewType) }}</b>
          </div>
          <div v-if="app.sampleUrl" class="interview__row">
            <span>作品链接</span>
            <b class="interview__link" @click="openSample(app.sampleUrl)">查看已提交作品</b>
          </div>
          <div v-if="appAttachments.length" class="interview__files">
            <span>已提交资料</span>
            <div class="interview__file-list">
              <span v-for="f in appAttachments" :key="f.url" class="interview__file" @click="openSample(f.url)">
                <van-icon :name="f.type === 'video' ? 'play-circle-o' : 'photo-o'"/>
                {{ f.name }}
              </span>
            </div>
          </div>
          <p v-if="app.interviewNote" class="interview__note">备注：{{ app.interviewNote }}</p>
        </div>

        <div class="info-list">
          <div class="info-row"><span>申请名称</span><b>{{ app?.applicantName || '-' }}</b></div>
          <div class="info-row"><span>联系手机</span><b>{{ app?.phone || '-' }}</b></div>
          <div class="info-row"><span>主营平台</span><b>{{ platformText }}</b></div>
          <div class="info-row"><span>讲解类型</span><b>{{ app?.contentTypeNames || '-' }}</b></div>
          <div class="info-row"><span>提交时间</span><b>{{ formatTime(app?.createTime) }}</b></div>
        </div>

        <div class="panel__actions">
          <button v-if="(app?.status ?? 0) <= RECRUIT_STATUS.firstPass" type="button"
                  class="btn-ghost" @click="startEdit">修改资料</button>
          <button type="button" class="btn-ghost btn-ghost--weak" @click="onWithdraw">撤回申请</button>
        </div>
      </section>

      <!-- ③ 已入驻：权益卡 -->
      <section v-else class="panel">
        <div class="signed">
          <span class="signed__glow"/>
          <span class="signed__badge">已入驻</span>
          <h3>{{ privilege?.partnerName || app?.applicantName }}</h3>
          <p>
            <span v-if="privilege?.partnerLevel" class="signed__level">{{ privilege.partnerLevel }} 级达人</span>
            <span>{{ privilege?.contentTypeNames || app?.contentTypeNames || '' }}</span>
          </p>
        </div>

        <div class="info-list">
          <div class="info-row"><span>分成方案</span><b>{{ privilege?.commissionRuleName || '待分配' }}</b></div>
          <div class="info-row">
            <span>我的分成</span>
            <b class="is-strong">{{ privilege?.authorRate != null ? privilege.authorRate + '%' : '待分配' }}</b>
          </div>
          <div class="info-row">
            <span>平台抽成</span>
            <b>{{ privilege?.platformRate != null ? privilege.platformRate + '%' : '待分配' }}</b>
          </div>
          <div class="info-row"><span>签约状态</span><b>{{ signText(privilege?.signStatus) }}</b></div>
          <div class="info-row">
            <span>粉丝量</span>
            <b>{{ privilege?.fansCount != null ? String(privilege.fansCount) : '-' }}</b>
          </div>
          <div class="info-row"><span>入驻时间</span><b>{{ formatTime(app?.createTime) }}</b></div>
        </div>

        <p class="tip">
          入驻后你的作品会在搜索与推荐中享受达人加权，分成按方案在每月结算后进入创作收益。
        </p>

        <div class="panel__actions">
          <button type="button" class="btn-primary" @click="goCreators">看看达人专区</button>
        </div>
      </section>

      <!-- 审核轨迹：有记录就展示，四态通用 -->
      <section v-if="logs.length" class="panel">
        <div class="panel__head">
          <h3>申请进度</h3>
          <span>共 {{ logs.length }} 条</span>
        </div>
        <div class="log-list">
          <div v-for="log in logs" :key="log.id" class="log-item">
            <span class="log-item__dot"/>
            <div class="log-item__main">
              <p class="log-item__title">
                {{ actionText(log.action) }}
                <em v-if="log.toStatus != null">→ {{ statusText(log.toStatus) }}</em>
              </p>
              <p v-if="log.remark" class="log-item__remark">{{ log.remark }}</p>
              <p class="log-item__time">{{ formatTime(log.createTime) }}</p>
            </div>
          </div>
        </div>
      </section>
    </template>

    <!-- 预约面谈 / 试播：初审通过后由用户自己定时间，提交即进入第三步 -->
    <van-popup v-model:show="bookingShow" position="bottom" round :style="{maxHeight: '85vh'}">
      <div class="book">
        <div class="book__head">
          <h3>{{ isReBooking ? '改约面谈 / 试播' : '预约面谈 / 试播' }}</h3>
          <van-icon name="cross" class="book__close" @click="bookingShow = false"/>
        </div>
        <p class="book__tip">选好时间后运营会在面谈前跟你确认一次，改约随时可以再提。</p>

        <div class="book__field">
          <label>面谈日期</label>
          <div class="chip-row">
            <button v-for="d in dateOptions" :key="d.value" type="button" class="chip"
                    :class="{'is-active': booking.date === d.value}"
                    @click="booking.date = d.value">{{ d.label }}</button>
          </div>
        </div>

        <div class="book__field">
          <label>时间点</label>
          <div class="chip-row">
            <button v-for="t in timeOptions" :key="t" type="button" class="chip"
                    :class="{'is-active': booking.time === t}"
                    @click="booking.time = t">{{ t }}</button>
          </div>
        </div>

        <div class="book__field">
          <label>面谈形式</label>
          <div class="chip-row">
            <button type="button" class="chip" :class="{'is-active': booking.type === 'ONLINE'}"
                    @click="booking.type = 'ONLINE'">线上视频</button>
            <button type="button" class="chip" :class="{'is-active': booking.type === 'OFFLINE'}"
                    @click="booking.type = 'OFFLINE'">线下来访</button>
          </div>
        </div>

        <div class="book__field">
          <label>试播视频<span>选填，≤200MB，上传后运营可直接在线看</span></label>
          <div v-if="videoAttachment" class="media-item">
            <van-icon name="play-circle-o" @click="openSample(videoAttachment.playUrl || videoAttachment.url)"/>
            <span class="media-item__name" @click="openSample(videoAttachment.playUrl || videoAttachment.url)">{{ videoAttachment.name }}</span>
            <em class="media-item__del" @click="removeAttachment(videoAttachment.url)">删除</em>
          </div>
          <label v-else class="upload-box">
            <van-icon name="video-o"/>
            <span>{{ uploadingVideo ? `上传中 ${videoPercent}%` : '选择试播视频' }}</span>
            <input type="file" accept="video/*" style="display:none" @change="onPickVideo"/>
          </label>
        </div>

        <div class="book__field">
          <label>资料截图<span>选填，最多 6 张：后台数据、封面、粉丝画像</span></label>
          <div class="shot-row">
            <div v-for="img in imageAttachments" :key="img.url" class="shot">
              <van-image :src="img.url" fit="cover" width="3.4rem" height="3.4rem" radius="0.35rem"/>
              <em class="shot__del" @click="removeAttachment(img.url)">×</em>
            </div>
            <label v-if="imageAttachments.length < 6" class="shot shot--add">
              <van-icon :name="uploadingImage ? 'clock-o' : 'plus'"/>
              <input type="file" accept="image/*" style="display:none" @change="onPickImage"/>
            </label>
          </div>
        </div>

        <div class="book__field">
          <label>作品链接<span>选填，主页或代表作，一行一个</span></label>
          <textarea v-model="booking.sampleUrl" maxlength="500"
                    placeholder="https://www.douyin.com/video/..."/>
        </div>

        <div class="book__field">
          <label>想聊的问题<span>选填</span></label>
          <textarea v-model="booking.note" maxlength="200" placeholder="分成诉求、更新频率、设备条件等"/>
        </div>

        <div class="book__ops">
          <button type="button" class="btn-primary" :disabled="bookingSaving" @click="submitBooking">
            {{ bookingSaving ? '提交中…' : (isReBooking ? '确认改约' : '确认预约，进入面谈') }}
          </button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue'
import {useRouter} from 'vue-router'
import {showConfirmDialog, showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {Pages} from '@/router/pages.ts'
import {
  RECRUIT_STATUS,
  useBookRecruitInterview,
  useMyCreatorPrivilege,
  useMyRecruitApplication,
  useRecruitApplicationLogs,
  useSubmitRecruitApplication,
  useUpdateRecruitApplication,
  useWithdrawRecruitApplication,
  type CreatorPrivilege,
  type RecruitApplication,
  type RecruitApplicationLog,
} from '@/api/recruit/apply_api.ts'
import {useUploadVideo} from '@/api/creation/video_api.ts'
import {useUploadPlayUrl} from '@/api/creation/media_upload_preview_api.ts'
import {useUploadChatImage} from '@/api/member/member_api.ts'
import http from '@/utils/http.ts'

const router = useRouter()

const loading = ref(true)
const submitting = ref(false)
const app = ref<RecruitApplication | null>(null)
const logs = ref<RecruitApplicationLog[]>([])
const privilege = ref<CreatorPrivilege | null>(null)
const editMode = ref(false)

/** 表单：只有白名单字段会被提交，status/memberId 等由后端决定 */
const form = reactive<RecruitApplication>({
  applicantName: '',
  applicantType: 'PERSON',
  contactName: '',
  phone: '',
  wechat: '',
  platforms: '',
  fansCount: undefined,
  contentTypeNames: '',
  intro: '',
})

const selectedPlatforms = ref<string[]>([])
const selectedContentTypes = ref<string[]>([])

const applicantTypes = [
  {label: '个人', value: 'PERSON'},
  {label: '团队', value: 'TEAM'},
  {label: '机构', value: 'ORG'},
  {label: '博主', value: 'BLOG'},
]

const platforms = [
  {label: '抖音', value: 'douyin'},
  {label: 'B站', value: 'bilibili'},
  {label: '小红书', value: 'xiaohongshu'},
  {label: '微博', value: 'weibo'},
  {label: '视频号', value: 'youtube'},
]

/** 顶部三块权益：只讲「入驻能拿到什么」，标题短、说明一行 */
const benefits = [
  {icon: 'fire-o', text: '搜推加权', desc: '优先推荐'},
  {icon: 'gold-coin-o', text: '专属分成', desc: '阶梯结算'},
  {icon: 'medal-o', text: '达人标识', desc: '认证展示'},
]

/** 流程图四步与 steps 对齐，只展示标题 */
const flowSteps = [
  {title: '提交申请'},
  {title: '运营初审'},
  {title: '面谈试播'},
  {title: '开通分成'},
]

/** 讲解类型：优先用招商库配置，接口没数据时用兜底清单，避免页面空白无法选 */
const contentTypeNames = ref<string[]>(['历史', '财经', '数码', '美妆', '游戏', '生活'])

/** 粉丝量用字符串承接输入，提交时转数字（数字键盘输入空串会变 NaN） */
const fansCountText = computed({
  get: () => (form.fansCount == null ? '' : String(form.fansCount)),
  set: (v: string) => {
    form.fansCount = v === '' ? undefined : Number(v)
  },
})

/** 页面四态：表单 / 审核中 / 已入驻 / （被拒也归表单，带原因提示） */
const phase = computed<'form' | 'auditing' | 'signed'>(() => {
  // 审核中点「修改资料」时要回到表单，否则 editMode 只改了标记、页面还停在进度页
  if (editMode.value) {
    return 'form'
  }
  const status = app.value?.status
  if (status == null || status === RECRUIT_STATUS.withdrawn || status === RECRUIT_STATUS.rejected
      || status === RECRUIT_STATUS.blacklist) {
    return 'form'
  }
  if (status === RECRUIT_STATUS.signed) {
    return 'signed'
  }
  return 'auditing'
})

const steps = [
  {key: 0, title: '提交申请', desc: '资料已收到，等待招商运营初审'},
  {key: 10, title: '初审通过', desc: '内容方向符合，进入沟通阶段'},
  {key: 20, title: '面谈 / 试播', desc: '自己约时间，运营提前看作品'},
  {key: 30, title: '完成入驻', desc: '开通分成方案与达人标识'},
]

/** 已走过的步骤数：状态 0/10/20/30 对应 1~4 步 */
const stepActive = computed(() => {
  const status = app.value?.status ?? 0
  if (status >= RECRUIT_STATUS.signed) return steps.length
  if (status >= RECRUIT_STATUS.interview) return 3
  if (status >= RECRUIT_STATUS.firstPass) return 2
  return 1
})

/** 顶部流程节点的高亮数：和申请进度共用一套口径，避免两处对不上 */
const flowActive = computed(() => (phase.value === 'signed' ? flowSteps.length : stepActive.value))

const platformText = computed(() => {
  const raw = app.value?.platforms || ''
  if (!raw) return '-'
  return raw.split(',').filter(Boolean)
      .map((v: string) => platforms.find((p) => p.value === v)?.label || v)
      .join('、')
})

const statusText = (status?: number) => {
  switch (status) {
    case RECRUIT_STATUS.pending: return '审核中'
    case RECRUIT_STATUS.firstPass: return '初审已通过'
    case RECRUIT_STATUS.interview: return '面谈 / 试播中'
    case RECRUIT_STATUS.signed: return '已入驻'
    case RECRUIT_STATUS.rejected: return '未通过'
    case RECRUIT_STATUS.blacklist: return '暂不合作'
    case RECRUIT_STATUS.withdrawn: return '已撤回'
    default: return '待提交'
  }
}

const statusHint = (status?: number) => {
  switch (status) {
    case RECRUIT_STATUS.pending: return '招商运营会在 3 个工作日内初审，请留意手机来电'
    case RECRUIT_STATUS.firstPass: return '初审已通过，可以自己约面谈 / 试播时间了'
    case RECRUIT_STATUS.interview: return '面谈 / 试播已排期，运营会提前确认时间'
    default: return ''
  }
}

const actionText = (action?: string) => {
  switch (action) {
    case 'SUBMIT': return '提交申请'
    case 'UPDATE': return '修改资料'
    case 'WITHDRAW': return '撤回申请'
    case 'AUDIT': return '运营审核'
    case 'PARTNER_CREATED': return '生成入驻档案'
    default: return action || '操作'
  }
}

/**
 * 初审通过 / 面谈阶段的「下一步」清单。
 *
 * <p>这两步是用户最迷茫的环节：状态写着"初审已通过"但没人告诉他接下来等什么、能做什么，
 * 所以把运营侧真实会做的事（打电话、约时间）直接摊开，并给出可以立刻做的动作。</p>
 */
const nextTips = computed<string[]>(() => {
  const status = app.value?.status
  if (status === RECRUIT_STATUS.firstPass) {
    return [
      '选一个方便的时间点「预约面谈 / 试播」，提交后直接进入第三步，不用等运营排期',
      '可以先把代表作、更新频率补进资料，面谈时更容易谈分成',
      '想加急或补充材料，直接找客服转招商运营',
    ]
  }
  if (status === RECRUIT_STATUS.interview) {
    return [
      app.value?.interviewTime ? '已约好时间，运营会在面谈前再确认一次；要改时间点下方「改约面谈时间」' : '还没约时间，点下方「预约面谈 / 试播」定个时间',
      '试播作品运营会提前看，面谈时直接聊方向与分成',
      '试播通过后即开通分成方案与达人标识',
    ]
  }
  return []
})

const nextTitle = computed(() => (
    (app.value?.status ?? 0) === RECRUIT_STATUS.interview ? '面谈 / 试播进行中' : '初审已通过，接下来这样做'
))

const goService = () => router.push('/service')

/**
 * 是否能自助预约面谈：初审通过（10）可以约，面谈阶段（20）可以改约。
 * 待审只能等初审结论，已入驻 / 已拒绝 / 已撤回不再提供预约入口。
 */
const canBookInterview = computed(() => {
  const status = app.value?.status
  return status === RECRUIT_STATUS.firstPass || status === RECRUIT_STATUS.interview
})

const bookingShow = ref(false)
const bookingSaving = ref(false)
const isReBooking = computed(() => (app.value?.status ?? 0) === RECRUIT_STATUS.interview)

/** 预约表单：日期 + 时间点 + 形式 + 作品链接 + 备注，最后拼成 yyyy-MM-dd HH:mm 提交 */
const booking = reactive({
  date: '',
  time: '',
  type: 'ONLINE',
  sampleUrl: '',
  note: '',
})

/** 只放 4 天可选：运营排期靠前，太远的日期约了也会被改；已约日期超窗口时由 openBooking 补进来 */
const buildDateOptions = () => {
  const list: { label: string, value: string }[] = []
  const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  for (let i = 0; i < 4; i++) {
    const d = new Date()
    d.setDate(d.getDate() + i)
    const value = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
    const label = i === 0 ? '今天' : (i === 1 ? '明天' : `${pad2(d.getMonth() + 1)}/${pad2(d.getDate())} ${week[d.getDay()]}`)
    list.push({label, value})
  }
  return list
}

const dateOptions = ref(buildDateOptions())

const timeOptions = ref(['10:00', '14:00', '16:00', '19:00'])

// 用函数声明而非 const 箭头：buildDateOptions 在 setup 顶部就会调用，箭头常量会有 TDZ 问题
function pad2(n: number) {
  return String(n).padStart(2, '0')
}

const interviewTypeText = (type?: string) => (type === 'OFFLINE' ? '线下来访' : '线上视频')

/** 打开预约弹层：面谈阶段进来时把已约的信息带出来，避免用户重新选一遍 */
const openBooking = () => {
  const current = app.value
  booking.type = current?.interviewType || 'ONLINE'
  booking.sampleUrl = current?.sampleUrl || ''
  booking.note = current?.interviewNote || ''
  // 已上传的资料带出来，改时间不用重传一遍
  bookingAttachments.value = parseAttachments(current?.attachments)
  // 已约的时间点可能不在预设档位里（比如运营定的 15:30），补进去才能回显选中态
  const preset = ['10:00', '14:00', '16:00', '19:00']
  timeOptions.value = [...preset]
  if (current?.interviewTime) {
    // 后端回的是 yyyy-MM-dd HH:mm，这里拆成日期与时间点两段
    const [datePart, timePart] = current.interviewTime.split(' ')
    booking.date = datePart || dateOptions.value[0].value
    // 约的日期超出 4 天窗口时也补一个档位，否则日期行没有选中态
    if (datePart && !dateOptions.value.some(d => d.value === datePart)) {
      dateOptions.value.unshift({label: datePart.slice(5).replace('-', '/'), value: datePart})
    }
    if (timePart && !timeOptions.value.includes(timePart)) {
      timeOptions.value.push(timePart)
      timeOptions.value.sort()
    }
    booking.time = timePart || preset[0]
  } else {
    booking.date = dateOptions.value[0].value
    booking.time = preset[0]
  }
  bookingShow.value = true
}

/**
 * 预约附件：试播视频 / 资料截图，存 JSON 交给后端 attachments 字段
 *
 * url 存对象路径（无域名，桶已私有化），playUrl 是当场可用的受鉴权代理地址，
 * 只用来回填页面里的即时预览，不写进 attachments。
 */
type InterviewAttachment = { type: 'video' | 'image', name: string, url: string, playUrl?: string }

const bookingAttachments = ref<InterviewAttachment[]>([])
const uploadingVideo = ref(false)
const videoPercent = ref(0)
const uploadingImage = ref(false)
const videoAttachment = computed(() => bookingAttachments.value.find((a) => a.type === 'video') || null)
const imageAttachments = computed(() => bookingAttachments.value.filter((a) => a.type === 'image'))

/** 后端 attachments 是 JSON 字符串，脏数据/老数据都按空处理，别让页面白屏 */
function parseAttachments(raw?: string): InterviewAttachment[] {
  if (!raw) return []
  try {
    const list = JSON.parse(raw)
    return Array.isArray(list) ? list.filter((a) => a && a.url) : []
  } catch {
    return []
  }
}

const appAttachments = computed(() => parseAttachments(app.value?.attachments))

const removeAttachment = (url: string) => {
  bookingAttachments.value = bookingAttachments.value.filter((a) => a.url !== url)
}

/**
 * 试播视频上传：走创作中心既有的上传通道（带进度），
 * 200MB 限制是为了不把面谈前的等待变成一次大文件传输体验。
 */
const onPickVideo = async (e: Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (file.size > 200 * 1024 * 1024) {
    showToast('视频不能超过 200MB，可先压缩或改填作品链接')
    return
  }
  uploadingVideo.value = true
  videoPercent.value = 0
  try {
    const fd = new FormData()
    fd.append('file', file)
    const res: any = await useUploadVideo(fd, (p) => (videoPercent.value = p))
    // 上传接口不再下发桶直链：附件里存对象路径（服务端与运营侧按路径换票播放），
    // 当场预览用受鉴权代理地址
    const url = res?.data?.objectKey
    if (!url) throw new Error('上传未返回地址')
    // 只留一条试播视频：多份视频意义不大，还容易让运营不知道看哪个
    bookingAttachments.value = [
      ...bookingAttachments.value.filter((a) => a.type !== 'video'),
      {type: 'video', name: file.name, url, playUrl: res?.data?.playUrl || ''},
    ]
    showToast('试播视频已上传')
  } catch (err: any) {
    showToast(err?.message || '视频上传失败')
  } finally {
    uploadingVideo.value = false
  }
}

/** 资料截图上传：复用会员图片上传（5MB 内），最多 6 张 */
const onPickImage = async (e: Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) {
    showToast('只能上传图片')
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    showToast('图片不能超过 5MB')
    return
  }
  uploadingImage.value = true
  try {
    const fd = new FormData()
    fd.append('file', file)
    const res: any = await useUploadChatImage(fd)
    const url = res?.data
    if (!url) throw new Error('上传未返回地址')
    bookingAttachments.value = [...bookingAttachments.value, {type: 'image', name: file.name, url}]
  } catch (err: any) {
    showToast(err?.message || '图片上传失败')
  } finally {
    uploadingImage.value = false
  }
}

const submitBooking = async () => {
  if (!app.value?.id) return
  if (!booking.date || !booking.time) {
    showToast('请选择面谈时间')
    return
  }
  // 今天的时间点要晚于当前时间，否则后端会拒（这里先拦住，省一次请求）
  const target = new Date(`${booking.date} ${booking.time}`.replace(/-/g, '/'))
  if (target.getTime() <= Date.now()) {
    showToast('请选择晚于当前时间的时间点')
    return
  }
  if (uploadingVideo.value || uploadingImage.value) {
    showToast('还有资料在上传，请稍等')
    return
  }
  bookingSaving.value = true
  try {
    await useBookRecruitInterview({
      id: app.value.id,
      interviewTime: `${booking.date} ${booking.time}`,
      interviewType: booking.type,
      sampleUrl: booking.sampleUrl.trim(),
      interviewNote: booking.note.trim(),
      // 空数组传空串，后端按"没传附件"处理，不要把 "[]" 落库；
      // playUrl 只是本页即时预览用的短时效票据，不写进库
      attachments: bookingAttachments.value.length
          ? JSON.stringify(bookingAttachments.value.map(({type, name, url}) => ({type, name, url})))
          : '',
    })
    showToast(isReBooking.value ? '已改约' : '已进入面谈 / 试播阶段')
    bookingShow.value = false
    await loadAll()
  } catch (e: any) {
    showToast(e?.message || '预约失败，请稍后再试')
  } finally {
    bookingSaving.value = false
  }
}

/**
 * 试播链接可能是外链，统一新窗口打开，别把入驻页顶掉。
 * 附件里存的是对象路径（桶已私有），没有协议头时先按本人归属换一条票据地址再打开。
 */
const openSample = async (url?: string) => {
  if (!url) return
  if (!/^https?:\/\//i.test(url)) {
    try {
      const res = await useUploadPlayUrl(url)
      const ticket = res?.data
      if (!ticket) throw new Error('素材地址已失效')
      window.open(ticket, '_blank', 'noopener')
      return
    } catch (e: any) {
      showToast(e?.message || '素材打开失败')
      return
    }
  }
  window.open(url, '_blank', 'noopener')
}

const signText = (sign?: string) => {
  if (sign === 'SIGNED') return '已签约'
  if (sign === 'EXPIRED') return '已到期'
  return '未签约'
}

const formatTime = (value?: string) => {
  if (!value) return '-'
  return value.replace('T', ' ').slice(0, 16)
}

const togglePlatform = (value: string) => {
  const idx = selectedPlatforms.value.indexOf(value)
  if (idx >= 0) {
    selectedPlatforms.value.splice(idx, 1)
  } else {
    selectedPlatforms.value.push(value)
  }
  form.platforms = selectedPlatforms.value.join(',')
}

const toggleContentType = (name: string) => {
  const idx = selectedContentTypes.value.indexOf(name)
  if (idx >= 0) {
    selectedContentTypes.value.splice(idx, 1)
  } else {
    selectedContentTypes.value.push(name)
  }
  form.contentTypeNames = selectedContentTypes.value.join(',')
}

/** 把已有申请回填到表单，供被拒重提 / 修改资料复用 */
const fillForm = (source?: RecruitApplication | null) => {
  if (!source) return
  form.applicantName = source.applicantName || ''
  form.applicantType = source.applicantType || 'PERSON'
  form.contactName = source.contactName || ''
  form.phone = source.phone || ''
  form.wechat = source.wechat || ''
  form.fansCount = source.fansCount
  form.intro = source.intro || ''
  selectedPlatforms.value = (source.platforms || '').split(',').filter(Boolean)
  selectedContentTypes.value = (source.contentTypeNames || '').split(',').filter(Boolean)
  form.platforms = selectedPlatforms.value.join(',')
  form.contentTypeNames = selectedContentTypes.value.join(',')
  // 后端返回的手机号是脱敏的，回填脱敏值再提交会把掩码写进库，这里清空让用户重填
  if (form.phone.includes('*')) {
    form.phone = ''
  }
}

const startEdit = () => {
  fillForm(app.value)
  editMode.value = true
}

const cancelEdit = () => {
  editMode.value = false
  fillForm(app.value)
}

const loadContentTypes = async () => {
  try {
    const res = await http.get<{ data: { name?: string }[] }>('/recruit_api/recruit/contentType/options')
    const names = (res?.data || []).map((item: { name?: string }) => item.name).filter(Boolean) as string[]
    if (names.length) {
      contentTypeNames.value = names
    }
  } catch (e) {
    // 配置接口失败不影响申请，沿用兜底清单
  }
}

const loadAll = async () => {
  loading.value = true
  try {
    const res = await useMyRecruitApplication()
    app.value = res?.data ?? null
    if (app.value) {
      fillForm(app.value)
      try {
        const logRes = await useRecruitApplicationLogs(app.value.id as number)
        logs.value = logRes?.data ?? []
      } catch (e) {
        logs.value = []
      }
      if (app.value.status === RECRUIT_STATUS.signed) {
        try {
          const privilegeRes = await useMyCreatorPrivilege()
          privilege.value = privilegeRes?.data ?? null
        } catch (e) {
          privilege.value = null
        }
      }
    }
  } catch (e: any) {
    showToast(e?.message || '加载失败，请稍后再试')
  } finally {
    loading.value = false
  }
}

/** 提交前的前端校验：只挡明显无效的输入，规则以后端为准 */
const validate = () => {
  if (!form.applicantName?.trim()) {
    showToast('请填写名称')
    return false
  }
  if (!form.phone?.trim()) {
    showToast('请填写手机号')
    return false
  }
  if (!/^1\d{10}$/.test(form.phone.trim())) {
    showToast('手机号格式不正确')
    return false
  }
  return true
}

const onSubmit = async () => {
  if (!validate()) return
  submitting.value = true
  try {
    const payload = {...form}
    if (editMode.value && app.value?.id) {
      const res = await useUpdateRecruitApplication({...payload, id: app.value.id})
      if (res.code !== 200) {
        showToast(res.message || '保存失败')
        return
      }
      showToast('已保存')
      editMode.value = false
    } else {
      const res = await useSubmitRecruitApplication(payload)
      if (res.code !== 200) {
        showToast(res.message || '提交失败')
        return
      }
      showToast('已提交，等待审核')
    }
    await loadAll()
  } catch (e: any) {
    showToast(e?.message || '操作失败，请稍后再试')
  } finally {
    submitting.value = false
  }
}

const onWithdraw = async () => {
  if (!app.value?.id) return
  try {
    await showConfirmDialog({title: '撤回申请', message: '撤回后可以修改资料重新提交，确定撤回吗？'})
  } catch (e) {
    return
  }
  try {
    const res = await useWithdrawRecruitApplication(app.value.id)
    if (res.code !== 200) {
      showToast(res.message || '撤回失败')
      return
    }
    showToast('已撤回')
    await loadAll()
  } catch (e: any) {
    showToast(e?.message || '撤回失败')
  }
}

const goCreators = () => router.push({name: Pages.recruitCreators})

onMounted(async () => {
  await Promise.all([loadAll(), loadContentTypes()])
})
</script>

<style lang="scss" scoped>
/* 样式统一走全站令牌：主色 $brand-*（跟随个性装扮换肤）、文字 $ink-*、分割线 $line，
   不再写死 #ee5b3f / #f6f7f9，避免这一页和会员、钱包等页面视觉不一致 */
.recruit-apply {
  min-height: 100vh;
  padding-bottom: 1.4rem;
  box-sizing: border-box;
  background: $page-bg;

  /* 表单页有固定提交栏，底部多留一段，避免最后一块内容被压在按钮下面 */
  &.has-bar {
    padding-bottom: 6.2rem;
  }

  &__loading {
    display: flex;
    justify-content: center;
    padding: 2rem 0;
  }
}

.apply-hero {
  position: relative;
  margin: 0.5rem 0.6rem 0;
  padding: 0.95rem 0.9rem 0.9rem;
  border-radius: 0.9rem;
  overflow: hidden;
  color: #fff;
  background: $brand-hero;
  box-shadow: 0 0.18rem 0.5rem rgba(120, 40, 20, 0.18);

  &__glow {
    position: absolute;
    top: -2.6rem;
    right: -2.2rem;
    width: 6.4rem;
    height: 6.4rem;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(255, 255, 255, 0.26) 0%, transparent 70%);
  }

  &__title {
    position: relative;
    margin: 0;
    font-size: 1.02rem;
    font-weight: 700;
    letter-spacing: 0.01rem;
  }

  &__desc {
    position: relative;
    margin: 0.3rem 0 0;
    font-size: 0.64rem;
    line-height: 1.6;
    opacity: 0.92;
  }

  &__benefits {
    position: relative;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.35rem;
    margin-top: 0.75rem;
  }
}

.benefit {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  padding: 0.45rem 0.15rem 0.4rem;
  border-radius: 0.55rem;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.22);

  &__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.35rem;
    height: 1.35rem;
    margin-bottom: 0.05rem;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.24);
    font-size: 0.72rem;
  }

  b {
    font-size: 0.62rem;
    font-weight: 600;
  }

  em {
    font-style: normal;
    font-size: 0.5rem;
    opacity: 0.82;
  }
}

.flow-card,
.panel {
  margin: 0.5rem 0.6rem 0;
  padding: 0.75rem 0.75rem 0.8rem;
  border-radius: 0.8rem;
  background: $surface;
  box-shadow: 0 2px 8px rgba(20, 40, 70, 0.05);
}

.flow-card {
  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 0.65rem;

    h3 {
      margin: 0;
      font-size: 0.76rem;
      color: $ink-800;
    }

    span {
      font-size: 0.52rem;
      color: $ink-400;
    }
  }
}

.flow-track {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.flow-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.28rem;

  /* 连接线画在每个节点右侧，末节点不画 */
  &:not(:last-child)::after {
    content: '';
    position: absolute;
    top: 0.42rem;
    left: calc(50% + 0.6rem);
    right: calc(-50% + 0.6rem);
    height: 1px;
    background: $line-strong;
  }

  &__dot {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 0.85rem;
    height: 0.85rem;
    border-radius: 50%;
    font-size: 0.48rem;
    color: $ink-400;
    background: $surface;
    border: 1px solid $line-strong;
  }

  &__text {
    font-size: 0.54rem;
    color: $ink-500;
  }

  &.is-active {
    .flow-item__dot {
      color: #fff;
      background: $brand-500;
      border-color: $brand-500;
    }

    .flow-item__text {
      color: $ink-700;
      font-weight: 600;
    }
  }
}

.panel {
  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 0.15rem;

    h3 {
      margin: 0;
      font-size: 0.82rem;
      font-weight: 600;
      color: $ink-900;
    }

    span {
      font-size: 0.52rem;
      color: $ink-400;
    }
  }

  &__actions {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    margin-top: 0.8rem;
  }
}

.notice {
  display: flex;
  gap: 0.45rem;
  margin: 0 0 0.7rem;
  padding: 0.55rem 0.6rem;
  border-radius: 0.6rem;
  background: $brand-50;
  border: 1px solid $brand-100;
  color: $brand-700;

  > i {
    margin-top: 0.05rem;
    font-size: 0.8rem;
  }

  strong {
    display: block;
    font-size: 0.72rem;
    margin-bottom: 0.1rem;
  }

  p {
    margin: 0;
    font-size: 0.62rem;
    line-height: 1.5;
    color: $ink-600;
  }
}

.field {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.55rem 0;

  & + .field {
    border-top: 1px solid $line;
  }

  &__label {
    flex-shrink: 0;
    width: 2.6rem;
    font-size: 0.72rem;
    color: $ink-600;
  }

  &__input {
    flex: 1;
    min-width: 0;
    height: 1.4rem;
    padding: 0;
    font-size: 0.78rem;
    color: $ink-900;
    background: transparent;
    border: 0;

    &::placeholder {
      color: $ink-300;
      font-size: 0.74rem;
    }
  }

  /* 多选/文本块：标签在上，内容占满整行，和单行字段区分开 */
  &--block {
    flex-direction: column;
    align-items: stretch;
    gap: 0.4rem;

    .field__label {
      width: auto;
    }
  }
}

.req {
  margin-left: 0.08rem;
  font-size: 0.6rem;
  font-style: normal;
  color: $brand-500;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;

  /* 主体类型只有 4 个，铺成等宽格子比自然流换行整齐 */
  &--grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.35rem;
  }
}

.chip {
  padding: 0.3rem 0.6rem;
  font-size: 0.66rem;
  line-height: 1.2;
  color: $ink-600;
  background: $surface-sunken;
  border: 1px solid transparent;
  border-radius: 999px;
  cursor: pointer;
  transition: color 0.15s, background 0.15s, border-color 0.15s;

  .chips--grid & {
    padding: 0.42rem 0;
    font-size: 0.7rem;
    border-radius: 0.5rem;
  }

  &.is-active {
    color: $brand-600;
    font-weight: 600;
    background: $brand-50;
    border-color: $brand-200;
  }

  &:active {
    transform: scale(0.97);
  }
}

.editor {
  position: relative;
  padding: 0.5rem 0.55rem 0.9rem;
  border-radius: 0.6rem;
  background: $surface-sunken;
  border: 1px solid transparent;
  transition: border-color 0.2s, background 0.2s;

  &:focus-within {
    background: #fff;
    border-color: $brand-200;
  }

  textarea {
    width: 100%;
    height: 3.6rem;
    min-height: 3.6rem;
    padding: 0;
    font-size: 0.74rem;
    line-height: 1.6;
    color: $ink-800;
    background: transparent;
    border: 0;

    &::placeholder {
      color: $ink-300;
    }
  }

  &__count {
    position: absolute;
    right: 0.55rem;
    bottom: 0.32rem;
    font-size: 0.52rem;
    color: $ink-300;
  }
}

.apply-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  padding: 0.45rem 0.7rem calc(0.5rem + env(safe-area-inset-bottom, 0px));
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(10px);
  border-top: 1px solid $line;
  box-sizing: border-box;

  &__tip {
    margin: 0 0 0.35rem;
    text-align: center;
    font-size: 0.54rem;
    color: $ink-400;
  }

  &__btn {
    width: 100%;
    height: 2.1rem;
    border: 0;
    border-radius: 999px;
    font-size: 0.78rem;
    font-weight: 600;
    color: #fff;
    background: $brand-gradient;
    box-shadow: 0 0.16rem 0.4rem rgba(238, 91, 63, 0.28);

    &:disabled {
      opacity: 0.6;
      box-shadow: none;
    }
  }

  &__cancel {
    width: 100%;
    margin-top: 0.3rem;
    height: 1.5rem;
    border: 0;
    background: transparent;
    font-size: 0.68rem;
    color: $ink-500;
  }
}

.status {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  padding: 0.6rem 0.6rem;
  border-radius: 0.6rem;
  background: $brand-50;
  border: 1px solid $brand-100;

  &__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 1.4rem;
    height: 1.4rem;
    border-radius: 50%;
    background: #fff;
    color: $brand-500;
    font-size: 0.8rem;
  }

  &__main {
    flex: 1;
    min-width: 0;

    strong {
      font-size: 0.78rem;
      color: $brand-700;
    }

    p {
      margin: 0.14rem 0 0;
      font-size: 0.6rem;
      line-height: 1.5;
      color: $brand-600;
      opacity: 0.92;
    }
  }
}

/* 下一步指引：放在状态横幅下面，用白底描边块和粉色的状态横幅区分开，
   避免整段都是主题色的"一片橘"，用户反而抓不到要做什么 */
.next {
  margin-top: 0.7rem;
  padding: 0.6rem 0.6rem 0.55rem;
  border-radius: 0.6rem;
  background: $surface;
  border: 1px solid $line;

  &__title {
    margin: 0 0 0.35rem;
    font-size: 0.72rem;
    font-weight: 600;
    color: $ink-900;
  }

  &__tips {
    margin: 0;
    padding: 0;
    list-style: none;

    li {
      display: flex;
      align-items: flex-start;
      gap: 0.3rem;
      padding: 0.12rem 0;
      font-size: 0.62rem;
      line-height: 1.55;
      color: $ink-600;
    }
  }

  &__tick {
    flex: none;
    margin-top: 0.1rem;
    font-size: 0.62rem;
    color: $brand-500;
  }

  &__ops {
    display: flex;
    gap: 0.35rem;
    margin-top: 0.5rem;
    // 三个按钮并排太挤时换行，主按钮（预约）独占一行更醒目
    flex-wrap: wrap;

    > button {
      flex: 1;
      min-width: 6.2rem;
      height: 1.7rem;
      font-size: 0.68rem;
    }

    > .btn-primary {
      flex-basis: 100%;
    }
  }
}

// 面谈阶段：约好的时间/形式/作品回显，用户和运营对时间不用翻聊天记录
.interview {
  margin-top: 0.6rem;
  padding: 0.6rem 0.7rem;
  border-radius: 0.55rem;
  background: rgba(255, 246, 240, 0.9);
  border: 1px dashed rgba(238, 91, 63, 0.35);

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6rem;
    padding: 0.16rem 0;
    font-size: 0.68rem;
    color: $ink-500;

    b {
      color: $ink-900;
      font-weight: 600;
    }
  }

  &__link {
    color: $brand-500 !important;
    text-decoration: underline;
  }

  &__note {
    margin: 0.35rem 0 0;
    font-size: 0.64rem;
    color: $ink-400;
    line-height: 1.5;
  }

  &__files {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    padding-top: 0.18rem;
    font-size: 0.68rem;
    color: $ink-500;
  }

  &__file-list {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }

  &__file {
    display: inline-flex;
    align-items: center;
    gap: 0.18rem;
    padding: 0.16rem 0.4rem;
    border-radius: 0.6rem;
    background: rgba(238, 91, 63, 0.08);
    color: $brand-500;
    font-size: 0.64rem;
  }
}

// 预约面谈弹层
.book {
  padding: 0.9rem 0.85rem calc(0.9rem + env(safe-area-inset-bottom));
  max-height: 85vh;
  overflow-y: auto;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;

    h3 {
      margin: 0;
      font-size: 0.86rem;
      color: $ink-900;
    }
  }

  &__close {
    font-size: 0.9rem;
    color: $ink-300;
  }

  &__tip {
    margin: 0.3rem 0 0.7rem;
    font-size: 0.64rem;
    color: $ink-400;
    line-height: 1.5;
  }

  &__field {
    margin-bottom: 0.7rem;

    label {
      display: block;
      margin-bottom: 0.35rem;
      font-size: 0.68rem;
      color: $ink-500;

      span {
        margin-left: 0.3rem;
        color: $ink-300;
      }
    }

    textarea {
      width: 100%;
      box-sizing: border-box;
      min-height: 2.6rem;
      padding: 0.5rem 0.6rem;
      border: none;
      border-radius: 0.5rem;
      background: $surface-sunken;
      font-size: 0.7rem;
      color: $ink-900;
      line-height: 1.5;
    }
  }

  &__ops {
    margin-top: 0.8rem;

    .btn-primary {
      width: 100%;
      height: 2rem;
      font-size: 0.74rem;
    }
  }

  // 试播视频：上传入口与已上传条目共用一条虚线块，视觉上就是"这里放一个文件"
  .upload-box,
  .media-item {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.5rem 0.6rem;
    border: 1px dashed rgba(238, 91, 63, 0.45);
    border-radius: 0.5rem;
    background: rgba(255, 246, 240, 0.7);
    font-size: 0.68rem;
    color: $brand-500;
  }

  .media-item__name {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: $ink-900;
    font-size: 0.66rem;
  }

  .media-item__del {
    flex: none;
    font-size: 0.62rem;
    color: $ink-400;
  }

  .shot-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .shot {
    position: relative;
    width: 3.4rem;
    height: 3.4rem;
    border-radius: 0.35rem;
    overflow: hidden;

    &--add {
      display: flex;
      align-items: center;
      justify-content: center;
      border: 1px dashed $line-strong;
      background: $surface-sunken;
      color: $ink-300;
      font-size: 0.9rem;
    }

    &__del {
      position: absolute;
      top: 0;
      right: 0;
      width: 0.85rem;
      height: 0.85rem;
      display: flex;
      align-items: center;
      justify-content: center;
      border-bottom-left-radius: 0.35rem;
      background: rgba(0, 0, 0, 0.45);
      color: #fff;
      font-size: 0.6rem;
      font-style: normal;
    }
  }
}

.timeline {  margin: 0.8rem 0 0;
  padding: 0;
  list-style: none;

  &__item {
    position: relative;
    display: flex;
    gap: 0.55rem;
    padding-bottom: 0.7rem;

    &::before {
      content: '';
      position: absolute;
      left: 0.29rem;
      top: 0.6rem;
      bottom: 0;
      width: 1px;
      background: $line-strong;
    }

    &:last-child {
      padding-bottom: 0.1rem;

      &::before {
        display: none;
      }
    }
  }

  &__dot {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 0.6rem;
    height: 0.6rem;
    margin-top: 0.18rem;
    border-radius: 50%;
    font-size: 0.34rem;
    color: #fff;
    background: #fff;
    border: 1px solid $line-strong;
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: 0.72rem;
    color: $ink-500;
  }

  &__desc {
    margin: 0.1rem 0 0;
    font-size: 0.6rem;
    line-height: 1.5;
    color: $ink-400;
  }

  &__item.is-done,
  &__item.is-current {
    .timeline__dot {
      background: $brand-500;
      border-color: $brand-500;
    }

    .timeline__title {
      color: $ink-900;
      font-weight: 600;
    }
  }

  &__item.is-current {
    .timeline__dot {
      box-shadow: 0 0 0 0.12rem $brand-100;
    }

    .timeline__desc {
      color: $ink-500;
    }
  }
}

.info-list {
  margin-top: 0.75rem;
  padding: 0.1rem 0.55rem;
  border-radius: 0.6rem;
  background: $surface-sunken;
}

.info-row {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  padding: 0.42rem 0;
  font-size: 0.68rem;

  & + & {
    border-top: 1px solid rgba(0, 0, 0, 0.04);
  }

  span {
    flex-shrink: 0;
    width: 3.2rem;
    font-size: 0.64rem;
    color: $ink-500;
  }

  b {
    flex: 1;
    min-width: 0;
    text-align: right;
    font-size: 0.68rem;
    font-weight: 500;
    color: $ink-800;
    word-break: break-all;

    &.is-strong {
      color: $brand-600;
      font-weight: 600;
    }
  }
}

.signed {
  position: relative;
  margin-bottom: 0.15rem;
  padding: 0.85rem 0.8rem;
  border-radius: 0.7rem;
  overflow: hidden;
  color: #fff;
  background: linear-gradient(135deg, #2b3040 0%, #3d465c 100%);

  &__glow {
    position: absolute;
    top: -2rem;
    right: -1.6rem;
    width: 5rem;
    height: 5rem;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(255, 255, 255, 0.18) 0%, transparent 70%);
  }

  &__badge {
    position: relative;
    display: inline-block;
    padding: 0.06rem 0.36rem;
    font-size: 0.52rem;
    font-weight: 600;
    color: $gold-600;
    background: $gold-100;
    border-radius: 0.24rem;
  }

  h3 {
    position: relative;
    margin: 0.35rem 0 0.22rem;
    font-size: 0.95rem;
    font-weight: 700;
  }

  p {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.35rem;
    margin: 0;
    font-size: 0.6rem;
    opacity: 0.88;
  }

  &__level {
    padding: 0.05rem 0.3rem;
    font-size: 0.54rem;
    border-radius: 0.24rem;
    background: rgba(255, 255, 255, 0.16);
  }
}

.tip {
  margin: 0.6rem 0.1rem 0;
  font-size: 0.6rem;
  line-height: 1.6;
  color: $ink-400;
}

.log-list {
  margin-top: 0.5rem;
}

.log-item {
  position: relative;
  display: flex;
  gap: 0.5rem;
  padding-bottom: 0.6rem;

  &::before {
    content: '';
    position: absolute;
    left: 0.2rem;
    top: 0.62rem;
    bottom: 0;
    width: 1px;
    background: $line;
  }

  &:last-child {
    padding-bottom: 0;

    &::before {
      display: none;
    }
  }

  &__dot {
    flex-shrink: 0;
    width: 0.42rem;
    height: 0.42rem;
    margin-top: 0.3rem;
    border-radius: 50%;
    background: $brand-300;
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: 0.72rem;
    color: $ink-800;

    em {
      margin-left: 0.2rem;
      font-style: normal;
      color: $brand-600;
    }
  }

  &__remark {
    margin: 0.1rem 0 0;
    font-size: 0.62rem;
    line-height: 1.5;
    color: $ink-500;
  }

  &__time {
    margin: 0.12rem 0 0;
    font-size: 0.56rem;
    color: $ink-300;
  }
}

.btn-primary {
  width: 100%;
  height: 2rem;
  border: 0;
  border-radius: 999px;
  font-size: 0.76rem;
  font-weight: 600;
  color: #fff;
  background: $brand-gradient;
  box-shadow: 0 0.14rem 0.36rem rgba(238, 91, 63, 0.26);
}

.btn-ghost {
  width: 100%;
  height: 1.9rem;
  border-radius: 999px;
  border: 1px solid $brand-200;
  background: $brand-50;
  color: $brand-600;
  font-size: 0.72rem;
  font-weight: 600;

  &--weak {
    border-color: $line-strong;
    background: #fff;
    color: $ink-500;
    font-weight: 400;
  }

  &:active {
    opacity: 0.85;
  }
}
</style>
