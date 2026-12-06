package cn.tctalk.app.nativeaudio;

import android.content.Context;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;

import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import androidx.media3.common.Player;
import androidx.media3.exoplayer.ExoPlayer;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 原生音频插件
 *
 * <p>Capacitor 的插件方法运行在 bridge 线程，而 ExoPlayer 要求所有调用都发生在创建它的
 * 线程（主线程）上，否则会抛 "Expected thread: 'main'" 并让进程崩溃。
 * 因此每个方法都统一切到主线程执行，再 resolve 回 JS。</p>
 */
@CapacitorPlugin(name = "NativeAudio")
public class NativeAudioPlugin extends Plugin {

    private final Handler main = new Handler(Looper.getMainLooper());
    private Runnable ticker;
    private boolean ticking = false;
    private boolean lastPlaying = false;
    private String currentSrc = "";
    private String currentTitle = "";
    private String currentArtist = "";
    private String currentArtwork = "";

    @Override
    protected void handleOnDestroy() {
        stopTicker();
        super.handleOnDestroy();
    }

    // ---------------------------------------------------------------- 播放控制

    @PluginMethod
    public void play(PluginCall call) {
        final String src = call.getString("src", "");
        if (src == null || src.isEmpty()) {
            call.reject("src 不能为空");
            return;
        }
        final String title = call.getString("title", "");
        final String artist = call.getString("artist", "");
        final String artwork = call.getString("artwork", "");
        final long positionMs = call.getLong("positionMs", 0L);
        final boolean autoPlay = !Boolean.FALSE.equals(call.getBoolean("autoPlay", true));

        currentSrc = src;
        currentTitle = title == null ? "" : title;
        currentArtist = artist == null ? "" : artist;
        currentArtwork = artwork == null ? "" : artwork;

        ensureServiceStarted();
        // 服务首次启动是异步的，延后一拍再取 player
        main.postDelayed(() -> {
            ExoPlayer player = getPlayer();
            if (player == null) {
                call.reject("播放服务未就绪，请重试");
                return;
            }
            MediaMetadata metadata = new MediaMetadata.Builder()
                    .setTitle(currentTitle)
                    .setArtist(currentArtist)
                    .setArtworkUri(currentArtwork.isEmpty() ? null : android.net.Uri.parse(currentArtwork))
                    .build();
            MediaItem item = new MediaItem.Builder()
                    .setUri(src)
                    .setMediaMetadata(metadata)
                    .build();
            player.setMediaItem(item);
            if (positionMs > 0) {
                player.seekTo(positionMs);
            }
            player.setPlayWhenReady(autoPlay);
            player.prepare();
            startTicker();
            call.resolve(snapshot(player));
        }, 400);
    }

    @PluginMethod
    public void pause(PluginCall call) {
        main.post(() -> {
            ExoPlayer player = getPlayer();
            if (player != null) {
                player.pause();
            }
            call.resolve(player == null ? emptyState() : snapshot(player));
        });
    }

    @PluginMethod
    public void resume(PluginCall call) {
        main.post(() -> {
            ExoPlayer player = getPlayer();
            if (player != null) {
                player.play();
            }
            call.resolve(player == null ? emptyState() : snapshot(player));
        });
    }

    @PluginMethod
    public void seek(PluginCall call) {
        final Long positionMs = call.getLong("positionMs", 0L);
        main.post(() -> {
            ExoPlayer player = getPlayer();
            if (player != null && positionMs != null) {
                player.seekTo(Math.max(0L, positionMs));
            }
            call.resolve(player == null ? emptyState() : snapshot(player));
        });
    }

    @PluginMethod
    public void setRate(PluginCall call) {
        final Double rate = call.getDouble("rate", 1.0);
        main.post(() -> {
            ExoPlayer player = getPlayer();
            if (player != null && rate != null) {
                player.setPlaybackSpeed(rate.floatValue());
            }
            call.resolve(player == null ? emptyState() : snapshot(player));
        });
    }

    @PluginMethod
    public void setVolume(PluginCall call) {
        final Double volume = call.getDouble("volume", 1.0);
        main.post(() -> {
            ExoPlayer player = getPlayer();
            if (player != null && volume != null) {
                player.setVolume((float) Math.max(0, Math.min(1, volume)));
            }
            call.resolve(player == null ? emptyState() : snapshot(player));
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        main.post(() -> {
            ExoPlayer player = getPlayer();
            if (player != null) {
                player.stop();
                player.clearMediaItems();
            }
            stopTicker();
            getContext().stopService(new Intent(getContext(), NativeAudioService.class));
            call.resolve();
        });
    }

    @PluginMethod
    public void getState(PluginCall call) {
        main.post(() -> {
            ExoPlayer player = getPlayer();
            call.resolve(player == null ? emptyState() : snapshot(player));
        });
    }

    // ---------------------------------------------------------------- 状态推送

    private void startTicker() {
        if (ticking) {
            return;
        }
        ticking = true;
        ticker = new Runnable() {
            @Override
            public void run() {
                ExoPlayer player = getPlayer();
                if (player != null) {
                    JSObject state = snapshot(player);
                    notifyListeners("progress", state, true);
                    boolean playing = player.isPlaying();
                    if (playing != lastPlaying) {
                        lastPlaying = playing;
                        notifyListeners("stateChange", state, true);
                    }
                }
                if (ticking) {
                    main.postDelayed(this, 500);
                }
            }
        };
        main.postDelayed(ticker, 500);
    }

    private void stopTicker() {
        ticking = false;
        if (ticker != null) {
            main.removeCallbacks(ticker);
            ticker = null;
        }
    }

    // ---------------------------------------------------------------- 工具方法

    private void ensureServiceStarted() {
        Context context = getContext();
        Intent intent = new Intent(context, NativeAudioService.class);
        context.startService(intent);
    }

    private ExoPlayer getPlayer() {
        NativeAudioService service = NativeAudioService.getInstance();
        return service == null ? null : service.getPlayer();
    }

    private JSObject emptyState() {
        JSObject ret = new JSObject();
        ret.put("playing", false);
        ret.put("positionMs", 0);
        ret.put("durationMs", 0);
        ret.put("buffering", false);
        ret.put("src", currentSrc);
        ret.put("rate", 1.0);
        ret.put("volume", 1.0);
        return ret;
    }

    /** 只能在主线程调用 */
    private JSObject snapshot(ExoPlayer player) {
        JSObject ret = new JSObject();
        long duration = player.getDuration();
        ret.put("playing", player.isPlaying());
        ret.put("positionMs", Math.max(0, player.getCurrentPosition()));
        ret.put("durationMs", duration == androidx.media3.common.C.TIME_UNSET || duration < 0 ? 0 : duration);
        ret.put("buffering", player.getPlaybackState() == Player.STATE_BUFFERING);
        ret.put("src", currentSrc);
        ret.put("rate", (double) player.getPlaybackParameters().speed);
        ret.put("volume", (double) player.getVolume());
        ret.put("title", currentTitle);
        ret.put("artist", currentArtist);
        return ret;
    }
}