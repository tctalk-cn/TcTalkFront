<template>
  <div class="member-info">
    <!-- 顶部标题 -->
    <!-- 返回：有站内来源回来源，深链直开才兜底回「我的」。
         不用固定落地页，否则从「我的」以外的入口（消息、设置、创作中心）进来会被甩到 /member -->
    <HeaderTop head-title="会员信息" go-back="true" go-back-fallback="/member"></HeaderTop>

    <!-- 资料卡：头像 / 昵称 / VIP / 签名 + 统计 -->
    <section class="hero">
      <div class="hero__top">
        <div class="hero__avatar" @click="triggerAvatarUpload">
          <van-image :src="getAvatarUrl" round width="60" height="60"/>
          <span class="hero__avatar-cam"><van-icon name="photograph"/></span>
        </div>
        <div class="hero__meta">
          <div class="hero__name-row">
            <span class="hero__nick">{{ getNickname }}</span>
            <span v-if="vip.vip" class="hero__vip-badge">{{ tierName }}</span>
          </div>
          <p class="hero__sig" @click="openEdit('signature')">
            {{ getPersonalizedSignature }}
            <van-icon name="edit" class="hero__sig-edit"/>
          </p>
        </div>
      </div>
      <ul class="hero__stats">
        <li @click="goAccount('following')">
          <b>{{ stats?.attendCount || 0 }}</b><span>关注</span>
        </li>
        <li @click="goAccount('fans')">
          <b>{{ stats?.fansCount || 0 }}</b><span>粉丝</span>
        </li>
        <li @click="goAccount('likes')">
          <b>{{ stats?.praisedCount || 0 }}</b><span>获赞</span>
        </li>
        <li @click="goAccount('works')">
          <b>{{ stats?.worksCount || 0 }}</b><span>作品</span>
        </li>
      </ul>
    </section>

    <!-- 个人资料 -->
    <section class="group-title">个人资料</section>
    <section class="group">
      <div class="row" @click="triggerAvatarUpload">
        <span class="row__label"><van-icon name="contact" class="row__icon"/>头像</span>
        <div class="row__value">
          <van-image :src="getAvatarUrl" round width="40" height="40"/>
          <van-icon name="arrow" class="row__arrow"/>
        </div>
      </div>
      <router-link to="/member/setNickname" class="row">
        <span class="row__label"><van-icon name="manager-o" class="row__icon"/>昵称</span>
        <div class="row__value">{{ getNickname }}<van-icon name="arrow" class="row__arrow"/></div>
      </router-link>
      <div class="row" @click="showGenderPopup = true">
        <span class="row__label"><van-icon name="like-o" class="row__icon"/>性别</span>
        <div class="row__value">{{ getGender }}<van-icon name="arrow" class="row__arrow"/></div>
      </div>
      <div class="row" @click="showBirthdayPopup = true">
        <span class="row__label"><van-icon name="birthday-cake-o" class="row__icon"/>出生日期</span>
        <div class="row__value">{{ getBirthday }}<van-icon name="arrow" class="row__arrow"/></div>
      </div>
      <div class="row" @click="openEdit('signature')">
        <span class="row__label"><van-icon name="notes-o" class="row__icon"/>个性签名</span>
        <div class="row__value">
          <span class="row__ellipsis">{{ getPersonalizedSignature }}</span>
          <van-icon name="arrow" class="row__arrow"/>
        </div>
      </div>
      <div class="row" @click="openEdit('city')">
        <span class="row__label"><van-icon name="location-o" class="row__icon"/>所在地</span>
        <div class="row__value">{{ getCity }}<van-icon name="arrow" class="row__arrow"/></div>
      </div>
      <div class="row" @click="showSchoolPopup = true">
        <span class="row__label"><van-icon name="bookmark-o" class="row__icon"/>学校</span>
        <div class="row__value">
          <span class="row__ellipsis">{{ getSchool }}</span>
          <van-icon name="arrow" class="row__arrow"/>
        </div>
      </div>
      <div class="row" @click="showJobPopup = true">
        <span class="row__label"><van-icon name="briefcase-o" class="row__icon"/>职业</span>
        <div class="row__value">{{ getJob }}<van-icon name="arrow" class="row__arrow"/></div>
      </div>
    </section>

    <!-- 收款与提现：提现打款必须落到实名一致的收款账户，入口放在账号与安全下面更好找 -->
    <section class="group-title">收款与提现</section>
    <section class="group">
      <router-link to="/member/payoutAccount" class="row">
        <span class="row__label"><van-icon name="gold-coin-o" class="row__icon"/>收款账户</span>
        <div class="row__value">
          <span class="row__ellipsis">银行卡 / 微信 / 支付宝</span>
          <van-icon name="arrow" class="row__arrow"/>
        </div>
      </router-link>
    </section>

    <!-- 账号与安全 -->
    <section class="group-title">账号与安全</section>
    <section class="group">
      <router-link v-if="hasResetUsername <= 0" to="/member/setUsername" class="row">
        <span class="row__label"><van-icon name="user-o" class="row__icon"/>用户名</span>
        <div class="row__value">{{ getUsername }}<van-icon name="arrow" class="row__arrow"/></div>
      </router-link>
      <div v-else class="row row--static">
        <span class="row__label"><van-icon name="user-o" class="row__icon"/>用户名</span>
        <div class="row__value">{{ getUsername }}</div>
      </div>
      <router-link to="/member/setPhone" class="row">
        <span class="row__label"><van-icon name="phone-o" class="row__icon"/>手机号</span>
        <div class="row__value">{{ phoneText }}<van-icon name="arrow" class="row__arrow"/></div>
      </router-link>
      <router-link to="/member/setPassword" class="row">
        <span class="row__label"><van-icon name="lock" class="row__icon"/>登录密码</span>
        <div class="row__value"><span class="row__muted">修改</span><van-icon name="arrow" class="row__arrow"/></div>
      </router-link>
      <!-- 实名认证：未认证进认证页；已认证进只读详情，不再重复提交 -->
      <router-link to="/member/realName" class="row">
        <span class="row__label"><van-icon name="shield-o" class="row__icon"/>实名认证</span>
        <div class="row__value">
          <span :class="authed ? 'row__ok' : 'row__muted'">{{ authText }}</span>
          <van-icon name="arrow" class="row__arrow"/>
        </div>
      </router-link>
      <div class="row row--static">
        <span class="row__label"><van-icon name="clock-o" class="row__icon"/>注册时间</span>
        <div class="row__value">{{ registerTimeText }}</div>
      </div>
      <div class="row row--static">
        <span class="row__label"><van-icon name="info-o" class="row__icon"/>UID</span>
        <div class="row__value row__uid">
          {{ getUid }}
          <span v-if="getUid" class="row__copy" @click="copyUid">复制</span>
        </div>
      </div>
      <div class="row" @click="viewQrCode">
        <span class="row__label"><van-icon name="qr" class="row__icon"/>二维码名片</span>
        <div class="row__value"><van-icon name="arrow" class="row__arrow"/></div>
      </div>
    </section>

    <button class="logout" @click="showExitDialog = true">退出登录</button>

    <!-- 隐藏头像上传控件（store.uploadAvatar 依赖 .profile__upload 选择器） -->
    <input ref="avatarInput" type="file" class="profile__upload" @change="uploadAvatar"/>

    <!-- 弹窗们 -->
    <SexPopup v-model:visible="showGenderPopup" @confirm="changeGender"/>
    <BirthdayPopup v-model:visible="showBirthdayPopup" :birthday="birthdayValue" @confirm="setBirthday"/>
    <TextEditPopup
        ref="textEditRef"
        v-model:visible="showEditPopup"
        :title="editConfig.title"
        :value="editConfig.value"
        :placeholder="editConfig.placeholder"
        :maxlength="editConfig.maxlength"
        @confirm="onEditConfirm"
        @change="editDraft = $event"
    >
      <!-- 所在地：先自动定位给一个城市底座，用户再往后补区/街道 -->
      <template v-if="editKey === 'city'" #footer>
        <div class="city-locate">
          <van-icon name="location" class="city-locate__icon"/>
          <div class="city-locate__text">
            <template v-if="cityLocating">正在获取定位…</template>
            <template v-else-if="locatedCity">
              定位到 <b>{{ locatedCity }}</b>
              <span class="city-locate__sub">· 可继续补充区/街道</span>
            </template>
            <template v-else>未获取到定位，可直接填写</template>
          </div>
          <button
              v-if="canFillLocated"
              type="button"
              class="city-locate__btn"
              @click="fillLocatedCity"
          >填入
          </button>
          <button
              type="button"
              class="city-locate__btn city-locate__btn--ghost"
              :disabled="cityLocating"
              @click="locateCityForEdit"
          >{{ cityLocating ? '定位中' : '重新定位' }}
          </button>
        </div>
      </template>
    </TextEditPopup>
    <ProfileDictPopup
        v-model:visible="showSchoolPopup"
        :value="memberInfo?.school || ''"
        dict-type="school"
        title="选择学校"
        placeholder="搜索或直接输入你的学校"
        @confirm="saveSchool"
    />
    <ProfileDictPopup
        v-model:visible="showJobPopup"
        :value="memberInfo?.job || ''"
        dict-type="job"
        title="选择职业"
        placeholder="搜索或直接输入你的职业"
        @confirm="saveJob"
    />
    <QrcodeDialog
        v-model:visible="showQrCode"
        :qr-code-url="getQrCodeUrl"
        :loading="qrLoading"
        :failed="qrFailed"
        @retry="fetchQrCode"
    />
    <ExitConfirmDialog v-model:visible="showExitDialog" @confirm="outLogin"/>
    <alert-tip v-if="showAlert" @closeTip="showAlert = false" :alertText="alertText"></alert-tip>
  </div>
