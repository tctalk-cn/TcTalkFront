<template>
  <div class="child-form-page">
    <HeaderTop go-back="true" variant="light" :head-title="isEdit ? '编辑档案' : '新建档案'" go-back-fallback="/learn"/>

    <section class="form-card">
      <div class="row">
        <label>昵称</label>
        <van-field v-model="form.nickname" placeholder="给孩子起个昵称（不要填真实姓名）" maxlength="16" :border="false"/>
      </div>

      <div class="row">
        <label>头像</label>
        <div class="chips">
          <button
              v-for="avatar in avatarOptions"
              :key="avatar.value"
              type="button"
              class="chip chip--icon"
              :class="{'is-active': (form.avatar || 'smile-o') === avatar.value}"
              @click="form.avatar = avatar.value"
          >
            <van-icon :name="avatar.value" size="15"/>
          </button>
        </div>
      </div>

      <div class="row">
        <label>性别</label>
        <div class="chips">
          <button v-for="g in genders" :key="g.value" type="button" class="chip"
                  :class="{'is-active': form.gender === g.value}" @click="form.gender = g.value">
            {{ g.label }}
          </button>
        </div>
      </div>

      <div class="row" @click="showMonth = true">
        <label>出生年月</label>
        <span class="value">{{ form.birthMonth || '请选择' }}</span>
        <van-icon name="arrow" size="12" color="#c2cad6"/>
      </div>
      <p v-if="agePreview" class="age-preview">按出生年月估算：{{ agePreview }}</p>

      <div class="row">
        <label>兴趣</label>
        <div class="chips chips--wrap">
          <button
              v-for="tag in interestOptions"
              :key="tag"
              type="button"
              class="chip"
              :class="{'is-active': selectedInterests.includes(tag)}"
              @click="toggleInterest(tag)"
          >{{ tag }}</button>
        </div>
      </div>

      <div class="row">
        <label>学习时段</label>
        <div class="chips chips--wrap">
          <button
              v-for="period in periodOptions"
              :key="period.value"
              type="button"
              class="chip"
              :class="{'is-active': (form.allowedPeriod || '不限') === period.value}"
              @click="form.allowedPeriod = period.value"
          >{{ period.label }}</button>
        </div>
      </div>

      <div class="row">
        <label>年级</label>
        <div class="chips chips--wrap">
          <button v-for="g in grades" :key="g" type="button" class="chip"
                  :class="{'is-active': form.grade === g}" @click="form.grade = g">
            {{ g }}
          </button>
        </div>
      </div>

      <div class="row">
        <label>每日上限</label>
        <div class="limit">
          <van-stepper v-model="form.dailyLimitMinutes" :min="0" :max="180" :step="10" integer/>
          <span class="limit__unit">分钟{{ form.dailyLimitMinutes ? '' : '（不限）' }}</span>
        </div>
      </div>

      <div class="row">
        <label>每日目标</label>
        <div class="limit">
          <van-stepper v-model="form.dailyGoalMinutes" :min="5" :max="180" :step="5" integer/>
          <span class="limit__unit">分钟</span>
        </div>
      </div>
    </section>

    <p class="tip">只保存昵称、出生年月与学习偏好；不采集真实姓名与精确生日。</p>

    <div class="footer">
      <van-button type="primary" block round :loading="saving" @click="onSubmit">
        {{ isEdit ? '保存' : '创建档案' }}
      </van-button>
    </div>

    <van-popup v-model:show="showMonth" position="bottom" round>
      <van-date-picker
          v-model="monthValue"
          title="选择出生年月"
          :columns-type="['year', 'month']"
          :min-date="minDate"
          :max-date="maxDate"
          @confirm="onMonthConfirm"
          @cancel="showMonth = false"
      />
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, ref} from 'vue'
import {useRoute, useRouter} from 'vue-router'
import {showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import {createChild, currentUserId, updateChild} from '@/api/learn/learn_api.ts'
import {useLearnStore} from '@/stores/learn_store.ts'
import {AGE_BANDS, type ChildProfile} from '@/models/learn.ts'

const route = useRoute()
const router = useRouter()
const learnStore = useLearnStore()

const genders = [
  {label: '男', value: 1},
  {label: '女', value: 2},
  {label: '保密', value: 0},
]
const grades = ['未入园', 'K1', 'K2', 'K3', '一年级', '二年级', '三年级']
const avatarOptions = [
  {label: '笑脸', value: 'smile-o'},
  {label: '星星', value: 'star-o'},
  {label: '喜欢', value: 'like-o'},
  {label: '音乐', value: 'music-o'},
]
const interestOptions = ['国学', '故事', '科学', '音乐', '绘本', '儿歌']
const periodOptions = [
  {label: '不限', value: '不限'},
  {label: '仅白天', value: '白天'},
  {label: '仅晚上', value: '晚上'},
]

const form = ref<ChildProfile>({
  nickname: '',
  avatar: 'smile-o',
  gender: 0,
  birthMonth: '',
  grade: '',
  interestTags: '',
  allowedPeriod: '不限',
  dailyLimitMinutes: 30,
  dailyGoalMinutes: 30,
})
const saving = ref(false)
const showMonth = ref(false)
const monthValue = ref<string[]>(['2020', '01'])

const minDate = new Date(2014, 0, 1)
const maxDate = new Date()
const isEdit = computed(() => Boolean(route.params.id) && route.params.id !== 'new')

const selectedInterests = computed(() =>
    (form.value.interestTags || '').split(',').map(v => v.trim()).filter(Boolean)
)

const agePreview = computed(() => {
  if (!form.value.birthMonth) return ''
  const [year, month] = form.value.birthMonth.split('-').map(Number)
  if (!year || !month) return ''
  const now = new Date()
  let months = (now.getFullYear() - year) * 12 + (now.getMonth() + 1 - month)
  if (months < 0 || months > 180) return ''
  const years = Math.floor(months / 12)
  const band = AGE_BANDS.find(item => {
    const [min, max] = item.value.split('-').map(Number)
    return years >= min && years < max
  })
  return `${years} 岁${months % 12 ? ` ${months % 12} 个月` : ''} · 推荐 ${band?.label || '自定义'}`
})

const toggleInterest = (tag: string) => {
  const next = selectedInterests.value.includes(tag)
      ? selectedInterests.value.filter(v => v !== tag)
      : [...selectedInterests.value, tag]
  form.value.interestTags = next.join(',')
}

const onMonthConfirm = ({selectedValues}: { selectedValues: string[] }) => {
  form.value.birthMonth = `${selectedValues[0]}-${selectedValues[1]}`
  showMonth.value = false
}

const onSubmit = async () => {
  if (!form.value.nickname.trim()) {
    showToast('请填写昵称')
    return
  }
  const uid = currentUserId()
  if (!uid) {
    showToast('请先登录')
    return
  }
  saving.value = true
  try {
    if (isEdit.value) {
      await updateChild(uid, {...form.value, id: Number(route.params.id)})
      showToast('已保存')
    } else {
      await createChild(uid, form.value)
      showToast('档案已创建')
    }
    await learnStore.loadChildren(true)
    router.replace({path: '/learn'})
  } catch (e) {
    showToast('保存失败，请稍后重试')
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  if (isEdit.value) {
    const child = learnStore.children.find(c => Number(c.id) === Number(route.params.id))
    if (child) {
      form.value = {
        ...form.value,
        ...child,
        avatar: child.avatar || 'smile-o',
        allowedPeriod: child.allowedPeriod || '不限',
      }
      if (child.birthMonth) {
        const [y, m] = child.birthMonth.split('-')
        monthValue.value = [y, m]
      }
    }
  }
})
</script>

<style lang="scss" scoped>
.child-form-page {
  min-height: 100vh;
  padding-bottom: 1.4rem;
  background: var(--body-bg, #f5f6f8);
}

.form-card {
  margin: 0.55rem 0.6rem 0;
  padding: 0.2rem 0.7rem;
  background: #fff;
  border-radius: 0.8rem;
}

.row {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 2.8rem;
  padding: 0.35rem 0;

  & + & {
    border-top: 1px solid #f2f4f7;
  }

  label {
    width: 4.2rem;
    font-size: 0.76rem;
    color: #5b6472;
    flex-shrink: 0;
  }

  :deep(.van-field) {
    padding: 0;
    flex: 1;
  }

  .value {
    flex: 1;
    font-size: 0.76rem;
    color: #28303c;
  }
}

.chips {
  display: flex;
  gap: 0.35rem;
  flex: 1;

  &--wrap {
    flex-wrap: wrap;
  }
}

.chip {
  border: 1px solid #e6eaf0;
  background: #fbfcfe;
  color: #5b6472;
  font-size: 0.7rem;
  padding: 0.22rem 0.6rem;
  border-radius: 1rem;

  &.is-active {
    border-color: #ee5b3f;
    background: rgba(42, 111, 214, 0.08);
    color: #ee5b3f;
    font-weight: 600;
  }
}

.chip--icon {
  width: 1.9rem;
  height: 1.9rem;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
}

.age-preview {
  margin: -0.1rem 0 0 4.8rem;
  font-size: 0.62rem;
  color: #ee5b3f;
}

.limit {
  display: flex;
  align-items: center;
  gap: 0.4rem;

  &__unit {
    font-size: 0.66rem;
    color: #9aa4b4;
  }
}

.tip {
  margin: 0.5rem 0.7rem 0;
  font-size: 0.64rem;
  line-height: 1.5;
  color: #a3adbb;
}

.footer {
  margin: 1rem 0.7rem 0;
}
</style>
