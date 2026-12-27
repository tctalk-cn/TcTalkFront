<template>
  <div class="quick-upload" ref="rootRef">
    <van-nav-bar
        :title="isAudio ? '上传音频' : '上传视频'"
        left-arrow
        fixed
        placeholder
        @click-left="goBack"
    />

    <van-form @submit="onSubmit">
      <!-- 从稿件页「继续编辑」进来时明确提示：发布后更新同一条稿件，不会新建 -->
      <div v-if="manuscriptId" class="qu-editing-tip">
        <van-icon name="info-o"/>
        <span>{{ editingTip }}</span>
      </div>
      <!-- 一键成片入口：已经选了素材就直接带过去，不用在成片页再挑一遍 -->
      <div class="qu-compose" @click="goCompose">
        <div class="qu-compose__text">
          <p class="qu-compose__title">{{ canComposeWithCurrent ? '用这段素材一键成片' : '试试一键成片' }}</p>
          <p class="qu-compose__desc">
            {{ canComposeWithCurrent
              ? '带上刚选的文件，再补几段，自动套模板出片'
              : '多个视频/图片自动拼接，配好模板、转场和背景音乐' }}
          </p>
        </div>
        <van-icon name="arrow" class="qu-compose__arrow"/>
      </div>
      <!-- 媒体文件 -->
      <section class="qu-card">
        <div class="qu-card__title">媒体文件</div>
        <!-- 还没选文件（或刚清空）：给选文件入口 -->
        <van-uploader
            v-if="!uploading && !playUrl"
            v-model="fileList"
            :accept="isAudio ? 'audio/*' : 'video/*'"
            :max-count="1"
            :max-size="MAX_SIZE"
            :after-read="afterRead"
            :before-delete="onRemoveFile"
            @oversize="onOversize"
        >
          <div class="qu-uploader">
            <van-icon :name="isAudio ? 'music-o' : 'video-o'" size="1.6rem"/>
            <span>{{ isAudio ? '选择音频文件' : '选择视频文件' }}</span>
            <span class="qu-uploader__tip">单个文件不超过 {{ MAX_SIZE_MB }}MB</span>
          </div>
        </van-uploader>
        <!-- 上传中：给真实进度。之前只有一个转圈，几十分钟的音频看起来像卡住没传 -->
        <div v-else-if="uploading" class="qu-progress">
          <div class="qu-progress__head">
            <van-loading size="0.9rem"/>
            <span class="qu-progress__name">{{ currentFileName }}</span>
            <span class="qu-progress__percent">{{ uploadPercent }}%</span>
          </div>
          <van-progress
              :percentage="uploadPercent"
              :show-pivot="false"
              stroke-width="6px"
              color="#ee5b3f"
              track-color="#f6e4e0"
          />
          <p class="qu-progress__tip">{{ uploadStageText }}</p>
        </div>
        <!-- 已上传：占位要从"选择音频文件"换成文件卡，否则用户以为压根没传上去 -->
        <div v-else class="qu-file">
          <div class="qu-file__icon">
            <van-icon :name="isAudio ? 'music-o' : 'video-o'"/>
          </div>
          <div class="qu-file__meta">
            <p class="qu-file__name">{{ currentFileName }}</p>
            <p class="qu-file__sub">
              时长 {{ formatDuration(durationInMs) }}<template v-if="sizeText"> · {{ sizeText }}</template>
            </p>
          </div>
          <span class="qu-file__change" @click="changeFile">更换</span>
        </div>
        <div v-if="!uploading && playUrl" class="qu-status qu-status--ok">
          <van-icon name="passed"/>
          <span>已上传{{ isAudio ? '，可以先试听' : '，预览看到的就是发布后的画面' }}</span>
          <van-tag v-if="mergedBgmName" round plain type="primary">BGM · {{ mergedBgmName }}</van-tag>
          <span v-if="sourceFile" class="qu-status__relink" @click="remix">
            {{ bgmEnabled && selectedBgm ? '重新合成' : '重新上传' }}
          </span>
          <span v-else class="qu-status__relink" @click="changeFile">重新上传</span>
        </div>
        <!-- 已经选好素材时给一条更直接的捷径：不用先上传，直接进成片页套模板 -->
        <div v-if="canComposeWithCurrent" class="qu-compose-go" @click="goCompose">
          <van-icon name="video-o"/>
          <span>直接用一键成片加工</span>
          <em>自动套模板，多段拼接更好看</em>
        </div>
      </section>

      <!-- 视频预览：选完文件就能先看画面，上传完成后切到线上成品 -->
      <section v-if="!isAudio && videoPreviewSrc" class="qu-card">
        <div class="qu-card__row">
          <div class="qu-bgm__head">
            <span class="qu-card__title qu-card__title--inline">视频预览</span>
            <van-tag v-if="videoLocalPreview" round plain type="warning">本地画面 · 未上传</van-tag>
            <span class="qu-bgm__hint">{{ videoLocalPreview ? '上传中，可先看本地画面' : '点击播放' }}</span>
          </div>
          <span class="qu-player__duration" v-if="durationInMs > 0">{{ formatDuration(durationInMs) }}</span>
        </div>
        <div class="qu-video">
          <video
              :key="videoPreviewSrc"
              class="qu-video__el"
              :src="videoPreviewSrc"
              :poster="coverUrl || undefined"
              preload="metadata"
              playsinline
              webkit-playsinline
              controls
          />
        </div>
        <p class="qu-video__tip">
          {{ mergedBgmName
            ? `已混入背景音乐「${mergedBgmName}」，预览听到的就是发布后的效果。`
            : '确认画面没问题再发布，不满意可以直接重新上传。' }}
        </p>
      </section>

      <!-- 音频试听：上传后直接能听，不用先发布 -->
      <section v-if="isAudio && audioSrc" class="qu-card">
        <div class="qu-card__row">
          <div class="qu-bgm__head">
            <span class="qu-card__title qu-card__title--inline">试听</span>
            <van-tag v-if="previewMixUrl" round plain type="warning">合成试听 · 未上传</van-tag>
            <span class="qu-bgm__hint">{{ uploading ? '本地预览' : '点击播放' }}</span>
          </div>
          <span class="qu-player__duration" v-if="audioTotal > 0">{{ formatDuration(audioTotal * 1000) }}</span>
        </div>
        <div class="qu-player">
          <div class="qu-player__control">
            <div class="qu-player__play" @click="toggleAudio">
              <van-icon :name="audioPlaying ? 'pause' : 'play'"/>
            </div>
            <van-slider
                v-model="audioProgress"
                class="qu-player__slider"
                :min="0"
                :max="100"
                :step="0.1"
                bar-height="3px"
                active-color="#ee5b3f"
                @change="seekAudio"
            />
          </div>
          <div class="qu-player__meta">
            <span>{{ formatDuration(audioCurrent * 1000) }}</span>
            <span>{{ formatDuration(audioTotal * 1000) }}</span>
          </div>
        </div>
        <audio
            ref="audioRef"
            class="qu-player__source"
            :src="audioSrc"
            preload="metadata"
            @loadedmetadata="onAudioLoaded"
            @timeupdate="onAudioTimeUpdate"
            @play="onAudioPlay"
            @pause="onAudioPause"
            @ended="onAudioPause"
        />
      </section>

      <!-- 字幕：默认关闭，用户主动打开后才调后端识别，避免每次上传都白烧一遍 ASR -->
      <section v-if="isAudio" class="qu-card">
        <div class="qu-card__row">
          <div class="qu-bgm__head">
            <span class="qu-card__title qu-card__title--inline">字幕</span>
            <span class="qu-bgm__hint">{{ subtitleHint }}</span>
          </div>
          <van-switch v-model="subtitleEnabled" size="18px" active-color="#ee5b3f" @change="onSubtitleSwitch"/>
        </div>

        <p v-if="!subtitleEnabled" class="qu-sub__tip">
          字幕默认关闭，打开开关后会识别音频生成字幕（也可以手动添加）。
        </p>

        <template v-if="subtitleEnabled">
          <div v-if="subtitleGenerating" class="qu-sub__state">
            <van-loading size="1rem"/>
            <span>正在识别音频，生成字幕…</span>
          </div>
          <div v-else-if="subtitleFailed" class="qu-sub__state qu-sub__state--error">
            <van-icon name="warning-o"/>
            <span class="qu-sub__error-text">{{ subtitleError || '字幕生成失败' }}</span>
            <span class="qu-sub__link" @click="startManualSubtitles">手动添加</span>
            <span class="qu-sub__link" @click="generateSubtitles">重试</span>
          </div>
          <template v-else>
            <p v-if="!subtitleLines.length" class="qu-sub__tip">
              {{ playUrl ? '还没有字幕，可以点「生成字幕」或手动添加' : '上传完成后点「生成字幕」即可识别' }}
            </p>
            <div v-if="subtitleLines.length" class="qu-sub__list">
              <div v-for="(line, index) in subtitleLines" :key="index" class="qu-sub__item">
                <span class="qu-sub__time" @click="seekTo(line.start)">{{ formatDuration(line.start) }}</span>
                <van-field
                    v-model="line.text"
                    type="textarea"
                    autosize
                    maxlength="200"
                    placeholder="这一句的台词"
                    class="qu-sub__input"
                />
                <van-icon name="cross" class="qu-sub__del" @click="removeSubtitleLine(index)"/>
              </div>
            </div>
            <div class="qu-sub__actions">
              <span class="qu-sub__count">共 {{ subtitleLines.length }} 句</span>
              <span class="qu-sub__link" @click="generateSubtitles">
                {{ subtitleLines.length ? '重新识别' : '生成字幕' }}
              </span>
              <span class="qu-sub__link" @click="addSubtitleLine">添加一句</span>
            </div>
            <p class="qu-sub__tip">发布后字幕会跟随音频展示，听众可点句子跳转播放。</p>
          </template>
        </template>
      </section>

      <!-- 视频增强：提取文字 + 配乐合成，默认收起，点「打开」才会真正跑识别/合成 -->
      <section v-if="!isAudio && playUrl" class="qu-card">
        <div class="qu-card__row">
          <div class="qu-bgm__head">
            <span class="qu-card__title qu-card__title--inline">文字与配乐</span>
            <span class="qu-bgm__hint">{{ extrasOpen ? '识别与试听都在本机服务端跑' : '提取视频里的文字，或加一段背景音乐' }}</span>
          </div>
          <van-button
              size="mini"
              :type="extrasOpen ? 'default' : 'primary'"
              plain
              round
              @click="toggleExtras"
          >{{ extrasOpen ? '收起' : '打开' }}</van-button>
        </div>

        <template v-if="extrasOpen">
          <!-- 提取文字 -->
          <div class="qu-extra__block">
            <div class="qu-extra__head">
              <span class="qu-extra__title">提取文字</span>
              <span class="qu-extra__hint">{{ textHint }}</span>
            </div>
            <div class="qu-extra__actions">
              <button
                  type="button"
                  class="qu-btn qu-btn--primary"
                  :disabled="textExtracting"
                  @click="extractVideoText"
              >
                <van-loading v-if="textExtracting" size="12px" color="#fff"/>
                <van-icon v-else :name="videoTextLines.length ? 'replay' : 'audio'"/>
                <span>{{ videoTextLines.length ? '重新提取' : '开始提取' }}</span>
              </button>
              <button v-if="videoTextLines.length" type="button" class="qu-btn" @click="copyVideoText">
                <van-icon name="description"/>
                <span>复制全文</span>
              </button>
            </div>
            <div v-if="textExtracting" class="qu-sub__state">
              <van-loading size="1rem"/>
              <span>正在识别语音，长视频需要一会儿…</span>
            </div>
            <p v-else-if="textError" class="qu-sub__tip qu-sub__tip--error">{{ textError }}</p>
            <div v-else-if="videoTextLines.length" class="qu-text__list">
              <div v-for="(line, index) in videoTextLines" :key="index" class="qu-text__item">
                <div class="qu-text__meta">
                  <span class="qu-text__time">{{ formatDuration(line.start) }}</span>
                  <van-icon name="cross" class="qu-text__del" @click="removeTextLine(index)"/>
                </div>
                <textarea
                    v-model="line.text"
                    class="qu-text__input"
                    rows="1"
                    placeholder="这一段没有识别到文字，可直接补上"
                    @input="autoGrowText"
                ></textarea>
              </div>
              <p class="qu-text__foot">共 {{ videoTextLines.length }} 段 · 文字可直接修改，改完复制带走</p>
            </div>
            <p v-else class="qu-sub__tip">点「开始提取」把视频里的说话内容转成文字，可以直接复制去写标题或简介。</p>
          </div>

          <!-- 背景音乐 -->
          <div class="qu-extra__block">
            <div class="qu-extra__head">
              <span class="qu-extra__title">背景音乐</span>
              <span class="qu-extra__hint">{{ selectedBgm ? selectedBgm.name : '未选择' }}</span>
            </div>
            <div class="qu-card__row qu-card__row--tight" @click="openBgmPicker">
              <span class="qu-card__label">音乐</span>
              <div class="qu-card__value">
                <template v-if="selectedBgm">
                  <span class="qu-bgm__dot" :style="{background: selectedBgm.coverColor}"/>
                  <span class="qu-bgm__name">{{ selectedBgm.name }}</span>
                  <span class="qu-bgm__mood">{{ selectedBgm.mood }}</span>
                </template>
                <span v-else class="qu-card__placeholder">去音乐库挑一首</span>
                <van-icon name="arrow" class="qu-card__arrow"/>
              </div>
            </div>

            <template v-if="selectedBgm">
              <div class="qu-bgm__row">
                <span class="qu-bgm__row-label">音乐音量</span>
                <van-slider
                    v-model="bgmVolume"
                    class="qu-bgm__slider"
                    :min="0"
                    :max="1"
                    :step="0.05"
                    bar-height="3px"
                    active-color="#ee5b3f"
                />
                <span class="qu-bgm__value">{{ Math.round(bgmVolume * 100) }}%</span>
              </div>
              <div class="qu-bgm__row">
                <span class="qu-bgm__row-label">原声音量</span>
                <van-slider
                    v-model="originVolume"
                    class="qu-bgm__slider"
                    :min="0"
                    :max="1"
                    :step="0.05"
                    bar-height="3px"
                    active-color="#ee5b3f"
                />
                <span class="qu-bgm__value">{{ Math.round(originVolume * 100) }}%</span>
              </div>
              <div class="qu-bgm__presets">
                <span
                    v-for="preset in ORIGIN_PRESETS"
                    :key="preset"
                    class="qu-bgm__preset"
                    :class="{'is-active': Math.abs(originVolume - preset) < 0.01}"
                    @click="originVolume = preset"
                >{{ preset === 0 ? '静音' : Math.round(preset * 100) + '%' }}</span>
                <span class="qu-bgm__preset-tip">{{ originPresetTip }}</span>
              </div>

              <!-- 实时预听：本地两条音轨直接叠加，拖音量即时出声，不生成文件 -->
              <div class="qu-rt">
                <button type="button" class="qu-btn" :class="{'qu-btn--primary': !rtPlaying}" @click.stop.prevent="toggleRealtime">
                  <van-icon :name="rtPlaying ? 'pause' : 'play'"/>
                  <span>{{ rtPlaying ? '暂停预听' : '实时预听' }}</span>
                </button>
                <span class="qu-rt__tip">
                  {{ rtPlaying ? '本地实时叠加，拖动音量立即听得到' : '不用等生成，点一下就能边调边听' }}
                </span>
              </div>
              <div v-if="rtOpen" class="qu-video qu-video--clip qu-rt__stage">
                <video
                    ref="rtVideoRef"
                    :src="rtSrc"
                    class="qu-video__el"
                    preload="metadata"
                    playsinline
                    webkit-playsinline
                    :controls="rtBlocked"
                    @click.stop.prevent="toggleRealtime"
                    @timeupdate="syncRealtime"
                    @seeked="realignRealtime"
                    @ended="stopRealtime"
                    @error="onRealtimeError"
                />
                <audio ref="rtAudioRef" :src="selectedBgm?.previewUrl || ''" loop preload="auto"/>
                <p v-if="rtBlocked" class="qu-rt__blocked">
                  {{ rtBlockedTip }}
                </p>
              </div>

              <!-- 试听：只截一小段、按最低码率合成，几秒出结果 -->
              <div v-if="clipMaxStart > 0" class="qu-bgm__row">
                <span class="qu-bgm__row-label">试听位置</span>
                <van-slider
                    v-model="clipStartSec"
                    class="qu-bgm__slider"
                    :min="0"
                    :max="clipMaxStart"
                    :step="1"
                    bar-height="3px"
                    active-color="#ee5b3f"
                />
                <span class="qu-bgm__value">{{ clipStartSec }}s</span>
              </div>
              <div class="qu-extra__actions">
                <button type="button" class="qu-btn" :disabled="clipPreviewing" @click="previewClip">
                  <van-loading v-if="clipPreviewing" size="12px"/>
                  <van-icon v-else name="play-circle-o"/>
                  <span>{{ clipPreviewUrl ? '重新试听' : '试听合成效果' }}</span>
                </button>
                <span class="qu-extra__range">第 {{ clipStartSec }} 秒起 {{ CLIP_SECONDS }} 秒 · 低码率</span>
              </div>
              <div class="qu-extra__sync" v-if="!rtOpen" @click="autoPreview = !autoPreview">
                <van-icon :name="autoPreview ? 'checked' : 'circle'" class="qu-extra__sync-icon"/>
                <span class="qu-extra__sync-text">调整音量时自动更新试听</span>
                <span v-if="clipPreviewing && clipTouched" class="qu-extra__sync-state">生成中…</span>
              </div>
              <!-- 实时预听优先：用了它就不再叠一个生成出来的片段播放器 -->
              <div v-if="clipPreviewUrl && !rtOpen" class="qu-video qu-video--clip">
                <video
                    ref="clipVideoRef"
                    :key="clipPreviewUrl"
                    class="qu-video__el"
                    :src="clipPreviewUrl"
                    preload="metadata"
                    playsinline
                    webkit-playsinline
                    controls
                />
              </div>
              <div v-if="clipPreviewUrl || rtOpen" class="qu-extra__actions qu-extra__actions--between">
                <span class="qu-bgm__preview-tip">{{ rtOpen ? realtimeHint : clipHint }}</span>
                <button type="button" class="qu-btn qu-btn--primary" :disabled="applyingBgm" @click="applyBgmToVideo">
                  <van-loading v-if="applyingBgm" size="12px" color="#fff"/>
                  <van-icon v-else name="music-o"/>
                  <span>{{ mergedBgmName ? '重新合成到作品' : '合成到作品' }}</span>
                </button>
              </div>
              <p class="qu-bgm__tip">
                {{ mixModeTip }}；先试听一小段确认音量和循环位置，满意再合成到作品，合成后预览区听到的就是发布版本。
              </p>
            </template>
            <p v-else class="qu-bgm__tip">还没有选择音乐，选好后可以先试听一小段。</p>
          </div>
        </template>
      </section>

      <!-- 背景音乐（音频用；视频走上面的「文字与配乐」） -->
      <section v-if="isAudio" class="qu-card">
        <div class="qu-card__row">
          <div class="qu-bgm__head">
            <span class="qu-card__title qu-card__title--inline">背景音乐</span>
            <span class="qu-bgm__hint">选一首，合成后再入库</span>
          </div>
          <van-switch v-model="bgmEnabled" size="18px" active-color="#ee5b3f" @change="onBgmSwitch"/>
        </div>

        <template v-if="bgmEnabled">
          <div class="qu-card__row" @click="openBgmPicker">
            <span class="qu-card__label">音乐</span>
            <div class="qu-card__value">
              <template v-if="selectedBgm">
                <span class="qu-bgm__dot" :style="{background: selectedBgm.coverColor}"/>
                <span class="qu-bgm__name">{{ selectedBgm.name }}</span>
                <span class="qu-bgm__mood">{{ selectedBgm.mood }}</span>
              </template>
              <span v-else class="qu-card__placeholder">去音乐库挑一首</span>
              <van-icon name="arrow" class="qu-card__arrow"/>
            </div>
          </div>

          <div v-if="selectedBgm" class="qu-bgm__panel">
            <div class="qu-bgm__row">
              <span class="qu-bgm__row-label">音乐音量</span>
              <van-slider
                  v-model="bgmVolume"
                  class="qu-bgm__slider"
                  :min="0"
                  :max="1"
                  :step="0.05"
                  bar-height="3px"
                  active-color="#ee5b3f"
              />
              <span class="qu-bgm__value">{{ Math.round(bgmVolume * 100) }}%</span>
            </div>
            <div class="qu-bgm__row">
              <span class="qu-bgm__row-label">原声音量</span>
              <van-slider
                  v-model="originVolume"
                  class="qu-bgm__slider"
                  :min="0"
                  :max="1"
                  :step="0.05"
                  bar-height="3px"
                  active-color="#ee5b3f"
              />
              <span class="qu-bgm__value">{{ Math.round(originVolume * 100) }}%</span>
            </div>
            <div v-if="isAudio" class="qu-bgm__preview">
              <van-button
                  size="small"
                  type="primary"
                  plain
                  round
                  :loading="previewing"
                  :disabled="!sourceFile"
                  @click="previewMerge"
              >{{ previewMixUrl ? '重新试听' : '试听合成效果' }}</van-button>
              <span class="qu-bgm__preview-tip">{{ previewHint }}</span>
            </div>
            <p class="qu-bgm__tip">
              {{ mixModeTip }}；音乐自动循环到作品结束。
            </p>
          </div>
          <p v-else class="qu-bgm__tip">还没有选择音乐，选好后点「重新合成」即可生成带音乐的作品。</p>
        </template>
      </section>

      <!-- 标题与描述 -->
      <section class="qu-card">
        <van-field
            v-model="title"
            label="标题"
            placeholder="给这个作品起个名字"
            maxlength="40"
            show-word-limit
            :rules="[{required: true, message: '请填写标题'}]"
        />
        <van-field
            v-model="description"
            label="简介"
            type="textarea"
            rows="2"
            autosize
            maxlength="200"
            show-word-limit
            placeholder="补充一点介绍（选填）"
        />
      </section>

      <!-- 归属专辑 -->
      <section class="qu-card">
        <div class="qu-card__row" @click="openAlbumPicker">
          <span class="qu-card__label">归属专辑</span>
          <div class="qu-card__value">
            <template v-if="selectedAlbum">
              <img class="qu-card__cover" :src="selectedAlbum.coverUrl" alt=""/>
              <span>{{ selectedAlbum.name }}</span>
              <van-tag v-if="isLastSelected(selectedAlbum.id)" type="warning" round>上次选择</van-tag>
            </template>
            <span v-else class="qu-card__placeholder">请选择专辑</span>
            <van-icon name="arrow" class="qu-card__arrow"/>
          </div>
        </div>
        <div v-if="!selectableAlbums.length && albumsLoaded" class="qu-empty">
          <span>没有可发布新作品的专辑（已完结的专辑不能再更新），先创建一个</span>
          <van-button size="small" type="primary" round @click="goCreateAlbum">创建专辑</van-button>
        </div>
      </section>

      <!-- 封面：视频可直接从画面里截一帧，也支持本地上传；一张图都没有时可以 AI 生成几张挑一张 -->
      <section class="qu-card">
        <div class="qu-card__row">
          <span class="qu-card__label">封面</span>
          <div class="qu-card__value">
            <template v-if="coverUrl">
              <img class="qu-card__cover" :src="coverUrl" alt=""/>
              <span class="qu-cover__meta">{{ coverMetaText }}</span>
            </template>
            <span v-else class="qu-card__placeholder">
              {{ isAudio ? '没现成的图？可以让 AI 生成一张，或不传沿用专辑封面' : '自动截取视频画面；也可以 AI 生成一张' }}
            </span>
          </div>
        </div>
        <div class="qu-cover__actions">
          <div
              v-if="!isAudio"
              class="qu-cover__btn"
              :class="{disabled: !videoObjectUrl}"
              @click="openFramePicker"
          >
            <van-icon name="video-o"/>
            <span>{{ coverSource === "video" ? "换一帧" : "从视频截取" }}</span>
          </div>
          <!-- AI 生成：直接在本页出图并回填，用户不必跑去 AI 创作工作台再跳回来 -->
          <div class="qu-cover__btn" @click="showAiCover = true">
            <van-icon name="brush-o"/>
            <span>{{ coverUrl ? "AI 换一张" : "AI 生成" }}</span>
          </div>
          <van-uploader v-model="coverList" accept="image/*" :max-count="1" :after-read="afterReadCover">
            <div class="qu-cover__btn qu-cover__btn--plain">
              <van-icon name="photograph"/>
              <span>本地上传</span>
            </div>
          </van-uploader>
        </div>
        <p v-if="!isAudio" class="qu-cover__tip">视频上传后会先自动截取一帧，不满意可以拖动进度换一帧。</p>
      </section>

      <div class="qu-actions">
        <!-- 草稿是真实落库的一条稿件，保存后稿件页能继续编辑；这里显式给按钮，避免用户以为只有发布才有数据 -->
        <van-button
            v-if="manuscriptId || playUrl"
            round
            block
            class="qu-actions__draft"
            native-type="button"
            :loading="draftSaving"
            :disabled="submitting || uploading || draftSaving"
            @click="saveAsDraft"
        >保存草稿
        </van-button>
        <van-button
            type="primary"
            round
            block
            :loading="submitting || uploading"
            :disabled="submitting || uploading || !playUrl"
            :loading-text="submitting ? '正在提交并检测…' : (uploading ? `上传中 ${uploadPercent}%` : '处理中…')"
            native-type="submit"
        >
          {{ isAudio ? '发布音频' : '发布视频' }}
        </van-button>
      </div>
    </van-form>

    <!-- 背景音乐库（上传页与一键成片共用同一组件） -->
    <BgmPicker v-model:show="showBgmPicker" v-model="selectedBgm" :preview-volume="bgmVolume" :channel="isAudio ? 'audio' : 'video'"/>

    <!-- 取帧用的隐藏 video：客户端 canvas 截帧，不额外占用服务端资源 -->
    <video
        ref="frameVideoRef"
        class="qu-frame__source"
        :src="videoObjectUrl"
        preload="auto"
        muted
        playsinline
    />

    <!-- 从视频截取封面 -->
    <van-popup v-model:show="showFramePicker" round position="bottom" :style="{height: '72%'}">
      <div class="qu-frame">
        <div class="qu-frame__header">
          <span>从视频截取封面</span>
          <van-icon name="cross" @click="showFramePicker = false"/>
        </div>
        <div class="qu-frame__body">
          <div class="qu-frame__preview">
            <img v-if="framePreview" :src="framePreview" alt=""/>
            <div v-else class="qu-frame__loading">
              <van-loading size="1.1rem"/>
              <span>正在取帧…</span>
            </div>
          </div>
          <div class="qu-frame__slider">
            <van-slider
                v-model="frameTime"
                :min="0"
                :max="frameMax"
                :step="0.1"
                bar-height="4px"
                active-color="#ee5b3f"
                @change="previewFrame"
            />
          </div>
          <div class="qu-frame__meta">
            <span>第 {{ frameTime.toFixed(1) }} 秒</span>
            <span>共 {{ frameMax.toFixed(1) }} 秒</span>
          </div>
          <p class="qu-frame__tip">拖动滑块挑一帧，满意就设为封面。</p>
        </div>
        <div class="qu-frame__actions">
          <van-button plain round type="primary" @click="showFramePicker = false">取消</van-button>
          <van-button
              type="primary"
              round
              color="linear-gradient(135deg, #ff8a5c, #ee5b3f)"
              :loading="applyingCover"
              @click="applyFrame"
          >
            使用这一帧
          </van-button>
        </div>
      </div>
    </van-popup>

    <!-- AI 生成封面：标题/简介默认带本页已填内容，选定后直接回填封面 -->
    <AiCoverPanel
        v-model:show="showAiCover"
        :title="title"
        :description="description"
        :album-name="selectedAlbum?.name || ''"
        @use="applyAiCover"
    />

    <!-- 专辑选择 -->
    <van-popup v-model:show="showAlbumPicker" round position="bottom" :style="{height: '60%'}">
      <div class="qu-picker">
        <div class="qu-picker__header">
          <span>选择专辑</span>
          <van-icon name="cross" @click="showAlbumPicker = false"/>
        </div>
        <div class="qu-picker__body">
          <van-empty v-if="!selectableAlbums.length" description="没有可发布的专辑（已完结的不能更新）">
            <van-button size="small" type="primary" round @click="goCreateAlbum">去创建专辑</van-button>
          </van-empty>
          <div
              v-for="album in selectableAlbums"
              :key="album.id"
              class="qu-picker__item"
              :class="{active: selectedAlbum?.id === album.id}"
              @click="selectAlbum(album)"
          >
            <img class="qu-picker__cover" :src="album.coverUrl" alt=""/>
            <div class="qu-picker__info">
              <div class="qu-picker__name">{{ album.name }}</div>
              <div class="qu-picker__meta">共 {{ mediaCountOf(album) }} 个作品</div>
            </div>
            <van-tag v-if="isLastSelected(album.id)" type="warning" round>上次选择</van-tag>
            <van-icon v-if="selectedAlbum?.id === album.id" name="success" class="qu-picker__check"/>
          </div>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, ref, watch} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";