</template>

<script setup lang="ts">
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {storeToRefs} from "pinia";
import {useProfileStore} from "@/stores/member_store.ts";
import {computed, onMounted, reactive, ref} from "vue";
import {useRouter} from "vue-router";
import {Pages} from "@/router/pages.ts";
import {format} from "date-fns";
import {showToast} from "vant";
import AlertTip from "@/components/common/AlertTip.vue";
import SexPopup from "@/views/member/children/components/SexPopup.vue";
import BirthdayPopup from "@/views/member/children/components/BirthdayPopup.vue";
import QrcodeDialog from "@/views/member/children/components/QrcodeDialog.vue";
import ExitConfirmDialog from "@/views/member/children/components/ExitConfirmDialog.vue";
import TextEditPopup from "@/views/member/children/components/TextEditPopup.vue";
import ProfileDictPopup from "@/views/member/children/components/ProfileDictPopup.vue";
import {useMemberVipCurrent} from "@/api/member/member_api.ts";
import {findNearestCity} from "@/constants/city_location.ts";
import type {MemberVipCurrent} from "@/models/member_vip.ts";

const router = useRouter();
const profileStore = useProfileStore();

const {
  showAlert,
  alertText,
  getGender,
  getAvatarUrl,
  getNickname,
  getUsername,
  getBirthday,
  getSchool,
  getCity,
  getJob,
  getUid,
  getQrCodeUrl,
  getPhone,
  getPersonalizedSignature,
  hasResetUsername,
  memberInfo,
  memberStatisticsInfo,
} = storeToRefs(profileStore);

