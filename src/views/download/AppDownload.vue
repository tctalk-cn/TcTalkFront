<template>
  <div class="download-page">
    <HeaderTop go-back="true" head-title="下载同辰APP" go-back-fallback="/member"/>

    <!-- 应用信息 -->
    <section class="app-hero">
      <div class="app-hero__logo">同</div>
      <div class="app-hero__info">
        <h2>同辰</h2>
        <p>听书 · 电台 · 创作，一站式声音社区</p>
        <span class="app-hero__tag">移动客户端上架中</span>
      </div>
    </section>

    <!-- 平台入口 -->
    <section class="platforms">
      <div class="section-title"><h3>选择你的设备</h3></div>

      <button type="button" class="platform-item" @click="onPlatformClick('ios')">
        <span class="platform-item__icon"><van-icon name="phone-o" size="18"/></span>
        <span class="platform-item__text">
          <b>iPhone / iPad</b>
          <small>App Store 搜索「同辰」</small>
        </span>
        <van-icon name="arrow" size="12"/>
      </button>

      <button type="button" class="platform-item" @click="onPlatformClick('android')">
        <span class="platform-item__icon"><van-icon name="apps-o" size="18"/></span>
        <span class="platform-item__text">
          <b>Android</b>
          <small>应用市场搜索「同辰」</small>
        </span>
        <van-icon name="arrow" size="12"/>
      </button>

      <button type="button" class="platform-item" @click="onPlatformClick('desktop')">
        <span class="platform-item__icon"><van-icon name="desktop-o" size="18"/></span>
        <span class="platform-item__text">
          <b>Windows / macOS</b>
          <small>桌面端内测中，可先用网页版</small>
        </span>
        <van-icon name="arrow" size="12"/>
      </button>
    </section>

    <!-- 网页版入口 -->
    <section class="web-entry">
      <div class="web-entry__text">
        <b>当前可直接使用网页版</b>
        <span>{{ webUrl }}</span>
      </div>
      <div class="web-entry__actions">
        <button type="button" class="web-entry__btn" @click="copyWebUrl">复制链接</button>
        <button type="button" class="web-entry__btn web-entry__btn--primary" @click="openWeb">打开网页版</button>
      </div>
    </section>

    <!-- 特色 -->
    <section class="features">
      <div class="section-title"><h3>APP 能做什么</h3></div>
      <div class="features-grid">
        <div v-for="item in features" :key="item.title" class="feature-item">
          <span class="feature-item__icon"><van-icon :name="item.icon" size="16"/></span>
          <b>{{ item.title }}</b>
          <small>{{ item.desc }}</small>
        </div>
      </div>
    </section>

    <!-- 说明 -->
    <p class="download-tip">
      应用上架后会在本页同步下载入口；如需获取内测资格，可通过「服务中心 - 意见反馈」留下你的设备信息。
    </p>
  </div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {showToast} from 'vant'
import {useRouter} from 'vue-router'
import HeaderTop from '@/components/layout/header/HeaderTop.vue'

type Platform = 'ios' | 'android' | 'desktop'

const router = useRouter()

const webUrl = computed(() => `${window.location.origin}${window.location.pathname}#/home`)

const features = [
    {title: '海量曲库', desc: '有声书、电台、课程', icon: 'music-o'},
    {title: '离线畅听', desc: '缓存后无网也能听', icon: 'down'},
    {title: '会员音质', desc: '高码率与免广告', icon: 'volume-o'},
    {title: '跨端同步', desc: '播放进度自动接力', icon: 'exchange'},
]

const platformTip: Record<Platform, string> = {
    ios: '请在 App Store 搜索「同辰」下载，当前版本仍在审核中',
    android: '请在各大应用市场搜索「同辰」下载，当前版本仍在审核中',
    desktop: '桌面端正在内测，可先使用网页版',
}

const onPlatformClick = (platform: Platform) => {
    showToast(platformTip[platform])
}

const copyWebUrl = async () => {
    try {
        await navigator.clipboard.writeText(webUrl.value)
        showToast('网页版链接已复制')
    } catch (e) {
        showToast(`网页版地址：${webUrl.value}`)
    }
}

const openWeb = () => {
    router.push('/home')
}
</script>