import type {Album} from "@/models/album.ts";
import {useAlbumStore} from "@/stores/album_store.ts";
import {useVideoStore} from "@/stores/video_store.ts";
import {type BgmTrack, useMixFromUrl, usePreviewWithBgm, usePreviewWithBgmFromUrl} from "@/api/creation/bgm_api.ts";
import {type TranscriptPreview, usePreviewTranscript} from "@/api/creation/transcript_api.ts";
import BgmPicker from "@/views/creation/components/BgmPicker.vue";
import AiCoverPanel from "@/views/creation/components/AiCoverPanel.vue";
import {stashComposeFiles} from "@/views/creation/compose/compose_draft.ts";
import {
  MANUSCRIPT_STATUS,
  useQueryOwnMemberManuscript,
} from "@/api/creation/media_api.ts";
import type {MemberManuscript, MemberManuscriptDraft} from "@/api/creation/media_api.ts";
import {useManuscriptPublish} from "@/composables/useManuscriptPublish.ts";
import {useUploadPlayUrl} from "@/api/creation/media_upload_preview_api.ts";

const route = useRoute();
const router = useRouter();
const albumStore = useAlbumStore();
const videoStore = useVideoStore();

const MAX_SIZE_MB = 500;
const MAX_SIZE = MAX_SIZE_MB * 1024 * 1024;
const LAST_ALBUM_KEY = "tc-last-upload-album";

