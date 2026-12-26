<template>
  <div class="agreement-page">
    <HeaderTop :head-title="doc.title" go-back="true" :go-back-fallback="backUrl"/>

    <article class="doc">
      <p class="doc__meta">生效日期：{{ doc.effectiveDate }}　|　更新日期：{{ doc.updatedDate }}</p>
      <p v-if="doc.preface" class="doc__preface">{{ doc.preface }}</p>

      <section v-for="(section, index) in doc.sections" :key="index" class="doc__section">
        <h2 class="doc__h2">{{ section.title }}</h2>
        <p v-for="(paragraph, pIndex) in section.paragraphs" :key="pIndex" class="doc__p">{{ paragraph }}</p>
        <ul v-if="section.items && section.items.length" class="doc__list">
          <li v-for="(item, iIndex) in section.items" :key="iIndex">{{ item }}</li>
        </ul>
      </section>

      <p class="doc__footer">
        如对本协议或隐私政策有任何疑问，可通过「我的-服务中心-在线客服」与我们联系，我们会在 15 个工作日内答复。
      </p>
    </article>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {useRoute} from 'vue-router'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'

/**
 * 协议类静态页（用户协议 / 隐私政策）。
 *
 * <p>为什么做成同一组件 + docType 参数：这两份文档结构完全一致（章节 + 段落 + 条目），
 * 分成两个文件会让"改一条生效日期"要在两处同步；统一成数据后，新增《社区公约》这类文档
 * 只需要再加一份 DOCS 数据，路由不用动。</p>
 *
 * <p>合规要点（内容必须真的写进去，不能只是个空壳页）：自动续费规则与关闭路径、个人信息收集清单、
 * 第三方共享清单、注销与删除渠道、未成年人保护、投诉渠道 —— 这六项是应用商店与监管检查的必查项。</p>
 */

interface DocSection {
  title: string
  paragraphs?: string[]
  items?: string[]
}

interface Doc {
  title: string
  effectiveDate: string
  updatedDate: string
  preface?: string
  sections: DocSection[]
}

const EFFECTIVE_DATE = '2026年12月25日'
const UPDATED_DATE = '2026年12月25日'