const {
  signOut,
  uploadAvatar,
  resetGender,
  resetBirthday,
  generateQrCode,
  getMemberStatistics,
  resetSignature,
  resetSchool,
  resetCity,
  resetJob,
  loadMemberInfo,
} = profileStore;

const stats = memberStatisticsInfo;

// 手机号脱敏展示
const phoneText = computed(() => {
  const p = getPhone.value;
  if (!p || p.length < 7) return p || '未绑定';
  return p.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2');
});

// 传给生日选择器的规范值：YYYY-MM-DD，未设置时为空串（避免占位文案触发校验告警）
const birthdayValue = computed(() => {
  const b = memberInfo.value?.birthday;
  if (!b) return '';
  const d = new Date(b);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
});

// 账号信息（只读展示）
const authed = computed(() => !!memberInfo.value?.authenticated);
const authText = computed(() => (authed.value ? '已实名认证' : '去认证'));
const registerTimeText = computed(() => {
  const t = memberInfo.value?.createTime;
  if (!t) return '—';
  const d = new Date(t);
  return isNaN(d.getTime()) ? '—' : format(d, 'yyyy-MM-dd');
});

// 会员层级徽标（仅顶部展示，是否开通/续费在「我的」页处理）
const vip = reactive<MemberVipCurrent>({vip: false, remainDays: 0, autoRenew: false});
const tierName = computed(() => {
  if (vip.planName) return vip.planName;
  const code = (vip.categoryCode || '').toUpperCase();
  if (code === 'SVIP') return '超级会员';
  if (code === 'KIDS') return '儿童会员';
  if (code) return '会员';
  return '会员';
});
const fetchVip = async () => {
  try {
    const {data} = await useMemberVipCurrent();
    if (data) Object.assign(vip, data);
  } catch (e) {
    console.warn('获取会员状态失败', e);
  }
};