const isAudio = computed(() => String(route.query.type || "video") === "audio");

const fileList = ref<any[]>([]);
const coverList = ref<any[]>([]);
const albums = ref<Album[]>([]);
const albumsLoaded = ref(false);
const selectedAlbum = ref<Album | null>(null);
const lastSelectedAlbumId = ref<string>("");
const showAlbumPicker = ref(false);

const title = ref("");
const description = ref("");
const playUrl = ref("");
/**
 * 播放用的可直连地址：音视频桶已私有化，库里存的裸 playUrl 浏览器直连会 401，
 * 这里存后端按"上传归属"现签的短期地址；存库仍然用 playUrl（必须是裸地址）。
 */
const playPreviewUrl = ref("");
const coverUrl = ref("");
const sizeInBytes = ref(0);
const durationInMs = ref(0);
const uploading = ref(false);
const submitting = ref(false);

/**
 * 按当前 playUrl 换一条可播地址（音视频桶私有，裸地址直连 401）。
 * 签名失败时退回 playUrl：本地公共读环境仍能播，不要因为一次签名失败整块不可播。
 */
const refreshPlayPreview = async () => {
  const raw = playUrl.value;
  if (!raw) {
    playPreviewUrl.value = "";
    return;
  }
  try {
    const res = await useUploadPlayUrl(raw);
    playPreviewUrl.value = res?.data || raw;
  } catch (e) {
    playPreviewUrl.value = raw;
  }
};

/** 根容器引用：用于按底部固定操作栏高度同步下留白 */
const rootRef = ref<HTMLElement>();
/** 底部固定操作栏高度观察器：底栏高度变化时重新同步根容器留白 */
let actionsResizeObserver: ResizeObserver | undefined;

/* ------------------------------ 上传进度 ------------------------------ */
/**
 * 真实上传进度（0-100）与已用秒数。
 * 大文件（几十 MB 音频/视频）走 30 分钟超时，中间如果只有一个转圈，
 * 用户完全判断不了"在传"还是"卡死"，所以进度和耗时都要露出来。
 */
const uploadPercent = ref(0);
const uploadElapsedSec = ref(0);
let uploadTicker: number | undefined;

const startUploadTicker = () => {
  uploadPercent.value = 0;
  uploadElapsedSec.value = 0;
  stopUploadTicker();
  uploadTicker = window.setInterval(() => {
    uploadElapsedSec.value += 1;
  }, 1000);
};

const stopUploadTicker = () => {
  if (uploadTicker !== undefined) {
    window.clearInterval(uploadTicker);
    uploadTicker = undefined;
  }
};

const onUploadProgress = (percent: number) => {
  // 只增不减：分片回调偶尔会回退，进度条倒退比不动更让人怀疑
  if (percent > uploadPercent.value) {
    uploadPercent.value = percent;
  }
};

/** 进度 100% 之后还有服务端解析时长/合成 BGM 的等待，文案要区分开，别让用户以为又卡住了 */
const uploadStageText = computed(() => {
  const elapsed = formatDuration(uploadElapsedSec.value * 1000);
  if (uploadPercent.value <= 0) return `正在连接服务器…已用 ${elapsed}`;
  if (uploadPercent.value < 100) return `已用 ${elapsed}，请保持页面打开，传完会自动进入下一步`;
  if (applyingBgm.value) return `文件已传完，服务端正在合成「${selectedBgm.value?.name || '背景音乐'}」…`;
  return "文件已传完，正在解析时长和封面…";
});

/** 当前文件名：优先取本地选中的文件，其次从线上地址里取 */
const currentFileName = computed(() => {
  if (sourceFile.value?.name) return sourceFile.value.name;
  const fromUrl = (playUrl.value || "").split("?")[0].split("/").pop() || "";
  try {
    return fromUrl ? decodeURIComponent(fromUrl) : (isAudio.value ? "音频文件" : "视频文件");
  } catch (e) {
    return fromUrl || (isAudio.value ? "音频文件" : "视频文件");
  }
});

