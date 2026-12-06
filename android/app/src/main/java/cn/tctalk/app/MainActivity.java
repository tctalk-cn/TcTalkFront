package cn.tctalk.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

import cn.tctalk.app.nativeaudio.NativeAudioPlugin;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // 注册自研原生音频插件，必须在 super.onCreate 之前
        registerPlugin(NativeAudioPlugin.class);
        super.onCreate(savedInstanceState);
    }
}