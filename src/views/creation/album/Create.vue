<template>
  <div class="album-create">
    <HeaderTop go-back="true" :head-title="profileTitle"></HeaderTop>

    <!--专辑封面-->
    <section class="album-create__card album-create__cover">
      <div class="card-head">
        <span class="card-head__title">专辑封面</span>
        <span class="card-head__tip">优质封面更容易吸引用户收听</span>
      </div>
      <van-uploader
          v-model="fileList"
          :after-read="uploadAlbumCover"
          :max-size="100 * 1024 * 1024"
          :max-count="1"
          accept="image/*"
          image-fit="cover"
          preview-size="4.4rem"
          :preview-image="true"
          :preview-full-image="true"
      >
        <div class="cover-trigger" v-if="!fileList.length">
          <van-icon name="photograph"/>
          <span>上传封面</span>
        </div>
      </van-uploader>
    </section>

    <!--基本信息-->
    <section class="album-create__card">
      <router-link :to='{path: "/creative/albumCreate/albumSetTitle"}' class="form-row">
        <span class="form-row__label">专辑主题</span>
        <span class="form-row__value ellipsis" :class="{placeholder: !draftAlbumInfo.name}">
          {{ draftAlbumInfo.name || '点击填写，清晰的主题更易被收听' }}
        </span>
        <van-icon name="arrow" class="form-row__arrow"/>
      </router-link>

      <header class="form-row" @click="showCategoryDialog = !showCategoryDialog">
        <span class="form-row__label">分类</span>
        <span class="form-row__value ellipsis" :class="{placeholder: !draftAlbumInfo.channelName}">
          {{ draftAlbumInfo.channelName || '请选择' }}
        </span>
        <van-icon name="arrow" class="form-row__arrow"/>
      </header>

      <!-- 标签：搜索场景下比分类更能决定"能不能被找到"，所以单独成块，选中态直接可删 -->
      <div class="form-block tag-block" @click="goTagEditor">
        <header class="form-row tag-block__head">
          <span class="form-row__label">标签</span>
          <span v-if="selectedTags.length" class="tag-block__count">已选 {{ selectedTags.length }}/6</span>
          <span v-else class="form-row__value ellipsis placeholder">
            选几个标签，让作品更容易被搜到
          </span>
          <van-icon name="arrow" class="form-row__arrow"/>
        </header>

        <!-- 有标签：胶囊 + 就地删除，不用为了删一个标签再进一次编辑页 -->
        <div v-if="selectedTags.length" class="tag-list">
          <span class="tag-item" v-for="(tag, index) in selectedTags" :key="tag.key">
            {{ tag.name }}
            <van-icon name="cross" class="tag-item__del" @click.stop="removeTag(index)"/>
          </span>
          <span
              v-if="selectedTags.length < 6"
              class="tag-item tag-item--add"
              @click.stop="goTagEditor"
          >
            <van-icon name="plus"/>添加
          </span>
        </div>
        <p v-else class="tag-block__tip">最多 6 个，建议选「题材 + 人群 + 收听场景」这类用户真的会搜的词</p>
      </div>

      <!-- 内容属性：分类带出的结构化字段（题材/流派/语言等），只读展示，点击进同一个编辑页调整 -->
      <header v-if="selectedAttributes.length" class="form-row"
              @click="goTagEditor">
        <span class="form-row__label">属性</span>
        <span class="form-row__value ellipsis">{{ selectedAttributes.join(' · ') }}</span>
        <van-icon name="arrow" class="form-row__arrow"/>
      </header>

      <header class="form-row">
        <span class="form-row__label">专辑卖点</span>
        <span class="form-row__value ellipsis placeholder">用于列表/推荐位的一句话亮点</span>
      </header>
      <!-- 卖点改成块状输入：原来挤在 label 右侧一行的输入框只有几个字宽，长句子根本写不下 -->
      <div class="sell-point">
        <van-field
            v-model="draftAlbumInfo.sellPoint"
            class="sell-point__field"
            type="textarea"
            rows="2"
            autosize
            maxlength="60"
            placeholder="例如：10 分钟讲透一个真实案件，睡前就能听完"
        />
        <div class="sell-point__foot">
          <div class="sell-point__suggests">
            <span
                v-for="item in sellPointSuggestions"
                :key="item"
                class="sell-point__chip"
                @click="fillSellPoint(item)"
            >{{ item }}</span>
          </div>
          <span class="sell-point__count">{{ (draftAlbumInfo.sellPoint || '').length }}/60</span>
        </div>
      </div>
    </section>

    <!--简介-->
    <section class="album-create__card">
      <router-link :to='{path: "/creative/albumCreate/albumSetRemark"}' class="form-block">
        <header class="form-row">
          <span class="form-row__label">简介</span>
          <!-- 值区必须常驻：有内容时原来用 v-if 整块移除，flex 里没有可撑开的元素，
               箭头就被挤到标题右边（截图里「简介 >」贴在一起），看起来像排版坏了 -->
          <span class="form-row__value ellipsis" :class="{placeholder: !draftAlbumInfo.description}">
            {{ draftAlbumInfo.description ? `已填写 ${draftAlbumInfo.description.length} 字` : '前150字为外显简介部分，建议将重要信息前置' }}
          </span>
          <van-icon name="arrow" class="form-row__arrow"/>
        </header>
        <p class="remark-preview" v-if="draftAlbumInfo.description" v-html="formattedDescription"></p>
      </router-link>
    </section>

    <!--内容设置-->
    <section class="album-create__card">
      <header class="form-row" @click="showUpdateContentTypePicker = true">
        <span class="form-row__label">内容类型</span>
        <span class="form-row__value ellipsis" :class="{placeholder: !draftAlbumInfo.contentTypeText}">
          {{ draftAlbumInfo.contentTypeText || '请选择' }}
        </span>
        <van-icon name="arrow" class="form-row__arrow"/>
      </header>
      <header class="form-row" @click="showUpdateVoicePicker = true">
        <span class="form-row__label">声音类型</span>
        <span class="form-row__value ellipsis" :class="{placeholder: !draftAlbumInfo.voiceTypeText}">
          {{ draftAlbumInfo.voiceTypeText || '请选择' }}
        </span>
        <van-icon name="arrow" class="form-row__arrow"/>
      </header>
      <header class="form-row" @click="showUpdateSpeechPicker = true">
        <span class="form-row__label">播讲形式</span>
        <span class="form-row__value ellipsis" :class="{placeholder: !draftAlbumInfo.speechTypeText}">
          {{ draftAlbumInfo.speechTypeText || '请选择' }}
        </span>
        <van-icon name="arrow" class="form-row__arrow"/>
      </header>
      <header class="form-row" @click="showUpdateDurationPicker = true">
        <span class="form-row__label">时长类型</span>
        <span class="form-row__value ellipsis" :class="{placeholder: !draftAlbumInfo.durationTypeText}">
          {{ draftAlbumInfo.durationTypeText || '请选择' }}
        </span>
        <van-icon name="arrow" class="form-row__arrow"/>
      </header>
      <header class="form-row" @click="showUpdatePicker = true">
        <span class="form-row__label">更新频率</span>
        <span class="form-row__value ellipsis"
              :class="{placeholder: !draftAlbumInfo.updateFrequencyTypeText}">
          {{ draftAlbumInfo.updateFrequencyTypeText || '请选择' }}
        </span>
        <van-icon name="arrow" class="form-row__arrow"/>
      </header>
    </section>

    <!--更多设置-->
    <section class="album-create__card">
      <header class="form-row" @click="openTeamPicker">
        <span class="form-row__label">创作团队</span>
        <span class="form-row__value ellipsis" :class="{placeholder: !teamAccepted.length}">
          {{ !isEdit ? '创建后可编辑并邀请成员' : (teamAccepted.filter(m=>m.role!=='OWNER').length ? `${teamAccepted.filter(m=>m.role!=='OWNER').length} 位协作者` : '邀请协作者，需对方同意') }}
        </span>
        <van-icon name="arrow" class="form-row__arrow"/>
      </header>
      <div class="team-chips" v-if="teamAccepted.length">
        <span class="team-chip" v-for="m in teamAccepted" :key="m.memberId">
          <img :src="m.avatarUrl || defaultAvatarUrl" class="team-chip__avatar" alt=""/>
          <span class="team-chip__name">{{ m.nickname }}</span>
          <van-icon v-if="m.role !== 'OWNER'" name="cross" class="team-chip__x" @click.stop="removeTeamMember(m.memberId, false)"/>
        </span>
      </div>
      <header class="form-row">
        <span class="form-row__label">是否原创</span>
        <van-switch v-model="draftAlbumInfo.original" size="1.1rem"/>
      </header>
      <header class="form-row" @click="onFreeLimitTap">
        <span class="form-row__label">参与限免活动</span>
        <van-switch v-model="draftAlbumInfo.isFreeLimit" size="1.1rem" :disabled="!isCharge"/>
      </header>
      <!-- 免费专辑下开关是禁用的，禁用的开关不会给任何反馈：用户会以为按钮点不动（截图反馈就是点了没反应）。
           这里补一行原因说明，让"点不了"变成"知道为什么点不了" -->
      <p class="fee-tip" v-if="!isCharge">限免活动只对付费专辑开放：先在下方「收费方式」选择付费，再回来开启。</p>
      <header class="form-row" @click="showPermissions = !showPermissions">
        <span class="form-row__label">设为私密</span>
        <span class="form-row__value ellipsis">
          {{ draftAlbumInfo?.permissions === 0 ? '无限制' : draftAlbumInfo?.permissions === 1 ? '仅自己可见' : '公开后不可设置私密' }}
        </span>
        <van-icon name="arrow" class="form-row__arrow"/>
      </header>
    </section>

    <!--收费设置-->
    <section class="album-create__card">
      <header class="form-row" @click="openFeePicker">
        <span class="form-row__label">收费方式</span>
        <span class="form-row__value ellipsis" :class="{placeholder: !feeTypeText}">
          {{ feeTypeText || '请选择' }}
        </span>
        <van-icon name="arrow" class="form-row__arrow"/>
      </header>
      <p class="fee-tip">{{ feeTip }}</p>

      <!--付费配置：价格 + 前N集免费-->
      <template v-if="isCharge">
        <header class="form-row" v-if="isPaid">
          <span class="form-row__label">专辑价格</span>
          <van-field
              v-model="draftAlbumInfo.price"
              type="number"
              placeholder="请输入价格"
              class="form-row__input"
              :readonly="chargeLocked"
          >
            <template #extra><span class="price-unit">元</span></template>
          </van-field>
        </header>
        <header class="form-row form-row--clickable" @click="openTrialStrategyPicker">
          <span class="form-row__label">试听引流</span>
          <span class="form-row__value ellipsis" :class="{placeholder: trialStrategy.type === 'NONE'}">
            {{ trialStrategySummary }}
          </span>
          <van-icon name="arrow" class="form-row__arrow"/>
        </header>
        <p class="fee-tip" v-if="chargeLocked">收费资格已失效，价格与试听配置不可修改，可继续编辑其他信息</p>
        <p class="fee-tip" v-else>可设置前 N 集免费、指定区间免费或按周期配置，最多覆盖 {{ maxTrialEpisodes }} 集</p>
      </template>
    </section>

    <!--版权承诺-->
    <section class="album-create__card album-create__promise" :class="{ 'is-error': promiseError && !draftAlbumInfo.intellectualPromise }">
      <van-checkbox v-model="draftAlbumInfo.intellectualPromise"
                    shape="square"
                    @change="onChange"
                    icon-size="0.65rem"
                    class="album_copyright">
        我承诺不侵犯任何第三方的知识产权，已阅读并同意
      </van-checkbox>
      <!-- 承诺要点必须可查：只写“已同意”却不给原文，创作者没处核对，出纠纷也没依据 -->
      <p class="promise-link" @click.stop="showPromise = true">
        《知识产权承诺》<van-icon name="arrow"/>
      </p>
      <p class="promise-required" v-if="promiseError && !draftAlbumInfo.intellectualPromise">请勾选后才能创建专辑</p>
    </section>

    <section class="album-create__confirm">
      <p>预览</p>
      <button
          type="button"
          class="album-create__submit"
          :disabled="submitting"
          :class="{'is-loading': submitting}"
          @click="create"
      >{{ submitting ? '提交中…' : (isEdit ? '保存' : '创建') }}</button>
    </section>
    <loading v-if="showLoading"></loading>
    <alert-tip v-if="showAlert" @closeTip="showAlert = false" :alertText="alertText"></alert-tip>
    <!-- 子路由（专辑标题/简介/属性）的过渡容器：Vue Router 4 起 router-view 不能直接放进 transition，
         必须用 v-slot 取到 Component 再交给 transition 包裹，否则控制台会报 "can no longer be used directly" -->
    <router-view v-slot="{ Component }">
      <transition name="router-slid" mode="out-in">
        <component :is="Component"/>
      </transition>
    </router-view>
    <!--选择分类-->
    <van-popup v-model:show="showCategoryDialog" round position="bottom" class="category-popup"
               close-on-click-overlay
               :style="{height:'50%'}">
      <div class="popup-header">
        <span>选择专辑分类</span>
        <van-icon name="cross" class="popup-header__close" @click="showCategoryDialog = false"/>
      </div>
      <div class="popup-body">
        <van-grid :column-num="4" :border="false" class="channel-grid">
          <van-grid-item v-for="(channel) in allChannels" :key="channel.id">
            <div class="channel-btn"
                 :class="{active: selectedChannelId === channel.id}"
                 @click="selectChannel(channel.id, channel.name)">
              {{ channel.name }}
            </div>
          </van-grid-item>
        </van-grid>
      </div>
      <div class="popup-footer">
        <van-button type="primary" round block @click="finishedChannel">完成</van-button>
      </div>
    </van-popup>
    <!--权限选择-->
    <van-popup v-model:show="showPermissions" round position="bottom" :style="{height:'30%'}">
      <div class="popup-header">
        <span>选择可见范围</span>
        <van-icon name="cross" class="popup-header__close" @click="showPermissions = false"/>
      </div>
      <div class="perm-list">
        <div class="perm-item" @click="changePermission(0)">
          <span>公开</span>
          <van-icon v-if="draftAlbumInfo?.permissions === 0" name="success" class="perm-item__check"/>
        </div>
        <div class="perm-item" @click="changePermission(1)">
          <span>仅自己可见</span>
          <van-icon v-if="draftAlbumInfo?.permissions === 1" name="success" class="perm-item__check"/>
        </div>
      </div>
    </van-popup>
    <!--创作团队管理：命名 + 邀请(需对方同意)-->
    <van-popup v-model:show="showTeamPicker" position="bottom" round :style="{height: '72%'}" class="team-popup">
      <div class="popup-header">
        <span>创作团队</span>
        <van-icon name="cross" class="popup-header__close" @click="showTeamPicker = false"/>
      </div>
      <div class="team-body">
        <van-loading v-if="teamLoading" size="1rem" class="team-loading">加载团队中…</van-loading>
        <template v-else-if="teamId">
          <van-field v-model="teamNameInput" label="团队名称" placeholder="给团队起个名字" maxlength="20"
                     @blur="saveTeamName"/>

          <van-field v-model="teamUidInput" label="邀请成员" placeholder="输入对方会员 UID"
                     @keyup.enter="addTeamByUid">
            <template #button>
              <van-button size="small" type="primary" :loading="teamSearching" @click="addTeamByUid">邀请</van-button>
            </template>
          </van-field>
          <van-field v-model="teamRemarkInput" label="邀请说明" placeholder="选填，如：负责《动物世界》配音" maxlength="100"
                     type="textarea" rows="2" autosize/>
          <p class="team-tip">邀请会自动带上本专辑《{{ draftAlbumInfo?.name || '当前专辑' }}》，对方能看到是为哪张专辑、什么事邀请；同意后才正式加入。</p>

          <div class="team-list" v-if="teamAccepted.length">
            <div class="team-list__head">已加入 {{ teamAccepted.length }} 人</div>
            <div class="team-row" v-for="m in teamAccepted" :key="m.memberId">
              <img :src="m.avatarUrl || defaultAvatarUrl" class="team-row__avatar" alt=""/>
              <div class="team-row__info">
                <b>{{ m.nickname }}<span v-if="m.role === 'OWNER'" class="team-tag">负责人</span></b>
                <i v-if="m.uid">UID {{ m.uid }}</i>
              </div>
              <van-icon v-if="m.role !== 'OWNER'" name="delete-o" class="team-row__del" @click="removeTeamMember(m.memberId, false)"/>
            </div>
          </div>

          <div class="team-list" v-if="teamPending.length">
            <div class="team-list__head">邀请中 {{ teamPending.length }} 人（待同意）</div>
            <div class="team-row" v-for="m in teamPending" :key="m.memberId">
              <img :src="m.avatarUrl || defaultAvatarUrl" class="team-row__avatar" alt=""/>
              <div class="team-row__info">
                <b>{{ m.nickname }}<span class="team-tag team-tag--pending">邀请中</span></b>
                <i v-if="m.uid">UID {{ m.uid }}</i>
                <i v-if="m.remark" class="team-row__remark">备注：{{ m.remark }}</i>
              </div>
              <van-icon name="delete-o" class="team-row__del" @click="removeTeamMember(m.memberId, true)"/>
            </div>
          </div>

          <van-empty v-if="!teamAccepted.length && !teamPending.length" image="search" description="还没有团队成员"/>
        </template>
        <van-empty v-else image="error" description="团队初始化失败，请稍后重试"/>
      </div>
      <div class="popup-footer">
        <van-button type="primary" round block @click="closeTeamPicker">完成</van-button>
      </div>
    </van-popup>
    <!--收费方式选择-->
    <van-popup v-model:show="showFeePicker" position="bottom" round class="charge-popup">
      <div class="popup-header">
        <span>选择收费方式</span>
        <van-icon name="cross" class="popup-header__close" @click="showFeePicker = false"/>
      </div>
      <div class="fee-option-list">
        <div
            v-for="option in feeTypeOptions"
            :key="option.value"
            class="fee-option"
            :class="{active: currentFeeType === option.value, disabled: option.disabled}"
            @click="selectFeeType(option)"
        >
          <div class="fee-option__main">
            <span class="fee-option__name">
              {{ option.text }}
              <em v-if="option.recommend" class="fee-option__badge">推荐</em>
            </span>
            <span class="fee-option__desc">{{ option.desc }}</span>
            <span v-if="option.disabled" class="fee-option__lock">{{ option.lockText }}</span>
          </div>
          <van-icon v-if="currentFeeType === option.value" name="success" class="fee-option__check"/>
          <van-icon v-else-if="option.disabled" name="lock" class="fee-option__lock-icon"/>
        </div>
      </div>
    </van-popup>

    <!--试听引流策略-->
    <van-popup v-model:show="showTrialStrategyPicker" position="bottom" round class="trial-popup"
               :style="{height: '78%'}">
      <div class="popup-header">
        <span>试听引流</span>
        <van-icon name="cross" class="popup-header__close" @click="cancelTrialStrategyPicker"/>
      </div>
      <div class="trial-body">
        <div class="trial-options">
          <div v-for="option in trialStrategyOptions" :key="option.value"
               class="trial-option" :class="{active: trialStrategy.type === option.value}"
               @click="pickTrialStrategy(option.value)">
            <span class="trial-option__main">
              <span class="trial-option__name">{{ option.text }}</span>
              <span class="trial-option__desc">{{ option.desc }}</span>
            </span>
            <van-icon v-if="trialStrategy.type === option.value" name="success" class="trial-option__check"/>
          </div>
        </div>

        <div class="trial-config" v-if="!chargeLocked">
          <!--前 N 集免费-->
          <div v-if="trialStrategy.type === 'FIRST_N'" class="trial-config__block">
            <p class="trial-config__hint">选择或自定义前多少集免费，最多 {{ maxTrialEpisodes }} 集</p>
            <div class="trial-quick">
              <button v-for="n in trialQuickNumbers" :key="n" type="button"
                      class="trial-quick__item" :class="{active: trialStrategy.firstN === n}"
                      @click="trialStrategy.firstN = n">前 {{ n }} 集
              </button>
            </div>
            <div class="trial-config__row">
              <span>免费集数</span>
              <van-stepper v-model="trialStrategy.firstN" :min="1" :max="maxTrialEpisodes" integer/>
            </div>
          </div>

          <!--指定区间免费-->
          <div v-if="trialStrategy.type === 'RANGE'" class="trial-config__block">
            <p class="trial-config__hint">设置从第几集到第几集免费，最多覆盖 {{ maxTrialEpisodes }} 集</p>
            <div class="trial-config__row">
              <span>开始集数</span>
              <van-stepper v-model="trialStrategy.range.start" :min="1" :max="maxTrialEpisodes" integer/>
            </div>
            <div class="trial-config__row">
              <span>结束集数</span>
              <van-stepper v-model="trialStrategy.range.end" :min="1" :max="maxTrialEpisodes" integer/>
            </div>
          </div>

          <!--按周期免费-->
          <div v-if="trialStrategy.type === 'WEEKLY'" class="trial-config__block">
            <p class="trial-config__hint">按星期设置不同的免费区间，同一天可命中多条规则</p>
            <div v-for="(rule, index) in trialStrategy.weekly" :key="index" class="weekly-rule">
              <div class="weekly-rule__head">
                <span>规则 {{ index + 1 }}</span>
                <van-icon v-if="trialStrategy.weekly.length > 1" name="delete-o"
                          @click="removeWeeklyRule(index)"/>
              </div>
              <div class="weekly-days">
                <button v-for="day in weekDays" :key="day.value" type="button"
                        class="weekly-days__item" :class="{active: rule.days.includes(day.value)}"
                        @click="toggleWeekDay(rule, day.value)">{{ day.label }}
                </button>
              </div>
              <div class="trial-config__row">
                <span>免费区间</span>
                <div class="weekly-range">
                  <van-stepper v-model="rule.start" :min="1" :max="maxTrialEpisodes" integer/>
                  <span>至</span>
                  <van-stepper v-model="rule.end" :min="1" :max="maxTrialEpisodes" integer/>
                </div>
              </div>
            </div>
            <button type="button" class="weekly-add" @click="addWeeklyRule">+ 添加一组周期规则</button>
          </div>
        </div>
        <p class="trial-config__locked" v-if="chargeLocked">收费资格已失效，试听策略不可修改</p>
      </div>
      <div class="popup-footer">
        <van-button type="primary" round block @click="confirmTrialStrategy">完成</van-button>
      </div>
    </van-popup>

    <!--付费资格说明-->
    <van-popup v-model:show="showQualification" position="bottom" round class="qualification-popup">
      <div class="popup-header">
        <span>开通付费专辑的条件</span>
        <van-icon name="cross" class="popup-header__close" @click="showQualification = false"/>
      </div>
      <div class="qualification-body">
        <p class="qualification-tip">满足以下任意一项即可设置付费，账号需完成实名认证且状态正常</p>
        <div class="qualification-rule" v-for="rule in qualificationRules" :key="rule.code">
          <div class="qualification-rule__head">
            <span>{{ rule.name }}</span>
            <span :class="{passed: rule.passed}">
              {{ rule.code === 'PARTNER' ? (rule.passed ? '已开通' : '未开通') : `${rule.current} / ${rule.target}` }}
            </span>
          </div>
          <van-progress
              v-if="rule.code !== 'PARTNER'"
              :percentage="rulePercent(rule)"
              :show-pivot="false"
              stroke-width="6"
              color="#ee5b3f"
              track-color="#f0f2f7"
          />
        </div>
        <p class="qualification-reason" v-if="!qualification?.eligible">
          {{ qualification?.reasons?.join('；') || '正在加载资格信息' }}
        </p>
        <p class="qualification-reason passed" v-else>已具备付费专辑开通资格</p>
      </div>
      <div class="popup-footer">
        <van-button type="primary" round block @click="showQualification = false">我知道了</van-button>
      </div>
    </van-popup>
    <!--更新频率选择-->
    <van-popup v-model:show="showUpdatePicker" position="bottom" round :style="{height: '40%'}">
      <van-picker
          title="选择更新频率"
          v-model="selectedUpdatePreference"
          :columns="updatePreferenceOptions"
          @confirm="onUpdatePreferenceConfirm"
          @cancel="showUpdatePicker = false"
      />
    </van-popup>
    <!--声音类型选择-->
    <van-popup v-model:show="showUpdateVoicePicker" position="bottom" round :style="{height: '40%'}">
      <van-picker
          title="选择声音类型"
          v-model="selectedVoiceType"
          :columns="voiceTypeOptions"
          @confirm="onUpdateVoiceTypeConfirm"
          @cancel="showUpdateVoicePicker = false"
      />
    </van-popup>
    <!--内容类型选择-->
    <van-popup v-model:show="showUpdateContentTypePicker" position="bottom" round :style="{height: '40%'}">
      <van-picker
          title="选择内容类型"
          v-model="selectedContentType"
          :columns="contentTypeOptions"
          @confirm="onUpdateContentTypeConfirm"
          @cancel="showUpdateContentTypePicker = false"
      />
    </van-popup>
    <!--播讲形式选择-->
    <van-popup v-model:show="showUpdateSpeechPicker" position="bottom" round :style="{height: '40%'}">
      <van-picker
          title="选择播讲形式"
          v-model="selectedSpeechType"
          :columns="speechTypeOptions"
          @confirm="onUpdateSpeechTypeConfirm"
          @cancel="showUpdateSpeechPicker = false"
      />
    </van-popup>
    <!--时长类型选择-->
    <van-popup v-model:show="showUpdateDurationPicker" position="bottom" round :style="{height: '40%'}">
      <van-picker
          title="选择时长类型"
          v-model="selectedDurationType"
          :columns="durationTypeOptions"
          @confirm="onUpdateDurationTypeConfirm"
          @cancel="showUpdateDurationPicker = false"
      />
    </van-popup>
    <!--知识产权承诺全文-->
    <van-popup v-model:show="showPromise" position="bottom" round class="promise-popup"
               :style="{height: '78%'}">
      <div class="popup-header">
        <span>知识产权承诺</span>
        <van-icon name="cross" class="popup-header__close" @click="showPromise = false"/>
      </div>
      <div class="promise-body">
        <p class="promise-body__lead">发布作品前请逐条确认，勾选即表示你认可并接受以下约定：</p>
        <div class="promise-body__item" v-for="(clause, index) in promiseClauses" :key="index">
          <h4>{{ clause.title }}</h4>
          <p>{{ clause.content }}</p>
        </div>
      </div>
      <div class="popup-footer">
        <van-button type="primary" round block @click="agreePromise">我已阅读并同意</van-button>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import HeaderTop from "@/components/layout/header/HeaderTop.vue";