const sizeText = computed(() => {
  const mb = (sizeInBytes.value || 0) / 1024 / 1024;
  if (!mb) return "";
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(sizeInBytes.value / 1024))} KB`;
});

/** 换文件：回到选文件入口。清掉线上地址，避免拿旧文件去发布 */
const changeFile = () => {
  playUrl.value = "";
  fileList.value = [];
  sourceFile.value = null;
  sizeInBytes.value = 0;
  durationInMs.value = 0;
  mergedBgmId.value = "";
  mergedBgmName.value = "";
  releaseVideoUrl();
  releaseAudioUrl();
  resetAudioPlayer();
  resetPreviewMix();
  resetSubtitles();
  resetExtras();
};

/* ------------------------------ 稿件三态续编辑 ------------------------------ */
/** 把当前表单打包成稿件草稿：id 非空表示续编辑同一条，status 区分上传中/草稿 */
const buildDraft = (status: 2 | 3): MemberManuscriptDraft => ({
  id: manuscriptId.value || undefined,
  status,
  title: title.value.trim().slice(0, 100),
  description: description.value.slice(0, 512),
  coverUrl: coverUrl.value || "",
  playUrl: playUrl.value || "",
  fullHlsUrl: "",
  albumId: selectedAlbum.value?.id ?? null,
  albumName: selectedAlbum.value?.name || "",
  mediaType: isAudio.value ? 1 : 0,
  durationInMs: Math.round(durationInMs.value || 0),
  // 字幕要跟着草稿走：否则从稿件页续编辑时开关回到"已关闭"、识别好的字幕一句不剩
  // 关掉开关时显式传空串（清空），而不是不传（不传后端会跳过更新、旧字幕继续留着）
  subtitleEnabled: subtitleEnabled.value ? 1 : 0,
  transcriptSegments: subtitleSegmentsJson.value,
});
// 三态发布逻辑统一走共用 composable，与其他发布入口保持一致
const {manuscriptId, existingMediaId, manuscriptStatus, saveDraft, publishWithManuscript} =
  useManuscriptPublish(buildDraft);
// 从稿件页带过来的续编辑参数：稿件ID / 已发布作品ID / 状态
manuscriptId.value = String(route.query.manuscriptId || "");
existingMediaId.value = String(route.query.mediaId || "");
manuscriptStatus.value = Number(route.query.status || 0);
const draftSaving = ref(false);

/** 顶部提示文案，区分续编辑与新建，避免用户以为发布会另起一条 */
const editingTip = computed(() => {
  if (Number(manuscriptStatus.value) === MANUSCRIPT_STATUS.uploading) {
    return "上次上传未完成，请重新选择文件；原稿件会继续沿用，不会新建";
  }
  if (existingMediaId.value) {
    return "正在编辑已有稿件，发布后更新原作品，不会新建数据";
  }
  return "正在编辑草稿，发布后仍是同一条稿件";
});

/** 原始文件留在内存里，换音乐/调音量后可重新合成，不必再选一次文件 */
const sourceFile = ref<File | null>(null);

/** 能否用当前素材直接进一键成片：音频走混剪没意义，视频选了文件才给捷径 */
const canComposeWithCurrent = computed(() => !isAudio.value && !!sourceFile.value);

/* ------------------------------ 背景音乐 ------------------------------ */
const bgmEnabled = ref(false);
const selectedBgm = ref<BgmTrack | null>(null);
const bgmVolume = ref(0.35);
/** 原声音量 0-1：压低原声就能当旁白/解说垫底，0 等于只留背景音乐 */
const originVolume = ref(1);
/** 原声快速档位，方便一键压到常见的“垫底”水平 */
const ORIGIN_PRESETS = [0, 0.15, 0.3, 0.5, 1];
/** 当前档位的解释文案 */
const originPresetTip = computed(() => {
  if (originVolume.value >= 0.99) return "原声完整保留";
  if (originVolume.value === 0) return "只留背景音乐";
  return "原声压低，适合配解说";
});
/** 原声是否保留（兼容老的布尔判断） */
const keepOriginal = computed(() => originVolume.value > 0);
/** 合成结果里原声与音乐的说明，跟随原声音量变化 */
const mixModeTip = computed(() => {
  if (!keepOriginal.value) return "只保留背景音乐，原声会被替换";
  if (originVolume.value >= 0.99) return "原声与音乐按各自音量混音输出";
  return `原声压到 ${Math.round(originVolume.value * 100)}%，音乐垫在下面，适合配解说`;
});
const showBgmPicker = ref(false);
const applyingBgm = ref(false);
/** 当前 playUrl 已经合成进去的音乐，用来在状态行展示 */
const mergedBgmId = ref("");
const mergedBgmName = ref("");
/** 合成试听地址：只生成不入库，用来在上传前确认合并效果 */
const previewMixUrl = ref("");
const previewing = ref(false);

const previewHint = computed(() => {
  if (!sourceFile.value) return "先选好要上传的音频，再试听";
  if (previewing.value) return "正在合成，大约几秒…";
  if (previewMixUrl.value) return "已切到合成试听，点上方播放键试听";
  return "先听一遍合并效果，再决定是否上传";
});

/** 换了音乐、改了音量或重新选了文件，试听结果就失效 */
const resetPreviewMix = () => {
  if (previewMixUrl.value) {
    previewMixUrl.value = "";
  }
};

/* ------------------------------ 音频试听 ------------------------------ */
const audioRef = ref<HTMLAudioElement | null>(null);
/** 本地文件对象地址：上传还没完成时也能先试听 */
const audioPreviewUrl = ref("");
const audioPlaying = ref(false);
const audioProgress = ref(0);
const audioCurrent = ref(0);
const audioTotal = ref(0);
/** 上传中先听本地文件；有合成试听时优先听试听；上传完成后听线上成品（可能已混入背景音乐） */
const audioSrc = computed(() => previewMixUrl.value
    || (playUrl.value && !uploading.value ? (playPreviewUrl.value || playUrl.value) : audioPreviewUrl.value));

const releaseAudioUrl = () => {
  if (audioPreviewUrl.value) {
    URL.revokeObjectURL(audioPreviewUrl.value);
    audioPreviewUrl.value = "";
  }
};

const resetAudioPlayer = () => {
  audioPlaying.value = false;
  audioProgress.value = 0;
  audioCurrent.value = 0;
  audioTotal.value = 0;
};

const toggleAudio = () => {
  const el = audioRef.value;
  if (!el) return;
  if (el.paused) {
    el.play().catch(() => showToast("音频播放失败，请重新上传"));
  } else {
    el.pause();
  }
};

const onAudioPlay = () => {
  audioPlaying.value = true;
};

const onAudioPause = () => {
  audioPlaying.value = false;
};

const onAudioLoaded = () => {
  const el = audioRef.value;
  if (!el) return;
  audioTotal.value = Number.isFinite(el.duration)
      ? el.duration
      : (durationInMs.value || 0) / 1000;
};

const onAudioTimeUpdate = () => {
  const el = audioRef.value;
  if (!el) return;
  audioCurrent.value = el.currentTime || 0;
  if (!audioTotal.value && Number.isFinite(el.duration)) {
    audioTotal.value = el.duration;
  }
  audioProgress.value = audioTotal.value
      ? Math.min(100, (audioCurrent.value / audioTotal.value) * 100)
      : 0;
};

/** 拖动进度条：按百分比换算成秒 */
const seekAudio = (value: number | number[]) => {
  const el = audioRef.value;
  const percent = Array.isArray(value) ? Number(value[0]) : Number(value);
  if (!el || !audioTotal.value) return;
  el.currentTime = (audioTotal.value * percent) / 100;
  audioCurrent.value = el.currentTime;
};

/** 点字幕句子跳转到对应时间并播放 */
const seekTo = (ms: number) => {
  const el = audioRef.value;
  if (!el) return;
  el.currentTime = Math.max(0, (ms || 0) / 1000);
  el.play().catch(() => undefined);
};

/* ------------------------------ 字幕 ------------------------------ */
interface SubtitleLine {
  start: number;
  end: number;
  text: string;
}

/**
 * 字幕开关：默认关闭。
 * 原因：ASR 是重活（一段几十分钟的音频要跑几十秒），先上传封面再传音频的流程里
 * 用户常常还没决定要不要字幕就先被自动识别一遍；默认关闭，想要的人自己打开。
 */
const subtitleEnabled = ref(false);
const subtitleGenerating = ref(false);
const subtitleFailed = ref(false);
const subtitleError = ref("");
const subtitleLines = ref<SubtitleLine[]>([]);
/** 当前音频是否已经自动识别过一次，避免重新合成 BGM 时覆盖用户改过的字幕 */
const subtitleAutoTried = ref(false);

const subtitleHint = computed(() => {
  if (!subtitleEnabled.value) return "已关闭";
  if (subtitleGenerating.value) return "识别中…";
  if (subtitleFailed.value) return "生成失败";
  if (subtitleLines.value.length) return `${subtitleLines.value.length} 句`;
  return "自动识别";
});

const resetSubtitles = () => {
  subtitleGenerating.value = false;
  subtitleFailed.value = false;
  subtitleError.value = "";
  subtitleLines.value = [];
  subtitleAutoTried.value = false;
};

const generateSubtitles = async () => {
  if (!isAudio.value || !playUrl.value || subtitleGenerating.value) return;
  subtitleGenerating.value = true;
  subtitleFailed.value = false;
  subtitleError.value = "";
  try {
    const res = await usePreviewTranscript(playUrl.value, durationInMs.value);
    const data = (res as any)?.data as TranscriptPreview | undefined;
    if (!data) {
      throw new Error((res as any)?.message || "字幕生成失败");
    }
    const lines = (data.segments || [])
        .filter((item) => item && String(item.text || "").trim())
        .map((item) => ({
          start: Math.max(0, Math.round(Number(item.start) || 0)),
          end: Math.max(0, Math.round(Number(item.end) || 0)),
          text: String(item.text).trim(),
        }));
    subtitleLines.value = lines;
    if (data.status === 2 && lines.length) {
      showToast(`已生成 ${lines.length} 句字幕`);
    } else {
      subtitleFailed.value = true;
      subtitleError.value = data.errorMsg || (data.status === 4 ? "这段音频没有识别到语音" : "字幕生成失败");
    }
  } catch (e: any) {
    subtitleFailed.value = true;
    subtitleError.value = e?.message || "字幕生成失败，请重试";
  } finally {
    subtitleGenerating.value = false;
    subtitleAutoTried.value = true;
    // 识别完立刻落一次草稿：用户可能直接关页面，不落库这份字幕就白识别了（playUrl 已有，必然是更新同一条稿件）
    if (subtitleLines.value.length) {
      saveDraft(2, true);
    }
  }
};

/** 上传成功后自动跑一次，用户不用手动点 */
const autoGenerateSubtitles = () => {
  if (!isAudio.value || !subtitleEnabled.value || subtitleAutoTried.value || !playUrl.value) return;
  generateSubtitles();
};

const onSubtitleSwitch = (value: boolean | string | number) => {
  if (!value) return;
  if (!subtitleLines.value.length && playUrl.value && !subtitleAutoTried.value) {
    generateSubtitles();
  }
};

const removeSubtitleLine = (index: number) => {
  subtitleLines.value.splice(index, 1);
};

/** 识别失败时也能手动补字幕 */
const startManualSubtitles = () => {
  subtitleFailed.value = false;
  subtitleError.value = "";
  if (!subtitleLines.value.length) {
    addSubtitleLine();
  }
};

const addSubtitleLine = () => {
  if (!isAudio.value) return;
  const last = subtitleLines.value[subtitleLines.value.length - 1];
  const start = last ? Math.max(last.end, last.start + 1500) : Math.max(0, Math.round(audioCurrent.value * 1000));
  subtitleLines.value.push({start, end: start + 3000, text: ""});
};

/** 去掉空白句后的字幕行：草稿和发布都用这份，口径一致 */
const normalizedSubtitleLines = computed(() =>
    subtitleLines.value
        .map((line) => ({...line, text: String(line.text || "").trim()}))
        .filter((line) => line.text),
);

/** 字幕分段的 JSON 快照；空串表示"没有有效字幕"（存草稿时用它清空旧字幕） */
const subtitleSegmentsJson = computed(() => {
  if (!isAudio.value || !subtitleEnabled.value) return "";
  const lines = normalizedSubtitleLines.value;
  return lines.length ? JSON.stringify(lines) : "";
});

/** 发布时把用户改过的字幕一起带给后端 */
const subtitlePayload = computed(() => {
  const segments = subtitleSegmentsJson.value;
  if (!segments) return {};
  return {
    transcriptSegments: segments,
    transcriptText: normalizedSubtitleLines.value.map((line) => line.text).join("\n"),
  };
});

const formatDuration = (ms: number) => {
  const total = Math.round((ms || 0) / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

const isLastSelected = (albumId?: string | number) =>
    !!albumId && String(albumId) === String(lastSelectedAlbumId.value);

const mediaCountOf = (album: Album) => Number((album as any).mediaCount ?? (album as any).mediaNum ?? 0);

/** 本地读时长：上传接口取不到时兜底 */
const readDuration = (file: File): Promise<number> =>
    new Promise((resolve) => {
      const el = document.createElement(isAudio.value ? "audio" : "video");
      const url = URL.createObjectURL(file);
      el.preload = "metadata";
      el.onloadedmetadata = () => {
        const duration = Number.isFinite(el.duration) ? el.duration * 1000 : 0;
        URL.revokeObjectURL(url);
        resolve(duration);
      };
      el.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(0);
      };
      el.src = url;
    });

const onOversize = () => showToast(`文件不能超过 ${MAX_SIZE_MB}MB`);

/* ------------------------------ 视频增强：提取文字 + 配乐试听 ------------------------------ */
/** 面板默认收起：提取文字、合成配乐都要用户主动点「打开」才跑，避免上传完就闷头算 */
const extrasOpen = ref(false);
const CLIP_SECONDS = 15;
const clipStartSec = ref(0);
/** 试听片段的起点上限：扣掉片段长度，避免超出视频末尾 */
const clipMaxStart = computed(() => Math.max(0, Math.floor(durationInMs.value / 1000) - CLIP_SECONDS));
const clipPreviewUrl = ref("");
const clipPreviewing = ref(false);
const clipHint = ref("");
/** 合成前的原始地址，允许把作品还原成没加配乐的版本 */
const videoOriginUrl = ref("");

const videoTextLines = ref<{ start: number, end: number, text: string }[]>([]);
const textExtracting = ref(false);
const textError = ref("");

const textHint = computed(() => {
  if (textExtracting.value) return "识别中…";
  if (videoTextLines.value.length) return `${videoTextLines.value.length} 段`;
  return textError.value ? "识别失败" : "未提取";
});

const toggleExtras = () => {
  extrasOpen.value = !extrasOpen.value;
};

const resetExtras = () => {
  clipPreviewUrl.value = "";
  clipHint.value = "";
  clipStartSec.value = 0;
  videoTextLines.value = [];
  textError.value = "";
  textExtracting.value = false;
  clipTouched.value = false;
  clipCache.clear();
  stopRealtime();
  rtOpen.value = false;
  window.clearTimeout(previewTimer);
};

/** 提取视频里的说话内容：服务端抽音轨后同步跑 ASR */
const extractVideoText = async () => {
  if (!playUrl.value || textExtracting.value) return;
  textExtracting.value = true;
  textError.value = "";
  try {
    const res = await usePreviewTranscript(playUrl.value, durationInMs.value);
    const data = (res as any)?.data as TranscriptPreview | undefined;
    if (!data) {
      throw new Error((res as any)?.message || "提取失败");
    }
    const lines = (data.segments || [])
        .filter((item) => item && String(item.text || "").trim())
        .map((item) => ({
          start: Math.max(0, Math.round(Number(item.start) || 0)),
          end: Math.max(0, Math.round(Number(item.end) || 0)),
          text: String(item.text).trim(),
        }));
    if (data.status === 2 && lines.length) {
      videoTextLines.value = lines;
      // 长句默认 2 行会被裁掉，渲染后按实际内容撑高
      await nextTick();
      document.querySelectorAll<HTMLTextAreaElement>(".qu-text__input").forEach((el) => {
        el.style.height = "auto";
        el.style.height = `${el.scrollHeight}px`;
      });
      showToast(`已提取 ${lines.length} 段文字`);
    } else {
      textError.value = data.errorMsg || (data.status === 4 ? "这段视频没有识别到语音" : "没有提取到文字");
    }
  } catch (e: any) {
    textError.value = e?.message || "提取失败，请稍后重试";
  } finally {
    textExtracting.value = false;
  }
};

const copyVideoText = async () => {
  const text = videoTextLines.value
      .map((line) => line.text.trim())
      .filter(Boolean)
      .join("\n");
  if (!text) {
    showToast("还没有文字可复制");
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    showToast("已复制全文");
  } catch (e) {
    showToast("复制失败，请手动选中");
  }
};

/** 删掉一整段识别结果（识别到语气词或重复句时可以手动清掉） */
const removeTextLine = (index: number) => {
  videoTextLines.value.splice(index, 1);
};

/** 文本域随内容自动长高，避免长句被滚出可视区 */
const autoGrowText = (e: Event) => {
  const el = e.target as HTMLTextAreaElement | null;
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
};

/** 试听：只截一小段、极低码率合成，验证配乐音量与循环位置 */
const clipVideoRef = ref<HTMLVideoElement | null>(null);
/** 用户手动点过一次试听后，后续调参才自动跟着更新，避免一开卡就占 CPU */
const clipTouched = ref(false);
/** 自动同步试听开关 */
const autoPreview = ref(true);
/** 同一组参数复用上次生成的片段，来回拖动不用反复跑 ffmpeg */
const clipCache = new Map<string, { url: string, objectKey?: string, size: number }>();
const clipCacheKey = () => [
  selectedBgm.value?.id || "",
  bgmVolume.value.toFixed(2),
  originVolume.value.toFixed(2),
  clipStartSec.value,
].join("|");
let previewTimer: number | undefined;
/** 生成期间又改了参数：先记下来，等这一轮跑完再补一次，避免并发压满 CPU */
let previewQueued = false;

/* ------------------------------ 实时预听 ------------------------------ */
/** 实时预听的视频（原声）与音频（背景乐）元素 */
const rtVideoRef = ref<HTMLVideoElement | null>(null);
const rtAudioRef = ref<HTMLAudioElement | null>(null);
/** 预听面板是否已打开（打开后保留画面，暂停不销毁） */
const rtOpen = ref(false);
const rtPlaying = ref(false);
/** 浏览器拦截了自动播放或视频源异常时，退化成原生控件让用户自己点 */
const rtBlocked = ref(false);
const rtBlockedTip = ref("");
/** 预听用的源：优先用原始文件，避免把已合成的音乐再叠一层；线上源要用签名地址（桶私有） */
const rtSrc = computed(() => videoOriginUrl.value || playPreviewUrl.value || playUrl.value);
/** 预听起点，和「试听位置」保持一致 */
const rtStartSec = ref(0);
/** 预听状态说明，替代片段试听的体积信息 */
const realtimeHint = computed(() => `第 ${rtStartSec.value} 秒起 · 本地实时预听，未生成文件`);

/** 把两个音量同步到本地两条音轨上，滑块一动立刻生效 */
const applyRealtimeVolumes = () => {
  if (rtVideoRef.value) rtVideoRef.value.volume = Math.min(1, Math.max(0, originVolume.value));
  if (rtAudioRef.value) rtAudioRef.value.volume = Math.min(1, Math.max(0, bgmVolume.value));
};

/** 让音乐和画面时间对齐：音乐从头开始循环，按视频进度取模 */
const realignRealtime = () => {
  const v = rtVideoRef.value;
  const a = rtAudioRef.value;
  if (!v || !a || !a.duration || Number.isNaN(a.duration)) return;
  const expect = Math.max(0, v.currentTime - rtStartSec.value) % a.duration;
  a.currentTime = expect;
};

/** 播放中定期纠偏，长时间预听也不会越走越歪 */
const syncRealtime = () => {
  const v = rtVideoRef.value;
  const a = rtAudioRef.value;
  if (!v || !a || !a.duration || Number.isNaN(a.duration) || !rtPlaying.value) return;
  const expect = Math.max(0, v.currentTime - rtStartSec.value) % a.duration;
  if (Math.abs(a.currentTime - expect) > 0.35) {
    a.currentTime = expect;
  }
};

const startRealtime = async () => {
  const track = selectedBgm.value;
  if (!track || !rtSrc.value) {
    showToast("请先选择背景音乐并等待视频上传完成");
    return;
  }
  rtOpen.value = true;
  rtBlocked.value = false;
  rtBlockedTip.value = "";
  await nextTick();
  const v = rtVideoRef.value;
  const a = rtAudioRef.value;
  if (!v) return;
  rtStartSec.value = Math.min(clipStartSec.value, Math.max(0, (v.duration || CLIP_SECONDS) - 1));
  v.currentTime = rtStartSec.value;
  applyRealtimeVolumes();
  try {
    await v.play();
    rtPlaying.value = true;
  } catch (e: any) {
    // 被自动播放策略拦下：不要重新加载页面，直接退化成原生播放器让用户点一下
    rtPlaying.value = false;
    rtBlocked.value = true;
    rtBlockedTip.value = e?.name === "NotAllowedError"
        ? "浏览器拦了自动播放，点播放器上的播放键即可出声"
        : "这段视频暂时播不了，点播放器上的播放键重试，或改用「试听合成效果」";
    applyRealtimeVolumes();
    return;
  }
  if (a) {
    a.currentTime = 0;
    a.play().catch(() => undefined);
  }
  // 实时预听已经在出声/已用过，服务端片段试听就先别占 CPU
  window.clearTimeout(previewTimer);
};

/** 视频源本身加载失败时给出可读提示，而不是静默黑屏 */
const onRealtimeError = () => {
  rtPlaying.value = false;
  rtBlocked.value = true;
  rtBlockedTip.value = "视频加载失败，可能是上传还没完成，稍等再试或改用「试听合成效果」";
};

const stopRealtime = () => {
  rtPlaying.value = false;
  rtVideoRef.value?.pause();
  rtAudioRef.value?.pause();
};

const toggleRealtime = () => {
  if (rtPlaying.value) {
    stopRealtime();
  } else {
    void startRealtime();
  }
};

watch([bgmVolume, originVolume], () => {
  applyRealtimeVolumes();
});

/** 把试听地址挂到播放器上，尽量保持当前播放位置继续播 */
const applyClip = async (url: string, size: number, startSec = clipStartSec.value) => {
  const el = clipVideoRef.value;
  const at = el?.currentTime || 0;
  const playing = el ? !el.paused : false;
  clipPreviewUrl.value = `${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`;
  clipHint.value = `第 ${startSec} 秒起 ${CLIP_SECONDS} 秒 · ${(Number(size || 0) / 1024 / 1024).toFixed(2)}MB`;
  await nextTick();
  const next = clipVideoRef.value;
  if (next && at > 0.1) {
    next.currentTime = Math.min(at, Math.max(0, CLIP_SECONDS - 0.5));
    if (playing) {
      next.play().catch(() => undefined);
    }
  }
};

/**
 * 生成试听片段
 *
 * @param silent true 时是参数联动触发的自动刷新：不弹提示、不报错打断，只在状态行提示
 */
const runPreview = async (silent: boolean) => {
  const track = selectedBgm.value;
  if (!track || !playUrl.value) return;
  if (clipPreviewing.value) {
    previewQueued = true;
    return;
  }
  // 先快照参数：生成过程中用户可能还在拖滑杆，结果要按当时的参数入缓存
  const snapshot = {
    playUrl: playUrl.value,
    bgmId: track.id,
    bgmVolume: bgmVolume.value,
    originVolume: originVolume.value,
    startSec: clipStartSec.value,
  };
  const key = [
    snapshot.bgmId,
    snapshot.bgmVolume.toFixed(2),
    snapshot.originVolume.toFixed(2),
    snapshot.startSec,
    snapshot.playUrl,
  ].join("|");
  const cached = clipCache.get(key);
  if (cached) {
    await applyClip(cached.url, cached.size);
    if (!silent) showToast("试听片段已就绪，点播放查看效果");
    return;
  }
  clipPreviewing.value = true;
  try {
    const res = await usePreviewWithBgmFromUrl(
        snapshot.playUrl,
        snapshot.bgmId,
        snapshot.bgmVolume,
        snapshot.originVolume,
        snapshot.originVolume > 0 ? "mix" : "replace",
        snapshot.startSec,
        CLIP_SECONDS,
    );
    if (!res?.objectKey) {
      throw new Error("试听生成失败");
    }
    const size = Number(res.sizeInBytes || 0);
    // 缓存对象路径（用于入库）+ 受鉴权播放地址（用于试听），都不含桶直链
    clipCache.set(key, {url: res.playUrl, objectKey: res.objectKey, size});
    await applyClip(res.playUrl, size);
    if (!silent) showToast("试听片段已生成，点播放查看效果");
  } catch (e: any) {
    if (!silent) {
      showToast(e?.message || "试听生成失败，请稍后重试");
    } else {
      clipHint.value = e?.message || "试听更新失败";
    }
  } finally {
    clipPreviewing.value = false;
    if (previewQueued) {
      previewQueued = false;
      if (autoPreview.value) {
        void runPreview(true);
      }
    }
  }
};

/** 手动点「试听合成效果」：第一次生成，同时打开自动同步 */
const previewClip = async () => {
  const track = selectedBgm.value;
  if (!track) {
    showToast("请先选择背景音乐");
    return;
  }
  if (!playUrl.value) {
    showToast("请等待视频上传完成");
    return;
  }
  clipTouched.value = true;
  // 要看成片级片段就把本地实时预听收起来，两个播放器只留一个
  stopRealtime();
  rtOpen.value = false;
  await runPreview(false);
};

/** 调完音量/位置停手 500ms 再跑，拖动滑杆过程中不反复请求 */
const scheduleAutoPreview = () => {
  window.clearTimeout(previewTimer);
  if (!autoPreview.value || !clipTouched.value) return;
  if (!selectedBgm.value || !playUrl.value) return;
  // 实时预听正在放/已用过，声音已经是新参数，不必再跑 ffmpeg
  if (rtOpen.value) return;
  previewTimer = window.setTimeout(() => {
    void runPreview(true);
  }, 500);
};

/** 把配乐正式合成到作品：服务端直接取源文件混音，不用再传一遍，完成后预览区即发布版本 */
const applyBgmToVideo = async () => {
  const track = selectedBgm.value;
  if (!track || !playUrl.value) return;
  if (!videoOriginUrl.value) {
    videoOriginUrl.value = playUrl.value;
  }
  applyingBgm.value = true;
  // 合成要读同一份源文件，先把本地预听停掉，免得互相抢带宽/CPU
  stopRealtime();
  try {
    const res = await useMixFromUrl(
        videoOriginUrl.value,
        track.id,
        bgmVolume.value,
        originVolume.value,
        originVolume.value > 0 ? "mix" : "replace",
    );
    if (!res?.objectKey) {
      throw new Error("合成失败");
    }
    // 入库存对象路径，试听直接用后端给的受鉴权地址，省一次换票
    playUrl.value = res.objectKey;
    playPreviewUrl.value = res.playUrl || "";
    if (!playPreviewUrl.value) {
      await refreshPlayPreview();
    }
    mergedBgmId.value = res.bgmId || track.id;
    mergedBgmName.value = res.bgmName || track.name;
    clipPreviewUrl.value = "";
    // 源地址换了，之前的试听片段/缓存都不再对应这个文件
    clipCache.clear();
    showToast(`已把「${track.name}」合成进作品`);
  } catch (e: any) {
    showToast(e?.message || "合成失败，请稍后重试");
  } finally {
    applyingBgm.value = false;
  }
};

/** 曲库弹层由 BgmPicker 组件自己拉数据与试听，这里只负责打开 */
const openBgmPicker = () => {
  showBgmPicker.value = true;
};

const onBgmSwitch = (value: boolean | string | number) => {
  if (!value) {
    selectedBgm.value = null;
  }
};

/* ------------------------------ 上传 ------------------------------ */
/** 手动保存草稿：未上传文件时也允许先把标题/简介留在稿件里 */
const saveAsDraft = async () => {
  if (draftSaving.value) return;
  draftSaving.value = true;
  try {
    if (await saveDraft(2)) {
      showToast("已保存到稿件");
      await router.replace({name: "manuscripts"});
    }
  } finally {
    draftSaving.value = false;
  }
};

const afterRead = async (item: any) => {
  const file: File = item?.file;
  if (!file) return;
  sourceFile.value = file;
  // 换文件时只作废"从旧视频截出来的帧"，用户自己上传的封面继续沿用：
  // 音频场景根本截不了帧，之前先传封面再传音频会把封面刷成空。
  if (coverSource.value === "video") {
    coverUrl.value = "";
    coverSource.value = "";
    coverFromSec.value = 0;
    coverAutoTried.value = false;
    coverList.value = [];
  }
  releaseVideoUrl();
  releaseAudioUrl();
  resetAudioPlayer();
  resetPreviewMix();
  resetSubtitles();
  resetExtras();
  videoOriginUrl.value = "";
  if (!isAudio.value) {
    videoObjectUrl.value = URL.createObjectURL(file);
  } else {
    // 音频先用本地文件试听，上传完成后自动切到线上地址
    audioPreviewUrl.value = URL.createObjectURL(file);
  }
  // 选中文件即落一条「上传中」稿件：刷新后稿件页还能看到状态并继续编辑，不会凭空消失。
  // 已发布稿件在换文件期间 playUrl 会被清空，此时不要把它写回稿表。
  if (!existingMediaId.value) {
    await saveDraft(3, true);
  }
  await runUpload(file);
};

const runUpload = async (file: File) => {
  const withBgm = bgmEnabled.value && !!selectedBgm.value;
  uploading.value = true;
  startUploadTicker();
  applyingBgm.value = withBgm;
  playUrl.value = "";
  playPreviewUrl.value = "";
  mergedBgmId.value = "";
  mergedBgmName.value = "";
  videoOriginUrl.value = "";
  resetPreviewMix();
  resetExtras();
  resetPreviewMix();
  try {
    const localDuration = await readDuration(file);
    if (withBgm && selectedBgm.value) {
      const track = selectedBgm.value;
      const res = await videoStore.uploadVideoWithBgm(
          file,
          track.id,
          bgmVolume.value,
          originVolume.value,
          originVolume.value > 0 ? "mix" : "replace",
          onUploadProgress,
      );
      // 带 BGM 合成走的是 bgm 接口：入库存对象路径，试听用后端给的受鉴权地址
      playUrl.value = res?.objectKey || "";
      playPreviewUrl.value = res?.playUrl || "";
      if (!playPreviewUrl.value) {
        await refreshPlayPreview();
      }
      sizeInBytes.value = res?.sizeInBytes || file.size || 0;
      durationInMs.value = res?.durationInSec ? Math.round(res.durationInSec * 1000) : Math.round(localDuration);
      mergedBgmId.value = res?.bgmId || track.id;
      mergedBgmName.value = res?.bgmName || track.name;
      showToast(`已合成「${track.name}」并上传`);
    } else {
      const res = await videoStore.uploadVideo(file, onUploadProgress);
      // 服务端只给对象路径（不含域名），库里的地址由发布/草稿接口补全
      playUrl.value = res?.objectKey || "";
      // 上传接口直接给了受鉴权的播放地址，省掉一次换票请求；没给再自己去换
      playPreviewUrl.value = res?.playUrl || "";
      if (!playPreviewUrl.value) {
        await refreshPlayPreview();
      }
      sizeInBytes.value = res?.sizeInBytes || file.size || 0;
      durationInMs.value = res?.durationInSec ? Math.round(res.durationInSec * 1000) : Math.round(localDuration);
      showToast("上传成功");
    }
    if (!title.value) {
      title.value = file.name.replace(/\.[^.]+$/, "").slice(0, 40);
    }
    // 上传完顺手截一帧当封面，用户不满意再去「换一帧」
    await autoPickCover();
    // 音频再顺手跑一次字幕识别，用户可逐句修改
    autoGenerateSubtitles();
    // 文件已经落存储：把上传中改成草稿，用户中途离开也能从稿件页继续
    await saveDraft(2, true);
  } catch (e: any) {
    showToast(e?.message || "上传失败，请重试");
    fileList.value = [];
    sourceFile.value = null;
    // 失败后回到选文件入口：留着 0% 的进度条最像"卡死"
    uploadPercent.value = 0;
  } finally {
    stopUploadTicker();
    uploading.value = false;
    applyingBgm.value = false;
  }
};

/** 换音乐 / 改音量后按同一份源文件重新合成 */
const remix = async () => {
  if (!sourceFile.value) return;
  await runUpload(sourceFile.value);
};

/**
 * 试听合成效果：服务端真混一遍，返回试听地址直接播，方便上传前确认音量与循环是否合适
 * 走的是 previewWithBgm 接口，不入作品库、不计使用次数
 */
const previewMerge = async () => {
  if (!sourceFile.value) {
    showToast("请先选择要上传的音频文件");
    return;
  }
  const track = selectedBgm.value;
  if (!track) {
    showToast("请先选择背景音乐");
    return;
  }
  previewing.value = true;
  try {
    const res = await usePreviewWithBgm(
        sourceFile.value,
        track.id,
        bgmVolume.value,
        originVolume.value,
        originVolume.value > 0 ? "mix" : "replace",
    );
    if (!res?.objectKey) {
      throw new Error("试听生成失败");
    }
    const el = audioRef.value;
    if (el && !el.paused) {
      el.pause();
    }
    // 试听地址用后端下发的受鉴权代理地址（playUrl），对象桶直链已不再下发
    previewMixUrl.value = res.playUrl;
    await nextTick();
    resetAudioPlayer();
    showToast(`已按「${track.name}」合成试听，点播放键试听`);
  } catch (e: any) {
    showToast(e?.message || "试听生成失败，请稍后重试");
  } finally {
    previewing.value = false;
  }
};

watch([selectedBgm, bgmVolume, originVolume, clipStartSec], () => {
  resetPreviewMix();
  // 实时预听开着：音量已经实时生效，换曲目时把音乐拉回开头对齐
  if (rtPlaying.value) {
    const a = rtAudioRef.value;
    if (a) {
      a.currentTime = 0;
      a.play().catch(() => undefined);
    }
    realignRealtime();
  }
  // 参数一变先让旧片段失效（避免拿旧声音判断新设置），再自动补一段新的
  if (!autoPreview.value || !clipTouched.value) {
    clipPreviewUrl.value = "";
    clipHint.value = "";
    return;
  }
  scheduleAutoPreview();
});

const onRemoveFile = () => {
  playUrl.value = "";
  playPreviewUrl.value = "";
  sizeInBytes.value = 0;
  durationInMs.value = 0;
  mergedBgmId.value = "";
  mergedBgmName.value = "";
  resetPreviewMix();
  sourceFile.value = null;
  releaseVideoUrl();
  releaseAudioUrl();
  resetAudioPlayer();
  resetSubtitles();
  resetExtras();
  videoOriginUrl.value = "";
  // 封面是用户单独上传的资产，删掉媒体文件不该连带丢掉（重新选文件还要用它）
  if (coverSource.value === "video") {
    coverUrl.value = "";
    coverSource.value = "";
    coverFromSec.value = 0;
    coverAutoTried.value = false;
    coverList.value = [];
  }
  return true;
};

const afterReadCover = async (item: any) => {
  const file: File = item?.file;
  if (!file) return;
  try {
    coverUrl.value = await videoStore.uploadCover(file);
    coverSource.value = "file";
  } catch (e) {
    showToast("封面上传失败");
  }
};

/* ------------------------------ AI 生成封面 ------------------------------ */
/** AI 生成封面弹层开关（组件内部负责出图与上传，本页只接收最终地址） */
const showAiCover = ref(false);

/**
 * AI 封面回填。
 * 来源必须标成 ai：换文件时只作废"视频截帧"那种封面，AI 图是用户资产要留着；
 * 同时清空本地上传组件里的旧预览，避免界面上同时出现两张"当前封面"。
 */
const applyAiCover = (url: string) => {
  if (!url) return;
  coverUrl.value = url;
  coverSource.value = "ai";
  coverList.value = [];
};

/* ------------------------------ 从视频截取封面 ------------------------------ */
const frameVideoRef = ref<HTMLVideoElement | null>(null);
const videoObjectUrl = ref("");
const showFramePicker = ref(false);
const frameTime = ref(0);
const frameMax = ref(0);
const framePreview = ref("");
const frameBlob = ref<Blob | null>(null);
const applyingCover = ref(false);
/** 封面来源：video-视频截帧，file-本地上传，ai-AI 创作工作台生成后带过来的 */
const coverSource = ref<"" | "video" | "file" | "ai">("");
const coverFromSec = ref(0);
const coverAutoTried = ref(false);

/** 封面的来源说明：让用户知道这张图是截的帧、自己传的、还是 AI 工作台生成的 */
const coverMetaText = computed(() => {
  if (coverSource.value === "video") return `视频第 ${coverFromSec.value.toFixed(1)} 秒`;
  if (coverSource.value === "ai") return "AI 生成";
  return "已上传";
});

// AI 创作工作台「用作封面」会带 ?coverUrl= 过来：直接当成用户已有的封面。
// 来源标成 ai 而不是 video，换文件时不会被"旧视频截帧"那条清理逻辑清掉（见 afterRead）
const presetCoverUrl = String(route.query.coverUrl || "");
if (presetCoverUrl && !coverUrl.value) {
  coverUrl.value = presetCoverUrl;
  coverSource.value = "ai";
}

const releaseVideoUrl = () => {
  if (videoObjectUrl.value) {
    URL.revokeObjectURL(videoObjectUrl.value);
    videoObjectUrl.value = "";
  }
};

/** 还在上传或没有线上地址时，先用本地文件预览 */
const videoLocalPreview = computed(() => !playUrl.value || uploading.value);
/** 视频预览地址：上传中看本地文件，上传完成后切到线上成品（可能已混入背景音乐） */
const videoPreviewSrc = computed(() => {
  if (isAudio.value) return "";
  return (videoLocalPreview.value ? videoObjectUrl.value : (playPreviewUrl.value || playUrl.value)) || "";
});

const ensureVideoMeta = () => new Promise<void>((resolve) => {
  const el = frameVideoRef.value;
  if (!el || el.readyState >= 1) {
    resolve();
    return;
  }
  const done = () => resolve();
  el.addEventListener("loadedmetadata", done, {once: true});
  el.addEventListener("error", done, {once: true});
  window.setTimeout(done, 3000);
});

/** 用 canvas 从当前视频里截一帧，返回 jpeg Blob */
const sampleFrame = (timeSec: number) => new Promise<Blob | null>((resolve) => {
  const el = frameVideoRef.value;
  if (!el || !el.videoWidth) {
    resolve(null);
    return;
  }
  const draw = () => {
    const width = Math.min(1080, el.videoWidth);
    const height = Math.max(1, Math.round(width * (el.videoHeight || 9) / (el.videoWidth || 16)));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      resolve(null);
      return;
    }
    try {
      ctx.drawImage(el, 0, 0, width, height);
    } catch (e) {
      resolve(null);
      return;
    }
    canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.92);
  };
  if (Math.abs(el.currentTime - timeSec) < 0.06) {
    requestAnimationFrame(draw);
    return;
  }
  const onSeeked = () => {
    el.removeEventListener("seeked", onSeeked);
    requestAnimationFrame(draw);
  };
  el.addEventListener("seeked", onSeeked);
  try {
    el.currentTime = timeSec;
  } catch (e) {
    el.removeEventListener("seeked", onSeeked);
    resolve(null);
  }
});

const openFramePicker = async () => {
  if (!videoObjectUrl.value) {
    showToast("请先选择视频文件");
    return;
  }
  await ensureVideoMeta();
  frameMax.value = Number.isFinite(frameVideoRef.value?.duration) ? (frameVideoRef.value?.duration || 0) : 0;
  frameTime.value = Math.min(coverSource.value === "video" ? coverFromSec.value : 0.5, Math.max(frameMax.value - 0.1, 0));
  showFramePicker.value = true;
  await previewFrame();
};

const previewFrame = async () => {
  framePreview.value = "";
  const blob = await sampleFrame(frameTime.value);
  if (!blob) return;
  frameBlob.value = blob;
  framePreview.value = URL.createObjectURL(blob);
};

/** 把当前帧传到封面桶，作为作品封面 */
const applyFrame = async () => {
  applyingCover.value = true;
  try {
    const blob = frameBlob.value || await sampleFrame(frameTime.value);
    if (!blob) {
      showToast("取帧失败，请换个时间点再试");
      return;
    }
    const file = new File([blob], `cover-${Date.now()}.jpg`, {type: "image/jpeg"});
    coverUrl.value = await videoStore.uploadCover(file);
    coverSource.value = "video";
    coverFromSec.value = frameTime.value;
    coverList.value = [];
    showFramePicker.value = false;
    showToast(`已用第 ${frameTime.value.toFixed(1)} 秒的画面作为封面`);
  } catch (e: any) {
    showToast(e?.message || "封面生成失败，请重试");
  } finally {
    applyingCover.value = false;
  }
};

/** 上传成功后自动截一帧当封面，省得用户再手动选 */
const autoPickCover = async () => {
  if (isAudio.value || coverAutoTried.value || coverUrl.value || !videoObjectUrl.value) return;
  coverAutoTried.value = true;
  await ensureVideoMeta();
  const duration = Number.isFinite(frameVideoRef.value?.duration) ? (frameVideoRef.value?.duration || 0) : 0;
  const time = duration > 0 ? Math.min(Math.max(duration * 0.1, 0.3), duration - 0.1) : 0.5;
  const blob = await sampleFrame(time);
  if (!blob) return;
  try {
    const file = new File([blob], `cover-${Date.now()}.jpg`, {type: "image/jpeg"});
    coverUrl.value = await videoStore.uploadCover(file);
    coverSource.value = "video";
    coverFromSec.value = time;
    frameTime.value = time;
    frameMax.value = duration;
  } catch (e) {
    // 自动截帧失败不影响主流程，用户仍可手动截取或上传
  }
};

/** 可选专辑：已完结（含申请完结待审核）的专辑不能再收新节目，直接不给选，避免选完发布才失败 */
const selectableAlbums = computed(() => albums.value.filter((album) => !album.finished));

const loadAlbums = async () => {
  try {
    // beginAlbumId 传空串后端会返回 400，从 0 开始分页
    const data = await albumStore.loadAlbums("0", 30);
    albums.value = Array.isArray(data) ? data : [];
  } catch (e) {
    albums.value = [];
  } finally {
    albumsLoaded.value = true;
  }
};

/** 默认选中上次使用的专辑；若从专辑页带着 albumId 进来，优先选中该专辑 */
const initDefaultAlbum = async () => {
  const queryAlbumId = String(route.query.albumId || "");
  const localLast = localStorage.getItem(LAST_ALBUM_KEY) || "";
  let serverLast: Album | null = null;
  try {
    serverLast = await albumStore.queryLastSelected();
  } catch (e) {
    serverLast = null;
  }
  lastSelectedAlbumId.value = String(serverLast?.id || localLast || "");
  // 只在"还能接收新作品"的专辑里挑默认值：上次选的/带过来的专辑很可能已经完结
  const target = selectableAlbums.value.find((a) => String(a.id) === queryAlbumId)
      || selectableAlbums.value.find((a) => String(a.id) === lastSelectedAlbumId.value)
      || selectableAlbums.value.find((a) => String(a.id) === localLast)
      || selectableAlbums.value[0];
  selectedAlbum.value = target ?? null;
  // 从专辑页带着一个已完结的专辑进来，要明确说清楚为什么没选上，否则用户会以为系统没记住
  if (!target && queryAlbumId) {
    const finishedAlbum = albums.value.find((a) => String(a.id) === queryAlbumId && a.finished);
    if (finishedAlbum) {
      showToast(`《${finishedAlbum.name}》已完结，不能再上传新作品`);
    }
  }
};

const openAlbumPicker = () => {
  if (!selectableAlbums.value.length) {
    showToast(albums.value.length ? "你的专辑都已完结，请先新建专辑" : "还没有专辑，请先创建专辑");
    return;
  }
  showAlbumPicker.value = true;
};

const selectAlbum = (album: Album) => {
  // 兜底：完结专辑即使在别处被塞进选项也不能选
  if (album.finished) {
    showToast(`《${album.name}》已完结，不能再上传新作品`);
    showAlbumPicker.value = false;
    return;
  }
  selectedAlbum.value = album;
  showAlbumPicker.value = false;
};

const goCreateAlbum = () => {
  showAlbumPicker.value = false;
  router.push({name: "albumCreate"});
};

const goCompose = () => {
  // 音频不走混剪；视频选了文件就一起带过去，省得用户在成片页重新挑
  if (canComposeWithCurrent.value) {
    stashComposeFiles([sourceFile.value as File]);
  }
  router.push({name: "quickCompose"});
};

const goBack = () => {
  // 用 vue-router 记录的上一页判断，而不是 window.history.length：
  // 后者含浏览器外部历史，新标签直接打开时也会 >1，back() 会退出应用到空白页
  if (window.history.state?.back) {
    router.back();
    return;
  }
  router.replace({name: "home"});
};

const onSubmit = async () => {
  // 发布请求在飞的时候不接第二次点击，避免重复建稿和后端报错
  if (submitting.value) return;
  if (uploading.value) {
    showToast("文件还在上传，稍等一下");
    return;
  }
  if (!playUrl.value) {
    showToast("请先上传文件");
    return;
  }
  if (!selectedAlbum.value) {
    showToast("请选择归属专辑");
    openAlbumPicker();
    return;
  }
  // 已完结专辑不再接收新作品：即使前面某条路径漏了过滤，也不能让请求打到后端才报错
  if (selectedAlbum.value.finished) {
    showToast(`《${selectedAlbum.value.name}》已完结，不能再上传新作品`);
    selectedAlbum.value = null;
    openAlbumPicker();
    return;
  }
  if (!title.value.trim()) {
    showToast("请先填写标题");
    return;
  }
  const album = selectedAlbum.value;
  submitting.value = true;
  try {
    const mediaPayload = {
      title: title.value.trim(),
      description: description.value,
      coverUrl: coverUrl.value || album.coverUrl || "",
      playUrl: playUrl.value,
      height: 0,
      width: 0,
      sizeInBytes: sizeInBytes.value,
      durationInMs: durationInMs.value,
      permissions: 0,
      albumId: String(album.id),
      albumName: album.name,
      mediaType: isAudio.value ? 1 : 0,
      tags: "",
      // 字幕开关要显式带给后端：关掉时后端就不再自动跑 ASR 转写（不识别、不翻译）
      subtitleEnabled: subtitleEnabled.value ? 1 : 0,
      // 上传页确认过的字幕，随作品一起入库，避免发布后再被异步转写覆盖
      ...subtitlePayload.value,
    } as any;
    // 统一走共用三态发布：建/复用草稿 → 创建或更新作品 → 回写已发布
    await publishWithManuscript(mediaPayload);
    localStorage.setItem(LAST_ALBUM_KEY, String(album.id));
    // 发布接口只做同步的文字/封面审核，画面与音频内容还要后台机审、必要时人审，
    // 所以这里不能提示"已发布"：作品此刻还不可见，提示要与稿件页的"审核中"标签一致
    showToast(isAudio.value ? "已提交，内容审核中，通过后自动发布" : "已提交，画面审核中，通过后自动发布");
    // 发布完回稿件页：三态都在同一处管理，submitting 保持 true 直到跳转完成
    await router.replace({name: "manuscripts"});
  } catch (e: any) {
    showToast(e?.message || "发布失败，请重试");
    submitting.value = false;
  }
};

/** 从稿件回填字幕：解析失败的脏 JSON 直接忽略，不能让续编辑打不开 */
const restoreSubtitles = (item: MemberManuscript) => {
  const enabled = Number(item.subtitleEnabled || 0) === 1;
  subtitleEnabled.value = enabled;
  const raw = item.transcriptSegments;
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return;
    subtitleLines.value = parsed
        .filter((line: any) => line && String(line.text || "").trim())
        .map((line: any) => ({
          start: Math.max(0, Math.round(Number(line.start) || 0)),
          end: Math.max(0, Math.round(Number(line.end) || 0)),
          text: String(line.text).trim(),
        }));
    // 已经有字幕了，不能再自动识别一遍把用户改过的内容覆盖掉
    subtitleAutoTried.value = subtitleLines.value.length > 0;
  } catch (e) {
    subtitleLines.value = [];
  }
};

/** 从稿件页带 manuscriptId 进来时回填草稿/已发布数据；上传中状态强制重新选文件 */
const loadExistingManuscript = async () => {
  if (!manuscriptId.value) return;
  try {
    const res = await useQueryOwnMemberManuscript(manuscriptId.value);
    const item = res?.data;
    if (!item) {
      showToast("稿件不存在或已删除");
      manuscriptId.value = "";
      return;
    }
    manuscriptStatus.value = Number(item.status);
    existingMediaId.value = String(item.mediaId || "");
    title.value = item.title || "";
    description.value = item.description || "";
    coverUrl.value = item.coverUrl || "";
    durationInMs.value = item.durationInMs || 0;
    if (coverUrl.value) {
      coverList.value = [{url: coverUrl.value}];
      coverSource.value = "file";
    }
    if (Number(item.status) === MANUSCRIPT_STATUS.uploading) {
      // 文件对象没法跨页面恢复，保留稿件记录让用户重选，避免拿一个不存在的 playUrl 去发布
      playUrl.value = "";
      showToast("上次上传未完成，请重新选择文件");
      return;
    }
    playUrl.value = item.playUrl || "";
    // 稿件里存的是裸地址，桶私有后要换一条可播的签名地址
    await refreshPlayPreview();
    // 还原上次保存的字幕：开关状态 + 逐句内容都要回来，否则用户改过的字幕等于白存
    restoreSubtitles(item);
    if (item.albumId) {
      const target = albums.value.find((album) => String(album.id) === String(item.albumId));
      if (target) selectedAlbum.value = target;
    }
  } catch (e) {
    showToast("稿件加载失败，请稍后重试");
  }
};

/**
 * 按底部固定操作栏的真实高度，给根容器补等量下留白，避免最后一张封面卡片被底栏压住。
 * 草稿按钮为条件渲染：出现/消失都会改变底栏高度，因此用 ResizeObserver 跟随重算。
 */
const syncActionsBottomPadding = () => {
  const root = rootRef.value;
  const actions = root?.querySelector<HTMLElement>(".qu-actions");
  if (!root || !actions) return;
  root.style.paddingBottom = `${actions.offsetHeight}px`;
};

onMounted(async () => {
  await loadAlbums();
  await initDefaultAlbum();
  await loadExistingManuscript();
  // 待表单与条件按钮渲染完成后再量底栏高度，并在其尺寸变化时持续同步
  await nextTick();
  syncActionsBottomPadding();
  const actions = rootRef.value?.querySelector<HTMLElement>(".qu-actions");
  if (actions && typeof ResizeObserver !== "undefined") {
    actionsResizeObserver = new ResizeObserver(syncActionsBottomPadding);
    actionsResizeObserver.observe(actions);
  }
});

onBeforeUnmount(() => {
  stopUploadTicker();
  releaseVideoUrl();
  releaseAudioUrl();
  stopRealtime();
  window.clearTimeout(previewTimer);
  if (framePreview.value) URL.revokeObjectURL(framePreview.value);
  actionsResizeObserver?.disconnect();
  actionsResizeObserver = undefined;
});
</script>

<style lang="scss" scoped>
.quick-upload {
  min-height: 100%;
  background: #f5f5f5;
  /* 兜底留白：底部「保存草稿/发布」是 fixed 操作栏，会盖住表单最后一项；
     实际高度由 JS 按 .qu-actions 真实高度同步（见 syncActionsBottomPadding），
     这里的值仅在脚本未执行时生效，覆盖双按钮 + 底部安全区。 */
  padding-bottom: 7.5rem;
  box-sizing: border-box;
}

.qu-compose {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  margin: 0.6rem 0.6rem 0;
  padding: 0.65rem 0.8rem;
  border-radius: 0.7rem;
  color: #fff;
  background: linear-gradient(135deg, #ff8a5c 0%, #ee5b3f 55%, #d94a8c 100%);
  box-shadow: 0 0.25rem 0.7rem rgba(238, 91, 63, 0.22);

  &__title {
    margin: 0;
    font-size: 0.86rem;
    font-weight: 700;
  }

  &__desc {
    margin: 0.15rem 0 0;
    font-size: 0.66rem;
    opacity: 0.9;
  }

  &__arrow {
    flex-shrink: 0;
    opacity: 0.85;
  }
}

.qu-compose-go {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin-top: 0.55rem;
  padding: 0.5rem 0.6rem;
  border-radius: 0.55rem;
  border: 1px dashed #ffc9b6;
  background: #fff7f3;
  color: #ee5b3f;
  font-size: 0.76rem;

  em {
    font-style: normal;
    font-size: 0.62rem;
    color: #b58a7c;
  }
}

.qu-card {
  background: #fff;
  margin: 0.6rem;
  padding: 0.7rem 0.8rem;
  border-radius: 0.7rem;

  &__title {
    font-size: 0.85rem;
    font-weight: 600;
    color: #222;
    margin-bottom: 0.6rem;

    &--inline {
      margin-bottom: 0;
    }
  }

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.35rem 0;

    &--tight {
      padding: 0.15rem 0;
    }
  }

  &__label {
    font-size: 0.82rem;
    color: #333;
    flex-shrink: 0;
  }

  &__value {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    font-size: 0.8rem;
    color: #333;
    max-width: 70%;
  }

  &__cover {
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 0.25rem;
    object-fit: cover;
  }

  &__placeholder {
    color: #bbb;
    font-size: 0.78rem;
  }

  &__arrow {
    color: #ccc;
  }
}

.qu-uploader {
  width: 100%;
  min-height: 6rem;
  border: 1px dashed #d9d9d9;
  border-radius: 0.6rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  color: #888;
  font-size: 0.8rem;
  background: #fafafa;

  &__tip {
    font-size: 0.68rem;
    color: #bbb;
  }
}

/* 上传中的真实进度：大文件要几分钟，只有转圈会让人以为卡死 */
.qu-progress {
  padding: 0.8rem;
  border: 1px dashed #f0c4ba;
  border-radius: 0.6rem;
  background: #fff7f5;

  &__head {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin-bottom: 0.5rem;
  }

  &__name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.78rem;
    color: #333;
  }

  &__percent {
    font-size: 0.8rem;
    font-weight: 600;
    color: #ee5b3f;
    font-variant-numeric: tabular-nums;
  }

  &__tip {
    margin: 0.45rem 0 0;
    font-size: 0.68rem;
    color: #999;
  }
}

/* 已上传后的文件卡：替代"选择音频文件"占位，明确告诉用户文件已经在上面了 */
.qu-file {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.7rem 0.8rem;
  border-radius: 0.6rem;
  background: #f7fbf8;
  border: 1px solid #d8eedd;

  &__icon {
    width: 2.2rem;
    height: 2.2rem;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 0.5rem;
    background: #e8f7ec;
    color: #07c160;
    font-size: 1.1rem;
    flex: none;
  }

  &__meta {
    flex: 1;
    min-width: 0;
  }

  &__name {
    margin: 0;
    font-size: 0.8rem;
    color: #333;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__sub {
    margin: 0.2rem 0 0;
    font-size: 0.68rem;
    color: #999;
  }

  &__change {
    flex: none;
    font-size: 0.75rem;
    color: #ee5b3f;
    font-weight: 500;
  }
}

.qu-cover {
  &__meta {
    font-size: 0.7rem;
    color: #999;
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    margin-top: 0.5rem;

    // 截帧 / AI 生成 / 本地上传三个入口等分一行；不给极值宽度，小屏上文字会被挤成两行
    .van-uploader {
      flex: 1 1 0;
      min-width: 0;
    }

    .van-uploader__wrapper {
      width: 100%;
    }
  }

  &__btn {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    padding: 0.4rem 0.35rem;
    border-radius: 0.5rem;
    border: 1px dashed #e6b39f;
    color: #ee5b3f;
    background: #fff7f2;
    font-size: 0.75rem;
    white-space: nowrap;

    &--plain {
      border-color: #d9d9d9;
      color: #888;
      background: #fafafa;
    }

    &.disabled {
      opacity: 0.45;
      border-color: #e2e2e2;
      color: #aaa;
      background: #f7f7f7;
    }
  }

  &__tip {
    margin: 0.4rem 0 0;
    font-size: 0.66rem;
    color: #b0b0b0;
    line-height: 1.4;
  }
}

/* 取帧弹层 */
.qu-frame {
  height: 100%;
  display: flex;
  flex-direction: column;

  &__source {
    position: fixed;
    left: -9999px;
    top: 0;
    width: 1px;
    height: 1px;
    opacity: 0;
    pointer-events: none;
  }

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.8rem 1rem;
    font-size: 0.9rem;
    font-weight: 600;
    border-bottom: 1px solid #f2f2f2;
  }

  &__body {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding: 0.8rem 1rem 0.4rem;
  }

  &__preview {
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #111;
    border-radius: 0.6rem;
    overflow: hidden;

    img {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
    }
  }

  &__loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.4rem;
    color: #ddd;
    font-size: 0.75rem;
  }

  &__slider {
    margin: 0.9rem 0.3rem 0.3rem;
  }

  &__meta {
    display: flex;
    justify-content: space-between;
    font-size: 0.7rem;
    color: #888;
    padding: 0 0.3rem;
  }

  &__tip {
    margin: 0.35rem 0 0;
    font-size: 0.68rem;
    color: #b0b0b0;
  }

  &__actions {
    display: flex;
    gap: 0.6rem;
    padding: 0.6rem 1rem calc(0.8rem + env(safe-area-inset-bottom));

    .van-button {
      flex: 1;
    }
  }
}

.qu-status {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin-top: 0.5rem;
  font-size: 0.75rem;
  color: #888;

  &--ok {
    color: #07c160;
  }

  &__relink {
    margin-left: auto;
    color: #ee5b3f;
    font-weight: 500;
  }
}

.qu-empty {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-top: 0.5rem;
  padding: 0.5rem 0.6rem;
  background: #fff9f0;
  border-radius: 0.5rem;
  font-size: 0.75rem;
  color: #b26a00;
}

.qu-editing-tip {
  display: flex;
  align-items: flex-start;
  gap: 0.3rem;
  margin: 0.6rem 0.7rem 0;
  padding: 0.5rem 0.6rem;
  border-radius: 0.5rem;
  background: rgba(238, 91, 63, 0.08);
  color: #ee5b3f;
  font-size: 0.66rem;
  line-height: 1.5;
}

.qu-actions {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 0.6rem 0.8rem calc(0.6rem + env(safe-area-inset-bottom));
  background: #fff;
  box-shadow: 0 -0.1rem 0.4rem rgba(0, 0, 0, 0.06);

  /* 两个按钮叠放：草稿是可选动作，发布仍是主按钮 */
  &__draft {
    margin-bottom: 0.4rem;
  }
}

/* ------------------------------ 背景音乐 ------------------------------ */
.qu-bgm {
  &__head {
    display: flex;
    align-items: baseline;
    gap: 0.35rem;
    min-width: 0;
  }

  &__hint {
    font-size: 0.68rem;
    color: #bbb;
  }

  &__dot {
    width: 1.1rem;
    height: 1.1rem;
    border-radius: 50%;
    flex-shrink: 0;
    box-shadow: 0 0 6px rgba(0, 0, 0, 0.08) inset;
  }

  &__name {
    font-weight: 500;
    color: #222;
  }

  &__mood {
    font-size: 0.66rem;
    color: #999;
    background: #f5f5f5;
    padding: 0.05rem 0.3rem;
    border-radius: 0.6rem;
  }

  &__panel {
    margin-top: 0.3rem;
    padding: 0.5rem 0.55rem;
    background: #fbfbfd;
    border-radius: 0.55rem;
  }

  &__row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.15rem 0 0.35rem;
  }

  &__row-label {
    font-size: 0.75rem;
    color: #444;
    flex-shrink: 0;
  }

  &__slider {
    flex: 1;
    margin: 0 0.15rem;
  }

  &__value {
    font-size: 0.7rem;
    color: #888;
    width: 2rem;
    text-align: right;
  }

  &__presets {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.28rem;
    margin: -0.1rem 0 0.4rem;
  }

  &__preset {
    padding: 0.12rem 0.42rem;
    border-radius: 999px;
    background: #f4f4f8;
    color: #66667a;
    font-size: 0.62rem;
    line-height: 1.4;

    &.is-active {
      background: rgba(238, 91, 63, 0.12);
      color: #ee5b3f;
    }
  }

  &__preset-tip {
    margin-left: 0.1rem;
    font-size: 0.62rem;
    color: #a2a2ae;
  }

  &__preview {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.1rem 0 0.3rem;
  }

  &__preview-tip {
    flex: 1;
    font-size: 0.66rem;
    color: #a2a2a2;
    line-height: 1.35;
  }

  &__tip {
    margin: 0.15rem 0 0;
    font-size: 0.68rem;
    color: #a2a2a2;
    line-height: 1.4;
  }
}

/* ------------------------------ 视频预览 ------------------------------ */
.qu-video {
  margin-top: 0.5rem;
  border-radius: 0.6rem;
  overflow: hidden;
  background: #000;

  &__el {
    display: block;
    width: 100%;
    max-height: 46vh;
    background: #000;
    object-fit: contain;
    vertical-align: top;
  }

  &__tip {
    margin: 0.4rem 0 0;
    font-size: 0.66rem;
    color: #b0b0b0;
    line-height: 1.4;
  }

  /* 试听片段比正片小一号，避免整页被撑太高 */
  &--clip {
    margin-top: 0.4rem;

    .qu-video__el {
      max-height: 30vh;
    }
  }
}

/* ------------------------------ 视频增强：文字与配乐 ------------------------------ */
.qu-extra {
  &__block {
    margin-top: 0.7rem;
    padding-top: 0.7rem;
    border-top: 1px dashed #f0f0f5;

    &:first-of-type {
      border-top: 0;
      padding-top: 0.15rem;
    }
  }

  &__head {
    display: flex;
    align-items: baseline;
    gap: 0.4rem;
    margin-bottom: 0.45rem;
  }

  &__title {
    font-size: 0.78rem;
    font-weight: 600;
    color: #1f2024;
  }

  &__hint {
    font-size: 0.66rem;
    color: #9a9aa6;
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    margin-top: 0.5rem;

    &--between {
      justify-content: space-between;
    }
  }

  &__range {
    font-size: 0.64rem;
    color: #9a9aa6;
  }

  &__sync {
    display: flex;
    align-items: center;
    gap: 0.22rem;
    margin: 0.28rem 0 0.1rem;
    font-size: 0.62rem;
    color: #8f8f9c;
    cursor: pointer;
  }

  &__sync-icon {
    font-size: 0.75rem;
    color: #ee5b3f;
  }

  &__sync-text {
    flex: 0 0 auto;
  }

  &__sync-state {
    color: #ee5b3f;
  }
}

.qu-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.2rem;
  height: 1.72rem;
  padding: 0 0.85rem;
  border: 1px solid #e8e8f0;
  border-radius: 999px;
  background: #fff;
  color: #4a4a55;
  font-size: 0.72rem;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  transition: transform 0.16s ease, background 0.16s ease, box-shadow 0.16s ease;

  .van-icon {
    font-size: 0.82rem;
  }

  &:active {
    transform: scale(0.97);
    background: #f6f6fa;
  }

  &:disabled {
    opacity: 0.55;
  }

  &--primary {
    border-color: transparent;
    color: #fff;
    background: linear-gradient(135deg, #ff8a5c, #ee5b3f);
    box-shadow: 0 0.12rem 0.36rem rgba(238, 91, 63, 0.26);

    &:active {
      background: linear-gradient(135deg, #ee5b3f, #d94b31);
    }
  }
}

.qu-rt {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0.1rem 0 0.45rem;

  &__tip {
    flex: 1;
    font-size: 0.64rem;
    color: #9a9aa6;
    line-height: 1.35;
  }

  &__stage {
    position: relative;
    margin-bottom: 0.4rem;

    video {
      cursor: pointer;
    }
  }

  &__blocked {
    margin: 0;
    padding: 0.4rem 0.55rem;
    background: rgba(255, 255, 255, 0.94);
    color: #e34d59;
    font-size: 0.66rem;
    line-height: 1.4;
    text-align: center;
  }
}

.qu-text {
  &__list {
    margin-top: 0.4rem;
    max-height: 14rem;
    overflow-y: auto;
    padding-right: 0.15rem;
  }

  &__item {
    margin-bottom: 0.28rem;
    padding: 0.34rem 0.45rem 0.3rem;
    border-radius: 0.5rem;
    background: #fbfbfd;
    font-size: 0.72rem;
    line-height: 1.45;

    &:focus-within {
      background: #fff7f4;
      box-shadow: inset 0 0 0 1px rgba(238, 91, 63, 0.35);
    }
  }

  &__meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.15rem;
  }

  &__time {
    flex: 0 0 auto;
    color: #ee5b3f;
    font-size: 0.64rem;
    font-variant-numeric: tabular-nums;
  }

  &__del {
    color: #c2c2ce;
    font-size: 0.8rem;
    padding: 0.1rem;

    &:active {
      color: #ee5b3f;
    }
  }

  &__input {
    display: block;
    width: 100%;
    min-height: 1.15rem;
    padding: 0;
    border: 0;
    background: transparent;
    color: #33343a;
    font-size: 0.72rem;
    line-height: 1.5;
    resize: none;
    outline: none;
    overflow: hidden;
    word-break: break-word;
    font-family: inherit;
    // 支持该属性的浏览器会按内容自动撑高，不必等首次输入
    field-sizing: content;

    &::placeholder {
      color: #b8b8c4;
    }
  }

  &__foot {
    margin: 0.3rem 0 0;
    font-size: 0.62rem;
    color: #a2a2ae;
    text-align: center;
  }
}

.qu-sub__tip--error {
  color: #e34d59;
}

/* ------------------------------ 音频试听 ------------------------------ */
.qu-player {
  display: block;
  margin-top: 0.45rem;
  padding: 0.55rem 0.6rem;
  background: #fbfbfd;
  border-radius: 0.6rem;

  &__control {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    height: 2rem;
  }

  &__play {
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    background: linear-gradient(135deg, #ff8a5c, #ee5b3f);
    box-shadow: 0 0.15rem 0.4rem rgba(238, 91, 63, 0.3);
    font-size: 0.9rem;
    flex-shrink: 0;
  }

  &__slider {
    flex: 1;
    min-width: 0;
    margin: 0;
  }

  &__meta {
    display: flex;
    justify-content: space-between;
    padding-left: 2.6rem;
    font-size: 0.65rem;
    color: #999;
    margin-top: 0.15rem;
    font-variant-numeric: tabular-nums;
  }

  &__duration {
    font-size: 0.7rem;
    color: #999;
  }

  &__source {
    display: none;
  }
}

/* ------------------------------ 字幕 ------------------------------ */
.qu-sub {
  &__state {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin-top: 0.5rem;
    padding: 0.5rem 0.6rem;
    background: #fbfbfd;
    border-radius: 0.5rem;
    font-size: 0.75rem;
    color: #888;

    &--error {
      color: #c9553c;
      background: #fff6f2;
    }
  }

  &__error-text {
    flex: 1;
    min-width: 0;
  }

  &__link {
    color: #ee5b3f;
    font-size: 0.75rem;
    font-weight: 500;
    margin-left: auto;
  }

  &__list {
    margin-top: 0.45rem;
    max-height: 16rem;
    overflow-y: auto;
  }

  &__item {
    display: flex;
    align-items: flex-start;
    gap: 0.45rem;
    padding: 0.35rem 0;
    border-bottom: 1px solid #f5f5f5;

    &:last-child {
      border-bottom: none;
    }
  }

  &__time {
    flex-shrink: 0;
    font-size: 0.65rem;
    color: #ee5b3f;
    background: #fff3ee;
    border-radius: 0.35rem;
    padding: 0.1rem 0.3rem;
    margin-top: 0.35rem;
    font-variant-numeric: tabular-nums;
  }

  &__input {
    flex: 1;
    min-width: 0;
    padding: 0;
    background: transparent;

    :deep(.van-field__control) {
      font-size: 0.78rem;
      line-height: 1.4;
      color: #333;
    }
  }

  &__del {
    flex-shrink: 0;
    color: #c8c8c8;
    margin-top: 0.3rem;
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    margin-top: 0.5rem;

    .qu-sub__link {
      margin-left: 0;
    }
  }

  &__count {
    font-size: 0.7rem;
    color: #999;
    margin-right: auto;
  }

  &__tip {
    margin: 0.4rem 0 0;
    font-size: 0.66rem;
    color: #b0b0b0;
    line-height: 1.4;
  }
}

.qu-picker {
  height: 100%;
  display: flex;
  flex-direction: column;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.8rem 1rem;
    font-size: 0.9rem;
    font-weight: 600;
    border-bottom: 1px solid #f2f2f2;
  }

  &__body {
    flex: 1;
    overflow-y: auto;
    padding: 0.4rem 0.6rem 1rem;
  }

  &__item {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    padding: 0.55rem 0.4rem;
    border-radius: 0.5rem;

    &.active {
      background: #fff5ec;
    }
  }

  &__cover {
    width: 2.6rem;
    height: 2.6rem;
    border-radius: 0.35rem;
    object-fit: cover;
    flex-shrink: 0;
    background: #eee;
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__name {
    font-size: 0.85rem;
    color: #222;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__meta {
    font-size: 0.68rem;
    color: #999;
  }

  &__check {
    color: #ee5b3f;
  }
}
</style>