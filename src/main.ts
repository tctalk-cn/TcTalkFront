import {createApp} from 'vue'
import '@/style.css';
import "@/utils/extend";
import 'tailwindcss/tailwind.css';
import '@/assets/fonts/iconfont.css';

import App from './App.vue'
import router from './router';
import {Capacitor} from '@capacitor/core';
import {App as CapacitorApp} from '@capacitor/app';
import {SafeArea} from '@/native/safe_area';
import {createPinia} from 'pinia';
import piniaPersistedstate from 'pinia-plugin-persistedstate'

import ElementPlus from 'element-plus';

import 'element-plus/dist/index.css';
// 引入所有图标
import * as ElementPlusIconsVue from '@element-plus/icons-vue';
import 'element-plus/theme-chalk/index.css';
import {
    ActionSheet, AddressEdit, AddressList, Area,
    Button,
    Card, Cell, CellGroup, Checkbox, CheckboxGroup, Col, ContactCard, ContactEdit, ContactList,
    CountDown, CouponCell, CouponList,
    Divider, Field, Form,
    Grid,
    GridItem,
    Loading, NavBar, Popup, Radio, RadioGroup, Row, Search, Sidebar, SidebarItem, Stepper, SubmitBar,
    Swipe,
    SwipeItem, Tab,
    Tabbar,
    TabbarItem, Tabs,
    Toast, Dialog, Notify, ImagePreview,
    ActionBar, ActionBarIcon, ActionBarButton,
    Badge,
    BackTop,
    PullRefresh,
    List,
    Image,
    Icon,
    Space,
    Barrage, Tag, Uploader,
    Calendar,
    DatePicker,
    Signature,
    ShareSheet,
    TextEllipsis,
    FloatingPanel,
    DropdownMenu,
    DropdownItem,
    Slider, Switch, Progress, Picker, Circle,
    Empty,
    Rate
} from 'vant';

import 'vant/lib/index.css';
// 必须在 vant 官方样式之后：把 vant 主色等 CSS 变量统一改成品牌色
import '@/assets/css/brand-tokens.css';
import "vant/es/toast/style";
// 使用 es 目录导入语言包
import locale from 'element-plus/es/locale/lang/zh-cn';

const app = createApp(App);
// element-plus
app.use(ElementPlus, {locale});
// 全局注册所有图标组件
for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
    app.component(key, component)
}
const pinia = createPinia();
pinia.use(piniaPersistedstate);
app.use(pinia);
app.use(router);

app.use(Toast);
app.use(Dialog);
app.use(Notify);
app.use(ImagePreview);
// Tabbar底部
app.use(Tabbar);
app.use(TabbarItem);
// loading组件
app.use(Loading);
// 轮播组件
app.use(Swipe);
app.use(SwipeItem);
// 栅栏宫格
app.use(Grid);
app.use(GridItem);
// icon图标
app.use(Icon);
app.use(Badge);
// panel面板
// app.use(Panel);
// 倒计时
app.use(CountDown);
// 分割线
app.use(Divider);
// // image
// app.use(Image);
// 商品卡片
app.use(Card);
// 按钮
app.use(Button);
// 导航栏
app.use(NavBar);
// 上拉菜单
app.use(ActionSheet);
// 布局
app.use(Cell).use(CellGroup).use(Col).use(Row);
// tab标签
app.use(Tab).use(Tabs);
// 表单
app.use(Form).use(Field);
// 复选框
app.use(Checkbox).use(CheckboxGroup);
// 提交栏
app.use(SubmitBar);
// 步进器
app.use(Stepper);
// 联系人卡片
app.use(ContactCard).use(ContactList).use(ContactEdit);
// 收货人地址
app.use(AddressList).use(AddressEdit);
// 省市区选择
app.use(Area);
// 单选框
app.use(RadioGroup).use(Radio);
// 弹出层
app.use(Popup);
// 优惠券
app.use(CouponCell).use(CouponList);
// 商品搜索
app.use(Search);
// 边框
app.use(Sidebar).use(SidebarItem);
// 下拉搜索
app.use(PullRefresh);
// 列表组件
app.use(List);
app.use(Empty);
app.use(ActionBar);
app.use(ActionBarIcon);
app.use(ActionBarButton);
// 回到顶部
app.use(BackTop);
app.use(Image);
app.use(Space);
// 弹幕
app.use(Barrage);
// 标签
app.use(Tag);
// 上传组件
app.use(Uploader);
// 使用日历组件
app.use(Calendar);
// 使用日期组件
app.use(DatePicker);
// 使用签名组件
app.use(Signature);
// 分享sheet
app.use(ShareSheet);
// 文本省略
app.use(TextEllipsis);
// 浮动面板
app.use(FloatingPanel);
// 向下弹出的菜单列表
app.use(DropdownMenu);
// 向下弹出的菜单列表
app.use(DropdownItem);
// 增加滑块
app.use(Slider);
// Switch 开关
app.use(Switch);
// Progress 进度条
app.use(Progress);
// 环形进度（一键成片渲染进度）
app.use(Circle);
// 选择框
app.use(Picker);
// 评分组件
app.use(Rate);

app.mount('#app');

// Android edge-to-edge 安全区：原生插件算好状态栏/手势条高度，这里写成 CSS 变量，
// 布局用 --st-top / --st-bottom 自己留白。这样顶栏背景能铺到状态栏底下，
// 而返回箭头落在状态栏可点区域之外（状态栏那条高度内的触摸会被系统吃掉）。
if (Capacitor.getPlatform() === 'android') {
    const applySafeArea = () => {
        SafeArea.getInsets()
            .then(({top, bottom}) => {
                const root = document.documentElement;
                root.style.setProperty('--st-top', `${top}px`);
                root.style.setProperty('--st-bottom', `${bottom}px`);
            })
            .catch(() => {
                // 插件不可用时按 0 处理，页面退回普通布局，不至于整块被顶下去
            });
    };
    applySafeArea();
    // 临时诊断：确认 --st-top 与实际布局是否对得上，定位顶部多出来的空白来自哪一层
    setTimeout(() => {
        const el = document.getElementById('app');
        const cs = getComputedStyle(document.documentElement);
        console.warn('[safe-area]', JSON.stringify({
            stTop: cs.getPropertyValue('--st-top').trim(),
            appPaddingTop: el ? getComputedStyle(el).paddingTop : 'n/a',
            appTop: el ? Math.round(el.getBoundingClientRect().top) : -1,
            innerWidth: window.innerWidth,
            innerHeight: window.innerHeight,
            dpr: window.devicePixelRatio,
            firstChild: el && el.firstElementChild ? el.firstElementChild.className : 'none',
            firstChildTop: el && el.firstElementChild ? Math.round(el.firstElementChild.getBoundingClientRect().top) : -1,
        }));
    }, 2500);
    // 横竖屏切换后状态栏/手势条高度会变，重新取一次
    window.addEventListener('resize', applySafeArea);
}

// Android 系统返回键：不注册监听时 Capacitor 的兜底是「WebView 不能后退就 finish()」，
// 实测在详情页按返回会直接退到桌面。这里接管：
// 站内还有历史就按路由回退；已经在首页（没有站内历史）才最小化到后台，不退出进程。
// 注意：这层不处理 vant 弹层，若后续需要「返回键先关弹层」，在这里加一层弹层栈判断即可。
if (Capacitor.getPlatform() === 'android') {
    CapacitorApp.addListener('backButton', () => {
        const hasInAppBack = !!(window.history.state && window.history.state.back);
        if (hasInAppBack) {
            router.back();
        } else {
            CapacitorApp.minimizeApp();
        }
    });
}