import {computed, onMounted, ref, watch} from "vue";
import AlertTip from "@/components/common/AlertTip.vue";
import Loading from "@/components/common/Loading.vue";
import {storeToRefs} from "pinia";
import {useRoute, useRouter} from "vue-router";
import {useAlbumStore} from "@/stores/album_store.ts";
import {useProfileStore} from "@/stores/member_store.ts";
import {showToast} from "vant";
import axios from "axios";
import {Album, AlbumCreator} from "@/models/album.ts";
import {ChargeQualification} from "@/models/charge.ts";
import {Pages} from "@/router/pages.ts";
import {useMemberById, useMemberByUid} from "@/api/member/member_api.ts";
import {
  useEnsureTeam,
  useTeamInfo,
  useTeamMembers,
  useInviteTeamMember,
  useRemoveTeamMember,
  useUpdateTeamInfo,
} from "@/api/creation/creator_team_api.ts";
import defaultAvatarUrl from "@/assets/images/avatar_default.png";

const {
  uploadCover,
  listAllChannel,
  resetPermission,
  createAlbum,
  updateAlbum,
  queryAlbum,
  queryChargeQualification,
  queryChargeConfig,
  resetDraftAlbum
} = useAlbumStore();
const {
  draftAlbumInfo,
  attrWithVals,
  albumInfo,
  tagIds,
  tagNames
} = storeToRefs(useAlbumStore());