// 统计入口
const goAccount = (type: 'following' | 'fans' | 'likes' | 'works') => {
  const map = {
    following: Pages.myFollowingList,
    fans: Pages.myFansList,
    likes: Pages.myLikesDetail,
    works: Pages.myWorksList,
  };
  router.push({name: map[type]});
};

// 性别 / 生日
const showGenderPopup = ref(false);
const showBirthdayPopup = ref(false);
const changeGender = (gender: number) => {
  resetGender(gender);
  showGenderPopup.value = false;
};
// vant4 DatePicker confirm 回传 { selectedValues, selectedOptions }，取所选 [年, 月, 日] 拼接成后端可解析日期串
const setBirthday = ({selectedValues}: any) => {
  const parts = (selectedValues || []).map((v: any) => (typeof v === 'object' ? v?.text ?? v?.value : v));
  resetBirthday(parts.join('/'));
  showBirthdayPopup.value = false;
};

// 文本编辑弹窗（个性签名 / 所在地；学校、职业走字典选择弹层）
type EditKey = 'signature' | 'city';
const showEditPopup = ref(false);
const editKey = ref<EditKey>('signature');
const editConfigMap: Record<EditKey, { title: string; placeholder: string; maxlength: number; raw: () => string }> = {
  signature: {title: '个性签名', placeholder: '介绍一下自己吧', maxlength: 30, raw: () => memberInfo.value?.personalizedSignature || ''},
  city: {title: '所在地', placeholder: '如：北京', maxlength: 20, raw: () => memberInfo.value?.city || ''},
};
const editConfig = computed(() => {
  const cfg = editConfigMap[editKey.value];
  return {title: cfg.title, placeholder: cfg.placeholder, maxlength: cfg.maxlength, value: cfg.raw()};
});

// ---- 所在地：优先定位，允许继续补全 ----
// 浏览器定位只能到「城市」这一个粒度（反向地理编码要地图 key，成本不值），
// 所以定位只负责给一个准确的城市底座，区/街道交给用户自己往后补，例如「深圳市 南山区」。
const textEditRef = ref<InstanceType<typeof TextEditPopup> | null>(null);
const cityLocating = ref(false);
const locatedCity = ref('');
/** 弹层里当前的输入内容（由 TextEditPopup 回抛），用来判断定位结果是否已经填进去了 */
const editDraft = ref('');

/** 定位结果和输入框内容不同才需要「填入」，否则按钮点了没反应 */
const canFillLocated = computed(() => !!locatedCity.value && !cityLocating.value && editDraft.value.trim() !== locatedCity.value);

/** 取一次浏览器定位并就近匹配城市；失败/超时/拒绝都返回空串，由用户手填兜底 */
const resolveCityByGps = (timeout = 8000): Promise<string> => {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return Promise.resolve('');
  return new Promise((resolve) => {
    let settled = false;
    // 浏览器 geolocation 没有 Promise 版本，禁用/异常时回调可能永不触发，必须自带超时
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve('');
    }, timeout);
    const finish = (value: string) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(value);
    };
    navigator.geolocation.getCurrentPosition(
        (pos) => {
          const matched = findNearestCity(pos.coords.latitude, pos.coords.longitude);
          finish(matched?.city.name || '');
        },
        () => finish(''),
        {enableHighAccuracy: false, timeout, maximumAge: 5 * 60 * 1000},
    );
  });
};

/**
 * 打开「所在地」时自动定位。
 * 只在用户没填过所在地时把定位结果回填，避免覆盖用户已经补充好的详细地址；
 * 已填过的场景只展示「定位到 xx + 填入」按钮，由用户决定是否替换。
 */
const locateCityForEdit = async () => {
  if (cityLocating.value) return;
  cityLocating.value = true;
  try {
    const city = await resolveCityByGps();
    locatedCity.value = city;
    if (city && !editConfigMap.city.raw().trim()) {
      textEditRef.value?.setValue(city);
    }
  } finally {
    cityLocating.value = false;
  }
};

