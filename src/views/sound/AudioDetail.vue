<template>
  <div class="audio-page">
    <HeaderTop go-back="true" variant="brand" :head-title="'声音详情'">
      <template #actions>
        <van-icon class="head-action" name="arrow-down" @click="handleMinimize"/>
        <van-icon class="head-action" name="share-o" @click="handleShare"/>
      </template>
    </HeaderTop>

    <div v-if="loading" class="audio-loading">
      <van-loading size="1.1rem">加载中…</van-loading>
    </div>

    <!-- 作品不可见：作者内容转码完成前仅作者本人可见，其他人给明确空态而非半坏页面 -->
    <div v-else-if="mediaUnavailable" class="audio-unavailable">
      <van-empty image="default" description="作品不存在或暂不可见"/>
      <van-button size="small" round @click="router.push('/')">返回首页</van-button>
    </div>

    <template v-else>
      <!-- ① 顶部播放区：封面 + 标题 + 文字稿 -->
      <section class="stage">
        <!-- 沉浸封面铺底：封面图放大模糊做背景，叠浅色遮罩保证文字可读 -->
        <div class="stage__bg" :style="{backgroundImage: `url(${coverUrl})`}"></div>
        <!-- 点赞飘屏气泡层：从封面区向上飘出，不拦截点击 -->
        <div class="bubble-layer">
          <span v-for="b in bubbles" :key="b.id" class="bubble" :style="{left: b.left + '%'}">{{ b.emoji }}</span>
        </div>
        <div class="stage__top">
          <div class="stage__cover" :class="{'is-playing': playing}">
            <img :src="coverUrl" alt="封面"/>
            <!-- 封面浮层弹幕：按音频已有弹幕循环横飘，无弹幕不占位 -->
            <div v-if="barrageList.length" class="cover-barrage">
              <div class="cover-barrage__track">
                <span
                  v-for="(b, i) in barrageList"
                  :key="b.id || i"
                  class="cover-barrage__item"
                  :style="barrageItemStyle(b)"
                >{{ b.content }}</span>
              </div>
            </div>
          </div>
          <div class="stage__meta">
            <h1 class="stage__title">{{ media.title || '未命名声音' }}</h1>
            <p class="stage__album" v-if="media.albumName">
              <van-icon name="music-o"/>{{ media.albumName }}
              <!-- 标题行内联收藏：与下方作者卡「收藏专辑」共用同一订阅状态，减少一次跳转 -->
              <button
                  type="button"
                  class="stage__fav"
                  :class="{'is-on': subscribed}"
                  :disabled="subscribeLoading"
                  @click="toggleSubscribe"
              >
                <van-icon :name="subscribed ? 'star' : 'star-o'"/>
                <span>{{ subscribed ? '已收藏' : '收藏' }}</span>
              </button>
            </p>
            <div class="stage__stats">
              <span><van-icon name="play-circle-o"/>{{ numberFormat(media.playCount || 0) }}</span>
              <span><van-icon name="comment-o"/>{{ numberFormat(media.commentCount || 0) }}</span>
              <span><van-icon name="like-o"/>{{ numberFormat(media.praisedCount || 0) }}</span>
              <!-- 实时在听人数：后端按音频维度计数，未取到则不展示，避免显示 0 误导 -->
              <span v-if="listenerCount > 0" class="stage__online">
                <van-icon name="eye-o"/>{{ numberFormat(listenerCount) }} 在听
              </span>
            </div>
          </div>
        </div>

        <!-- 文字稿（音频转写结果） -->
        <div class="transcript" :class="{'is-open': showTranscript}" ref="transcriptRef">
          <div class="transcript__head">
            <span>文字稿</span>
            <span class="transcript__hint">{{ transcriptHint }}</span>
          </div>

          <div v-if="!showTranscript" class="transcript__teaser">
            {{ transcript[activeLine]?.text || transcriptEmptyText }}
          </div>

          <div v-else-if="transcriptLoading && !transcript.length" class="transcript__state">
            <van-loading size="0.8rem"/>
            <span>正在获取文字稿…</span>
          </div>

          <div v-else-if="isTranscribing" class="transcript__state">
            <van-loading size="0.8rem"/>
            <span>AI 正在转写这段音频，完成后自动刷新</span>
          </div>

          <div v-else-if="transcriptStatus === TRANSCRIPT_STATUS.FAILED" class="transcript__state">
            <span>文字稿生成失败{{ transcriptErrorText }}</span>
          </div>

          <div v-else-if="!transcript.length" class="transcript__state">
            <span>{{ transcriptEmptyText }}</span>
          </div>

          <div v-else class="transcript__body">
            <p
                v-for="(line, index) in transcript"
                :key="index"
                class="transcript__line"
                :class="{'is-active': index === activeLine}"
                @click="seekTo(line.start)"
            >
              <em class="transcript__time">{{ formatTime(line.start) }}</em>
              {{ line.text }}
            </p>
          </div>
        </div>

        <!-- 工具行：下载 / 倍速 / 弹字幕 / 评论 -->
        <div class="toolbar">
          <button type="button" class="toolbar__item" @click="handleDownload">
            <van-icon name="down"/>
            <span>下载</span>
          </button>
          <button type="button" class="toolbar__item" @click="showSpeed = true">
            <van-icon name="setting-o"/>
            <span>{{ speedLabel }}</span>
          </button>
          <button type="button" class="toolbar__item" :class="{active: showTranscript}" @click="toggleTranscript">
            <van-icon name="font-o"/>
            <span>弹字幕</span>
          </button>
          <!-- 点赞：图标名必须用 vant 真正内置的 like / like-o，
               写 heart / heart-o 不会报错但渲染为空，这一格就只剩文字，和旁边六格对不上 -->
          <button
              type="button"
              class="toolbar__item"
              :class="{active: praised}"
              :disabled="praiseBusy"
              @click="togglePraise"
          >
            <van-icon :name="praised ? 'like' : 'like-o'"/>
            <span>{{ praised ? '已赞' : '点赞' }}</span>
          </button>
          <button type="button" class="toolbar__item" @click="showComment = true">
            <van-icon name="comment-o"/>
            <span>评论</span>
          </button>
          <!-- 稍后再看：与作品详情页同一条链路，加入后可在 /watchLater 列表找到 -->
          <button type="button" class="toolbar__item" :class="{active: inWatchLater}" @click="toggleWatchLater">
            <van-icon :name="inWatchLater ? 'clock-o' : 'clock'"/>
            <span>稍后看</span>
          </button>
          <!-- 边听边记：把当前播放位置钉进笔记，之后能跳回这一段 -->
          <button type="button" class="toolbar__item" @click="openNoteComposer">
            <van-icon name="edit"/>
            <span>记笔记</span>
          </button>
        </div>

        <!-- 进度 -->
        <div class="progress">
          <span class="progress__time">{{ formatTime(currentTime) }}</span>
          <input
              class="progress__range"
              type="range"
              min="0"
              max="1000"
              :value="seekValue"
              @input="onSeek"
          />
          <span class="progress__time">{{ formatTime(duration) }}</span>
        </div>

        <!-- 付费提示：未解锁时把「为什么听不了、怎么解锁」说清楚，而不是只给一个空播放器 -->
        <!-- 试听/付费转化条：试听态提示剩余时长与引流，锁定态给明确解锁入口；价格与方式取鉴权结果 -->
        <div v-if="paywallNotice" class="paywall-tip" :class="{'paywall-tip--trial': trialMode}">
          <van-icon :name="trialMode ? 'volume-o' : 'lock'"/>
          <div class="paywall-tip__main">
            <span class="paywall-tip__text">{{ paywallNotice }}</span>
            <span v-if="paywallPriceLabel" class="paywall-tip__price">{{ paywallPriceLabel }}</span>
          </div>
          <button type="button" class="paywall-tip__btn" @click="showPaywall = true">
            {{ paywallCtaText }}
          </button>
        </div>

        <!-- 控制行：播放列表 / 上一曲 / 快退 / 播放 / 快进 / 下一曲 / 定时 -->
        <div class="controls">
          <button type="button" class="controls__mini" @click="openPlaylist">
            <van-icon name="bars"/>
            <span>列表</span>
          </button>
          <!-- 上一曲/下一曲走全局播放器的播放列表（与自动连播、列表弹层同一份数据），单集或列表为空时禁用 -->
          <button
              type="button"
              class="controls__track controls__track--prev"
              :disabled="!canSwitchTrack"
              aria-label="上一曲"
              @click="playPrevTrack"
          >
            <van-icon name="play"/>
          </button>
          <button type="button" class="controls__step controls__step--back" @click="skip(-15)">
            <van-icon name="play"/>
            <em>15</em>
          </button>
          <button type="button" class="controls__main" :class="{'controls__main--locked': isLocked}" @click="togglePlay">
            <van-icon :name="isLocked ? 'lock' : (playing ? 'pause' : 'play')"/>
          </button>
          <button type="button" class="controls__step" @click="skip(15)">
            <van-icon name="play"/>
            <em>15</em>
          </button>
          <button
              type="button"
              class="controls__track"
              :disabled="!canSwitchTrack"
              aria-label="下一曲"
              @click="playNextTrack"
          >
            <van-icon name="play"/>
          </button>
          <button type="button" class="controls__mini" @click="showTimer = true">
            <van-icon name="clock-o"/>
            <span>{{ timerText }}</span>
          </button>
        </div>

        <!-- 底部会员/购买转化条：仅锁定且可引导解锁时常驻展示；试听片段不重复弹强转化 -->
        <div v-if="isLocked && payableUnlock" class="member-promo" @click="showPaywall = true">
          <div class="member-promo__info">
            <span class="member-promo__tag">{{ promoFeeLabel }}</span>
            <span class="member-promo__title">{{ promoTitle }}</span>
          </div>
          <span class="member-promo__cta">{{ promoCta }}</span>
        </div>

        <p v-if="!audioSrc && !isLocked" class="stage__tip">该作品暂未生成可播放的音源</p>
      </section>

      <!-- ② 作者与收益：专辑入口 + 收藏 / 投票 / 打赏 -->
      <section v-if="albumInfo" class="card author-card">
        <div class="card__head">
          <h2>本期作者</h2>
          <span class="card__sub" @click="goStreamer()">{{ authorName }}<van-icon name="arrow"/></span>
        </div>

        <div class="author-album" @click="goAlbum">
          <img class="author-album__cover" :src="albumInfo.coverUrl || nofaceImage" alt="专辑封面"/>
          <div class="author-album__info">
            <h3>{{ albumInfo.name }}</h3>
            <p class="author-album__meta">
              <span>{{ numberFormat(albumInfo.viewsCount) }} 播放</span>
              <span>{{ numberFormat(albumInfo.subscriptionCount) }} 订阅</span>
              <span>{{ feeLabel }}</span>
            </p>
          </div>
          <van-icon class="author-album__arrow" name="arrow"/>
        </div>

        <div class="earn-row">
          <button
              type="button"
              class="earn"
              :class="{'is-on': subscribed}"
              :disabled="subscribeLoading"
              @click="toggleSubscribe"
          >
            <van-icon :name="subscribed ? 'star' : 'star-o'"/>
            <span>{{ subscribed ? '已收藏' : '收藏专辑' }}</span>
          </button>
          <button type="button" class="earn" @click="openVote">
            <van-icon name="good-job-o"/>
            <span>投票</span>
          </button>
          <!-- 自己的作品不能给自己打赏：与后端下单校验口径一致，本人直接隐藏入口，不展示打赏操作 -->
          <button v-if="!isSelfCreator" type="button" class="earn" @click="openTip">
            <van-icon name="gift-o"/>
            <span>打赏</span>
          </button>
        </div>

        <!-- 打赏有疑问（到账、金额、能不能退）从这里进线：带 entry-source=reward_detail，
             后端加载打赏技能，口径是「默认不退，只有误充/诱导等可申诉」，不会答成商品退货 -->
        <p v-if="!isSelfCreator" class="author-service" @click="showChat = true">
          打赏或到账有疑问？<span>联系客服</span>
        </p>
      </section>

      <!-- ②.5 打赏记录：作者私有可见，其他人（含打赏人本人）不展示该卡片 -->
      <section v-if="rewardRecords.length" class="card">
        <div class="card__head">
          <h2>打赏记录</h2>
          <span class="card__sub">
            共 {{ rewardTotalCount }} 笔<template v-if="hasRewardTotalAmount"> · ¥{{ rewardTotalAmount }}</template>
          </span>
        </div>
        <ul class="reward-list">
          <li v-for="(item, idx) in rewardRecords" :key="`${item.memberId}-${idx}`" class="reward-row">
            <span class="reward-row__name">{{ item.nickname || '匿名听友' }}<em v-if="item.mine" class="reward-row__me">我</em></span>
            <span class="reward-row__amt" :class="{ 'reward-row__amt--hidden': !hasRewardAmount(item) }">
              {{ hasRewardAmount(item) ? `¥${item.amount}` : '已打赏' }}
            </span>
            <span class="reward-row__time">{{ item.createTime }}</span>
          </li>
        </ul>
      </section>

      <!-- ③ 主播的好伙伴：横向排列 -->
      <section v-if="partners.length" class="card">
        <div class="card__head">
          <h2>主播的好伙伴</h2>
          <span class="card__sub">{{ partners.length }} 位</span>
        </div>
        <div class="partner-scroll">
          <div
              v-for="item in partners"
              :key="item.memberId"
              class="partner"
              @click="goStreamer(item.memberId)"
          >
            <img :src="item.coverUrl || nofaceImage" :alt="item.nickname"/>
            <p class="partner__name">{{ item.nickname }}</p>
            <p class="partner__meta">{{ item.albumCount }} 张专辑</p>
          </div>
        </div>
      </section>

      <!-- ④ 专辑的其他作品 -->
      <section v-if="albumOthers.length" class="card">
        <div class="card__head">
          <h2>专辑的其他作品</h2>
          <span class="card__sub card__sub--link" @click.stop="openPlaylist">
            全部 {{ playlist.length }} 集
            <van-icon name="arrow"/>
          </span>
        </div>
        <div
            v-for="item in albumOthers"
            :key="item.id"
            class="series"
            @click="switchMedia(item)"
        >
          <img :src="item.coverUrl || nofaceImage" alt="封面"/>
          <div class="series__info">
            <p class="series__title">{{ item.title || '未命名声音' }}</p>
            <p class="series__meta">
              <span>{{ formatTime((item.durationInMs || 0) / 1000) }}</span>
              <span>{{ numberFormat(item.playCount) }} 播放</span>
            </p>
          </div>
          <van-icon name="play-circle-o" class="series__play"/>
        </div>
      </section>

      <!-- ⑤ 同系列作品 -->
      <section v-if="otherAlbums.length" class="card">
        <div class="card__head">
          <h2>同系列作品</h2>
          <span class="card__sub">主播的其他专辑</span>
        </div>
        <div class="album-scroll">
          <div
              v-for="item in otherAlbums"
              :key="item.id"
              class="album-mini"
              @click="goOtherAlbum(item)"
          >
            <img :src="item.coverUrl || nofaceImage" alt="专辑封面"/>
            <p class="album-mini__name">{{ item.name }}</p>
            <p class="album-mini__meta">{{ numberFormat(item.viewsCount) }} 播放</p>
          </div>
        </div>
      </section>

      <!-- ⑥ 单集信息：元数据，沉到页尾 -->
      <section class="card">
        <div class="card__head">
          <h2>单集信息</h2>
          <span class="card__sub">{{ episodeIndexLabel }}</span>
        </div>
        <p class="card__text">{{ media.description || '作者还没有填写简介' }}</p>
        <div class="meta-row">
          <span>发布时间</span>
          <span>{{ media.createTime ? formatDate(media.createTime, 'yyyy-MM-dd hh:mm') : '-' }}</span>
        </div>
        <div class="meta-row">
          <span>单集编号</span>
          <span>{{ media.id }}</span>
        </div>
        <div v-if="media.albumName" class="meta-row">
          <span>所属专辑</span>
          <span>{{ media.albumName }}</span>
        </div>
      </section>
    </template>

    <!-- 右侧红包福利挂件：独立广告位，无投放不渲染 -->
    <button v-if="rewardAd" type="button" class="reward-widget" @click="onRewardAdClick">
      <img v-if="rewardAd.content && /^https?:\/\//i.test(rewardAd.content)" :src="rewardAd.content" alt="福利"/>
      <van-icon v-else name="gift-o"/>
      <span class="reward-widget__text">{{ rewardAd.name || '福利' }}</span>
    </button>

    <!-- 评论 -->
    <van-popup v-model:show="showComment" teleport="body" position="bottom" round :style="{height: '78%'}">
      <div class="comment-sheet">
        <div class="comment-sheet__head">
          <span>评论 {{ numberFormat(media.commentCount || 0) }}</span>
          <van-icon name="cross" @click="showComment = false"/>
        </div>
        <div class="comment-sheet__body">
          <CommentList :mediaId="mediaId" :mediaCreatorMemberId="creatorMemberId"/>
        </div>
      </div>
    </van-popup>

    <!-- 投票：teleport 到 body 脱离详情页嵌套容器，maxHeight 限高避免窄屏被视口底边裁掉 -->
    <van-popup v-model:show="showVote" teleport="body" position="bottom" round :style="{maxHeight:'80%', transform:'none'}">
      <div class="sheet">
        <p class="sheet__title">支持主播，投上一票</p>
        <!-- 投票为单选：纵向列表每行一项，右侧 radio 勾选；点按即提交（复用 vote 内的幂等/防重校验） -->
        <div class="vote-list">
          <div
              v-for="option in voteOptions"
              :key="option.optionKey"
              class="vote-item"
              :class="{'is-voted': myVoteOptionKey === option.optionKey, 'is-disabled': voting || !!myVoteOptionKey}"
              @click="vote(option)"
          >
            <span class="vote-item__label">{{ option.label }}</span>
            <span class="vote-item__right">
              <span class="vote-item__count">{{ option.count }}票</span>
              <van-radio
                  :name="option.optionKey"
                  :model-value="myVoteOptionKey"
                  checked-color="#ee5b3f"
                  :disabled="voting || !!myVoteOptionKey"
              />
            </span>
          </div>
        </div>
        <p class="sheet__note">
          {{ myVoteOptionKey ? '今天已投过，明天可以再投 1 票' : `每人每天可投 1 票，今日已有 ${voteTodayCount} 票` }}
        </p>
      </div>
    </van-popup>

    <!-- 打赏：本人作品不展示，弹层一并隐藏避免残留；teleport 到 body + 限高，窄屏不被视口裁切 -->
    <van-popup v-if="!isSelfCreator" v-model:show="showTip" teleport="body" position="bottom" round :style="{maxHeight:'80%', transform:'none'}">
      <div class="sheet sheet--tip">
        <p class="sheet__title">打赏作者</p>
        <div class="tip__amounts">
          <button
              v-for="amount in tipAmounts"
              :key="amount"
              type="button"
              class="tip__amount"
              :class="{'is-active': tipAmount === amount}"
              @click="selectTipAmount(amount)"
          >
            {{ amount }}元
          </button>
        </div>
        <button type="button" class="tip__submit" :disabled="tipping" @click="sendTip">
          {{ tipping ? '支付处理中...' : `打赏 ${tipAmount} 元` }}
        </button>
        <p class="sheet__note">打赏金额扣除平台服务费后结算给作者，会记入作者创作收益</p>
      </div>
    </van-popup>

    <!-- 倍速 -->
    <van-popup v-model:show="showSpeed" teleport="body" position="bottom" round :style="{maxHeight:'80%', transform:'none'}">
      <div class="sheet">
        <p class="sheet__title">播放倍速</p>
        <button
            v-for="item in speeds"
            :key="item"
            type="button"
            class="sheet__item"
            :class="{'is-active': item === currentSpeed}"
            @click="setSpeed(item)"
        >
          {{ item }}x
        </button>
      </div>
    </van-popup>

    <!-- 播放列表：外层限高，内部 .sheet__scroll 自行滚动 -->
    <van-popup v-model:show="showPlaylist" teleport="body" position="bottom" round :style="{maxHeight:'80%', transform:'none'}">
      <div class="sheet sheet--list">
        <p class="sheet__title">播放列表（{{ playlist.length }}）</p>
        <div class="sheet__scroll">
          <div
              v-for="item in playlist"
              :key="item.id"
              class="sheet__row"
              :class="{'is-active': String(item.id) === mediaId}"
              @click="switchMedia(item)"
          >
            <span class="sheet__index">{{ String(item.id) === mediaId ? '播放中' : '' }}</span>
            <span class="sheet__name">{{ item.title || '未命名声音' }}</span>
            <span class="sheet__time">{{ formatTime((item.durationInMs || 0) / 1000) }}</span>
          </div>
        </div>
      </div>
    </van-popup>

    <!-- 定时 -->
    <van-popup v-model:show="showTimer" teleport="body" position="bottom" round :style="{maxHeight:'80%', transform:'none'}">
      <div class="sheet">
        <p class="sheet__title">定时关闭</p>
        <button
            v-for="item in timerOptions"
            :key="item.minutes"
            type="button"
            class="sheet__item"
            :class="{'is-active': timerMinutes === item.minutes}"
            @click="setTimer(item.minutes)"
        >
          {{ item.label }}
        </button>
        <p class="sheet__note" v-if="timerRemain > 0">将在 {{ formatTime(timerRemain) }} 后停止播放</p>
      </div>
    </van-popup>

    <!-- 边听边记：记录当前播放位置，保存到创作中心-笔记 -->
    <NoteQuickComposer
        v-model:show="noteComposerVisible"
        :media-id="mediaId"
        :media-title="media.title"
        :album-id="albumId"
        :media-type="1"
        :note-time-in-ms="noteTimeInMs"
    />

    <!-- 付费墙：会员畅听为主，单张购买仅作补充说明 -->
    <AlbumPaywallSheet
        v-model:show="showPaywall"
        :album-name="albumInfo?.name"
        :cover-url="albumInfo?.coverUrl"
        :album-id="albumId"
        :creator-member-id="creatorMemberId"
        :fee-type="paywallFeeType"
        :price="paywallPrice"
        :reason="paywallReason"
        :episode-label="episodeIndexLabel"
        scene="player_trial_end"
        :promo-id="String(route.query.promoId || '')"
        :hook-type="playAuth?.hookType"
        :price-cents="playAuth?.priceCents"
        @purchased="onAlbumPurchased"
    />

    <!-- 打赏/到账问题的客服弹层：带音频名与专辑名，客服进来就能对上具体作品 -->
    <CustomerChatPopup
        v-model:show="showChat"
        entry-source="reward_detail"
        order-type="REWARD"
        :product-name="media?.title"
        :product-img-url="albumInfo?.coverUrl"
    />
  </div>
