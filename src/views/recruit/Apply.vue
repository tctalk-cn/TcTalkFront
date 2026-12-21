<template>
  <div class="recruit-apply">
    <HeaderTop go-back="true" head-title="招商入驻" go-back-url="/discover" variant="light"/>

    <!-- 顶部说明：把"入驻能拿到什么"讲清楚，否则作者不知道为什么要点进来 -->
    <div class="recruit-apply__hero">
      <h2>成为入驻创作者</h2>
      <p>入驻后可获得平台流量扶持、专属分成方案与达人标识，作品更容易被搜到和推荐。</p>
      <ul class="recruit-apply__benefits">
        <li><van-icon name="fire-o"/>搜推加权</li>
        <li><van-icon name="gold-coin-o"/>专属分成</li>
        <li><van-icon name="medal-o"/>达人标识</li>
      </ul>
    </div>

    <van-loading v-if="loading" class="recruit-apply__loading" size="22px">加载中</van-loading>

    <template v-else>
      <!-- ① 未申请 / 已撤回 / 被拒：展示表单（被拒时顶部给出原因） -->
      <div v-if="phase === 'form'" class="recruit-apply__card">
        <div v-if="app && app.status === RECRUIT_STATUS.rejected" class="recruit-apply__reject">
          <van-icon name="warning-o"/>
          <div>
            <strong>上次申请未通过</strong>
            <p>{{ app.rejectReason || '暂未填写原因，可修改资料后重新提交' }}</p>
          </div>
        </div>

        <h3 class="recruit-apply__card-title">{{ editMode ? '修改入驻资料' : '填写入驻资料' }}</h3>

        <van-field v-model="form.applicantName" label="名称" placeholder="填写主播/团队/机构名称" maxlength="100" required/>
        <van-field label="类型" required>
          <template #input>
            <van-radio-group v-model="form.applicantType" direction="horizontal">
              <van-radio v-for="t in applicantTypes" :key="t.value" :name="t.value">{{ t.label }}</van-radio>
            </van-radio-group>
          </template>
        </van-field>
        <van-field v-model="form.contactName" label="联系人" placeholder="真实姓名" maxlength="50"/>
        <van-field v-model="form.phone" label="手机号" type="tel" placeholder="便于运营联系你" maxlength="20" required/>
        <van-field v-model="form.wechat" label="微信" placeholder="选填" maxlength="50"/>
        <van-field v-model="fansCountText" label="粉丝量" type="digit" placeholder="全平台粉丝量合计"/>

        <div class="recruit-apply__block">
          <span class="recruit-apply__block-label">主营平台</span>
          <div class="recruit-apply__chips">
            <button v-for="p in platforms" :key="p.value" type="button"
                    class="recruit-apply__chip" :class="{'is-active': selectedPlatforms.includes(p.value)}"
                    @click="togglePlatform(p.value)">
              {{ p.label }}
            </button>
          </div>
        </div>

        <div class="recruit-apply__block">
          <span class="recruit-apply__block-label">擅长的讲解类型</span>
          <div class="recruit-apply__chips">
            <button v-for="c in contentTypeNames" :key="c" type="button"
                    class="recruit-apply__chip" :class="{'is-active': selectedContentTypes.includes(c)}"
                    @click="toggleContentType(c)">
              {{ c }}
            </button>
          </div>
        </div>

        <van-field v-model="form.intro" label="简介" type="textarea" rows="3" maxlength="500"
                   show-word-limit placeholder="代表作、内容方向、更新频率等"/>

        <div class="recruit-apply__actions">
          <van-button type="primary" block round :loading="submitting" @click="onSubmit">
            {{ editMode ? '保存修改' : '提交入驻申请' }}
          </van-button>
          <van-button v-if="editMode" block round plain class="recruit-apply__cancel" @click="cancelEdit">
            取消修改
          </van-button>
        </div>
      </div>

      <!-- ② 审核中（待审 / 初审通过 / 面谈试播）：时间轴 + 撤回 -->
      <div v-else-if="phase === 'auditing'" class="recruit-apply__card">
        <div class="recruit-apply__status">
          <van-icon name="underway-o"/>
          <div>
            <strong>{{ statusText(app.status) }}</strong>
            <p>{{ statusHint(app.status) }}</p>
          </div>
        </div>

        <van-steps direction="vertical" :active="stepActive" active-color="#ee5b3f">
          <van-step v-for="s in steps" :key="s.key">
            <div class="recruit-apply__step-title">{{ s.title }}</div>
            <div class="recruit-apply__step-desc">{{ s.desc }}</div>
          </van-step>
        </van-steps>

        <van-cell-group inset class="recruit-apply__info">
          <van-cell title="申请名称" :value="app.applicantName || '-'"/>
          <van-cell title="联系手机" :value="app.phone || '-'"/>
          <van-cell title="主营平台" :value="platformText"/>
          <van-cell title="讲解类型" :value="app.contentTypeNames || '-'"/>
          <van-cell title="提交时间" :value="formatTime(app.createTime)"/>
        </van-cell-group>

        <div class="recruit-apply__actions">
          <van-button v-if="app.status <= RECRUIT_STATUS.firstPass" block round plain @click="startEdit">
            修改资料
          </van-button>
          <van-button block round plain class="recruit-apply__cancel" @click="onWithdraw">撤回申请</van-button>
        </div>
      </div>

      <!-- ③ 已入驻：权益卡 -->
      <div v-else class="recruit-apply__card">
        <div class="recruit-apply__signed">
          <div class="recruit-apply__signed-badge">已入驻</div>
          <h3>{{ privilege?.partnerName || app.applicantName }}</h3>
          <p>
            <span v-if="privilege?.partnerLevel" class="recruit-apply__level">{{ privilege.partnerLevel }} 级达人</span>
            <span>{{ privilege?.contentTypeNames || app.contentTypeNames || '' }}</span>
          </p>
        </div>

        <van-cell-group inset class="recruit-apply__info">
          <van-cell title="分成方案" :value="privilege?.commissionRuleName || '待分配'"/>
          <van-cell title="我的分成比例" :value="privilege?.authorRate != null ? privilege.authorRate + '%' : '待分配'"/>
          <van-cell title="平台抽成" :value="privilege?.platformRate != null ? privilege.platformRate + '%' : '待分配'"/>
          <van-cell title="签约状态" :value="signText(privilege?.signStatus)"/>
          <van-cell title="粉丝量" :value="privilege?.fansCount != null ? String(privilege.fansCount) : '-'"/>
          <van-cell title="入驻时间" :value="formatTime(app.createTime)"/>
        </van-cell-group>

        <p class="recruit-apply__note">
          入驻后你的作品会在搜索与推荐中享受达人加权，分成按方案在每月结算后进入创作收益。
        </p>

        <div class="recruit-apply__actions">
          <van-button type="primary" block round @click="goCreators">看看达人专区</van-button>
        </div>
      </div>

      <!-- 审核轨迹：有记录就展示，四态通用 -->
      <div v-if="logs.length" class="recruit-apply__card recruit-apply__card--plain">
        <h3 class="recruit-apply__card-title">申请进度</h3>
        <div v-for="log in logs" :key="log.id" class="recruit-apply__log">
          <span class="recruit-apply__log-dot"/>
          <div class="recruit-apply__log-main">
            <div class="recruit-apply__log-title">{{ actionText(log.action) }}
              <em v-if="log.toStatus != null">→ {{ statusText(log.toStatus) }}</em>
            </div>
            <div v-if="log.remark" class="recruit-apply__log-remark">{{ log.remark }}</div>
            <div class="recruit-apply__log-time">{{ formatTime(log.createTime) }}</div>
          </div>
        </div>
      </div>
    </template>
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