/** 用定位到的城市覆盖输入框（用户主动点，覆盖是预期行为） */
const fillLocatedCity = () => {
  if (!locatedCity.value) return;
  textEditRef.value?.setValue(locatedCity.value);
};

const openEdit = (key: EditKey) => {
  editKey.value = key;
  // 打开瞬间的输入内容：定位结果要跟它比，才知道「填入」是否有意义
  editDraft.value = editConfig.value;
  locatedCity.value = '';
  showEditPopup.value = true;
  if (key === 'city') locateCityForEdit();
};
const onEditConfirm = async (value: string) => {
  try {
    if (editKey.value === 'signature') await resetSignature(value);
    else if (editKey.value === 'city') await resetCity(value);
    showToast('已保存');
  } catch (e) {
    showToast('保存失败');
  }
};
// 学校 / 职业字典弹层确认：保存所选或手动录入的值
const showSchoolPopup = ref(false);
const showJobPopup = ref(false);
const saveSchool = async (school: string) => {
  try {
    await resetSchool(school);
    showToast('已保存');
  } catch (e) {
    showToast('保存失败');
  }
};
const saveJob = async (job: string) => {
  try {
    await resetJob(job);
    showToast('已保存');
  } catch (e) {
    showToast('保存失败');
  }
};

// 头像
const avatarInput = ref<HTMLInputElement | null>(null);
const triggerAvatarUpload = () => avatarInput.value?.click();

// 二维码
const showQrCode = ref(false);
const qrLoading = ref(false);
const qrFailed = ref(false);

/**
 * 拉取（或复用）二维码图片地址。
 *
 * 必须 await 并落到 loading/failed 两个状态上：旧写法"打开弹层 + 静默请求"，
 * 请求慢或失败时弹层里只有一张空图片，用户看到的就是"二维码没有生成"。
 */
const fetchQrCode = async () => {
  if (qrLoading.value) return;
  qrLoading.value = true;
  qrFailed.value = false;
  try {
    await generateQrCode();
    if (!getQrCodeUrl.value) {
      qrFailed.value = true;
      showToast('二维码生成失败，请稍后重试');
    }
  } catch (e) {
    qrFailed.value = true;
    showToast('二维码生成失败，请稍后重试');
  } finally {
    qrLoading.value = false;
  }
};

const viewQrCode = async () => {
  showQrCode.value = true;
  // 已有地址直接展示，避免每次点开都打一次接口
  if (getQrCodeUrl.value) return;
  await fetchQrCode();
};

// UID 复制
const copyUid = async () => {
  try {
    await navigator.clipboard.writeText(getUid.value);
    showToast('已复制');
  } catch (e) {
    showToast('复制失败');
  }
};

// 退出
const showExitDialog = ref(false);
const outLogin = () => {
  signOut();
  router.push({name: Pages.login});
};

onMounted(() => {
  // 进入页面按 token 重新拉取资料；失败只记录日志，页面保持空资料占位而不是旧账号的值
  void loadMemberInfo().catch((error) => console.warn("加载会员信息失败", error));
  void getMemberStatistics().catch(() => { /* 统计失败不影响资料展示 */ });
  fetchVip();
});
</script>

<style lang="scss" scoped>
.member-info {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 202;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding-bottom: 1.2rem;
  background-color: #f2f3f5;
}