</template>

<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, ref, watch} from 'vue'
import {useRoute, useRouter} from 'vue-router'
import {closeToast, showLoadingToast, showToast} from 'vant'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'
import CommentList from '@/views/sound/comment/CommentList.vue'
import CustomerChatPopup from '@/views/order/components/CustomerChatPopup.vue'
import NoteQuickComposer from '@/components/note/NoteQuickComposer.vue'
import {useVideoStore} from '@/stores/video_store.ts'
import {useAlbumStore} from '@/stores/album_store.ts'
import {useNumberFormat} from '@/utils/number.ts'
import {formatDate} from '@/utils/date.ts'
import {openCashier, watchPaymentReturn} from '@/utils/pay.ts'
import {cacheAudioFromUrl, hasOfflineTrack} from '@/utils/offline_cache'
import {useQueryAlbum} from '@/api/creation/album_api.ts'
import AlbumPaywallSheet from '@/components/paywall/AlbumPaywallSheet.vue'
import type {AlbumPlayAuth} from '@/models/charge.ts'
import {
  useCancelAlbumSubscription,
  useCreateAlbumSubscription,
  useIsSubscribed,
} from '@/api/creation/album_subscription_api.ts'
import {useLoadStreamerProfile, useLoadStreamerSourceAlbums} from '@/api/creation/streamer_api.ts'
import {reportOnlineHeartbeat} from '@/api/creation/video_api.ts'
import {useListBarrage} from '@/api/creation/barrage_api.ts'
import type {MediaBarrage} from '@/models/barrage.ts'
import {useAddPraised, useCancelPraised, useIsPraised} from '@/api/creation/praised_api.ts'
import {fetchAdsBySlot, reportAdClick, type AdItem} from '@/api/ad/ad_api.ts'
import {
  aggregateStreamers,
  fillStreamerAvatars,
  pickStreamerPartners,
  type StreamerSummary,
} from '@/utils/streamer.ts'
import {useQueryTranscript} from '@/api/creation/transcript_api.ts'
import {
  parseTranscriptSegments,
  TRANSCRIPT_STATUS,
  type MediaTranscript
} from '@/models/media_transcript.ts'
import type {MediaData} from '@/models/media.ts'
import type {Album} from '@/models/album.ts'
import nofaceImage from '@/assets/images/noface.gif'
import {reportProgress} from '@/api/learn/learn_api.ts'
import {useLearnStore} from '@/stores/learn_store.ts'
import {useAudioPlayerStore} from '@/stores/audio_player_store.ts'
import {usePayStore} from '@/stores/pay_store.ts'
import {useSubmitVote, useVoteStat, type MediaVoteStat, type VoteOptionStat} from '@/api/creation/vote_api.ts'
import {newRewardRequestId, useCreateRewardOrder, useRewardRecords, type RewardRecord} from '@/api/order/reward_api.ts'
import {useAddWatchLater, useRemoveWatchLater, useWatchLaterCheck, watchLaterConsumedIds} from '@/api/member/watch_later_api.ts'
import {useProfileStore} from '@/stores/member_store.ts'