// ---------------- 标签 ----------------
// 标签在 store 里用两个「按位置对齐」的数组维护：tagIds[i] 与 tagNames[i] 是同一个标签，
// 自定义标签没有 id，用空串占位。删除时必须同步 splice，否则后面的标签会整体错位，
// 保存出去就变成 A 的名称配 B 的 id。
const selectedTags = computed(() => (tagNames.value || []).map((name: string, index: number) => ({
  key: `${index}-${name}`,
  name,
  id: (tagIds.value || [])[index] || '',
})));

/**
 * 就地删除第 index 个标签（创建页直接点胶囊上的 ×，不用再进一次标签编辑页）
 */
const removeTag = (index: number) => {
  if (index < 0 || index >= (tagNames.value || []).length) {
    return;
  }
  tagNames.value.splice(index, 1);
  if (index < (tagIds.value || []).length) {
    tagIds.value.splice(index, 1);
  }
};

// 内容属性（题材/流派/语言等）是从分类带出来的结构化字段，和自由标签不是一回事：
// 之前把属性值塞进「标签」行展示，用户会以为标签没保存成功，这里单独一行只读展示
const selectedAttributes = computed(() => (attrWithVals.value || []).map(item => item.attributeValueName));

const route = useRoute();
// 携带 albumId 进入即为编辑模式，复用创建页的表单
const albumId = route.query.albumId as string | undefined;
const albumCreatorMemberId = route.query.albumCreatorMemberId as string | undefined;
const isEdit = ref(Boolean(albumId));

const {memberInfo} = storeToRefs(useProfileStore());

// ---------------- 创作团队（团队命名 + 邀请需对方同意） ----------------
interface TeamMember {
  memberId: string;
  uid: string;
  nickname: string;
  avatarUrl: string;
  role: string;
  remark?: string;
  albumTitle?: string;
}
const showTeamPicker = ref(false);
const teamId = ref<string | number | null>(null);
const teamNameInput = ref("");
const teamAccepted = ref<TeamMember[]>([]);
const teamPending = ref<TeamMember[]>([]);
const teamLoading = ref(false);
const teamUidInput = ref("");
const teamRemarkInput = ref("");
const teamSearching = ref(false);

// 已加入成员同步到草稿的 creatorTeamMemberIds（负责人=作者，不单列）
const syncTeamToDraft = () => {
  draftAlbumInfo.value.creatorTeamMemberIds = teamAccepted.value
      .filter(m => m.role !== 'OWNER')
      .map(m => m.memberId).join(",");
};

const toTeamMember = (raw: any, profile?: any): TeamMember => ({
  memberId: String(raw.memberId),
  uid: profile?.uid || "",
  nickname: profile?.nickname || ("用户" + raw.memberId),
  avatarUrl: profile?.avatarUrl || "",
  role: raw.role || "MEMBER",
  remark: raw.inviteRemark || "",
  albumTitle: raw.albumTitle || "",
});

const loadTeamMembers = async () => {
  if (!teamId.value) return;
  const {data} = await useTeamMembers(teamId.value);
  const accepted: TeamMember[] = [];
  const pending: TeamMember[] = [];
  const rows = data ?? [];
  await Promise.all(rows.map(async (raw: any) => {
    let profile: any = null;
    try {
      const res = await useMemberById(String(raw.memberId));
      profile = res?.data;
    } catch (e) {
      // 单个资料失败不影响列表
    }
    const item = toTeamMember(raw, profile);
    if (raw.status === 'PENDING') pending.push(item);
    else if (raw.role === 'OWNER' || raw.status === 'ACCEPTED') accepted.push(item);
  }));
  teamAccepted.value = accepted;
  teamPending.value = pending;
  syncTeamToDraft();
};

const initTeam = async () => {
  if (!albumId) return;
  teamLoading.value = true;
  try {
    const {data: tid} = await useEnsureTeam(albumId, teamNameInput.value || undefined);
    teamId.value = tid ?? null;
    if (teamId.value) {
      const {data: info} = await useTeamInfo(teamId.value);
      if (info?.teamName) teamNameInput.value = info.teamName;
      await loadTeamMembers();
    }
  } catch (e) {
    showToast("团队加载失败");
  } finally {
    teamLoading.value = false;
  }
};

const openTeamPicker = async () => {
  if (!isEdit.value) {
    showToast("专辑创建后可编辑创作团队并邀请成员");
    return;
  }
  showTeamPicker.value = true;
  await initTeam();
};

const saveTeamName = async () => {
  const name = teamNameInput.value.trim();
  if (!teamId.value || !name) return;
  try {
    await useUpdateTeamInfo(teamId.value, name);
    showToast("团队名称已保存");
  } catch (e) {
    showToast("保存失败");
  }
};

const closeTeamPicker = async () => {
  await saveTeamName();
  showTeamPicker.value = false;
};

const removeTeamMember = async (memberId: string, isPending = false) => {
  if (!teamId.value) return;
  try {
    await useRemoveTeamMember(teamId.value, memberId);
    if (isPending) teamPending.value = teamPending.value.filter(m => String(m.memberId) !== String(memberId));
    else teamAccepted.value = teamAccepted.value.filter(m => String(m.memberId) !== String(memberId));
    syncTeamToDraft();
    showToast(isPending ? "已撤销邀请" : "已移出团队");
  } catch (e) {
    showToast("操作失败");
  }
};

const addTeamByUid = async () => {
  const uid = teamUidInput.value.trim();
  if (!uid) {
    showToast("请输入成员 UID");
    return;
  }
  if (!teamId.value) {
    await initTeam();
    if (!teamId.value) {
      showToast("请先保存专辑后再邀请");
      return;
    }
  }
  teamSearching.value = true;
  try {
    const data = await useMemberByUid(uid);
    if (!data || !data.id) {
      showToast("未找到该 UID 对应的用户");
      return;
    }
    if (memberInfo.value?.id && String(data.id) === String(memberInfo.value.id)) {
      showToast("作者本人无需加入团队");
      return;
    }
    const exists = [...teamAccepted.value, ...teamPending.value].some(m => String(m.memberId) === String(data.id));
    if (exists) {
      showToast("该成员已在团队或邀请中");
      return;
    }
    const {data: ok} = await useInviteTeamMember(
        teamId.value!, String(data.id), albumId, teamRemarkInput.value.trim() || undefined);
    if (!ok) {
      showToast("邀请发起失败，请稍后重试");
      return;
    }
    teamPending.value.push({
      memberId: String(data.id),
      uid: data.uid || uid,
      nickname: data.nickname || ("用户" + data.id),
      avatarUrl: data.avatarUrl || "",
      role: "MEMBER",
      remark: teamRemarkInput.value.trim(),
    });
    teamUidInput.value = "";
    teamRemarkInput.value = "";
    showToast("邀请已发送，等待对方在消息中心/创作中心同意");
  } catch (e) {
    showToast("邀请失败，请稍后重试");
  } finally {
    teamSearching.value = false;
  }
};