/* 资料卡 */
.hero {
  padding: 0.5rem 0.5rem 0.1rem;
  background: linear-gradient(150deg, #ff8452 0%, #ee5b3f 48%, #d9432c 100%);
  color: $fc;

  &__top {
    display: flex;
    align-items: center;
  }

  &__avatar {
    position: relative;
    flex: none;

    :deep(.van-image) {
      border: 0.06rem solid rgba(255, 255, 255, 0.9);
      border-radius: 50%;
      box-shadow: 0 0.08rem 0.24rem rgba(0, 0, 0, 0.16);
    }
  }

  &__avatar-cam {
    position: absolute;
    right: -0.04rem;
    bottom: -0.04rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    @include wh(0.8rem, 0.8rem);
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.45);
    border: 0.04rem solid #fff;
    :deep(.van-icon) {
      color: #fff;
      font-size: 0.45rem;
    }
  }

  &__meta {
    flex: 1;
    min-width: 0;
    margin-left: 0.4rem;
  }

  &__name-row {
    display: flex;
    align-items: center;
    gap: 0.2rem;
  }

  &__nick {
    @include sc(0.85rem, #fff);
    font-weight: 700;
    max-width: 60%;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__vip-badge {
    flex: none;
    padding: 0.06rem 0.24rem;
    border-radius: 0.6rem;
    @include sc(0.45rem, #5a3d00);
    font-weight: 700;
    background: linear-gradient(135deg, #ffe08a 0%, #ffca4d 100%);
  }

  &__sig {
    margin-top: 0.2rem;
    @include sc(0.55rem, rgba(255, 255, 255, 0.9));
    display: flex;
    align-items: center;
    max-width: 100%;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__sig-edit {
    margin-left: 0.16rem;
    font-size: 0.5rem;
    opacity: 0.85;
  }

  &__stats {
    display: flex;
    margin-top: 0.5rem;
    padding: 0.4rem 0 0.5rem;

    li {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;

      b {
        @include sc(0.9rem, #fff);
        font-weight: 700;
        line-height: 1.1;
      }

      span {
        margin-top: 0.12rem;
        @include sc(0.52rem, rgba(255, 255, 255, 0.85));
      }

      &:active {
        opacity: 0.7;
      }
    }
  }
}

/* 分组 */
.group-title {
  padding: 0.4rem 0.5rem 0.2rem;
  @include sc(0.55rem, #999);
}

.group {
  margin: 0.3rem 0.3rem 0;
  background: #fff;
  border-radius: 0.3rem;
  overflow: hidden;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  // 加大上下内边距，抬高单行可点击区域，避免相邻项误触
  padding: 0.52rem 0.4rem;
  position: relative;

  &:not(:last-child)::after {
    content: "";
    position: absolute;
    left: 0.7rem;
    right: 0;
    bottom: 0;
    height: 1px;
    background: #f0f0f0;
  }

  &:active {
    background: #f7f8fa;
  }

  &__label {
    @include sc(0.65rem, #333);
    display: flex;
    align-items: center;
    flex: none;
  }

  &__icon {
    margin-right: 0.2rem;
    font-size: 0.72rem;
    color: $blue;
  }

  &__value {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    max-width: 65%;
    @include sc(0.62rem, #999);
  }

  &__ellipsis {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__muted {
    color: #999;
  }

  &__ok {
    color: #07c160;
  }

  &__arrow {
    margin-left: 0.16rem;
    color: #ccc;
    font-size: 0.6rem;
  }

  &__uid {
    font-family: Menlo, Consolas, monospace;
    letter-spacing: 0.02rem;
  }

  &__copy {
    margin-left: 0.24rem;
    padding: 0.04rem 0.2rem;
    border-radius: 0.5rem;
    background: #f0f4ff;
    color: $blue;
    font-size: 0.5rem;
  }

  &--static:active {
    background: #fff;
  }
}

.logout {
  display: block;
  width: calc(100% - 0.6rem);
  margin: 0.8rem 0.3rem 0;
  line-height: 2rem;
  text-align: center;
  border: none;
  border-radius: 0.3rem;
  background: #fff;
  @include sc(0.68rem, #e6493d);
  font-weight: 500;

  &:active {
    background: #f7f8fa;
  }
}

.profile__upload {
  display: none;
}

/* 所在地弹层里的定位条：定位结果 + 一键填入 + 重新定位 */
.city-locate {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.55rem;
  border-radius: 0.35rem;
  background: #f7f8fa;

  &__icon {
    flex: none;
    font-size: 0.66rem;
    color: $blue;
  }

  &__text {
    flex: 1;
    min-width: 0;
    @include sc(0.62rem, #6b7280);
    line-height: 1.5;

    b {
      font-weight: 600;
      color: #333;
    }
  }

  &__sub {
    color: #a3aab6;
  }

  &__btn {
    flex: none;
    height: 0.9rem;
    padding: 0 0.36rem;
    border: none;
    border-radius: 999px;
    background: $blue;
    color: #fff;
    @include sc(0.6rem, #fff);
    font-weight: 600;

    &:disabled {
      opacity: 0.5;
    }

    &--ghost {
      background: #fff;
      color: #6b7280;
      border: 1px solid #e6e8ec;
    }
  }
}
</style>