const route = useRoute()
const router = useRouter()
const videoStore = useVideoStore()
const albumStore = useAlbumStore()
const learnStore = useLearnStore()
const player = useAudioPlayerStore()
const payStore = usePayStore()
const numberFormat = useNumberFormat

const mediaId = computed(() => String(route.query.mediaId || ''))
const creatorMemberId = computed(() => String(route.query.creatorMemberId || ''))
const albumId = computed(() => String(route.query.albumId || ''))

// ------------------------------ 儿童学习进度上报 ------------------------------
// 从课程页跳进来时会带上 curriculumId/itemId/startAt，据此做断点续播与学习时长上报
const learnItemId = computed(() => Number(route.query.itemId) || 0)
const learnCurriculumId = computed(() => Number(route.query.curriculumId) || 0)
const learnStartAtMs = computed(() => Number(route.query.startAt) || 0)
const inLearnMode = computed(() => learnItemId.value > 0)

let listenedSeconds = 0
let lastSampleTime = 0
let lastReportAt = 0
let learnResumed = false
let learnReplayCount = 0

async function reportLearnProgress(finished = 0) {
  if (!inLearnMode.value) return
  const childId = learnStore.currentChild?.id
  if (!childId) return
  const listenSec = Math.round(listenedSeconds)
  if (!finished && listenSec < 5) return
  resetLearnCounters()
  try {
    await reportProgress({
      childId,
      curriculumId: learnCurriculumId.value || undefined,
      itemId: learnItemId.value,
      albumId: Number(albumId.value) || undefined,
      mediaId: Number(mediaId.value) || undefined,
      positionMs: Math.round(player.currentTime * 1000),
      listenSec,
      finished,
      replay: learnReplayCount,
    })
  } catch (e) {
    // 学习进度上报失败不影响播放
  }
}

function resetLearnCounters() {
  listenedSeconds = 0
  learnReplayCount = 0
  lastReportAt = Date.now()
}

function sampleLearnTime() {
  const position = player.currentTime
  if (!inLearnMode.value || !player.playing) {
    lastSampleTime = position
    return
  }
  const delta = position - lastSampleTime
  // 拖动进度条会产生大跳变，只累计正常播放增量
  if (delta > 0 && delta < 5) listenedSeconds += delta
  lastSampleTime = position
  if (listenStoreReady() && Date.now() - lastReportAt > 30000) {
    reportLearnProgress(0)
  }
}

function listenStoreReady() {
  return Boolean(learnStore.currentChild?.id)
}

const media = ref<Partial<MediaData>>({})
const loading = ref(true)
// 作品对当前访问者不可见：后端对「非作者 + 未转码成功」返回 null，据此渲染空态而非半坏页面
const mediaUnavailable = ref(false)
const albumInfo = ref<Album | null>(null)
const playlist = ref<Partial<MediaData>[]>([])
const otherAlbums = ref<Album[]>([])

// ------------------------------ 稍后再看 ------------------------------
// 与 SoundDetail 同一套接口：按钮状态由 check 接口回显，加入/移除幂等
const profileStore = useProfileStore()
const inWatchLater = ref(false)
const watchLaterLoading = ref(false)

/** 未登录时点互动按钮统一拦下并提示，避免拿到 401 才发现 */
const ensureLogin = () => {
  if (!profileStore.token) {
    showToast('请先登录')
    return false
  }
  return true
}

/** 加入/移除稍后再看：乐观更新按钮态，失败时回滚并提示 */
const toggleWatchLater = async () => {
  if (!ensureLogin() || watchLaterLoading.value) return
  const next = !inWatchLater.value
  watchLaterLoading.value = true
  try {
    if (next) {
      // 本页是音频详情，mediaType 缺省按音频(1)落库，避免兜底成视频(0)导致稍后再看点错详情页
      await useAddWatchLater({
        mediaId: mediaId.value,
        albumId: media.value.albumId || albumId.value || undefined,
        mediaTitle: media.value.title,
        mediaCoverUrl: media.value.coverUrl || albumInfo.value?.coverUrl,
        mediaType: Number(media.value.mediaType ?? 1),
        creatorMemberId: creatorMemberId.value || media.value.creatorMemberId || 0,
      })
    } else {
      await useRemoveWatchLater([mediaId.value])
    }
    inWatchLater.value = next
    showToast(next ? '已加入稍后再看' : '已移出稍后再看')
  } catch (e) {
    console.error('稍后再看操作失败', e)
    showToast('操作失败，请稍后再试')
  } finally {
    watchLaterLoading.value = false
  }
}

// 听完自动移出稍后再看后，按钮要跟着回弹为未选中（服务端记录已删，不能再亮着）
watch(
    () => watchLaterConsumedIds.value.has(String(mediaId.value)),
    (consumed) => {
      if (consumed) inWatchLater.value = false
    },
)

const transcriptRef = ref<HTMLElement | null>(null)
const autoPlayNext = ref(false)

// 播放全部交给全局播放器（跨页面常驻、自带播放列表），本页只做展示与控制
const isCurrentTrack = computed(() => {
  const id = String(mediaId.value || '')
  const currentId = String(player.track?.mediaId || player.track?.id || '')
  return !!id && id === currentId
})
const playing = computed(() => isCurrentTrack.value && player.playing)
const currentTime = computed(() => (isCurrentTrack.value ? player.currentTime : 0))
const duration = computed(() => {
  if (isCurrentTrack.value && player.duration > 0) return player.duration
  return (media.value?.durationInMs || 0) / 1000
})
const seekValue = computed(() => (duration.value > 0 ? Math.round((currentTime.value / duration.value) * 1000) : 0))

// 播放器设置
const speeds = [0.75, 1, 1.25, 1.5, 2]
const currentSpeed = computed(() => player.speed)
const showSpeed = ref(false)
const speedLabel = computed(() => `${currentSpeed.value}x`)
const showTranscript = ref(true)

// 播放列表 / 定时
const showPlaylist = ref(false)
const showTimer = ref(false)
const timerOptions = [
  {label: '不开启', minutes: 0},
  {label: '15 分钟', minutes: 15},
  {label: '30 分钟', minutes: 30},
  {label: '60 分钟', minutes: 60},
]
const timerMinutes = ref(0)
const timerRemain = ref(0)
let timerId: number | undefined
const timerText = computed(() => {
  if (timerRemain.value <= 0) return '定时'
  return formatTime(timerRemain.value)
})

// 投票 / 打赏 / 评论
// 投票选项与票数全部来自后端（crms_media_vote 实时聚合），前端不再本地累加：
// 这样刷新/换端看到的票数一致，也能靠后端唯一键真正约束"一天一票"
const voteOptions = ref<VoteOptionStat[]>([
  {optionKey: 'GREAT', label: '主播讲得真好', count: 0, ratio: 0},
  {optionKey: 'NEXT', label: '求更新下一集', count: 0, ratio: 0},
  {optionKey: 'USEFUL', label: '内容干货满满', count: 0, ratio: 0},
])
const myVoteOptionKey = ref('')
const voteTodayCount = ref(0)
const voting = ref(false)
const tipAmounts = [1, 5, 10, 20, 50]
const tipAmount = ref(5)
/**
 * 打赏下单幂等键：同一次「点击打赏」的重复提交（双击、弱网重发、支付前重试）必须复用同一个，
 * 后端才能把重复请求收敛到同一笔订单；而换档位/重开弹层就是另一笔意图，必须换新的键。
 */
const tipRequestId = ref(newRewardRequestId())
const tipping = ref(false)
const showVote = ref(false)
const showTip = ref(false)
const showComment = ref(false)
/** 客服弹层：入口在作者卡片的「打赏有疑问」一行，进线来源 reward_detail */
const showChat = ref(false)

// 打赏记录：只展示已支付成功的流水，打赏成功后立即刷新（用户要能马上看到自己那一笔）
const rewardRecords = ref<RewardRecord[]>([])
const rewardTotalCount = ref(0)
// null 表示后端没有下发总额（非作者），头部就只显示「共 N 笔」
const rewardTotalAmount = ref<string | number | null>(null)

/** 是否有可展示的汇总金额：作者看到真实总额，普通用户不下发 */
const hasRewardTotalAmount = computed(
    () => rewardTotalAmount.value !== null && rewardTotalAmount.value !== undefined && rewardTotalAmount.value !== ''
)

/**
 * 单条是否能看到真实金额。
 *
 * 后端只对「我打赏的那笔」和「作者看自己作品」返回 amount，其余为 null；
 * 这里再兜一层，避免金额为 0/空串时渲染成「¥」半个符号。
 */
const hasRewardAmount = (item: RewardRecord) =>
    item.amount !== null && item.amount !== undefined && item.amount !== ''

/**
 * 拉取本声音（无 mediaId 时按专辑）的打赏记录。
 *
 * <p>可见性口径：记录墙仅作者本人可见，非作者（含打赏人自己、游客）不请求也不展示；
 * 后端兜底同样不下发任何记录。失败只静默隐藏该卡片：详情页主体不该因榜单接口挂了受影响。</p>
 */
const loadRewardRecords = async () => {
  // 非作者直接清空，不发起请求；后端对非作者也返回空列表兜底
  if (!isSelfCreator.value) {
    rewardRecords.value = []
    rewardTotalCount.value = 0
    rewardTotalAmount.value = null
    return
  }
  if (!albumId.value && !mediaId.value) {
    return
  }
  try {
    const res = await useRewardRecords({
      albumId: albumId.value || undefined,
      mediaId: mediaId.value || undefined,
      limit: 20,
    })
    if (String(res?.code) !== '200' || !res?.data) {
      return
    }
    rewardRecords.value = Array.isArray(res.data.records) ? res.data.records : []
    rewardTotalCount.value = Number(res.data.totalCount || rewardRecords.value.length)
    rewardTotalAmount.value = res.data.totalAmount ?? null
  } catch (e) {
    // 静默失败，不影响详情页
  }
}

// 边听边记：打开弹层时把当前播放位置一起带进笔记
const noteComposerVisible = ref(false)
const noteTimeInMs = ref(0)
const openNoteComposer = () => {
  // 只在播放的是当前这条声音时取播放位置，切到别的曲目时按 0 处理
  noteTimeInMs.value = isCurrentTrack.value ? Math.round(player.currentTime * 1000) : 0
  noteComposerVisible.value = true
}

// 作者与收益
const subscribed = ref(false)
const subscribeLoading = ref(false)
const partners = ref<StreamerSummary[]>([])
let allStreamers: StreamerSummary[] = []
const authorName = computed(
    () => albumInfo.value?.creatorNickname || `听友${creatorMemberId.value}`
)
const feeLabel = computed(() => {
  const feeType = albumInfo.value?.feeType
  if (feeType === 'FREE') return '免费'
  if (feeType === 'PAID') return '付费'
  return 'VIP专享'
})

/**
 * 当前登录人是否就是本作品作者。
 * 与后端 RewardServiceImpl 的自打赏校验（creatorMemberId == 登录 memberId）口径一致；
 * 本人作品不展示打赏入口，避免点进去再被后端拦下提示"不能给自己打赏"。
 */
const isSelfCreator = computed(() =>
  profileStore.isSelf(media.value.creatorMemberId || creatorMemberId.value)
)

// ------------------------------ 付费内容鉴权 ------------------------------
// 后端 /album/charge/playAuth 给出 FULL / TRAIL / DENY：
// FULL 正常播放；TRAIL 只给试听片段；DENY 一律不给音源。前端据此决定提示与付费墙。
const playAuth = ref<AlbumPlayAuth | null>(null)
const showPaywall = ref(false)

const loadPlayAuth = async (albumIdValue: string) => {
  playAuth.value = null
  if (!albumIdValue || !mediaId.value) return
  try {
    playAuth.value = await albumStore.playAuth(albumIdValue, mediaId.value)
  } catch (e) {
    // 鉴权失败按未限制处理，避免把免费内容也挡掉；真正的拦截在播放器换源时兜底
    playAuth.value = null
  }
}

/** 播放器换源时确认的拦截（TRAIL 之外的 DENY 会回填到这里） */
const blockedPaywall = computed(() => {
  const p = player.paywall
  return p && String(p.mediaId) === mediaId.value ? p : null
})

/** 单独购买成功后清掉拦截态并重新鉴权，让本集立即解锁 */
const onAlbumPurchased = async () => {
  showPaywall.value = false
  player.paywall = null
  await loadPlayAuth(albumId.value)
}