const profileTitle = ref(isEdit.value ? "编辑专辑" : "创建专辑");
const fileList = ref([]);
const showAlert = ref(false);
const showLoading = ref(false);
/** 提交在途标记：请求未返回前忽略重复点击，避免连点产生两条专辑/两次保存 */
const submitting = ref(false);
const alertText = ref("");
const showPermissions = ref(false);
// 是否显示分类对话框
const showCategoryDialog = ref(false);
//  全部的候选频道
const allChannels = ref([]);
// 选择的频道ID
const selectedChannelId = ref(null);
// 选择的频道名称
const selectedChannelName = ref(null);
// 更新类型
const updatePreferenceOptions = [
  {text: '连载', value: 'serial'},
  {text: '完结', value: 'finished'},
  {text: '每日更新', value: 'daily'}
];
const showUpdatePicker = ref(false);
const selectedUpdatePreference = ref([draftAlbumInfo.value.updateFrequencyType || updatePreferenceOptions[0].value]);
// 声音类型
const voiceTypeOptions = [
  {text: '男声', value: 'male'},
  {text: '女声', value: 'female'},
  {text: '童声', value: 'child'},
  {text: '磁性', value: 'magnetic'},
  {text: '温柔', value: 'gentle'},
  {text: '成熟', value: 'mature'},
  {text: '清亮', value: 'clear'},
  {text: '低沉', value: 'deep'},
  {text: '活泼', value: 'lively'},
  {text: '沙哑', value: 'hoarse'},
  {text: '甜美', value: 'sweet'},
  {text: '稳重', value: 'steady'},
  {text: '其他', value: 'other'},
];
const showUpdateVoicePicker = ref(false);
// 初始值必须落在 options 里，否则 vant picker 的 selectedIndex 为 -1、点“确认”拿不到值
const selectedVoiceType = ref([draftAlbumInfo.value.voiceType || voiceTypeOptions[0].value]);
// 内容类型
const contentTypeOptions = [
  {text: '有声书', value: 'audiobook'},
  {text: '广播剧', value: 'broadcastDrama'},
  {text: '播客', value: 'podcast'},
  {text: '相声', value: 'crosstalk'},
  {text: '新闻', value: 'news'},
];
const showUpdateContentTypePicker = ref(false);
const selectedContentType = ref([draftAlbumInfo.value.contentType || contentTypeOptions[0].value]);
// 播讲形式
const speechTypeOptions = [
  {text: '单人', value: 'single'},
  {text: '双人', value: 'duet'},
  {text: '多人', value: 'multi'},
];
const showUpdateSpeechPicker = ref(false);
const selectedSpeechType = ref([draftAlbumInfo.value.speechType || speechTypeOptions[0].value]);
// 时长类型
const durationTypeOptions = [
  {text: '超短篇', value: 'micro'},
  {text: '短篇', value: 'short'},
  {text: '中篇', value: 'medium'},
  {text: '长篇', value: 'long'},
  {text: '连载长篇', value: 'serialLong'},
  {text: '其他', value: 'other'},
];
const showUpdateDurationPicker = ref(false);
const selectedDurationType = ref([draftAlbumInfo.value.durationType || durationTypeOptions[0].value]);
// 收费方式：免费 / 付费 / VIP会员专享
// 付费/VIP 需要资格（免费作品数、获赞、合作方白名单任一满足），未达标时置灰
const qualification = ref<ChargeQualification | null>(null);
const showFeePicker = ref(false);
const showQualification = ref(false);
const currentFeeType = computed(() => draftAlbumInfo.value.feeType || 'FREE');
const isPaid = computed(() => currentFeeType.value === 'PAID');
// 付费与 VIP 都属于收费专辑，需要配置试听
const isCharge = computed(() => currentFeeType.value !== 'FREE');
// 编辑已付费专辑且资格已失效时，价格与试听配置只读
const chargeLocked = computed(() => Boolean(isEdit.value && isCharge.value && !qualification.value?.eligible));
const qualificationRules = computed(() => qualification.value?.rules || []);
const maxTrialEpisodes = computed(() => qualification.value?.maxTrialEpisodes || 10);

/**
 * 「参与限免活动」在免费专辑下是禁用的开关，点它不会有任何反应，
 * 用户只会觉得按钮坏了。禁用时点整行给一句原因提示（收费专辑下开关自己会响应）。
 */
function onFreeLimitTap() {
    if (isCharge.value) {
        return;
    }
    showToast('限免活动只对付费专辑开放，请先在「收费方式」里选择付费');
}

// ---------------- 试听引流策略 ----------------
type TrialStrategyType = 'NONE' | 'FIRST_N' | 'RANGE' | 'WEEKLY';
interface TrialRange {
  start: number;
  end: number;
}
interface WeeklyTrialRule {
  days: number[];
  start: number;
  end: number;
}
interface TrialStrategy {
  type: TrialStrategyType;
  firstN: number;
  range: TrialRange;
  weekly: WeeklyTrialRule[];
}
const createDefaultTrialStrategy = (): TrialStrategy => ({
  type: 'NONE',
  firstN: 0,
  range: {start: 1, end: 3},
  weekly: [{days: [1, 2], start: 1, end: 3}],
});
const trialStrategy = ref<TrialStrategy>(createDefaultTrialStrategy());
const showTrialStrategyPicker = ref(false);
const trialStrategyOptions: {value: TrialStrategyType; text: string; desc: string}[] = [
  {value: 'NONE', text: '不开启', desc: '购买后收听全部内容'},
  {value: 'FIRST_N', text: '前 N 集免费', desc: '从头开始连续免费 N 集'},
  {value: 'RANGE', text: '指定区间免费', desc: '自定义从第几集到第几集免费'},
  {value: 'WEEKLY', text: '按周期免费', desc: '按星期分别设置免费区间'},
];
const weekDays = [
  {value: 1, label: '周一'},
  {value: 2, label: '周二'},
  {value: 3, label: '周三'},
  {value: 4, label: '周四'},
  {value: 5, label: '周五'},
  {value: 6, label: '周六'},
  {value: 7, label: '周日'},
];
const trialQuickNumbers = computed(() => {
  const limit = maxTrialEpisodes.value;
  const numbers = [1, 3, 5, 10].filter(n => n <= limit);
  if (limit > 0 && !numbers.includes(limit)) numbers.push(limit);
  return numbers.sort((a, b) => a - b);
});
const parseTrialStrategy = (raw?: string): TrialStrategy => {
  const fallback = createDefaultTrialStrategy();
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !['NONE', 'FIRST_N', 'RANGE', 'WEEKLY'].includes(parsed.type)) return fallback;
    const weekly = Array.isArray(parsed.weekly) && parsed.weekly.length
        ? parsed.weekly.map((rule: any) => ({
          days: Array.isArray(rule.days)
              ? rule.days.map(Number).filter((day: number) => day >= 1 && day <= 7) : [],
          start: Number(rule.start) || 1,
          end: Number(rule.end) || Number(rule.start) || 3,
        }))
        : fallback.weekly;
    return {
      type: parsed.type,
      firstN: Number(parsed.firstN) || 0,
      range: {
        start: Number(parsed.range?.start) || 1,
        end: Number(parsed.range?.end) || Number(parsed.range?.start) || 3,
      },
      weekly,
    };
  } catch (e) {
    return fallback;
  }
};
const dayLabel = (day: number) => weekDays.find(item => item.value === day)?.label || `周${day}`;
const trialStrategySummary = computed(() => {
  const strategy = trialStrategy.value;
  if (strategy.type === 'NONE') return '未开启';
  if (strategy.type === 'FIRST_N') return `前 ${strategy.firstN} 集免费`;
  if (strategy.type === 'RANGE') return `第 ${strategy.range.start}-${strategy.range.end} 集免费`;
  return strategy.weekly
      .map(rule => `${rule.days.map(dayLabel).join('、')} ${rule.start}-${rule.end} 集`)
      .join('；') || '未配置周期';
});
// 策略覆盖的最大集数，与 trialEpisodeCount 保持兼容（后端旧逻辑按前 N 集兜底）
const maxCoveredTrialEpisodes = () => {
  const strategy = trialStrategy.value;
  if (strategy.type === 'FIRST_N') return strategy.firstN;
  if (strategy.type === 'RANGE') return strategy.range.end;
  if (strategy.type === 'WEEKLY') {
    return strategy.weekly.reduce((max, rule) => Math.max(max, rule.end), 0);
  }
  return 0;
};
const syncTrialStrategyToDraft = () => {
  draftAlbumInfo.value.trialRule = JSON.stringify(trialStrategy.value);
};
watch(trialStrategy, syncTrialStrategyToDraft, {deep: true});
let trialStrategySnapshot: TrialStrategy | null = null;
const openTrialStrategyPicker = () => {
  trialStrategy.value = parseTrialStrategy(draftAlbumInfo.value.trialRule);
  trialStrategySnapshot = JSON.parse(JSON.stringify(trialStrategy.value));
  showTrialStrategyPicker.value = true;
};
const cancelTrialStrategyPicker = () => {
  if (trialStrategySnapshot) {
    trialStrategy.value = trialStrategySnapshot;
  }
  showTrialStrategyPicker.value = false;
};
const pickTrialStrategy = (type: TrialStrategyType) => {
  trialStrategy.value.type = type;
};
const toggleWeekDay = (rule: WeeklyTrialRule, day: number) => {
  rule.days = rule.days.includes(day) ? rule.days.filter(item => item !== day) : [...rule.days, day];
  rule.days.sort((a, b) => a - b);
};
const addWeeklyRule = () => {
  trialStrategy.value.weekly.push({days: [1], start: 1, end: Math.min(3, maxTrialEpisodes.value)});
};
const removeWeeklyRule = (index: number) => {
  trialStrategy.value.weekly.splice(index, 1);
};
const confirmTrialStrategy = () => {
  const strategy = trialStrategy.value;
  const limit = maxTrialEpisodes.value;
  if (chargeLocked.value) {
    showTrialStrategyPicker.value = false;
    return;
  }
  if (strategy.type === 'FIRST_N' && (strategy.firstN < 1 || strategy.firstN > limit)) {
    showToast(`前 N 集免费需设置在 1 - ${limit} 集之间`);
    return;
  }
  if (strategy.type === 'RANGE'
      && (strategy.range.start < 1 || strategy.range.start > strategy.range.end || strategy.range.end > limit)) {
    showToast(`免费区间需在 1 - ${limit} 集之间，且开始集数不大于结束集数`);
    return;
  }
  if (strategy.type === 'WEEKLY') {
    if (!strategy.weekly.length) {
      showToast('请至少配置一组周期规则');
      return;
    }
    for (const rule of strategy.weekly) {
      if (!rule.days.length || rule.start < 1 || rule.start > rule.end || rule.end > limit) {
        showToast(`每组规则需选择星期，且集数在 1 - ${limit} 之间`);
        return;
      }
    }
  }
  syncTrialStrategyToDraft();
  draftAlbumInfo.value.trialEpisodeCount = maxCoveredTrialEpisodes();
  draftAlbumInfo.value.trialType = strategy.type === 'NONE' ? 'NONE' : 'EPISODE';
  trialStrategySnapshot = null;
  showTrialStrategyPicker.value = false;
};