<style lang="scss" scoped>
.download-page {
    min-height: 100vh;
    padding-bottom: 1.5rem;
    background: var(--body-bg, #f5f5f5);
}

.app-hero {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    margin: 0.6rem 0.6rem 0;
    padding: 1rem 0.9rem;
    border-radius: 0.9rem;
    color: #fff;
    background: linear-gradient(135deg, #ff7a45 0%, #2f86db 100%);
    box-shadow: 0 0.18rem 0.6rem rgba(47, 134, 219, 0.25);

    &__logo {
        flex: none;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 3.2rem;
        height: 3.2rem;
        border-radius: 0.8rem;
        background: rgba(255, 255, 255, 0.2);
        font-size: 1.4rem;
        font-weight: 700;
        color: #fff;
    }

    &__info {
        flex: 1;
        min-width: 0;

        h2 {
            margin: 0;
            font-size: 1.1rem;
            font-weight: 700;
            line-height: 1.3;
        }

        p {
            margin: 0.2rem 0 0;
            font-size: 0.6rem;
            opacity: 0.9;
            line-height: 1.4;
        }
    }

    &__tag {
        display: inline-block;
        margin-top: 0.35rem;
        padding: 0.06rem 0.4rem;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.2);
        font-size: 0.52rem;
        line-height: 1.6;
    }
}

.section-title {
    padding: 0 0.1rem 0.35rem;

    h3 {
        margin: 0;
        color: var(--text, #333);
        font-size: 0.8rem;
        font-weight: 600;
    }
}

.platforms {
    margin: 0.5rem 0.6rem 0;
    padding: 0.55rem 0.6rem 0.2rem;
    border-radius: 0.8rem;
    background: var(--module-bg, #fff);
}

.platform-item {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    width: 100%;
    padding: 0.65rem 0.1rem;
    border: none;
    border-bottom: 1px solid rgba(0, 0, 0, 0.05);
    background: transparent;
    text-align: left;
    cursor: pointer;

    &:last-child {
        border-bottom: none;
    }

    &:active {
        opacity: 0.7;
    }

    &__icon {
        flex: none;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 2rem;
        height: 2rem;
        border-radius: 0.5rem;
        background: rgba(49, 144, 232, 0.1);
        color: $blue;
    }

    &__text {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 0.12rem;

        b {
            color: var(--text, #333);
            font-size: 0.72rem;
            font-weight: 600;
        }

        small {
            color: var(--text-secondary, #999);
            font-size: 0.56rem;
        }
    }
}

.web-entry {
    margin: 0.5rem 0.6rem 0;
    padding: 0.7rem 0.75rem;
    border-radius: 0.8rem;
    background: var(--module-bg, #fff);

    &__text {
        display: flex;
        flex-direction: column;
        gap: 0.15rem;

        b {
            color: var(--text, #333);
            font-size: 0.72rem;
            font-weight: 600;
        }

        span {
            color: var(--text-secondary, #999);
            font-size: 0.56rem;
            word-break: break-all;
        }
    }

    &__actions {
        display: flex;
        gap: 0.45rem;
        margin-top: 0.6rem;
    }

    &__btn {
        flex: 1;
        height: 1.85rem;
        border: 1px solid var(--border, #e5e5e5);
        border-radius: 999px;
        background: transparent;
        color: var(--text-secondary, #666);
        font-size: 0.66rem;
        line-height: 1;

        &:active {
            opacity: 0.75;
        }

        &--primary {
            border-color: $blue;
            background: $blue;
            color: #fff;
            font-weight: 600;
        }
    }
}

.features {
    margin: 0.5rem 0.6rem 0;
    padding: 0.55rem 0.6rem 0.6rem;
    border-radius: 0.8rem;
    background: var(--module-bg, #fff);
}

.features-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem 0.4rem;
    padding-top: 0.15rem;
}

.feature-item {
    display: flex;
    flex-direction: column;
    gap: 0.12rem;
    padding: 0.5rem 0.55rem;
    border-radius: 0.6rem;
    background: rgba(49, 144, 232, 0.06);

    &__icon {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 1.6rem;
        height: 1.6rem;
        border-radius: 50%;
        background: rgba(49, 144, 232, 0.14);
        color: $blue;
        margin-bottom: 0.1rem;
    }

    b {
        color: var(--text, #333);
        font-size: 0.66rem;
        font-weight: 600;
    }

    small {
        color: var(--text-secondary, #999);
        font-size: 0.54rem;
        line-height: 1.4;
    }
}

.download-tip {
    margin: 0.6rem 0.7rem 0;
    color: var(--text-secondary, #999);
    font-size: 0.56rem;
    line-height: 1.6;
}
</style>