const USER_DOC: Doc = {
  title: '用户协议',
  effectiveDate: EFFECTIVE_DATE,
  updatedDate: UPDATED_DATE,
  preface: '欢迎使用同辰。本协议是你与同辰运营方之间就注册、登录及使用同辰各项服务达成的约定。请你在注册前完整阅读，特别是以加粗以外的醒目方式提示的免责、限制责任、争议解决条款。你完成注册或使用服务，即表示你已阅读并同意本协议。',
  sections: [
    {
      title: '一、账号注册与使用',
      items: [
        '你需要通过手机号或第三方账号（微信/支付宝）注册，并按页面要求完成邮箱验证；邮箱仅用于身份验证与重要通知，不作为登录名。',
        '登录名由你自行设置，不得冒用他人身份、不得使用违反法律法规或公序良俗的名称。',
        '账号仅限你本人使用。你应妥善保管账号与密码，因你保管不善造成的损失由你自行承担；发现账号异常应立即联系客服。',
        '同一用户不得通过批量注册、机器注册等方式恶意获取新人权益，一经发现我们有权取消相关权益并限制账号功能。',
      ],
    },
    {
      title: '二、会员服务与自动续费',
      paragraphs: [
        '会员为虚拟服务，开通后即时生效。会员权益的具体内容以购买页与「我的-会员中心」展示为准。',
        '同一类型的会员方案不可重复购买；不同类型的会员权益可以叠加，到期时间分别计算。',
      ],
      items: [
        '自动续费：你在购买页勾选并确认后，我们会在会员到期前 24 小时内发起扣费，扣费金额为该套餐的续费价。',
        '扣费顺序：优先使用账户余额；余额不足时不会产生欠费，也不会通过其他渠道强制扣款。',
        '扣费提醒：扣费前至少 3 天，我们会通过站内信告知扣费金额、扣费时间与关闭方式。',
        '关闭方式：「我的-我的订阅」中关闭对应订阅的自动续费开关，或通过「我的-服务中心」联系客服关闭。关闭后仅影响下一周期扣费，当前已付周期权益不受影响。',
        '退款规则：会员属于虚拟权益，已开始的周期原则上不支持退款；若因我们原因导致服务无法提供，或符合法定无理由退款情形，我们将按未使用天数比例退款，退款成功后对应权益同步回收。',
      ],
    },
    {
      title: '三、内容与行为规范',
      items: [
        '你发布的内容须为原创或已获得合法授权，不得侵犯他人著作权、肖像权、名誉权等合法权益。',
        '禁止发布违反法律法规、危害国家安全、暴力色情、侮辱诽谤、侵犯隐私、诱导欺诈等内容。',
        '你上传的内容将经过机器审核与人工复核；审核通过后对外可见，未通过会告知原因，你可修改后重新提交。',
        '我们有权对违规内容采取下架、限制发布、封禁账号等措施，并保留追究法律责任的权利。',
      ],
    },
    {
      title: '四、付费内容与虚拟财产',
      items: [
        '你购买的专辑、课程、漫画等付费内容仅授予你个人非独占、不可转售的使用权。',
        '积分、优惠券等虚拟权益不可兑换现金、不可转让，具体有效期以页面展示为准。',
        '如遇内容下架导致你无法继续使用，我们将按未使用部分提供等值补偿或退款。',
      ],
    },
    {
      title: '五、服务变更、中断与终止',
      items: [
        '我们可能因系统维护、升级或不可抗力暂停服务，将尽可能提前公告。',
        '你可随时通过「设置-账号与安全-注销账号」申请注销；注销后账号不可恢复，个人信息将按《隐私政策》处理，交易记录依法保留。',
        '你严重违反本协议的，我们有权终止提供服务。',
      ],
    },
    {
      title: '六、免责与责任限制',
      paragraphs: [
        '因不可抗力、网络故障、第三方服务（如支付渠道、云服务）异常导致的服务中断或数据延迟，我们在法律允许范围内不承担责任，但会积极协助处理。',
        '我们对用户在平台发布的内容不承担事先审查义务，但接到权利人有效通知后将依法处理。',
      ],
    },
    {
      title: '七、协议更新与争议解决',
      paragraphs: [
        '本协议更新时，我们会在 App 内显著位置公告；重大变更（如收费规则、责任条款）会再次征得你的同意。',
        '因本协议产生的争议，双方应先友好协商；协商不成的，任一方可向我们所在地有管辖权的人民法院提起诉讼。',
      ],
    },
  ],
}