const feeTypeOptions = computed(() => {
  const eligible = Boolean(qualification.value?.eligible);
  return [
    {text: '免费', value: 'FREE', desc: '所有用户均可收听', disabled: false, lockText: '', recommend: false},
    {
      text: 'VIP会员专享',
      value: 'VIP',
      desc: '会员畅听，非会员试听引流（推荐，走会员制）',
      disabled: !eligible,
      lockText: '需开通付费资格',
      recommend: true
    },
    {
      text: '付费专辑',
      value: 'PAID',
      desc: '单张购买解锁；会员期内同样可听，购买作为长期权益',
      disabled: !eligible,
      lockText: '需开通付费资格',
      recommend: false
    },
  ];
});
const feeTypeText = computed(() => {
  const value = draftAlbumInfo.value.feeType || 'FREE';
  return feeTypeOptions.value.find(item => item.value === value)?.text || '免费';
});
const feeTip = computed(() => {
  const value = draftAlbumInfo.value.feeType || 'FREE';
  if (value === 'PAID') return '付费专辑：单张购买解锁，会员期内也可畅听；建议配合试听策略引流';
  if (value === 'VIP') return 'VIP会员专享：会员畅听，非会员试听片段后引导开通会员';
  return '免费：所有用户均可收听';
});
const rulePercent = (rule: { current: number; target: number }) => {
  if (!rule.target || rule.target <= 0) return 100;
  return Math.min(100, Math.round((rule.current * 100) / rule.target));
};
const loadQualification = async () => {
  try {
    qualification.value = await queryChargeQualification();
  } catch (e) {
    qualification.value = null;
  }
};
const openFeePicker = () => {
  // 未达标时不展示选项，直接给出进度说明，避免用户选完才被拒
  if (!qualification.value?.eligible) {
    showQualification.value = true;
    return;
  }
  showFeePicker.value = true;
};
const selectFeeType = (option: { value: string; disabled?: boolean }) => {
  if (option.disabled) {
    showQualification.value = true;
    return;
  }
  draftAlbumInfo.value.feeType = option.value;
  draftAlbumInfo.value.paid = option.value !== 'FREE';
  if (option.value === 'FREE') {
    trialStrategy.value.type = 'NONE';
    trialStrategy.value.firstN = 0;
    draftAlbumInfo.value.trialEpisodeCount = 0;
    draftAlbumInfo.value.trialType = 'NONE';
  } else if (trialStrategy.value.type === 'NONE') {
    // 默认给付费专辑一个小额试听，用户可在「试听引流」里改成区间或周期策略
    trialStrategy.value.type = 'FIRST_N';
    trialStrategy.value.firstN = Math.min(3, maxTrialEpisodes.value);
    draftAlbumInfo.value.trialEpisodeCount = trialStrategy.value.firstN;
    draftAlbumInfo.value.trialType = 'EPISODE';
  }
  syncTrialStrategyToDraft();
  showFeePicker.value = false;
};
// 专辑描述的 HTML 预览由 formattedDescription 纯计算得出，不再单独维护一份 ref
const router = useRouter();
const selectChannel = (chooseChannelId: string, chooseChannelName: string) => {
  selectedChannelId.value = chooseChannelId;
  selectedChannelName.value = chooseChannelName;
}

const finishedChannel = () => {
  draftAlbumInfo.value.channelId = selectedChannelId.value;
  draftAlbumInfo.value.channelName = selectedChannelName.value;
  showCategoryDialog.value = false;
}

/**
 * 进入标签编辑页：标签/属性候选完全依赖频道，未选分类进去只会看到空白，
 * 而且 router-link 会先把路由跳过去，用户只能自己退回来
 */
const goTagEditor = () => {
  if (!draftAlbumInfo.value.channelId) {
    showToast("请先选择专辑分类");
    showCategoryDialog.value = true;
    return;
  }
  router.push({
    path: "/creative/albumCreate/albumSetAttributes",
    query: {channelId: draftAlbumInfo.value.channelId},
  });
};
/**
 * 简介预览 HTML：换行转 <br>，供 v-html 渲染。
 * <p>
 * 只做纯计算，不再往外写 descriptionHtml——原来在 computed 里给 ref 赋值属于副作用，
 * 同一个 ref 又被模板和子页面共读，取值时机不同步时会闪，且空串分支写进去的提示语
 * 紧接着就被下一行覆盖，等于没生效。空描述由模板的 v-if 控制不渲染。
 */
const formattedDescription = computed(() =>
  (draftAlbumInfo.value.description || '').replace(/\n/g, '<br>'),
);
// ---------------- 专辑卖点 ----------------
/**
 * 卖点快捷短语：多数创作者卡在「不知道写什么」，
 * 给几条结构化句式（时长/题材/适合场景）比空白输入框更容易落笔
 */
const sellPointSuggestions = [
  '10 分钟讲透一个真实案件',
  '适合通勤和睡前收听',
  '独家改编，全网首发',
];
const fillSellPoint = (text: string) => {
  // 已有内容时直接覆盖：卖点是一句话，追加会变成两句话拼接的怪句子
  draftAlbumInfo.value.sellPoint = text;
};

// ---------------- 知识产权承诺 ----------------
const showPromise = ref(false);
const promiseError = ref(false);
const promiseClauses = [
  {
    title: '一、原创与授权保证',
    content: '上传的音频、文稿、封面、配乐等全部内容，均为本人原创或已取得权利人合法授权（含改编、汇编、表演、录音录像等权利），授权范围覆盖平台及用户在平台内的收听、缓存与分享。',
  },
  {
    title: '二、不侵犯第三方权益',
    content: '内容不侵犯他人的著作权、商标权、肖像权、名誉权、隐私权等合法权益；不含未获授权的影视剪辑、他人付费课程转录，以及未经许可的声音克隆、AI 换声等高风险素材。',
  },
  {
    title: '三、配合提供证明材料',
    content: '平台核查时可要求提供授权书、素材来源、创作过程等证明，本人应在收到通知后 3 个工作日内配合提供；逾期未提供，平台可暂停该专辑的推荐与结算。',
  },
  {
    title: '四、侵权处理与责任承担',
    content: '权利人投诉并经初步核实的，平台可先行下架、冻结相关收益；经确认侵权的，本人承担全部赔偿责任、维权合理支出及平台因此遭受的损失，已结算收益平台有权依法追回。',
  },
  {
    title: '五、承诺持续有效',
    content: '本承诺在专辑删除、账号注销或合作终止后仍然有效，不因作品下架而免除已发生侵权行为的责任。',
  },
];
const agreePromise = () => {
  draftAlbumInfo.value.intellectualPromise = true;
  promiseError.value = false;
  showPromise.value = false;
};