/** 讲解类型：优先用招商库配置，接口没数据时用兜底清单，避免页面空白无法选 */
const contentTypeNames = ref<string[]>(['历史', '财经', '数码', '美妆', '游戏', '生活'])

/** 粉丝量用字符串承接输入，提交时转数字（digit 键盘输入空串会变 NaN） */
const fansCountText = computed({
  get: () => (form.fansCount == null ? '' : String(form.fansCount)),
  set: (v: string) => {
    form.fansCount = v === '' ? undefined : Number(v)
  },
})

/** 页面四态：表单 / 审核中 / 已入驻 / （被拒也归表单，带原因提示） */
const phase = computed<'form' | 'auditing' | 'signed'>(() => {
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
  {key: 20, title: '面谈 / 试播', desc: '运营会联系你确认合作方式'},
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

const platformText = computed(() => {
  const raw = app.value?.platforms || ''
  if (!raw) return '-'
  return raw.split(',').filter(Boolean)
      .map((v) => platforms.find((p) => p.value === v)?.label || v)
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
    case RECRUIT_STATUS.firstPass: return '初审已通过，运营即将联系你沟通合作细节'
    case RECRUIT_STATUS.interview: return '正在安排面谈或试播，期间资料由运营跟进'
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
    const names = (res?.data || []).map((item) => item.name).filter(Boolean) as string[]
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
.recruit-apply {
  min-height: 100vh;
  padding-bottom: 1.4rem;
  box-sizing: border-box;
  background: #f6f7f9;

  &__hero {
    margin: 0.6rem;
    padding: 1rem 1rem 0.9rem;
    border-radius: 0.9rem;
    color: #fff;
    background: linear-gradient(135deg, #ff8a4c 0%, #ef4f36 100%);
    box-shadow: 0 0.2rem 0.6rem rgba(239, 79, 54, 0.25);

    h2 {
      margin: 0 0 0.35rem;
      font-size: 1.1rem;
      font-weight: 700;
    }

    p {
      margin: 0 0 0.6rem;
      font-size: 0.72rem;
      line-height: 1.5;
      opacity: 0.92;
    }
  }

  &__benefits {
    display: flex;
    gap: 0.5rem;
    margin: 0;
    padding: 0;
    list-style: none;

    li {
      display: flex;
      align-items: center;
      gap: 0.2rem;
      padding: 0.2rem 0.5rem;
      font-size: 0.66rem;
      border-radius: 1rem;
      background: rgba(255, 255, 255, 0.2);
    }
  }

  &__loading {
    display: flex;
    justify-content: center;
    padding: 2rem 0;
  }

  &__card {
    margin: 0 0.6rem 0.6rem;
    padding: 0.4rem 0 0.8rem;
    background: #fff;
    border-radius: 0.8rem;
    box-shadow: 0 0.08rem 0.28rem rgba(0, 0, 0, 0.04);
    overflow: hidden;

    &--plain {
      padding: 0.7rem 0.8rem 0.2rem;
    }
  }

  &__card-title {
    margin: 0.4rem 0.8rem 0.4rem;
    font-size: 0.9rem;
    font-weight: 600;
    color: #23262e;
  }

  &__reject {
    display: flex;
    gap: 0.45rem;
    margin: 0.6rem 0.6rem 0;
    padding: 0.55rem 0.6rem;
    border-radius: 0.5rem;
    background: #fff4f0;
    color: #d9432c;

    strong {
      font-size: 0.78rem;
    }

    p {
      margin: 0.15rem 0 0;
      font-size: 0.7rem;
      line-height: 1.45;
      color: #b8462f;
    }
  }

  &__block {
    padding: 0.5rem 0.9rem 0.2rem;
  }

  &__block-label {
    display: block;
    margin-bottom: 0.35rem;
    font-size: 0.74rem;
    color: #646566;
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }

  &__chip {
    padding: 0.25rem 0.6rem;
    font-size: 0.7rem;
    color: #4b5059;
    background: #f2f3f5;
    border: 1px solid transparent;
    border-radius: 1rem;
    cursor: pointer;

    &.is-active {
      color: #ee5b3f;
      border-color: #ee5b3f;
      background: #fff3ef;
    }
  }

  &__actions {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0.9rem 0.9rem 0;
  }

  &__cancel {
    color: #646566;
  }

  &__status {
    display: flex;
    gap: 0.5rem;
    margin: 0.7rem 0.8rem 0.4rem;
    padding: 0.6rem 0.7rem;
    border-radius: 0.6rem;
    background: #fff7f3;
    color: #d9432c;

    strong {
      font-size: 0.85rem;
    }

    p {
      margin: 0.15rem 0 0;
      font-size: 0.7rem;
      color: #a15a45;
      line-height: 1.45;
    }
  }

  &__step-title {
    font-size: 0.78rem;
    color: #23262e;
  }

  &__step-desc {
    margin-top: 0.1rem;
    font-size: 0.68rem;
    color: #969799;
  }

  &__info {
    margin: 0.4rem 0.6rem 0;

    :deep(.van-cell) {
      padding: 0.5rem 0.4rem;
      font-size: 0.76rem;
    }

    :deep(.van-cell__value) {
      color: #323233;
      font-size: 0.74rem;
    }
  }

  &__signed {
    position: relative;
    margin: 0.7rem 0.6rem 0.2rem;
    padding: 0.9rem 0.8rem;
    border-radius: 0.7rem;
    color: #fff;
    background: linear-gradient(135deg, #2f3542 0%, #4b5468 100%);

    h3 {
      margin: 0.2rem 0 0.25rem;
      font-size: 1rem;
    }

    p {
      margin: 0;
      font-size: 0.7rem;
      opacity: 0.85;
      display: flex;
      gap: 0.4rem;
      align-items: center;
    }
  }

  &__signed-badge {
    display: inline-block;
    padding: 0.1rem 0.4rem;
    font-size: 0.62rem;
    border-radius: 0.3rem;
    background: #ffb020;
    color: #4a2d00;
  }

  &__level {
    padding: 0.05rem 0.35rem;
    font-size: 0.64rem;
    border-radius: 0.25rem;
    background: rgba(255, 255, 255, 0.18);
  }

  &__note {
    margin: 0.6rem 0.9rem 0;
    font-size: 0.68rem;
    line-height: 1.5;
    color: #969799;
  }

  &__log {
    display: flex;
    gap: 0.5rem;
    padding: 0.35rem 0 0.5rem;
    border-bottom: 1px dashed #f0f1f3;

    &:last-child {
      border-bottom: 0;
    }
  }

  &__log-dot {
    flex-shrink: 0;
    width: 0.4rem;
    height: 0.4rem;
    margin-top: 0.32rem;
    border-radius: 50%;
    background: #ee5b3f;
  }

  &__log-main {
    flex: 1;
    min-width: 0;
  }

  &__log-title {
    font-size: 0.76rem;
    color: #23262e;

    em {
      margin-left: 0.25rem;
      font-style: normal;
      color: #ee5b3f;
    }
  }

  &__log-remark {
    margin-top: 0.1rem;
    font-size: 0.68rem;
    color: #646566;
  }

  &__log-time {
    margin-top: 0.1rem;
    font-size: 0.64rem;
    color: #c8c9cc;
  }
}
</style>
