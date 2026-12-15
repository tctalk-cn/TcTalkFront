package cn.tctalk.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

import cn.tctalk.app.nativeaudio.NativeAudioPlugin;
import cn.tctalk.app.safearea.SafeAreaPlugin;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // 注册自研原生音频插件，必须在 super.onCreate 之前
        registerPlugin(NativeAudioPlugin.class);
        // 把状态栏/导航栏安全区高度暴露给前端，替代会被状态栏盖住的默认布局
        registerPlugin(SafeAreaPlugin.class);
        super.onCreate(savedInstanceState);
    }
}