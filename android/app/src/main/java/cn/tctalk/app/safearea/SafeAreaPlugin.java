package cn.tctalk.app.safearea;

import androidx.core.graphics.Insets;
import androidx.core.view.WindowInsetsCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 把状态栏/导航栏的安全区高度交给前端。
 *
 * 背景：targetSdk 35 后 Android 15 强制 edge-to-edge，WebView 铺满全屏，状态栏和手势条会盖在页面内容上。
 * Capacitor 自带的 adjustMarginsForEdgeToEdge 是给 WebView 整体加 margin，视觉上会在顶部留一条白边，
 * 所以改成：WebView 保持铺满，前端用这里拿到的 inset 自己做内边距——
 * 顶栏背景能铺到状态栏底下，按钮又被顶到可点区域（状态栏那条高度内的触摸会被系统吃掉）。
 *
 * 单位是 dp，等于 WebView 里的 CSS px。
 */
@CapacitorPlugin(name = "SafeArea")
public class SafeAreaPlugin extends Plugin {

    @PluginMethod
    public void getInsets(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            Insets bars = Insets.NONE;
            if (getActivity().getWindow().getDecorView().getRootWindowInsets() != null) {
                WindowInsetsCompat compat = WindowInsetsCompat.toWindowInsetsCompat(
                        getActivity().getWindow().getDecorView().getRootWindowInsets());
                bars = compat.getInsets(
                        WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            }
            float density = getActivity().getResources().getDisplayMetrics().density;
            JSObject ret = new JSObject();
            ret.put("top", bars.top / density);
            ret.put("bottom", bars.bottom / density);
            call.resolve(ret);
        });
    }
}
