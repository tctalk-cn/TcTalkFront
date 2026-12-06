package cn.tctalk.app.nativeaudio;

import android.content.Intent;

import androidx.annotation.Nullable;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.session.MediaSession;
import androidx.media3.session.MediaSessionService;

/**
 * 原生音频播放服务
 *
 * <p>承接后台播放、锁屏控制与通知栏控制：
 * ExoPlayer 负责解码（支持 HLS），MediaSession 把播放状态同步给系统媒体控制中心，
 * MediaSessionService 在播放时自动转为前台服务，避免被系统回收。</p>
 */
public class NativeAudioService extends MediaSessionService {

    private static volatile NativeAudioService instance;

    private ExoPlayer player;
    private MediaSession session;

    public static NativeAudioService getInstance() {
        return instance;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;

        AudioAttributes attributes = new AudioAttributes.Builder()
                .setUsage(C.USAGE_MEDIA)
                .setContentType(C.AUDIO_CONTENT_TYPE_SPEECH)
                .build();

        player = new ExoPlayer.Builder(this)
                .setAudioAttributes(attributes, true)   // 自动处理音频焦点与打断
                .setHandleAudioBecomingNoisy(true)      // 拔耳机自动暂停
                .setWakeMode(C.WAKE_MODE_NETWORK)       // 熄屏继续播放
                .build();

        session = new MediaSession.Builder(this, player)
                .setCallback(new MediaSession.Callback() {
                    // 使用默认实现：系统媒体按键（耳机线控、蓝牙、车机）由 Media3 自动映射
                })
                .build();
    }

    public ExoPlayer getPlayer() {
        return player;
    }

    @Nullable
    @Override
    public MediaSession onGetSession(MediaSession.ControllerInfo controllerInfo) {
        return session;
    }

    @Override
    public void onTaskRemoved(@Nullable Intent rootIntent) {
        // 用户划掉任务时，如果已经暂停则彻底退出；正在播放则保留后台播放
        if (player == null || !player.getPlayWhenReady()) {
            stopSelf();
        }
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        if (session != null) {
            session.release();
            session = null;
        }
        if (player != null) {
            player.release();
            player = null;
        }
        instance = null;
        super.onDestroy();
    }
}