// 创建album原数据
const albumCreate = new AlbumCreator();// 封面地址兜底：后端若返回相对路径，按接口 baseURL 补成绝对地址，避免 <img> 请求到本地 dev server 而 404
const absoluteCoverUrl = (url: string) => {
  if (!url) return url;
  if (/^(https?:)?\/\//i.test(url) || /^(data|blob):/i.test(url)) return url;
  const base = (axios.defaults.baseURL || "").replace(/\/$/, "");
  return base + (url.startsWith("/") ? url : "/" + url);
};

const uploadAlbumCover = async (file) => {
  // 先给上传项打上 isImage 标记：vant 4 的 isImageFile() 依赖 item.isImage 或 item.file.type，
  // 只带 {status, message, url} 的项会被渲染成“文件卡片”，图片显示不出来
  const item = {
    file: file.file,
    isImage: true,
    status: 'uploading',
    message: '上传中...',
    url: null,
  };
  fileList.value = [item];
  try {
    draftAlbumInfo.value.coverUrl = await uploadCover(file.file);
    item.url = absoluteCoverUrl(draftAlbumInfo.value.coverUrl);
    item.status = "done";
    item.message = "上传完成";
    fileList.value = [item];
  } catch (e) {
    item.status = "failed";
    item.message = "上传失败";
    fileList.value = [item];
    showToast("封面上传失败，请重试");
  }
};

// 修改权限
const changePermission = (permissions: number) => {
  showPermissions.value = false;
  resetPermission(permissions);
}

const onUpdatePreferenceConfirm = ({selectedValues}) => {
  const value = selectedValues?.[0] ?? updatePreferenceOptions[0].value;
  draftAlbumInfo.value.updateFrequencyType = value; // 保存选择结果
  // Header 或页面展示中文
  const selected = updatePreferenceOptions.find(item => item.value === value);
  draftAlbumInfo.value.updateFrequencyTypeText = selected?.text || '';
  showUpdatePicker.value = false; // 关闭 Picker
};

const onUpdateVoiceTypeConfirm = ({selectedValues}) => {
  const value = selectedValues?.[0] ?? voiceTypeOptions[0].value;
  draftAlbumInfo.value.voiceType = value; // 保存选择结果
  // Header 或页面展示中文
  const selected = voiceTypeOptions.find(item => item.value === value);
  draftAlbumInfo.value.voiceTypeText = selected?.text || '';
  showUpdateVoicePicker.value = false; // 关闭 Picker
}

const onUpdateContentTypeConfirm = ({selectedValues}) => {
  const value = selectedValues?.[0] ?? contentTypeOptions[0].value;
  draftAlbumInfo.value.contentType = value;
  const selected = contentTypeOptions.find(item => item.value === value);
  draftAlbumInfo.value.contentTypeText = selected?.text || '';
  showUpdateContentTypePicker.value = false;
}

const onUpdateSpeechTypeConfirm = ({selectedValues}) => {
  const value = selectedValues?.[0] ?? speechTypeOptions[0].value;
  draftAlbumInfo.value.speechType = value;
  const selected = speechTypeOptions.find(item => item.value === value);
  draftAlbumInfo.value.speechTypeText = selected?.text || '';
  showUpdateSpeechPicker.value = false;
}

const onUpdateDurationTypeConfirm = ({selectedValues}) => {
  const value = selectedValues?.[0] ?? durationTypeOptions[0].value;
  draftAlbumInfo.value.durationType = value; // 保存选择结果
  // Header 或页面展示中文
  const selected = durationTypeOptions.find(item => item.value === value);
  draftAlbumInfo.value.durationTypeText = selected?.text || '';
  showUpdateDurationPicker.value = false; // 关闭 Picker
}
// 创建专辑
const create = async () => {
  // 防重复点击：请求在途时忽略后续点击，避免连点产生两条专辑或两次保存
  if (submitting.value) return;
  // 知识产权承诺是硬门槛：创建与编辑保存都必须先勾选，否则内容合规无从追溯
  if (!draftAlbumInfo.value.intellectualPromise) {
    promiseError.value = true;
    showToast("请先阅读并勾选《知识产权承诺》");
    document.querySelector(".album-create__promise")?.scrollIntoView({behavior: "smooth", block: "center"});
    return;
  }
  if (isPaid.value && (!draftAlbumInfo.value.price || Number(draftAlbumInfo.value.price) <= 0)) {
    showToast("请填写大于 0 的专辑价格");
    return;
  }
  submitting.value = true;
  try {
  const trialEpisodeCount = Math.min(maxCoveredTrialEpisodes(), maxTrialEpisodes.value);
  draftAlbumInfo.value.trialEpisodeCount = trialEpisodeCount;
  draftAlbumInfo.value.trialType = trialEpisodeCount > 0 ? 'EPISODE' : 'NONE';
  syncTrialStrategyToDraft();

  albumCreate.name = draftAlbumInfo.value.name;
  albumCreate.channelId = draftAlbumInfo.value.channelId;
  albumCreate.coverUrl = draftAlbumInfo.value.coverUrl;
  albumCreate.categoryLevel1Id = draftAlbumInfo.value.categoryLevel1Id;
  albumCreate.categoryLevel1Name = draftAlbumInfo.value.categoryLevel1Name;
  albumCreate.categoryLevel2Id = draftAlbumInfo.value.categoryLevel2Id;
  albumCreate.categoryLevel2Name = draftAlbumInfo.value.categoryLevel2Name;
  albumCreate.categoryLevel3Id = draftAlbumInfo.value.categoryLevel3Id;
  albumCreate.categoryLevel3Name = draftAlbumInfo.value.categoryLevel3Name;
  albumCreate.categoryLevel4Id = draftAlbumInfo.value.categoryLevel4Id;
  albumCreate.categoryLevel4Name = draftAlbumInfo.value.categoryLevel4Name;
  albumCreate.description = draftAlbumInfo.value.description;
  albumCreate.descriptionFont = draftAlbumInfo.value.descriptionFont || 'system';
  albumCreate.sellPoint = draftAlbumInfo.value.sellPoint;
  albumCreate.voiceType=draftAlbumInfo.value.voiceType;
  albumCreate.durationType=draftAlbumInfo.value.durationType;
  albumCreate.updateFrequencyType=draftAlbumInfo.value.updateFrequencyType;
  albumCreate.contentType=draftAlbumInfo.value.contentType || 'audiobook';
  albumCreate.speechType=draftAlbumInfo.value.speechType;
  // 限免仅对收费专辑有意义：免费专辑即使开关被误置，提交时兜底为 false
  albumCreate.isFreeLimit=albumCreate.paid && Boolean(draftAlbumInfo.value.isFreeLimit);
  albumCreate.permissions = draftAlbumInfo.value.permissions;
  albumCreate.company = "";
  albumCreate.copyright = "";
  albumCreate.paid = (draftAlbumInfo.value.feeType || 'FREE') !== 'FREE';
  albumCreate.feeType = draftAlbumInfo.value.feeType || 'FREE';
  albumCreate.price = Number(draftAlbumInfo.value.price || 0);
  albumCreate.priceUnit = 'ALBUM';
  albumCreate.trialType = draftAlbumInfo.value.trialType || 'NONE';
  albumCreate.trialEpisodeCount = trialEpisodeCount;
  albumCreate.trialRule = draftAlbumInfo.value.trialRule;
  albumCreate.onSale = albumCreate.paid;
  albumCreate.original = draftAlbumInfo.value.original;
  albumCreate.intellectualPromise = draftAlbumInfo.value.intellectualPromise;
  albumCreate.attributeValues = attrWithVals.value;
  // 标签按位置对齐后拼成逗号串提交，后端会再归一化一次（去重/限 6 个/单名 15 字）
  albumCreate.tagIds = (tagIds.value || []).join(',');
  albumCreate.tagNames = (tagNames.value || []).join(',');
  // 团队邀请制下，accepted 成员已由弹窗同步到 draftAlbumInfo.creatorTeamMemberIds
  syncTeamToDraft();
  albumCreate.creatorTeamMemberIds = draftAlbumInfo.value.creatorTeamMemberIds;
  // 编辑模式：只提交可编辑字段，避免把列表里的统计数据（播放量/订阅数等）一并回写
  if (isEdit.value) {
    const draft = draftAlbumInfo.value;
    const updatePayload = {
      id: draft.id,
      name: draft.name,
      coverUrl: draft.coverUrl,
      channelId: draft.channelId,
      channelName: draft.channelName,
      categoryLevel1Id: draft.categoryLevel1Id,
      categoryLevel1Name: draft.categoryLevel1Name,
      categoryLevel2Id: draft.categoryLevel2Id,
      categoryLevel2Name: draft.categoryLevel2Name,
      categoryLevel3Id: draft.categoryLevel3Id,
      categoryLevel3Name: draft.categoryLevel3Name,
      categoryLevel4Id: draft.categoryLevel4Id,
      categoryLevel4Name: draft.categoryLevel4Name,
      description: draft.description,
      descriptionFont: draft.descriptionFont || 'system',
      sellPoint: draft.sellPoint,
      voiceType: draft.voiceType,
      durationType: draft.durationType,
      updateFrequencyType: draft.updateFrequencyType,
      contentType: draft.contentType,
      contentTypeText: contentTypeOptions.find(o => o.value === draft.contentType)?.text || '',
      speechType: draft.speechType,
      speechTypeText: speechTypeOptions.find(o => o.value === draft.speechType)?.text || '',
      isFreeLimit: Boolean(draft.isFreeLimit),
      permissions: draft.permissions,
      original: draft.original,
      intellectualPromise: draft.intellectualPromise,
      feeType: draft.feeType || 'FREE',
      paid: (draft.feeType || 'FREE') !== 'FREE',
      price: Number(draft.price || 0),
      priceUnit: 'ALBUM',
      trialType: draft.trialType || 'NONE',
      trialEpisodeCount: draft.trialEpisodeCount || 0,
      trialSeconds: 0,
      trialRule: draft.trialRule,
      attributeValues: attrWithVals.value,
      tagIds: (tagIds.value || []).join(','),
      tagNames: (tagNames.value || []).join(','),
      creatorTeamMemberIds: draft.creatorTeamMemberIds,
    } as Album;
    try {
      await updateAlbum(updatePayload);
    } catch (e: any) {
      // 服务端还有一层合规/资格校验（如承诺未勾选、收费资格失效），把原话透给用户
      showToast(e?.message || "保存失败，请稍后重试");
      return;
    }
    // 驳回后修改重提：后端会把它重新放回待审，文案要说清"已送审"，否则作者以为只是改了资料
    const resubmitted = Number(albumInfo.value?.auditStatus) === 2;
    showToast(resubmitted ? "已重新提交审核" : "保存成功");
    await router.push({name: Pages.myAlbum, replace: true});
    return;
  }
  try {
    await createAlbum(albumCreate);
  } catch (e: any) {
    showToast(e?.message || "创建失败，请稍后重试");
    return;
  }
  await router.push({name: Pages.creativeCenter, replace: true});
  } finally {
    submitting.value = false;
  }
}

// 编辑模式：把已保存的专辑数据回填到草稿
const loadAlbumForEdit = async () => {
  if (!albumId) return;
  if (!albumCreatorMemberId) {
    showToast("缺少专辑创建者信息");
    return;
  }
  showLoading.value = true;
  try {
    await queryAlbum(albumCreatorMemberId, albumId);
    const info = albumInfo.value;
    if (!info || !info.id) {
      showToast("专辑信息加载失败");
      return;
    }
    Object.assign(draftAlbumInfo.value, info);
    draftAlbumInfo.value.feeType = info.feeType || 'FREE';
    draftAlbumInfo.value.paid = draftAlbumInfo.value.feeType !== 'FREE';
    // 后端只存 code，编辑页模板读的是 xxxText / channelName，这里回填展示文案并同步选择器，
    // 否则声音类型/时长类型/更新频率/分类 会显示为空
    const voiceOpt = voiceTypeOptions.find(o => o.value === info.voiceType);
    if (voiceOpt) {
      draftAlbumInfo.value.voiceTypeText = voiceOpt.text;
      selectedVoiceType.value = [voiceOpt.value];
    }
    const durationOpt = durationTypeOptions.find(o => o.value === info.durationType);
    if (durationOpt) {
      draftAlbumInfo.value.durationTypeText = durationOpt.text;
      selectedDurationType.value = [durationOpt.value];
    }
    const freqOpt = updatePreferenceOptions.find(o => o.value === info.updateFrequencyType);
    if (freqOpt) {
      draftAlbumInfo.value.updateFrequencyTypeText = freqOpt.text;
      selectedUpdatePreference.value = [freqOpt.value];
    }
    const ctOpt = contentTypeOptions.find(o => o.value === info.contentType);
    if (ctOpt) {
      draftAlbumInfo.value.contentTypeText = ctOpt.text;
      selectedContentType.value = [ctOpt.value];
    }
    const speechOpt = speechTypeOptions.find(o => o.value === info.speechType);
    if (speechOpt) {
      draftAlbumInfo.value.speechTypeText = speechOpt.text;
      selectedSpeechType.value = [speechOpt.value];
    }
    // 分类：响应带 channelId 但无 channelName，用频道列表补名称并同步弹窗选中态
    const channel = allChannels.value.find((c: any) => String(c.id) === String(info.channelId));
    if (channel) {
      draftAlbumInfo.value.channelName = channel.name;
      selectedChannelId.value = channel.id;
      selectedChannelName.value = channel.name;
    }
    // 收费配置单独存储，回填价格与试听集数
    try {
      const chargeConfig = await queryChargeConfig(albumId);
      if (chargeConfig) {
        draftAlbumInfo.value.price = Number(chargeConfig.price || 0);
        draftAlbumInfo.value.priceUnit = chargeConfig.priceUnit || 'ALBUM';
        draftAlbumInfo.value.trialType = chargeConfig.trialType || 'NONE';
        draftAlbumInfo.value.trialEpisodeCount = chargeConfig.trialEpisodeCount || 0;
        draftAlbumInfo.value.trialSeconds = chargeConfig.trialSeconds || 0;
        draftAlbumInfo.value.trialRule = chargeConfig.trialRule || '';
        // 老配置没有策略 JSON 时，按原来的前 N 集免费回填，保证编辑页显示一致
        const rawRule = chargeConfig.trialRule || (chargeConfig.trialEpisodeCount > 0
            ? JSON.stringify({...createDefaultTrialStrategy(), type: 'FIRST_N',
              firstN: chargeConfig.trialEpisodeCount})
            : '');
        trialStrategy.value = parseTrialStrategy(rawRule);
      }
    } catch (e) {
      // 配置不存在时使用专辑上的默认值
      draftAlbumInfo.value.price = Number(info.price || draftAlbumInfo.value.price || 0);
    }
    attrWithVals.value = info.attributeValues ?? [];
    draftAlbumInfo.value.attributeValues = attrWithVals.value;
    // 标签回填：后端的 id 串允许留空位（自定义标签），这里按名称个数重建对齐关系
    const tagNameList = (info.tagNames || "").split(",").map(name => name.trim()).filter(name => name);
    const tagIdParts = (info.tagIds || "").split(",");
    tagNames.value = tagNameList;
    tagIds.value = tagNameList.map((_, index) => (tagIdParts[index] || "").trim());
    // 创作团队走独立实体 + 邀请制，打开「创作团队」弹窗时再 ensureTeam 懒加载，这里不预取
    if (info.coverUrl) {
      fileList.value = [{
        url: absoluteCoverUrl(info.coverUrl),
        isImage: true,
        status: 'done',
        message: '',
      }];
    }
  } catch (e) {
    showToast("专辑信息加载失败");
  } finally {
    showLoading.value = false;
  }
}

// 非编辑模式下清掉上次留在 localStorage / store 里的草稿和本地选择状态
const resetLocalForm = () => {
  fileList.value = [];
  teamId.value = null;
  teamNameInput.value = "";
  teamAccepted.value = [];
  teamPending.value = [];
  teamUidInput.value = "";
  showTeamPicker.value = false;
  selectedChannelId.value = null;
  selectedChannelName.value = null;
  selectedUpdatePreference.value = [updatePreferenceOptions[0].value];
  selectedVoiceType.value = [voiceTypeOptions[0].value];
  selectedContentType.value = [contentTypeOptions[0].value];
  selectedSpeechType.value = [speechTypeOptions[0].value];
  selectedDurationType.value = [durationTypeOptions[0].value];
  trialStrategy.value = createDefaultTrialStrategy();
  showCategoryDialog.value = false;
  showPermissions.value = false;
  showFeePicker.value = false;
  showQualification.value = false;
  showTrialStrategyPicker.value = false;
  showUpdatePicker.value = false;
  showUpdateVoicePicker.value = false;
  showUpdateContentTypePicker.value = false;
  showUpdateSpeechPicker.value = false;
  showUpdateDurationPicker.value = false;
};

onMounted(async () => {
  if (!isEdit.value) {
    resetDraftAlbum();
    resetLocalForm();
  }
  if (!draftAlbumInfo.value.feeType) {
    draftAlbumInfo.value.feeType = 'FREE';
  }
  await loadQualification();
  allChannels.value = await listAllChannel();
  if (isEdit.value) {
    await loadAlbumForEdit();
  }
})

const onChange = (val: boolean) => {
  albumCreate.intellectualPromise = val;
  if (val) {
    promiseError.value = false;
  }
}
</script>

<style lang="scss" scoped>
.album-create {
  // 本页配色统一走局部变量：全局主题变量当前未注入，会退化成父容器的灰色底
  --hairline: rgba(20, 32, 56, 0.06);
  --ac-primary: #ee5b3f;
  --ac-text: #25272c;
  --ac-text-sub: #8a93a3;
  --ac-text-placeholder: #b9c1cd;
  --ac-inset-bg: #f5f7fb;
  --ac-card-shadow: 0 0.1rem 0.6rem rgba(31, 51, 82, 0.06), 0 0.02rem 0.12rem rgba(31, 51, 82, 0.04);
  min-height: 100vh;
  // 顶部不留白、导航栏通栏：上内边距置 0，左右内边距由 :deep(#head_top) 负边距抵消
  padding: 0 0.6rem 4.8rem;
  // 浅蓝白渐变 + 顶部一层极淡的品牌蓝光晕，替代原来的纯灰底，整体更通透干净
  background-color: #f5f8fc;
  background-image:
          radial-gradient(120% 42% at 50% -6%, rgba(49, 144, 232, 0.16) 0%, rgba(49, 144, 232, 0) 72%),
          linear-gradient(180deg, #f4f8fd 0%, #f8fafd 46%, #f2f5fa 100%);
  background-repeat: no-repeat;
  color: var(--ac-text);
  font-size: $font-size;

  // 导航栏通栏：抵消容器左右内边距，贴顶无留白
  :deep(#head_top) {
    margin: 0 -0.6rem 0.5rem;
  }

  &__card {
    background-color: #fff;
    border-radius: $border-radius-mx;
    margin-bottom: 0.55rem;
    padding: 0 0.9rem;
    overflow: hidden;
    // 白色卡片 + 极轻投影，与浅色底形成清晰层级，不再是通篇一片灰
    box-shadow: var(--ac-card-shadow);
  }

  &__cover {
    padding-top: 0.75rem;
    padding-bottom: 0.85rem;
  }

  &__promise {
    padding: 0.65rem 0.9rem;

    // 未勾选就点「创建」时，整张承诺卡描边提醒，避免用户不知道该改哪里
    &.is-error {
      border: 1px solid rgba(238, 91, 63, 0.45);
      background-color: #fff7f5;
    }
  }

  .sell-point {
    padding: 0 0 0.7rem;

    &__field {
      padding: 0.5rem 0.6rem;
      border-radius: $border-radius;
      background-color: var(--ac-inset-bg);
      border: 1px solid transparent;
      transition: border-color $transition-time-fast;

      &:focus-within {
        border-color: rgba(238, 91, 63, 0.35);
        background-color: #fff;
      }

      :deep(.van-field__control) {
        font-size: $font-size-sm;
        line-height: 1.55;
        color: var(--ac-text);
      }

      :deep(.van-field__control::placeholder) {
        font-size: $font-size-xs;
        color: var(--ac-text-placeholder);
      }
    }

    &__foot {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 0.5rem;
      margin-top: 0.4rem;
    }

    &__suggests {
      display: flex;
      flex-wrap: wrap;
      gap: 0.3rem;
      flex: 1;
      min-width: 0;
    }

    &__chip {
      padding: 0.16rem 0.5rem;
      border-radius: 999px;
      border: 1px dashed rgba(20, 32, 56, 0.14);
      font-size: 0.6rem;
      line-height: 1.5;
      color: #6d7684;
      background-color: #fafbfd;

      &:active {
        color: var(--ac-primary);
        border-color: rgba(238, 91, 63, 0.45);
      }
    }

    &__count {
      flex: none;
      padding-top: 0.16rem;
      font-size: 0.6rem;
      color: var(--ac-text-placeholder);
    }
  }

  .promise-link {
    display: inline-flex;
    align-items: center;
    gap: 0.1rem;
    margin: 0.35rem 0 0 1.15rem;
    font-size: $font-size-xs;
    color: var(--ac-primary);

    .van-icon {
      font-size: 0.6rem;
    }

    &:active {
      opacity: 0.7;
    }
  }

  .promise-required {
    margin: 0.3rem 0 0 1.15rem;
    font-size: 0.6rem;
    color: var(--ac-primary);
  }

  .card-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 0.65rem;

    &__title {
      font-size: $font-size;
      font-weight: 600;
      color: var(--ac-text);
    }

    &__tip {
      font-size: $font-size-xs;
      color: var(--ac-text-sub);
    }
  }

  .cover-trigger {
    width: 4.4rem;
    height: 4.4rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.3rem;
    border: 1px dashed #d6deeb;
    border-radius: $border-radius-md;
    background-color: var(--ac-inset-bg);
    font-size: $font-size-xs;
    color: var(--ac-text-sub);

    .van-icon {
      font-size: 1.1rem;
      color: #b3bcc9;
    }
  }

  :deep(.van-uploader__preview-image) {
    border-radius: $border-radius-md;
  }

  .form-block {
    display: block;
  }

  .form-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.4rem;
    padding: 0.55rem 0;

    // 分隔线只在相邻两行之间出现。原来写 :not(:last-child) 会给「最后一个 form-row」
    // 也画下边框——而「简介」「专辑卖点」「标签」这类卡片里，标题行下面是预览/输入块
    // 而不是另一行，于是标题底下多出一条贯穿全卡的线，把标题和内容割开（截图里那条线）
    // 注意：这里必须写 `+ .form-row` 而不是 `& + &`，后者会展开成
    // `.album-create .form-row + .album-create .form-row`（多插一层祖先），永远匹配不上
    + .form-row {
      border-top: 1px solid var(--hairline);
    }

    &__label {
      flex-shrink: 0;
      width: 3.8rem;
      font-size: $font-size;
      font-weight: 500;
      color: var(--ac-text);
      white-space: nowrap;
    }

    &__value {
      flex: 1;
      min-width: 0;
      text-align: right;
      font-size: $font-size-sm;
      color: var(--ac-text);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;

      &.placeholder {
        color: var(--ac-text-placeholder);
      }
    }

    &__arrow {
      flex-shrink: 0;
      // 兜底把箭头钉在行末：历史上「简介」行有内容时把值区整块移除了，
      // 没有 flex:1 的元素撑开，箭头就贴到标题右边。这里不依赖值区是否存在
      margin-left: auto;
      color: #c2c9d4;

      &--plus {
        font-size: 0.85rem;
      }
    }

    &__input {
      flex: 1;
      min-width: 0;
    }
  }

  :deep(.form-row__input .van-field__control) {
    text-align: right;
    font-size: $font-size-sm;
  }

  .tag-list {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
    padding: 0.15rem 0 0.7rem;
  }

  .tag-item {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    padding: 0.22rem 0.6rem;
    border-radius: 999px;
    font-size: $font-size-xs;
    color: var(--ac-primary);
    background-color: rgba(247, 91, 82, 0.08);
    border: 1px solid rgba(247, 91, 82, 0.22);

    // 胶囊上的 × ：点一下就地删除，命中区放大到 0.9rem 才好点
    &__del {
      font-size: 0.6rem;
      color: rgba(247, 91, 82, 0.75);
      padding: 0.05rem;
    }

    // 「+ 添加」用虚线弱化，避免和已选标签抢注意力
    &--add {
      color: #7c8492;
      background-color: transparent;
      border-style: dashed;
      border-color: #d9e0ea;
    }
  }

  .tag-block {
    &__head {
      align-items: center;
    }

    &__count {
      margin-left: auto;
      font-size: $font-size-xs;
      color: var(--ac-primary);
    }

    &__tip {
      margin: 0;
      padding: 0 0 0.6rem;
      font-size: 0.62rem;
      line-height: 1.5;
      color: var(--ac-text-placeholder, #b0b7c3);
    }
  }

  .remark-preview {
    padding: 0.15rem 0 0.75rem;
    font-size: $font-size-sm;
    line-height: 1.55;
    color: #6d7684;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .album_copyright {
    font-size: $font-size-xs;
    color: var(--ac-text-sub);
    line-height: 1.6;
  }

  .fee-tip {
    margin: 0;
    padding: 0.15rem 0 0.35rem;
    font-size: $font-size-xs;
    line-height: 1.5;
    color: var(--ac-text-sub, #8b93a1);
  }

  &__confirm {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 1000;
    display: flex;
    gap: 0.7rem;
    padding: 0.55rem 0.9rem calc(0.55rem + env(safe-area-inset-bottom));
    background-color: rgba(255, 255, 255, 0.94);
    backdrop-filter: blur(8px);
    border-top: 1px solid rgba(20, 32, 56, 0.06);
    box-shadow: 0 -0.12rem 0.7rem rgba(31, 51, 82, 0.07);

    p {
      flex: 1;
      height: 2.35rem;
      line-height: 2.35rem;
      text-align: center;
      font-size: $font-size;
      font-weight: 500;
      border-radius: 999px;
      transition: opacity $transition-time-fast;

      &:active {
        opacity: 0.8;
      }
    }

    p:first-child {
      color: #4c5866;
      background-color: var(--ac-inset-bg);
    }

    p:last-child {
      color: #fff;
      background-color: var(--ac-primary);
      box-shadow: 0 0.1rem 0.45rem rgba(247, 91, 82, 0.3);
    }

    /* 提交按钮：与原 p 主按钮同款；提交在途禁用并置灰，避免连点重复提交 */
    .album-create__submit {
      flex: 1;
      height: 2.35rem;
      line-height: 2.35rem;
      text-align: center;
      font-size: $font-size;
      font-weight: 500;
      border: 0;
      border-radius: 999px;
      color: #fff;
      background-color: var(--ac-primary);
      box-shadow: 0 0.1rem 0.45rem rgba(247, 91, 82, 0.3);
      transition: opacity $transition-time-fast;
      cursor: pointer;

      &:disabled,
      &.is-loading {
        opacity: 0.55;
        cursor: not-allowed;
      }
    }
  }

  .popup-header {
    position: relative;
    padding: 0.9rem 0 0.7rem;
    text-align: center;
    font-size: $font-size-md;
    font-weight: 600;
    color: var(--ac-text);
    border-bottom: 1px solid var(--hairline);

    &__close {
      position: absolute;
      right: 1rem;
      top: 50%;
      transform: translateY(-50%);
      color: var(--ac-text-sub);
    }
  }

  .popup-body {
    // 高度交给 flex 分配，避免固定高度把底部按钮顶出弹窗
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0.8rem 0.8rem 0.4rem;
  }

  .popup-footer {
    flex: none;
    padding: 0.55rem 0.9rem calc(0.55rem + env(safe-area-inset-bottom));
    background-color: #fff;
  }

  // 分类弹窗：头 / 列表 / 底部按钮三段纵向布局，列表可滚动，按钮常驻可见
  .category-popup {
    --ac-primary: #ee5b3f;
    --ac-text: #25272c;
    --ac-text-sub: #8a93a3;
    display: flex;
    flex-direction: column;
    overflow: hidden;

    .popup-header {
      flex: none;
    }

    :deep(.van-button--primary) {
      background-color: var(--ac-primary);
      border-color: var(--ac-primary);
    }
  }

  :deep(.channel-grid .van-grid-item__content) {
    background-color: transparent;
    padding: 0.35rem;
  }

  .channel-btn {
    width: 100%;
    padding: 0.45rem 0;
    text-align: center;
    font-size: $font-size-sm;
    color: var(--ac-text);
    background-color: var(--ac-inset-bg);
    border-radius: $border-radius;
    border: 1px solid transparent;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;

    &.active {
      color: var(--ac-primary);
      background-color: rgba(247, 91, 82, 0.08);
      border-color: var(--ac-primary);
      font-weight: 500;
    }
  }

  .perm-list {
    padding: 0.5rem 0.9rem;
  }

  .perm-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.85rem 0.2rem;
    font-size: $font-size;
    color: var(--ac-text);
    border-bottom: 1px solid var(--hairline);

    &:last-child {
      border-bottom: none;
    }

    &__check {
      color: var(--ac-primary);
      font-size: 0.9rem;
    }
  }

  // 弹层内的 vant 控件跟随本页品牌色，避免蓝/红混搭
  :deep(.van-button--primary) {
    background-color: var(--ac-primary);
    border-color: var(--ac-primary);
  }

  :deep(.van-switch--on) {
    background-color: var(--ac-primary);
  }

  :deep(.van-checkbox__icon--checked .van-icon) {
    background-color: var(--ac-primary);
    border-color: var(--ac-primary);
  }

  :deep(.van-field__control::placeholder) {
    font-size: $font-size-xs;
    color: var(--ac-text-placeholder);
  }
}
/* 收费设置弹层 */
.charge-popup,
.qualification-popup {
  padding: 0 0.9rem calc(0.9rem + env(safe-area-inset-bottom));
  background: #fff;
}

.popup-header {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 3.2rem;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--ac-text, #1c2533);

  &__close {
    position: absolute;
    right: 0;
    font-size: 1rem;
    color: var(--ac-text-sub, #8b93a1);
  }
}

.fee-option-list {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.fee-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.85rem 0.9rem;
  border: 1px solid rgba(20, 32, 56, 0.08);
  border-radius: 0.75rem;
  background: #fafbfd;
  transition: all 0.2s ease;

  &.active {
    border-color: #ee5b3f;
    background: rgba(247, 91, 82, 0.05);
  }

  &.disabled {
    opacity: 0.55;
  }

  &__main {
    display: flex;
    flex-direction: column;
    gap: 0.18rem;
  }

  &__name {
    display: inline-flex;
    align-items: center;
    gap: 0.24rem;
    font-size: 0.9rem;
    font-weight: 500;
    color: var(--ac-text, #1c2533);
  }

  &__badge {
    padding: 0.02rem 0.28rem;
    border-radius: 0.5rem;
    font-size: 0.6rem;
    font-style: normal;
    font-weight: 600;
    color: #8a5a17;
    background: linear-gradient(135deg, #ffe9bd, #ffd08a);
  }

  &__desc {
    font-size: 0.72rem;
    color: var(--ac-text-sub, #8b93a1);
  }

  &__lock {
    font-size: 0.7rem;
    color: #f0a020;
  }

  &__check {
    color: #ee5b3f;
    font-size: 1.05rem;
  }

  &__lock-icon {
    color: #b9c0cc;
    font-size: 1rem;
  }
}

.qualification-body {
  padding-bottom: 0.3rem;
}

.qualification-tip {
  margin: 0 0 0.8rem;
  font-size: 0.75rem;
  line-height: 1.6;
  color: var(--ac-text-sub, #8b93a1);
}

.qualification-rule {
  padding: 0.7rem 0.8rem;
  margin-bottom: 0.55rem;
  border-radius: 0.65rem;
  background: #f7f9fc;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.4rem;
    font-size: 0.8rem;
    color: var(--ac-text, #1c2533);

    .passed {
      color: #2fb56b;
      font-weight: 500;
    }
  }
}

.qualification-reason {
  margin: 0.7rem 0 0;
  font-size: 0.75rem;
  line-height: 1.6;
  color: #f0a020;

  &.passed {
    color: #2fb56b;
  }
}

.popup-footer {
  padding-top: 0.9rem;
}

.form-row__input {
  flex: 1;
  padding: 0;
  background: transparent;

  :deep(.van-field__control) {
    text-align: right;
    font-size: 0.85rem;
  }
}

.price-unit {
  margin-left: 0.2rem;
  font-size: 0.8rem;
  color: var(--ac-text-sub, #8b93a1);
}

.fee-stepper {
  margin-left: auto;
}

.form-row--clickable {
  cursor: pointer;
}

/* 试听引流策略弹层 */
.trial-popup {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0 0.9rem calc(0.9rem + env(safe-area-inset-bottom));
  background: #fff;

  .popup-header {
    flex: none;
  }

  :deep(.van-button--primary) {
    background-color: #ee5b3f;
    border-color: #ee5b3f;
  }
}

.trial-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0.8rem 0;
}

.trial-options {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.trial-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.7rem 0.8rem;
  border: 1px solid rgba(20, 32, 56, 0.08);
  border-radius: 0.7rem;
  background: #fafbfd;

  &.active {
    border-color: #ee5b3f;
    background: rgba(247, 91, 82, 0.05);
  }

  &__main {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }

  &__name {
    font-size: 0.9rem;
    font-weight: 500;
    color: #25272c;
  }

  &__desc {
    font-size: 0.72rem;
    color: #8b93a1;
  }

  &__check {
    color: #ee5b3f;
    font-size: 1rem;
  }
}

.trial-config {
  margin-top: 0.9rem;
  padding: 0.8rem;
  border-radius: 0.7rem;
  background: #f7f9fc;

  &__block + &__block {
    margin-top: 0.8rem;
  }

  &__hint {
    margin: 0 0 0.7rem;
    font-size: 0.72rem;
    line-height: 1.5;
    color: #8b93a1;
  }

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 2.2rem;
    font-size: 0.85rem;
    color: #25272c;

    & + & {
      border-top: 1px solid rgba(20, 32, 56, 0.06);
    }
  }

  &__locked {
    margin: 0.8rem 0 0;
    font-size: 0.75rem;
    color: #f0a020;
  }
}

.trial-quick {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-bottom: 0.7rem;

  &__item {
    padding: 0.3rem 0.7rem;
    border: 1px solid rgba(20, 32, 56, 0.1);
    border-radius: 999px;
    background: #fff;
    font-size: 0.75rem;
    color: #4c5866;

    &.active {
      border-color: #ee5b3f;
      color: #ee5b3f;
      background: rgba(247, 91, 82, 0.06);
    }
  }
}

.weekly-rule {
  padding: 0.7rem;
  border-radius: 0.6rem;
  background: #fff;

  & + & {
    margin-top: 0.6rem;
  }

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.5rem;
    font-size: 0.8rem;
    font-weight: 500;
    color: #25272c;

    .van-icon {
      color: #a6afbd;
      font-size: 0.9rem;
    }
  }
}

.weekly-days {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-bottom: 0.5rem;

  &__item {
    padding: 0.25rem 0.5rem;
    border: 1px solid rgba(20, 32, 56, 0.1);
    border-radius: 0.4rem;
    background: #f7f9fc;
    font-size: 0.72rem;
    color: #6d7684;

    &.active {
      border-color: #ee5b3f;
      color: #ee5b3f;
      background: rgba(247, 91, 82, 0.06);
    }
  }
}

.weekly-range {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.75rem;
  color: #8b93a1;
}

.weekly-add {
  width: 100%;
  margin-top: 0.6rem;
  padding: 0.5rem;
  border: 1px dashed #d6deeb;
  border-radius: 0.6rem;
  background: transparent;
  font-size: 0.78rem;
  color: #6d7684;
}

/* 知识产权承诺弹层 */
.promise-popup {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0 0.9rem calc(0.9rem + env(safe-area-inset-bottom));
  background: #fff;

  .popup-header {
    flex: none;
  }

  :deep(.van-button--primary) {
    background-color: #ee5b3f;
    border-color: #ee5b3f;
  }
}

.promise-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0.2rem 0 0.6rem;

  &__lead {
    margin: 0 0 0.7rem;
    font-size: 0.72rem;
    line-height: 1.6;
    color: #8b93a1;
  }

  &__item {
    padding: 0.65rem 0.75rem;
    margin-bottom: 0.5rem;
    border-radius: 0.65rem;
    background: #f7f9fc;

    h4 {
      margin: 0 0 0.3rem;
      font-size: 0.78rem;
      font-weight: 600;
      color: #25272c;
    }

    p {
      margin: 0;
      font-size: 0.72rem;
      line-height: 1.7;
      color: #5b6b83;
    }
  }
}

/* 创作团队：卡片内 chips */.team-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  padding: 0 0 0.6rem;
}

.team-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.24rem;
  padding: 0.16rem 0.5rem 0.16rem 0.16rem;
  border-radius: 999px;
  background: var(--ac-inset-bg, #f5f7fb);
  font-size: 0.72rem;
  color: var(--ac-text, #25272c);

  &__avatar {
    width: 1.2rem;
    height: 1.2rem;
    border-radius: 50%;
    object-fit: cover;
    background: #e6ebf2;
  }

  &__name {
    max-width: 5.5rem;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__x {
    font-size: 0.72rem;
    color: #98a2b3;
  }
}

/* 创作团队弹层 */
.team-popup {
  display: flex;
  flex-direction: column;
  overflow: hidden;

  .popup-header {
    flex: none;
  }
}

.team-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0.6rem 0.9rem;
}

.team-tip {
  margin: 0.5rem 0 0.2rem;
  font-size: 0.72rem;
  line-height: 1.5;
  color: var(--ac-text-sub, #8a93a3);
}

.team-loading {
  display: flex;
  justify-content: center;
  padding: 2rem 0;
}

.team-tag {
  margin-left: 0.3rem;
  padding: 0.04rem 0.28rem;
  border-radius: 999px;
  font-size: 0.6rem;
  font-weight: 400;
  color: #ee5b3f;
  background: rgba(247, 91, 82, 0.1);

  &--pending {
    color: #ff9a45;
    background: rgba(255, 154, 69, 0.12);
  }
}

.team-list {
  margin-top: 0.5rem;

  &__head {
    padding: 0.2rem 0 0.4rem;
    font-size: 0.72rem;
    color: #98a2b3;
  }
}

.team-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.55rem 0;
  border-bottom: 1px solid var(--hairline, rgba(20, 32, 56, 0.06));

  &:last-child {
    border-bottom: none;
  }

  &__avatar {
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    object-fit: cover;
    background: #e6ebf2;
    flex: none;
  }

  &__info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;

    b {
      font-size: 0.85rem;
      font-weight: 500;
      color: var(--ac-text, #25272c);
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }

    i {
      font-style: normal;
      font-size: 0.68rem;
      color: #98a2b3;
    }

    i.team-row__remark {
      margin-top: 0.1rem;
      color: #5b6b83;
      word-break: break-all;
    }
  }

  &__del {
    flex: none;
    font-size: 1rem;
    color: #c2c9d4;
  }
}
</style>