const isLocked = computed(() => playAuth.value?.authType === 'DENY' || Boolean(blockedPaywall.value))
const trialMode = computed(() => !isLocked.value && playAuth.value?.authType === 'TRAIL')
/** TIME 方式单集试听秒数；0/缺省表示不按时长锁 */
const trialSeconds = computed(() => Number(playAuth.value?.trialSeconds || 0))

const paywallFeeType = computed(() => blockedPaywall.value?.feeType || playAuth.value?.feeType || albumInfo.value?.feeType || 'VIP')
const paywallPrice = computed(() => Number(blockedPaywall.value?.price || playAuth.value?.price || 0))
const paywallReason = computed(() => {
  const reason = blockedPaywall.value?.reason || playAuth.value?.reason || ''
  if (reason) return reason
  const episodeCount = playAuth.value?.trialEpisodeCount || 0
  if (trialMode.value) {
    return episodeCount > 0 ? `前 ${episodeCount} 集可免费试听，开通会员畅听完整专辑` : '本集为试听片段，开通会员畅听完整内容'
  }
  return '本集为会员专享内容，开通会员即可畅听'
})

/** 播放按钮上方的说明条：试听靠提示引导，锁定靠拦截说明 */
const paywallNotice = computed(() => {
  if (isLocked.value) {
    return paywallFeeType.value === 'PAID' ? '本集为付费内容，开通会员可畅听' : '本集为 VIP 会员专享内容'
  }
  if (trialMode.value) {
    return trialSeconds.value > 0
      ? `${trialSeconds.value} 秒试听中 · 开通会员畅听完整专辑`
      : '试听中 · 开通会员畅听完整专辑'
  }
  return ''
})

// ------------------------------ 播放台转化位派生状态 ------------------------------

/** 实时在听人数：进入详情与播放中定时上报心跳，后端按 TTL 计数，离开后自然过期 */
const listenerCount = ref(0)
let onlineHeartbeatTimer: number | undefined

/** 未登录用户的稳定设备标识：落 localStorage 复用，避免同一匿名访客被并成一人 */
const getAnonymousId = (): string => {
  let id = localStorage.getItem('tc_anon_id') || ''
  if (!id) {
    id = 'anon_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
    localStorage.setItem('tc_anon_id', id)
  }
  return id
}

/** 上报一次在听心跳；接口异常不影响播放主流程，计数保持上次值 */
const reportOnline = async () => {
  const id = mediaId.value
  if (!id) return
  try {
    const res = await reportOnlineHeartbeat(id, getAnonymousId())
    if (String(res.code) === '200' && typeof res.data === 'number') {
      listenerCount.value = Math.max(0, res.data)
    }
  } catch {
    // 计数非核心链路，失败静默兜底
  }
}

/** 启动在线心跳：进页面先报一次，之后按固定间隔续期，后端 TTL 超时自动清退 */
const startOnlineHeartbeat = () => {
  stopOnlineHeartbeat()
  reportOnline()
  onlineHeartbeatTimer = window.setInterval(reportOnline, 30000)
}

const stopOnlineHeartbeat = () => {
  if (onlineHeartbeatTimer) {
    window.clearInterval(onlineHeartbeatTimer)
    onlineHeartbeatTimer = undefined
  }
}

/** 弹幕内联样式：颜色/透明度/字号取自弹幕字段，缺省时给封面可读的兜底值 */
const barrageItemStyle = (b: MediaBarrage): Record<string, string> => {
  let color = '#ffffff'
  if (b.decimalColor) {
    // 后端可能存十进制整数 RGB，也可能已是十六进制串；纯数字才转，避免 Number(NaN) 污染颜色
    color = /^[0-9]+$/.test(b.decimalColor)
      ? `#${Number(b.decimalColor).toString(16).padStart(6, '0')}`
      : b.decimalColor
  }
  return {
    color,
    opacity: typeof b.opacity === 'number' && b.opacity > 0 ? String(b.opacity) : '0.9',
    fontSize: b.fontSize ? `${Math.max(12, Math.min(14, b.fontSize))}px` : '12px',
  }
}
const barrageList = ref<MediaBarrage[]>([])
const loadBarrage = async () => {
  if (!mediaId.value || !creatorMemberId.value) {
    barrageList.value = []
    return
  }
  try {
    const res = await useListBarrage(creatorMemberId.value, mediaId.value)
    if (String(res?.code) === '200' && Array.isArray(res.data)) {
      // 弹幕按时间排序后取前 6 条，避免封面浮层堆叠过多
      barrageList.value = res.data
        .slice()
        .sort((a, b) => (a.senderBarrageTime || 0) - (b.senderBarrageTime || 0))
        .slice(0, 6)
    }
  } catch {
    // 弹幕非核心链路，失败静默兜底
  }
}

/** 点赞态与点赞数：进页面按后端查询当前用户是否已赞，点击走 add/cancel 真实链路 */
const praised = ref(false)
const praisedCount = ref(Number(media.value.praisedCount || 0))
const praiseBusy = ref(false)

const loadPraisedState = async () => {
  if (!mediaId.value) return
  try {
    const res = await useIsPraised(mediaId.value)
    if (String(res?.code) === '200') {
      praised.value = res.data === true
    }
  } catch {
    // 点赞态拉取失败不阻塞播放
  }
}

/** 飘屏气泡：点赞/支持动作后从封面区向上飘出，动画结束后自动回收 */
interface FloatBubble {
  id: number
  emoji: string
  left: number
}
const bubbles = ref<FloatBubble[]>([])
const BUBBLE_EMOJIS = ['❤️', '💛', '💙', '🔥', '👏', '🎉']
let bubbleSeq = 0

const spawnBubble = () => {
  const emoji = BUBBLE_EMOJIS[Math.floor(Math.random() * BUBBLE_EMOJIS.length)]
  const id = ++bubbleSeq
  bubbles.value.push({id, emoji, left: 18 + Math.random() * 64})
  // 与飘屏动画时长一致，结束后移除避免节点累积
  window.setTimeout(() => {
    bubbles.value = bubbles.value.filter(b => b.id !== id)
  }, 1600)
}

/** 点赞 / 取消点赞：成功后翻转状态并飘一个表情气泡；失败回滚不误导 */
const togglePraise = async () => {
  if (praiseBusy.value || !mediaId.value || !creatorMemberId.value) return
  praiseBusy.value = true
  const prev = praised.value
  try {
    const res = prev
      ? await useCancelPraised(mediaId.value, creatorMemberId.value)
      : await useAddPraised(mediaId.value, creatorMemberId.value)
    if (String(res?.code) === '200') {
      praised.value = !prev
      praisedCount.value = Math.max(0, praisedCount.value + (prev ? -1 : 1))
      if (!prev) spawnBubble()
    }
  } catch {
    // 网络异常保持原态，不翻转
  } finally {
    praiseBusy.value = false
  }
}

/** 右侧红包福利挂件：独立广告位，无投放整块隐藏，点击上报并跳投放链接 */
const rewardAd = ref<AdItem | null>(null)
const loadRewardAd = async () => {
  const list = await fetchAdsBySlot('audio_detail_reward', 1, 0)
  rewardAd.value = list[0] || null
}
const onRewardAdClick = () => {
  if (!rewardAd.value) return
  reportAdClick(rewardAd.value.id, 'audio_detail_reward')
  const url = rewardAd.value.clickUrl
  if (url) window.location.href = url
}

/** 锁定且后端判定可引导开通（排除内容已删除/转码未完成等不可播场景） */
const payableUnlock = computed(() =>
  isLocked.value && playAuth.value?.payable !== false
)

/** 转化条价格文案：仅单张购买(PAID)展示价格，会员(VIP)口径不标单集价 */
const paywallPriceLabel = computed(() => {
  if (paywallFeeType.value === 'PAID' && paywallPrice.value > 0) {
    return `¥${paywallPrice.value} 畅听全集`
  }
  return ''
})

/** 解锁按钮文案：付费专辑引导购买，其余走会员开通 */
const paywallCtaText = computed(() =>
  paywallFeeType.value === 'PAID' ? '购买专辑' : '开通会员'
)

/** 底部转化条：标签 / 主标题 / 按钮 */
const promoFeeLabel = computed(() =>
  paywallFeeType.value === 'PAID' ? '付费专辑' : 'VIP 会员'
)
const promoTitle = computed(() =>
  paywallFeeType.value === 'PAID' ? '购买后畅听本专辑全部内容' : '开通会员畅听本专辑全部内容'
)
const promoCta = computed(() => paywallCtaText.value)

// 下载/可用性判断也走真实音频（详情接口只回网关 HLS，直接拿去下载会弹登录框）
const audioSrc = computed(() => {
  if (isLocked.value) return ''
  const trackSrc = currentTrack().src
  return trackSrc || media.value?.playUrl || media.value?.fullHlsUrl || ''
})
const coverUrl = computed(() => media.value?.coverUrl || albumInfo.value?.coverUrl || nofaceImage)

/** 把列表项转换成全局播放器的曲目结构 */
const buildTrack = (item: Partial<MediaData>) => ({
  id: String(item.id || ''),
  mediaId: String(item.id || ''),
  albumId: String(item.albumId || albumId.value || ''),
  creatorMemberId: String(item.creatorMemberId || creatorMemberId.value),
  title: item.title || '',
  cover: item.coverUrl || '',
  creator: item.creatorNickname || '',
  duration: (item.durationInMs || 0) / 1000,
  // 优先用 MinIO 上的原始音频，HLS 只作为兜底（网关直连会弹登录框）
  src: item.playUrl || item.fullHlsUrl || '',
})

/** 当前这一集：优先用专辑列表里的数据（带 MinIO 原始音频），详情接口只回网关 HLS */
const currentTrack = () => {
  const item = playlist.value.find(x => String(x.id) === String(mediaId.value))
  return buildTrack((item || media.value) as Partial<MediaData>)
}

/** 本专辑的全部曲目同步到全局播放列表，上一集/下一集、列表弹层都基于它 */
const syncPlayerQueue = () => {
  if (!playlist.value.length) return
  player.setPlaylist(playlist.value.map(buildTrack))
}

// 刚发布的作品音源还在转码，先记下播放意图，转码完成后自动起播。
let sourceRetryTimer: number | undefined
let sourceRetryCount = 0
const pendingPlay = ref(false)
const SOURCE_RETRY_LIMIT = 100
const SOURCE_RETRY_INTERVAL = 3000

const clearSourceRetry = () => {
  if (sourceRetryTimer) {
    window.clearTimeout(sourceRetryTimer)
    sourceRetryTimer = undefined
  }
}

const scheduleSourceRetry = (tip?: string) => {
  if (sourceRetryTimer) return
  if (sourceRetryCount >= SOURCE_RETRY_LIMIT) {
    showToast('音源还在处理中，请稍后刷新页面')
    return
  }
  if (sourceRetryCount === 0 && tip) showToast(tip)
  sourceRetryTimer = window.setTimeout(() => {
    sourceRetryTimer = undefined
    refreshMediaAndSource()
  }, SOURCE_RETRY_INTERVAL)
}

const refreshMediaAndSource = async () => {
  sourceRetryCount += 1
  try {
    const latest = await videoStore.queryMediaById(creatorMemberId.value, mediaId.value)
    if (latest) {
      media.value = latest
    }
  } catch (e) {
    // 网络抖动不打断轮询
  }
  if (media.value?.playUrl || media.value?.fullHlsUrl) {
    const shouldPlay = pendingPlay.value
    sourceRetryCount = 0
    syncPlayerQueue()
    player.loadTrack(currentTrack())
    if (shouldPlay) {
      pendingPlay.value = false
      player.setPlaying(true)
    }
    return
  }
  if (Number(media.value?.transcodeStatus) === 3) {
    showToast('音源处理失败，请稍后重试')
    return
  }
  scheduleSourceRetry()
}