const PRIVACY_DOC: Doc = {
  title: '隐私政策',
  effectiveDate: EFFECTIVE_DATE,
  updatedDate: UPDATED_DATE,
  preface: '同辰深知个人信息对你的重要性。本政策说明我们收集哪些信息、为什么收集、如何使用与共享、你享有哪些权利，以及如何联系我们。我们遵循最小必要原则，只收集实现具体功能所必需的信息。',
  sections: [
    {
      title: '一、我们收集的信息',
      items: [
        '账号信息：手机号（注册与登录）、邮箱（身份验证与重要通知）、你自行设置的登录名、昵称、头像。',
        '实名信息：在你使用提现、开票或依法需要实名的功能时，收集姓名、身份证号（仅在完成实名认证所必需时收集，展示时脱敏）。',
        '内容信息：你上传的音频、视频、图文、评论，以及你在创作过程中填写的简介、标签。',
        '交易信息：订单号、商品、金额、支付渠道、支付状态。我们不收集也不存储你的银行卡号、支付密码，支付由微信/支付宝完成。',
        '设备与日志：设备型号、操作系统、浏览器类型、IP 地址、访问时间与页面，用于安全风控与故障排查。',
        '位置信息：仅在你明确同意后获取，用于同城内容推荐；你可随时在「设置-定位服务」关闭，关闭后不再获取。',
      ],
    },
    {
      title: '二、我们如何使用信息',
      items: [
        '提供核心服务：账号登录、内容发布与播放、会员权益核验、订单与支付、售后与客服。',
        '保障安全：识别异常登录、防刷单与欺诈、风控与合规审计。',
        '改进产品：以去标识化、聚合统计的方式分析功能使用情况（如付费漏斗转化率），不针对个人做画像推送。',
        '依法履行义务：按法律法规或监管要求保存交易记录、配合调查。',
      ],
    },
    {
      title: '三、信息的共享、转让与公开',
      paragraphs: ['我们不会出售你的个人信息。仅在以下情形共享必要信息，并要求接收方承担同等保护义务：'],
      items: [
        '支付服务：向微信支付、支付宝提供订单号与金额，用于完成收款与退款。',
        '短信与邮件服务：向通信服务商提供手机号或邮箱，用于发送验证码与通知。',
        '云存储与内容分发：向云服务商提供你上传的内容，用于存储与加速播放。',
        '法律要求：依据法律法规、司法或行政机关的强制性要求提供。',
      ],
    },
    {
      title: '四、信息的存储与保护',
      items: [
        '存储地点：你的个人信息存储于中华人民共和国境内。',
        '保存期限：账号信息保存至你注销账号；交易与发票记录按法律法规要求保存不少于 3 年。',
        '安全措施：传输使用 HTTPS 加密，密码以不可逆方式存储，敏感字段展示时脱敏，内部按最小权限授权访问并留存操作日志。',
      ],
    },
    {
      title: '五、你的权利',
      items: [
        '查阅与更正：在「我的-个人信息」中查看并修改昵称、头像、性别、城市等资料。',
        '撤回同意：在「设置-定位服务」关闭位置权限；在「我的-我的订阅」关闭自动续费。撤回不影响此前基于同意已进行的处理。',
        '删除与注销：在「设置-账号与安全-注销账号」提交注销。注销后我们将删除或匿名化你的个人信息，法律法规要求保留的交易记录除外。',
        '获取副本与投诉：可通过在线客服申请个人信息副本或提出投诉，我们将在 15 个工作日内答复。',
      ],
    },
    {
      title: '六、未成年人保护',
      paragraphs: [
        '我们不面向 14 周岁以下儿童提供独立服务。若你是未成年人，应在监护人陪同下阅读本政策并使用服务；涉及付费的功能需经监护人同意。',
        '监护人如发现未成年人未经同意注册或付费，可联系我们处理退款与账号事宜。',
      ],
    },
    {
      title: '七、政策更新与联系我们',
      paragraphs: [
        '本政策更新时将在 App 内公告；涉及收集范围、共享对象等重大变化时，会再次征求你的同意。',
        '联系方式：「我的-服务中心-在线客服」，或发送邮件至 privacy@tongchen.example（示例地址，以实际运营主体公布为准）。',
      ],
    },
  ],
}

const DOCS: Record<string, Doc> = {
  user: USER_DOC,
  privacy: PRIVACY_DOC,
}

const route = useRoute()
const docType = computed(() => String(route.params.docType || 'user'))
const doc = computed<Doc>(() => DOCS[docType.value] || USER_DOC)

/**
 * 返回来源页：协议页可能从设置页、注册页、收银台勾选处进入，
 * 写死某一页会让用户点返回后被甩到不相干的地方，因此优先用 query.from，其次浏览器后退。
 */
const backUrl = computed(() => {
  const from = route.query.from
  return typeof from === 'string' && from ? from : ''
})
</script>

<style lang="scss" scoped>
.agreement-page {
  min-height: 100vh;
  background: #fff;
}

.doc {
  padding: 0.4rem 0.44rem 1.6rem;

  &__meta {
    font-size: 11.5px;
    color: #a3aab6;
    margin: 0 0 0.32rem;
  }

  &__preface {
    margin: 0 0 0.4rem;
    padding: 0.28rem 0.3rem;
    background: #f7f8fa;
    border-radius: 0.16rem;
    font-size: 13px;
    line-height: 1.8;
    color: #4a4f57;
  }

  &__section {
    margin-bottom: 0.44rem;
  }

  &__h2 {
    margin: 0 0 0.2rem;
    font-size: 14.5px;
    font-weight: 600;
    color: #1a1a1a;
  }

  &__p {
    margin: 0 0 0.2rem;
    font-size: 13px;
    line-height: 1.85;
    color: #4a4f57;
  }

  &__list {
    margin: 0;
    padding-left: 0.42rem;

    li {
      font-size: 13px;
      line-height: 1.85;
      color: #4a4f57;
      margin-bottom: 0.14rem;
    }
  }

  &__footer {
    margin-top: 0.6rem;
    padding-top: 0.36rem;
    border-top: 1px solid #f0f1f3;
    font-size: 12px;
    line-height: 1.8;
    color: #8b929e;
  }
}
</style>