const formatTime = (seconds: number) => {
  const total = Math.max(0, Math.floor(seconds || 0))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/**
 * 文字稿：来自后端音频转写结果（crms_media_transcript）
 * status: 0待处理 1处理中 2成功 3失败 4跳过
 */
const transcriptData = ref<MediaTranscript | null>(null)
const transcriptLoading = ref(false)
let transcriptTimer: number | undefined

const transcriptStatus = computed(() => transcriptData.value?.status ?? -1)
const isTranscribing = computed(() =>
    transcriptStatus.value === TRANSCRIPT_STATUS.PENDING || transcriptStatus.value === TRANSCRIPT_STATUS.PROCESSING)

const transcript = computed(() => {
  return parseTranscriptSegments(transcriptData.value).map(item => ({
    text: item.text,
    start: (item.start || 0) / 1000,
  }))
})

const transcriptEmptyText = computed(() => {
  if (transcriptStatus.value === TRANSCRIPT_STATUS.SKIPPED) {
    return transcriptData.value?.errorMsg || '这段音频没有识别到语音'
  }
  if (transcriptStatus.value === -1) {
    return '暂无文字稿'
  }
  return '暂无文字稿'
})
const transcriptErrorText = computed(() => {
  const msg = transcriptData.value?.errorMsg
  return msg ? `：${msg}` : ''
})
const transcriptHint = computed(() => {
  if (!showTranscript.value) return '当前已收起'
  if (isTranscribing.value) return '转写中…'
  return transcript.value.length ? '点击句子可跳转播放' : ''
})

const clearTranscriptTimer = () => {
  if (transcriptTimer) {
    window.clearTimeout(transcriptTimer)
    transcriptTimer = undefined
  }
}

// 转写中每 5 秒自动拉一次，成功后停止
const loadTranscript = async () => {
  if (!mediaId.value) return
  clearTranscriptTimer()
  transcriptLoading.value = true
  try {
    const {data} = await useQueryTranscript(mediaId.value)
    transcriptData.value = data || null
  } catch (e) {
    transcriptData.value = null
  } finally {
    transcriptLoading.value = false
  }
  if (isTranscribing.value) {
    transcriptTimer = window.setTimeout(loadTranscript, 5000)
  }
}

const activeLine = computed(() => {
  if (!transcript.value.length) return 0
  let index = 0
  transcript.value.forEach((line, i) => {
    if (currentTime.value >= line.start) index = i
  })
  return index
})

// 专辑的其他作品：播放列表里排除当前这一集
const albumOthers = computed(() => playlist.value.filter(item => String(item.id) !== mediaId.value).slice(0, 6))

const episodeIndexLabel = computed(() => {
  const index = playlist.value.findIndex(item => String(item.id) === mediaId.value)
  return index >= 0 ? `第 ${index + 1} 集 / 共 ${playlist.value.length} 集` : '单集'
})

// 课程断点续播：进入页面时恢复一次进度
const resumeLearnPosition = () => {
  if (!inLearnMode.value || learnResumed || !isCurrentTrack.value) return
  if (learnStartAtMs.value <= 8000) return
  learnResumed = true
  const target = Math.min(learnStartAtMs.value / 1000, (duration.value || Infinity) - 1)
  if (target > 0) {
    player.seek(target)
    showToast('已从上次听到的位置继续')
  }
  lastSampleTime = player.currentTime
  lastReportAt = Date.now()
}

const onSeek = (event: Event) => {
  const value = Number((event.target as HTMLInputElement).value)
  if (!duration.value || !isCurrentTrack.value) return
  let target = (value / 1000) * duration.value
  // TIME 试听：进度条可拖范围钳到试听上限，避免拖到未解锁段落
  if (trialMode.value && trialSeconds.value > 0) {
    target = Math.min(target, trialSeconds.value)
  }
  player.seek(target)
}

const seekTo = async (seconds: number) => {
  if (!isCurrentTrack.value) {
    await player.playTrack(currentTrack())
  }
  player.seek(seconds)
  if (!player.playing) {
    await player.ensureSource()
    player.setPlaying(true)
  }
}

const skip = async (seconds: number) => {
  if (!isCurrentTrack.value) {
    await player.playTrack(currentTrack())
  }
  player.seek(Math.min(Math.max(0, currentTime.value + seconds), duration.value || 0))
  showToast(seconds > 0 ? '快进 15 秒' : '快退 15 秒')
}

const togglePlay = async () => {
  // 未解锁：不做"转码中"的重试，直接把用户引到付费墙
  if (isLocked.value) {
    player.pause()
    showPaywall.value = true
    return
  }
  if (!audioSrc.value) {
    // 音源还没准备好（刚发布仍在转码），先记下播放意图，就绪后自动播
    if (Number(media.value?.transcodeStatus) === 3) {
      showToast('音源处理失败，请稍后重试')
      return
    }
    pendingPlay.value = true
    scheduleSourceRetry('音源正在转码，完成后自动播放')
    return
  }
  if (!isCurrentTrack.value) {
    syncPlayerQueue()
    await player.playTrack(currentTrack())
    resumeLearnPosition()
    return
  }
  if (player.playing) {
    player.pause()
    return
  }
  await player.ensureSource()
  player.setPlaying(true)
}

/**
 * 能否切上/下一曲：播放列表至少 2 集才有意义。
 * 播放器 store 的 next/prev 是环形取模，只有 1 集时会重播当前曲（看起来像"点了没反应"），所以这里直接禁用。
 */
const canSwitchTrack = computed(() => playlist.value.length > 1)

/**
 * 切上/下一曲（step = ±1）。
 * 优先交给全局播放器：它持有同一份播放列表，切换时声音连续、自动连播和播放列表弹层的高亮都跟着走；
 * 还没开始播（深链直接进来）时播放器没有当前曲目、next/prev 会直接 return，所以这里按页面列表算出目标集直接起播。
 */
const switchTrackBy = async (step: number) => {
  if (!canSwitchTrack.value) return
  // 队列可能是别的专辑（从别处续播进来），先同步成本页的曲目
  const queueIds = player.playlist.map(t => String(t.id)).join(',')
  if (queueIds !== playlist.value.map(t => String(t.id)).join(',')) syncPlayerQueue()
  if (player.track) {
    step > 0 ? player.next() : player.prev()
    return
  }
  const total = playlist.value.length
  const idx = Math.max(0, playlist.value.findIndex(item => String(item.id) === mediaId.value))
  const target = playlist.value[(idx + step + total) % total]
  if (target) await player.playTrack(buildTrack(target))
}
const playPrevTrack = () => switchTrackBy(-1)
const playNextTrack = () => switchTrackBy(1)

const setSpeed = (speed: number) => {
  player.speed = speed
  showSpeed.value = false
}

const toggleTranscript = () => {
  showTranscript.value = !showTranscript.value
}

const handleMinimize = () => {
  // 向下箭头 = 收起详情页，播放交给全局播放器继续
  showToast(player.playing ? '已收起，继续后台播放' : '已收起')
  const hasInAppBack = !!(window.history.state && window.history.state.back)
  if (hasInAppBack) {
    router.back()
  } else {
    router.push('/')
  }
}

// 下载 = 存进浏览器 IndexedDB（我的 - 离线缓存 可查看/删除），不是简单扔个 a 标签
const downloading = ref(false)

/** Vant4 的 loading toast 实例改文案：优先用 setMessage，老版本兜底改 message */
const updateLoadingText = (toast: any, text: string) => {
  if (!toast) return
  if (typeof toast.setMessage === 'function') toast.setMessage(text)
  else toast.message = text
}

const handleDownload = async () => {
  if (isLocked.value) {
    showPaywall.value = true
    return
  }
  if (!audioSrc.value) {
    showToast('暂无可下载的音源')
    return
  }
  if (downloading.value) return
  // HLS 是分段索引（m3u8），存下来也播不了，直接说明原因比存个坏文件好
  if (/\.m3u8(\?|$)/i.test(audioSrc.value)) {
    showToast('该音源仅支持在线播放，暂无离线缓存版本')
    return
  }
  const offlineId = String(media.value?.id || mediaId.value || '')
  if (offlineId && await hasOfflineTrack(offlineId)) {
    showToast('已在离线缓存中，可在「我的 - 离线缓存」查看')
    return
  }
  downloading.value = true
  const loading = showLoadingToast({message: '正在缓存 0%', forbidClick: true, duration: 0})
  try {
    await cacheAudioFromUrl({
      mediaId: offlineId,
      albumId: String(albumId.value || media.value?.albumId || ''),
      creatorMemberId: String(creatorMemberId.value || ''),
      title: media.value?.title || '未命名音频',
      cover: coverUrl.value,
      creator: media.value?.creatorNickname || '',
      duration: (Number(media.value?.durationInMs) || 0) / 1000,
    }, audioSrc.value, (ratio) => {
      updateLoadingText(loading, `正在缓存 ${Math.round(ratio * 100)}%`)
    })
    closeToast()
    showToast('已加入离线缓存，可在「我的 - 离线缓存」收听')
  } catch (e: any) {
    closeToast()
    // 音源跨域被拒/网络异常时退回浏览器原生下载，至少让用户拿到文件
    withFallbackDownload(e?.message)
  } finally {
    downloading.value = false
  }
}

/** 兜底：浏览器原生下载（不落 IndexedDB，无法在离线缓存页管理） */
const withFallbackDownload = (message?: string) => {
  if (!audioSrc.value) {
    showToast(message || '缓存失败，请稍后重试')
    return
  }
  const link = document.createElement('a')
  link.href = audioSrc.value
  link.download = `${media.value?.title || '声音'}.mp3`
  link.target = '_blank'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  showToast('无法存入离线缓存，已转为浏览器下载')
}

const handleShare = async () => {
  const shareUrl = window.location.href
  if (navigator.share) {
    try {
      await navigator.share({title: media.value?.title || '声音详情', url: shareUrl})
      return
    } catch (e: any) {
      if (e?.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(shareUrl)
    showToast('链接已复制')
  } catch (e) {
    showToast('复制失败，请手动复制地址栏链接')
  }
}

/** 收藏 / 取消收藏专辑 */
const toggleSubscribe = async () => {
  const album = albumInfo.value
  if (!album || subscribeLoading.value) return
  const creatorId = String(album.creatorMemberId || creatorMemberId.value)
  subscribeLoading.value = true
  try {
    if (subscribed.value) {
      await useCancelAlbumSubscription({subscribedAlbumId: String(album.id), subscribedCreatorMemberId: creatorId})
      subscribed.value = false
      album.subscriptionCount = Math.max(0, Number(album.subscriptionCount || 0) - 1)
      showToast('已取消收藏')
    } else {
      await useCreateAlbumSubscription({subscribedAlbumId: String(album.id), subscribedCreatorMemberId: creatorId})
      subscribed.value = true
      album.subscriptionCount = Number(album.subscriptionCount || 0) + 1
      showToast('收藏成功，作者会收到你的支持')
    }
  } catch (e) {
    showToast('操作失败，请稍后重试')
  } finally {
    subscribeLoading.value = false
  }
}

/** 查询当前用户是否已收藏该专辑 */
const loadSubscribeState = async (album: Album) => {
  subscribed.value = false
  try {
    const {data} = await useIsSubscribed(String(album.creatorMemberId || creatorMemberId.value), String(album.id))
    subscribed.value = Boolean(data)
  } catch (e) {
    // 未登录或接口不可用时保持默认未收藏态
  }
}

/** 跳到主播主页 */
const goStreamer = (memberId?: string) => {
  const id = memberId || creatorMemberId.value
  if (!id) return
  router.push({path: '/streamer/streamerDetail', query: {memberId: id}})
}

/** 好伙伴：同一批全站主播里按分类挑，排除当前作者 */
const loadPartners = async () => {
  if (allStreamers.length) {
    syncPartners()
    return
  }
  try {
    const {data} = await useLoadStreamerSourceAlbums(200)
    const list = aggregateStreamers(data || [], 24)
    const withAvatar = await fillStreamerAvatars(list.slice(0, 12), async (id) => {
      const {data: item} = await useLoadStreamerProfile(id)
      return item
    })
    allStreamers = [...withAvatar, ...list.slice(12)]
    syncPartners()
  } catch (e) {
    partners.value = []
  }
}

const syncPartners = () => {
  const current: StreamerSummary = {
    memberId: creatorMemberId.value,
    nickname: authorName.value,
    coverUrl: albumInfo.value?.coverUrl || '',
    albumCount: otherAlbums.value.length || 1,
    viewsCount: Number(albumInfo.value?.viewsCount || 0),
    categoryLevel1Id: albumInfo.value?.categoryLevel1Id || '',
    categoryLevel1Name: albumInfo.value?.categoryLevel1Name || '',
    albums: albumInfo.value ? [albumInfo.value] : [],
  }
  partners.value = pickStreamerPartners(allStreamers, current, 8)
}

const openPlaylist = () => {
  if (!playlist.value.length) {
    showToast('播放列表为空')
    return
  }
  showPlaylist.value = true
}

const switchMedia = (item: Partial<MediaData>) => {
  if (!item?.id) return
  showPlaylist.value = false
  router.replace({
    path: '/sound/audioDetail',
    query: {
      albumId: String(item.albumId || albumId.value || ''),
      mediaId: String(item.id),
      creatorMemberId: String(item.creatorMemberId || creatorMemberId.value),
    },
  })
}

const goAlbum = () => {
  if (!albumInfo.value) return
  router.push({path: '/album/albumDetail', query: {albumId: albumInfo.value.id, albumCreatorMemberId: albumInfo.value.creatorMemberId}})
}

const goOtherAlbum = (item: Album) => {
  router.push({path: '/album/albumDetail', query: {albumId: item.id, albumCreatorMemberId: item.creatorMemberId}})
}

const vote = async (option: VoteOptionStat) => {
  if (!mediaId.value) {
    showToast('缺少作品信息，暂时无法投票')
    return
  }
  if (myVoteOptionKey.value) {
    showToast('今天已经投过这一集了，明天再来吧')
    return
  }
  if (!creatorMemberId.value) {
    showToast('缺少作者信息，暂时无法投票')
    return
  }
  if (voting.value) {
    return
  }
  voting.value = true
  try {
    const res = await useSubmitVote({
      mediaId: mediaId.value,
      albumId: albumId.value || undefined,
      creatorMemberId: creatorMemberId.value,
      optionKey: option.optionKey,
    })
    if (String(res?.code) === '200' && res.data) {
      applyVoteStat(res.data)
      showVote.value = false
      showToast('投票成功，感谢支持')
    } else {
      showToast(res?.message || '投票失败，请稍后重试')
      // 一天一票是服务端约束：失败时以服务端统计为准，避免本地状态和后端不一致
      loadVoteStat()
    }
  } catch (e) {
    showToast('网络异常，请稍后重试')
  } finally {
    voting.value = false
  }
}

/**
 * 拉取作品投票统计：进入页面和打开弹层时各拉一次，票数以服务端为准
 */
const loadVoteStat = async () => {
  if (!mediaId.value) {
    return
  }
  try {
    const res = await useVoteStat(mediaId.value, albumId.value || undefined)
    if (String(res?.code) === '200' && res.data) {
      applyVoteStat(res.data)
    }
  } catch (e) {
    // 统计失败不影响页面其余功能
  }
}

const applyVoteStat = (stat: MediaVoteStat) => {
  if (stat.options?.length) {
    voteOptions.value = stat.options
  }
  myVoteOptionKey.value = stat.myOptionKey || ''
  voteTodayCount.value = stat.todayCount || 0
}

const openVote = () => {
  showVote.value = true
  loadVoteStat()
}

const openTip = () => {
  // 每次打开弹层都是一次新的打赏意图，换新幂等键，避免复用上一笔的 requestId 被后端按"金额不一致"拒绝
  tipRequestId.value = newRewardRequestId()
  showTip.value = true
}

/**
 * 选档位：金额变了就是另一笔打赏，幂等键必须跟着换。
 */
const selectTipAmount = (amount: number) => {
  if (tipAmount.value === amount) {
    return
  }
  tipAmount.value = amount
  tipRequestId.value = newRewardRequestId()
}

/**
 * 打赏：下单 → 生成支付请求 → 发起支付。
 *
 * 与专辑购买共用一套支付链路；钱进的是 CONTENT_REWARD 订单，
 * 支付成功后后端按「打赏平台抽成比例」分账，作者所得进入创作收益。
 */
const sendTip = async () => {
  if (tipping.value) {
    return
  }
  if (!creatorMemberId.value) {
    showToast('缺少作者信息，暂时无法打赏')
    return
  }
  tipping.value = true
  showLoadingToast({message: '正在下单...', forbidClick: true, duration: 0})
  try {
    const orderRes = await useCreateRewardOrder({
      creatorMemberId: creatorMemberId.value,
      albumId: albumId.value || undefined,
      albumName: albumInfo.value?.name,
      mediaId: mediaId.value || undefined,
      amount: tipAmount.value,
      orderSource: 'DIRECT',
      // 幂等键随"点击"走：双击/重试只会拿回同一笔订单，不会堆出多笔待支付单
      requestId: tipRequestId.value,
    })
    if (String(orderRes?.code) !== '200' || !orderRes?.data?.id) {
      closeToast()
      showToast(orderRes?.message || '打赏下单失败，请稍后再试')
      return
    }
    const order = orderRes.data

    const reqRes = await payStore.generateRequestId({
      orderId: String(order.id),
      orderNo: order.orderNo,
      channelCode: 'WECHAT',
      bizType: 'PAY',
    })
    if (String(reqRes?.code) !== '200') {
      closeToast()
      showToast(reqRes?.message || '生成支付请求失败')
      return
    }

    const payRes = await payStore.createAndPay({
      orderId: String(order.id),
      orderNo: order.orderNo,
      channelCode: 'WECHAT',
      requestId: reqRes.data,
      clientType: 'H5',
      bizType: 'PAY',
    })
    if (String(payRes?.code) !== '200') {
      closeToast()
      showToast(payRes?.message || '发起支付失败')
      return
    }
    const pay = payRes.data
    if (pay?.internalPaySuccess) {
      closeToast()
      showTip.value = false
      showToast(`打赏 ${tipAmount.value} 元成功，感谢你的支持`)
      // 打赏记录要立刻出现自己那一笔，等用户下次进页面才发现等于没有反馈
      loadRewardRecords()
    } else if (pay?.payUrl) {
      closeToast()
      // 这里必须真的打开收银台：以前只弹一句「支付页面已打开」，用户根本没法付款
      if (!openCashier(pay.payUrl)) {
        showToast('支付页面未能打开，请检查浏览器拦截设置')
        return
      }
      showToast('支付页面已打开，支付完成后回到本页即可')
      // 回到本页补查支付结果，避免用户付完回来页面还停在打赏弹层
      watchPaymentReturn(String(pay.paymentRecordId || ''), () => {
        showTip.value = false
        showToast(`打赏 ${tipAmount.value} 元成功，感谢你的支持`)
        // 从收银台回来后才算真的付成功，这里补刷一次榜单
        loadRewardRecords()
      })
    } else {
      closeToast()
      showToast('未获取到支付信息，请稍后重试')
    }
  } catch (e) {
    closeToast()
    showToast('网络异常，请稍后重试')
  } finally {
    tipping.value = false
  }
}

const clearTimer = () => {
  if (timerId) {
    window.clearInterval(timerId)
    timerId = undefined
  }
  timerRemain.value = 0
}

const setTimer = (minutes: number) => {
  clearTimer()
  timerMinutes.value = minutes
  showTimer.value = false
  if (!minutes) return
  timerRemain.value = minutes * 60
  timerId = window.setInterval(() => {
    timerRemain.value -= 1
    if (timerRemain.value <= 0) {
      clearTimer()
      timerMinutes.value = 0
      player.pause()
      showToast('定时结束，已暂停播放')
    }
  }, 1000)
  showToast(`已开启 ${minutes} 分钟定时关闭`)
}

const loadDetail = async () => {
  if (!mediaId.value || !creatorMemberId.value) {
    showToast('缺少作品参数')
    loading.value = false
    return
  }
  loading.value = true
  mediaUnavailable.value = false
  clearSourceRetry()
  sourceRetryCount = 0
  albumInfo.value = null
  playlist.value = []
  otherAlbums.value = []
  subscribed.value = false
  showPaywall.value = false
  inWatchLater.value = false
  // 文字稿与作品详情并行拉取，转写中会自动轮询
  transcriptData.value = null
  loadTranscript()
  try {
    media.value = (await videoStore.queryMediaById(creatorMemberId.value, mediaId.value)) || {}
    praisedCount.value = Number(media.value.praisedCount || 0)
    // 详情拿到后回显稍后再看选中态；未登录/接口失败都不影响页面
    if (profileStore.token) {
      useWatchLaterCheck(mediaId.value)
          .then((res) => {
            inWatchLater.value = !!res?.data
          })
          .catch(() => undefined)
    }
  } catch (e) {
    showToast('作品加载失败')
  } finally {
    loading.value = false
  }

  // 拿不到作品主体（不存在 / 非作者访问未转码成功的内容被后端拒绝）→ 空态，不再加载专辑与播放列表
  if (!media.value?.id) {
    mediaUnavailable.value = true
    return
  }

  // 类型纠偏：本页只服务音频作品。视频（mediaType=0）被入口跳错时换到视频详情页，
  // 否则音频播放器拿到 m3u8 只会出声不出画，页面上"播放器是空的"。
  if (Number(media.value.mediaType) === 0) {
    router.replace({
      path: '/sound/soundDetail',
      query: {
        mediaId: mediaId.value,
        albumId: String(media.value.albumId || albumId.value || ''),
        creatorMemberId: String(media.value.creatorMemberId || creatorMemberId.value || ''),
      },
    })
    loading.value = false
    return
  }

  // 专辑、播放列表、主播其他专辑互不影响
  const currentAlbumId = String(media.value.albumId || albumId.value || '')
  const albumCreatorId = String(media.value.creatorMemberId || creatorMemberId.value)

  // 先鉴权再放行：付费专辑/会员专享专辑的音源只认 playAuth 的结果
  await loadPlayAuth(currentAlbumId)

  if (currentAlbumId) {
    useQueryAlbum(albumCreatorId, currentAlbumId)
        .then(({data}) => {
          albumInfo.value = data || null
          if (data) loadSubscribeState(data)
        })
        .catch(() => undefined)
    // 专辑里可能混排视频，这里只保留音频类（非 0）做播放列表
    try {
      const data: any = await albumStore.listMediaByAlbum(currentAlbumId, '0', 30, -1)
      const all: Partial<MediaData>[] = data?.list || []
      const audios = all.filter(item => Number(item.mediaType) !== 0)
      playlist.value = audios.length ? audios : all
    } catch (e) {
      playlist.value = []
    }
    // 列表同步给全局播放器：上一集/下一集、播放列表弹层、跨页面续播都靠它
    syncPlayerQueue()
  }

  albumStore.listStreamerOtherAlbums(albumCreatorId, currentAlbumId)
      .then((data: any) => {
        otherAlbums.value = data || []
      })
      .catch(() => undefined)

  // 伙伴列表与专辑/播放列表并行加载
  loadPartners()
}

onMounted(async () => {
  if (inLearnMode.value) learnStore.loadChildren().catch(() => undefined)
  await loadDetail()
  // 专辑页「继续播放/开始播放」主按钮带入 autoplay=1 时，装载后直接起播，不必再点一次播放；
  // 其他入口（列表点集、直接进详情）不带该参数，保持只装载、不自动播放。
  autoPlayNext.value = route.query.autoplay === '1'
  // 只装载曲目；是否起播由上面的 autoplay 标记决定
  if (!isCurrentTrack.value) {
    player.loadTrack(currentTrack())
  }
  if (autoPlayNext.value) {
    autoPlayNext.value = false
    // 已经在播这一集就不再 playTrack：同集分支会被当成"再点一次"而暂停
    if (!isCurrentTrack.value || !player.playing) {
      await player.playTrack(currentTrack())
    }
  }
  resumeLearnPosition()
  // 投票票数以服务端为准：进页面先拉一次，弹层里再刷新
  loadVoteStat()
  loadRewardRecords()
  loadBarrage()
  loadPraisedState()
  loadRewardAd()
  startOnlineHeartbeat()
})

// 切换集数：重新拉数据，并保持播放状态
watch(() => route.query.mediaId, async (newId, oldId) => {
  if (!newId || newId === oldId) return
  loadVoteStat()
  loadRewardRecords()
  reportOnline()
  loadBarrage()
  loadPraisedState()
  praisedCount.value = Number(media.value.praisedCount || 0)
  const shouldPlay = player.playing || autoPlayNext.value
  await loadDetail()
  // 播放器已经在这一集（自动连播切过来的）就不要重复 playTrack，否则会被当成"再点一次"而暂停
  const sameAsPlayer = String(player.track?.id || '') === String(media.value?.id || '')
  if (sameAsPlayer) {
    autoPlayNext.value = false
    return
  }
  if (shouldPlay) {
    autoPlayNext.value = false
    await player.playTrack(currentTrack())
  } else {
    player.loadTrack(currentTrack())
  }
})

// 播放进度驱动学习时长累计
watch(() => player.currentTime, () => {
  if (isCurrentTrack.value) sampleLearnTime()
})

// TIME 试听到点锁：到 trialSeconds 暂停并弹付费墙；拖拽越过上限时回退到上限，避免直接听完整段。
// 口径：当前音源为完整 HLS，该限制由前端执行，拖拽仍可能绕过；服务端按秒截断待转码/切片鉴权改造。
watch(() => player.currentTime, (t) => {
  if (!trialMode.value || trialSeconds.value <= 0 || !isCurrentTrack.value) return
  if (t >= trialSeconds.value) {
    player.seek(trialSeconds.value)
    player.pause()
    showPaywall.value = true
  }
})

// 播完/切集：课程模式上报完成
watch(() => player.track?.id, (id, oldId) => {
  if (oldId && String(oldId) === String(mediaId.value) && inLearnMode.value) {
    reportLearnProgress(1)
  }
})

// 播放器切到别的集（上一集/下一集、自动连播）：页面跟着切，保持所见即所播
watch(() => player.track?.id, (id) => {
  if (!id || String(id) === String(mediaId.value)) return
  const item = playlist.value.find(x => String(x.id) === String(id))
  if (!item) return
  autoPlayNext.value = player.playing
  switchMedia(item)
})

// 播放器换源时被付费墙拦住（会员到期、没买过、或从别处点进来）：暂停并弹层引导
watch(() => player.paywall, (paywall) => {
  if (paywall && String(paywall.mediaId) === mediaId.value) {
    player.pause()
    showPaywall.value = true
  }
})

// 文字稿自动跟随当前句：只滚动文字稿内部容器，并把当前句放在中间
const scrollToActiveLine = (behavior: ScrollBehavior = 'smooth') => {
  const container = transcriptRef.value?.querySelector<HTMLElement>('.transcript__body')
  const line = container?.querySelector<HTMLElement>('.transcript__line.is-active')
  if (!container || !line) return
  const target = line.offsetTop - (container.clientHeight - line.offsetHeight) / 2
  container.scrollTo({top: Math.max(0, target), behavior})
}

watch(activeLine, () => {
  if (!showTranscript.value) return
  // 等 DOM 上的 is-active 换到新的一行后再滚动，否则会滚到上一句
  nextTick(() => scrollToActiveLine())
})

watch(showTranscript, (open) => {
  if (open) {
    nextTick(() => scrollToActiveLine('auto'))
  }
})

onBeforeUnmount(() => {
  reportLearnProgress(0)
  clearSourceRetry()
  clearTimer()
  clearTranscriptTimer()
  stopOnlineHeartbeat()
  // 注意：这里不暂停播放。播放由全局播放器接管，退出/收起页面后继续播
})
</script>

<style scoped lang="scss">
.audio-page {
  min-height: 100vh;
  padding-bottom: 1.4rem;
  background: #f6f7f9;
  /* 页面级横向溢出兜底：任何意外超宽元素都不产生整页左右滑动 */
  max-width: 100%;
  box-sizing: border-box;
  overflow-x: hidden;
}

.head-action {
  font-size: 1.05rem;
  color: rgba(255, 255, 255, 0.92);
}

.audio-loading {
  display: flex;
  justify-content: center;
  padding: 3rem 0;
}

/* 作品不可见空态：居中提示，避免露出半坏的播放区/信息布局 */
.audio-unavailable {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 3rem 0.75rem;
}

/* ① 播放区：与下方卡片同一套边距/圆角/白底，避免首屏卡片偏大偏宽 */
.stage {
  position: relative;
  margin: 0 0.7rem 0.75rem;
  padding: 0.8rem 0.85rem;
  border-radius: 1rem;
  /* 干净的浅暖白底，不再透出模糊封面，避免整体发灰 */
  background: linear-gradient(160deg, #fff6f3 0%, #ffffff 72%);
  box-shadow: 0 2px 10px rgba(23, 28, 38, 0.04);
  color: #1f2329;
  overflow: hidden;

  /* 沉浸封面铺底：已改为干净白底，模糊封面不再铺底，避免灰黄观感 */
  &__bg {
    display: none;
  }

  /* 气泡层浮在铺底之上、内容之下，纯展示不拦截点击 */
  .bubble-layer {
    position: absolute;
    inset: 0;
    z-index: 2;
    pointer-events: none;
    overflow: hidden;
  }

  > *:not(.stage__bg):not(.bubble-layer) {
    position: relative;
    z-index: 1;
  }

  &__top {
    display: flex;
    gap: 0.75rem;
  }

  &__cover {
    flex: none;
    position: relative;
    width: 6.3rem;
    height: 6.3rem;
    border-radius: 1rem;
    overflow: hidden;
    border: 0.16rem solid #ffffff;
    background: #f0f2f5;
    box-shadow: 0 6px 16px rgba(31, 35, 41, 0.16);

    &.is-playing {
      animation: cover-pulse 3.4s ease-in-out infinite;
    }

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }

  /* 封面浮层弹幕：底部一条横向滚动，纯展示不参与点击 */
  .cover-barrage {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0.3rem;
    height: 1.1rem;
    overflow: hidden;
    pointer-events: none;
    mask-image: linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent);

    &__track {
      display: inline-flex;
      gap: 1.4rem;
      white-space: nowrap;
      animation: barrage-scroll 12s linear infinite;
    }

    &__item {
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.55);
    }
  }

  /* 右侧信息区：标题/专辑/收藏/统计纵向排列，占满封面剩余宽度 */
  &__meta {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  &__title {
    margin: 0;
    font-size: 1.02rem;
    font-weight: 700;
    line-height: 1.45;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__album {
    margin: 0.32rem 0 0;
    font-size: 0.68rem;
    color: #6b7078;
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.2rem;
  }

  /* 标题行内联收藏：弱化文字按钮，与下方收藏按钮状态联动 */
  &__fav {
    display: inline-flex;
    align-items: center;
    gap: 0.12rem;
    margin-left: 0.15rem;
    padding: 0.08rem 0.4rem;
    border: 1px solid #e5e8ec;
    border-radius: 999px;
    background: #fff;
    color: #6b7078;
    font-size: 0.62rem;
    line-height: 1;

    &.is-on {
      color: #ee5b3f;
      border-color: #ffd2c7;
      background: #fff3f0;
    }

    &:disabled {
      opacity: 0.6;
    }
  }

  &__stats {
    display: flex;
    flex-wrap: wrap;
    gap: 0.7rem;
    margin-top: 0.42rem;
    font-size: 0.66rem;
    color: #93989f;

    span {
      display: inline-flex;
      align-items: center;
      gap: 0.15rem;
    }
  }

  /* 实时在听人数：品牌色强调，与累计播放量区分 */
  &__online {
    color: #ee5b3f;
    font-weight: 600;
  }

  &__tip {
    margin: 0.6rem 0 0;
    text-align: center;
    font-size: 0.68rem;
    color: #93989f;
  }
}

@keyframes cover-pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.015); }
}

/* 封面弹幕从右向左循环横飘 */
@keyframes barrage-scroll {
  from { transform: translateX(100%); }
  to { transform: translateX(-100%); }
}

/* 点赞气泡从封面区向上飘出后淡出 */
@keyframes bubble-rise {
  0% { transform: translateY(0) scale(0.6); opacity: 0; }
  15% { opacity: 1; }
  100% { transform: translateY(-7rem) scale(1.15); opacity: 0; }
}

/* 文字稿 */
.transcript {
  margin-top: 0.9rem;
  padding: 0.65rem 0.7rem;
  border-radius: 0.85rem;
  background: rgba(238, 91, 63, 0.06);
  /* 锁宽：长英文报错串不把卡片撑出视口 */
  max-width: 100%;
  box-sizing: border-box;
  overflow-x: hidden;

  &__head {
    display: flex;
    justify-content: space-between;
    font-size: 0.66rem;
    color: #6b7078;
  }

  &__body {
    position: relative;
    max-height: 10.5rem;
    margin-top: 0.35rem;
    padding: 0.15rem 0.2rem 0.25rem;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  &__line {
    display: flex;
    gap: 0.35rem;
    margin: 0 -0.15rem;
    padding: 0.2rem 0.3rem;
    border-radius: 0.45rem;
    font-size: 0.75rem;
    line-height: 1.5;
    color: #5a6067;
    transition: color 0.2s ease, background-color 0.2s ease;

    &.is-active {
      color: #1f2329;
      font-weight: 600;
      background: rgba(238, 91, 63, 0.12);
    }
  }

  &__time {
    flex: none;
    padding-top: 0.04rem;
    font-style: normal;
    font-size: 0.6rem;
    color: #b9bec4;
    font-variant-numeric: tabular-nums;

    .is-active & {
      color: #6b7078;
    }
  }

  &__state {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.25rem;
    margin-top: 0.4rem;
    font-size: 0.7rem;
    line-height: 1.5;
    color: #5a6067;

    /* 报错信息可能是无空格的英文长串，允许收缩并在任意断行，避免撑出横向滚动 */
    span {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;
      word-break: break-word;
    }
  }

  &__teaser {
    margin-top: 0.32rem;
    font-size: 0.76rem;
    line-height: 1.55;
    color: #23272e;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
}

/* 工具行 */
/* 点赞飘屏气泡：绝对定位在舞台封面区，向上飘出后自动回收 */
.bubble {
  position: absolute;
  bottom: 1.4rem;
  font-size: 1.4rem;
  line-height: 1;
  opacity: 0;
  animation: bubble-rise 1.6s ease-out forwards;
  will-change: transform, opacity;
}

/* 右侧红包福利挂件：悬浮入口，独立广告位无投放时不渲染 */
.reward-widget {
  position: fixed;
  right: 0.75rem;
  top: 42%;
  z-index: 120;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  width: 3.4rem;
  padding: 0.6rem 0.35rem;
  border: none;
  border-radius: 1rem;
  background: linear-gradient(160deg, #ff6b57 0%, #ee5b3f 100%);
  color: #fff;
  box-shadow: 0 6px 16px rgba(238, 91, 63, 0.35);

  img {
    width: 1.6rem;
    height: 1.6rem;
    object-fit: cover;
    border-radius: 50%;
  }

  .van-icon {
    font-size: 1.6rem;
  }

  &__text {
    font-size: 0.6rem;
    line-height: 1.2;
  }
}

.toolbar {
  display: flex;
  margin-top: 0.9rem;
  padding-top: 0.7rem;
  border-top: 1px solid rgba(31, 35, 41, 0.08);

  &__item {
    flex: 1;
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    gap: 0.16rem;
    border: none;
    background: transparent;
    color: #5a6067;
    font-size: 0.64rem;

    .van-icon {
      font-size: 0.95rem;
    }

    &.active {
      color: #ee5b3f;
    }
  }
}

/* 进度 */
.progress {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  margin-top: 0.55rem;

  &__time {
    flex: none;
    min-width: 2.1rem;
    font-size: 0.62rem;
    color: #93989f;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }

  &__range {
    flex: 1;
    height: 0.2rem;
    appearance: none;
    border-radius: 999px;
    background: rgba(31, 35, 41, 0.12);
    outline: none;

    &::-webkit-slider-thumb {
      appearance: none;
      width: 0.6rem;
      height: 0.6rem;
      border-radius: 50%;
      background: #ee5b3f;
      box-shadow: 0 0 0 2px rgba(238, 91, 63, 0.18);
    }
  }
}

/* 控制行 */
.controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 0.7rem;
  padding: 0 0.15rem;

  &__mini {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    gap: 0.12rem;
    min-width: 2.3rem;
    border: none;
    background: transparent;
    color: #5a6067;
    font-size: 0.6rem;

    .van-icon {
      font-size: 1rem;
    }
  }

  /* 上/下一曲：三角 + 一道竖线拼成 ⏮ / ⏭（vant 没有 track-prev/track-next 图标） */
  &__track {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.9rem;
    height: 2.05rem;
    border: none;
    background: transparent;
    color: #23272e;

    .van-icon {
      font-size: 0.9rem;
    }

    &::after {
      content: '';
      position: absolute;
      top: 50%;
      width: 0.11rem;
      height: 0.62rem;
      border-radius: 1px;
      background: currentColor;
      transform: translateY(-50%);
    }

    &--prev {
      .van-icon {
        transform: rotate(180deg);
      }

      &::after {
        left: 0.24rem;
      }
    }

    &:not(&--prev)::after {
      right: 0.24rem;
    }

    &:disabled {
      color: #c8ccd1;
    }
  }

  &__step {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.05rem;
    height: 2.05rem;
    border: none;
    border-radius: 50%;
    background: #f2f4f6;
    color: #23272e;

    .van-icon {
      font-size: 0.95rem;
      margin-top: -0.14rem;
    }

    /* 快退：把三角翻转成朝左，和快进对称 */
    &--back .van-icon {
      transform: rotate(180deg);
    }

    em {
      position: absolute;
      bottom: 0.2rem;
      font-size: 0.42rem;
      font-style: normal;
      color: #6b7078;
    }
  }

  &__main {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 3.2rem;
    height: 3.2rem;
    border: none;
    border-radius: 50%;
    color: #ffffff;
    background: linear-gradient(135deg, #ff7a45 0%, #ee5b3f 100%);
    box-shadow: 0 8px 18px rgba(238, 91, 63, 0.32);

    .van-icon {
      font-size: 1.25rem;
    }

    &:disabled {
      background: #f2f4f6;
      color: #b9bec4;
      box-shadow: none;
    }
  }

  /* 未解锁时把播放键换成锁，避免用户以为点一下就能听 */
  &__main--locked {
    color: #6b5524;
    background: linear-gradient(135deg, #ffe9bd, #ffd08a);
  }
}

/* 付费提示条：说明「为什么听不了 / 怎么解锁」 */
.paywall-tip {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin: 0 0.7rem 0.55rem;
  padding: 0.45rem 0.6rem;
  border-radius: 0.6rem;
  background: #fdf7ea;
  border: 1px solid #f2e3c2;
  color: #8a6a25;
  font-size: 0.72rem;

  &--trial {
    background: #fff7f4;
    border-color: #ffd9cd;
    color: #b93a24;
  }

  &__main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.08rem;
    line-height: 1.35;
  }

  &__price {
    font-size: 0.66rem;
    font-weight: 600;
    color: #b93a24;
  }

  &__btn {
    flex: 0 0 auto;
    padding: 0.18rem 0.55rem;
    border: none;
    border-radius: 0.6rem;
    font-size: 0.68rem;
    font-weight: 600;
    color: #4a3b1a;
    background: linear-gradient(135deg, #ffe9bd, #ffd08a);
  }
}

/* 底部会员/购买转化条：锁定且可引导解锁时常驻，点击打开付费墙 */
.member-promo {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin: 0.7rem 0.7rem 0;
  padding: 0.6rem 0.75rem;
  border-radius: 0.8rem;
  background: linear-gradient(135deg, #fff1ec 0%, #ffe3da 100%);
  cursor: pointer;

  &__info {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    min-width: 0;
  }

  &__tag {
    flex: none;
    padding: 0.12rem 0.4rem;
    border-radius: 0.3rem;
    background: #ee5b3f;
    color: #fff;
    font-size: 0.58rem;
    font-weight: 600;
  }

  &__title {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.72rem;
    color: #3a2a24;
  }

  &__cta {
    flex: none;
    padding: 0.3rem 0.7rem;
    border-radius: 999px;
    background: #ee5b3f;
    color: #fff;
    font-size: 0.66rem;
    font-weight: 600;
  }
}

/* 通用卡片 */
.card {
  margin: 0 0.7rem 0.75rem;
  padding: 0.8rem 0.85rem;
  border-radius: 1rem;
  background: #fff;
  box-shadow: 0 2px 10px rgba(23, 28, 38, 0.04);

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 0.5rem;

    h2 {
      margin: 0;
      font-size: 0.86rem;
      font-weight: 700;
      color: #1f2329;
    }
  }

  &__sub {
    font-size: 0.64rem;
    color: #93989f;

    &--link {
      display: inline-flex;
      align-items: center;
      gap: 0.06rem;
      color: #ee5b3f;
      font-weight: 600;
    }
  }

  &__text {
    margin: 0 0 0.5rem;
    font-size: 0.74rem;
    line-height: 1.65;
    color: #5a6067;
    white-space: pre-wrap;
  }
}

.meta-row {
  display: flex;
  justify-content: space-between;
  padding: 0.26rem 0;
  font-size: 0.7rem;
  color: #8b9199;

  span:last-child {
    max-width: 62%;
    color: #4a5058;
    text-align: right;
    word-break: break-all;
  }
}

/* 专辑 */
/* 作者与收益 */
.author-card {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.author-album {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.55rem;
  border-radius: 0.8rem;
  background: #f7f8fa;

  &__cover {
    flex: none;
    width: 3.2rem;
    height: 3.2rem;
    border-radius: 0.65rem;
    object-fit: cover;
    background: #eef0f3;
  }

  &__info {
    flex: 1;
    min-width: 0;

    h3 {
      margin: 0;
      font-size: 0.82rem;
      font-weight: 600;
      color: #1f2329;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  &__meta {
    display: flex;
    gap: 0.55rem;
    margin: 0.3rem 0 0;
    font-size: 0.64rem;
    color: #93989f;
  }

  &__arrow {
    flex: none;
    color: #c3c7cc;
  }
}

.earn-row {
  display: flex;
  gap: 0.5rem;
}

/* 打赏有疑问的客服入口：一行小字，弱于三个操作按钮，但比藏进菜单更容易找到 */
.author-service {
  margin: 0.55rem 0 0;
  text-align: center;
  font-size: 0.72rem;
  color: #8a8f99;

  span {
    color: #ff5b3d;
    font-weight: 600;
  }
}

.earn {
  flex: 1;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 0.18rem;
  padding: 0.5rem 0;
  border: 1px solid #ffd9cd;
  border-radius: 0.75rem;
  background: #fff7f4;
  color: #ee5b3f;
  font-size: 0.66rem;

  .van-icon {
    font-size: 1.05rem;
  }

  &.is-on {
    border-color: #ee5b3f;
    background: #ee5b3f;
    color: #fff;
  }

  &:disabled {
    opacity: 0.6;
  }
}

/* 主播的好伙伴 */
.partner-scroll {
  display: flex;
  gap: 0.7rem;
  overflow-x: auto;
  scrollbar-width: none;
  padding-bottom: 0.1rem;

  &::-webkit-scrollbar {
    display: none;
  }
}

.partner {
  flex: 0 0 auto;
  width: 3.3rem;
  text-align: center;

  img {
    width: 2.7rem;
    height: 2.7rem;
    border-radius: 50%;
    object-fit: cover;
    border: 1px solid #f0f2f6;
    background: #eef0f3;
  }

  &__name {
    margin: 0.28rem 0 0;
    font-size: 0.66rem;
    color: #1f2329;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__meta {
    margin: 0.1rem 0 0;
    font-size: 0.58rem;
    color: #93989f;
  }
}

/* 评论弹层：评论组件默认按整页绝对定位，弹层里改回文档流由外层滚动 */
.comment-sheet {
  display: flex;
  flex-direction: column;
  height: 100%;

  /* 评论组件默认是「挤在文档流里 + sticky 输入框」，弹层里改成
     列表区独立滚动、输入框固定在底部，避免空态把输入框顶出可视区 */
  :deep(.comment-list-container) {
    position: relative;
    height: 100%;
    margin-bottom: 0;
    display: flex;
    flex-direction: column;
  }

  :deep(.van-pull-refresh) {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }

  :deep(.van-list) {
    min-height: 100%;
    display: flex;
    flex-direction: column;
  }

  :deep(.van-empty) {
    margin: auto 0;
    padding: 1rem 0;
  }

  :deep(.comment-input-container) {
    position: static;
    flex: none;
    padding: 0.5rem 0.8rem 0.7rem;
    box-shadow: 0 -4px 10px rgba(23, 28, 38, 0.06);
  }

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.8rem 0.9rem 0.5rem;
    border-bottom: 1px solid #f0f2f5;
    font-size: 0.82rem;
    font-weight: 600;
    color: #1f2329;

    .van-icon {
      font-size: 0.9rem;
      color: #93989f;
    }
  }

  &__body {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
}

/* 投票 */
.vote-list {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  /* 锁宽：不被内部内容撑出弹窗右边界 */
  width: 100%;
  max-width: 100%;
}

.vote-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  width: 100%;
  padding: 0.7rem 0.8rem;
  border: 1px solid #e6e8ec;
  border-radius: 0.7rem;
  background: #f8f9fb;
  font-size: 0.8rem;
  color: #1f2329;

  &__label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__right {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }

  &__count {
    color: #93989f;
    font-size: 0.68rem;
  }

  &.is-voted {
    border-color: #ffbda9;
    background: #fff7f4;

    .vote-item__count {
      color: #d9432c;
    }
  }

  &.is-disabled {
    cursor: default;
  }
}

.tip {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  margin-top: 0.7rem;
  padding-top: 0.6rem;
  border-top: 1px dashed #eef0f3;

  &__label {
    flex: none;
    font-size: 0.72rem;
    color: #8b9199;
  }

  &__amounts {
    flex: 1;
    display: flex;
    gap: 0.3rem;
    overflow-x: auto;
  }

  &__amount {
    flex: none;
    padding: 0.26rem 0.5rem;
    border: 1px solid #e6e8ec;
    border-radius: 999px;
    background: #fff;
    font-size: 0.68rem;
    color: #4a5058;

    &.is-active {
      border-color: #ffbda9;
      color: #d9432c;
      background: #fff7f4;
    }
  }

  &__submit {
    flex: none;
    padding: 0.34rem 0.8rem;
    border: none;
    border-radius: 999px;
    background: linear-gradient(135deg, #ff7a45 0%, #d9432c 100%);
    color: #fff;
    font-size: 0.7rem;
    font-weight: 600;
  }
}

/* 其他专辑横滑 */
.album-scroll {
  display: flex;
  gap: 0.6rem;
  overflow-x: auto;
  padding-bottom: 0.1rem;
}

.album-mini {
  flex: none;
  width: 5rem;

  img {
    width: 5rem;
    height: 5rem;
    border-radius: 0.7rem;
    object-fit: cover;
    background: #eef0f3;
  }

  &__name {
    margin: 0.3rem 0 0;
    font-size: 0.7rem;
    color: #23272e;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  &__meta {
    margin: 0.16rem 0 0;
    font-size: 0.62rem;
    color: #93989f;
  }
}

/* 同系列 */
.series {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.45rem 0;
  border-bottom: 1px solid #f0f2f5;

  &:last-child {
    border-bottom: none;
  }

  img {
    flex: none;
    width: 2.6rem;
    height: 2.6rem;
    border-radius: 0.55rem;
    object-fit: cover;
    background: #eef0f3;
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__title {
    margin: 0;
    font-size: 0.76rem;
    color: #23272e;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__meta {
    display: flex;
    gap: 0.5rem;
    margin: 0.2rem 0 0;
    font-size: 0.62rem;
    color: #93989f;
  }

  &__play {
    flex: none;
    color: #ff7a45;
    font-size: 1.1rem;
  }
}

/* 弹层 */
.sheet {
  /* 配合外层 popup 的 maxHeight：内容超高时内部滚动，不被视口底边裁掉 */
  max-height: 80vh;
  overflow-y: auto;
  /* 锁宽：卡片不超出弹窗/视口右边界 */
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  padding: 0.9rem 0.9rem 1.2rem;

  &__title {
    margin: 0 0 0.5rem;
    font-size: 0.84rem;
    font-weight: 600;
    text-align: center;
    color: #1f2329;
  }

  &__item {
    display: block;
    width: 100%;
    padding: 0.65rem 0;
    border: none;
    border-bottom: 1px solid #f2f4f6;
    background: transparent;
    font-size: 0.8rem;
    color: #4a5058;

    &.is-active {
      color: #d9432c;
      font-weight: 600;
    }
  }

  &__note {
    margin: 0.6rem 0 0;
    font-size: 0.68rem;
    color: #93989f;
    text-align: center;
  }

  &__scroll {
    max-height: 48vh;
    overflow-y: auto;
  }

  &__row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.55rem 0.1rem;
    border-bottom: 1px solid #f2f4f6;
    font-size: 0.76rem;
    color: #4a5058;

    &.is-active {
      color: #d9432c;
      font-weight: 600;
    }
  }

  &__index {
    flex: none;
    width: 3.2rem;
    font-size: 0.62rem;
    color: #d9432c;
  }

  &__name {
    flex: 1;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__time {
    flex: none;
    font-size: 0.64rem;
    color: #93989f;
  }
}

/* 打赏记录：昵称左、金额中、时间右，长昵称省略不换行 */
.reward-list {
  list-style: none;
  margin: 0.4rem 0 0;
  padding: 0;
}

.reward-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0;
  font-size: 0.62rem;
  border-top: 1px solid #f2f3f5;

  &:first-child {
    border-top: 0;
  }

  &__name {
    flex: 1;
    min-width: 0;
    color: #1f2329;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* 「我」标记：让自己的那一笔一眼可辨，不用靠金额去猜 */
  &__me {
    margin-left: 0.25rem;
    padding: 0 0.22rem;
    border-radius: 0.2rem;
    background: #fff1ee;
    color: #ee5b3f;
    font-size: 0.5rem;
    font-style: normal;
    vertical-align: 0.05rem;
  }

  &__amt {
    flex: none;
    color: #ee5b3f;
    font-weight: 600;
  }

  /* 别人的打赏额不下发：灰色弱化成"已打赏"，避免看起来像 0 元 */
  &__amt--hidden {
    color: #a6adbb;
    font-weight: 400;
  }

  &__time {
    flex: none;
    color: #a6adbb;
    font-size: 0.55rem;
  }
}

/* 打赏弹层：金额平铺，按钮通栏 */
.sheet--tip {
  .tip__amounts {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
    width: 100%;
    max-width: 100%;
    box-sizing: border-box;
    overflow: visible;
  }

  .tip__amount {
    flex: none;
    max-width: 100%;
    padding: 0.45rem 0.8rem;
    font-size: 0.74rem;
  }

  .tip__submit {
    width: 100%;
    margin-top: 0.9rem;
    padding: 0.62rem 0;
    border-radius: 0.7rem;
    font-size: 0.8rem;
  }
}
</style>