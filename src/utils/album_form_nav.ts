import type {Router} from "vue-router";
import {Pages} from "@/router/pages.ts";

/**
 * 专辑表单子页（标题 / 简介 / 标签属性）确认回填后的返回动作。
 *
 * 不能用 router.push({name: Pages.albumCreate})：albumCreate 是带 <router-view> 的父路由，
 * push 会在历史栈里再压一条 albumCreate，栈变成
 *   myAlbum → albumCreate → albumSetAttributes → albumCreate
 * 用户在表单页点返回，回的是刚才那个「选择分类 / 编辑标签」页面，而不是我的专辑列表。
 * 这些子页只有「从表单页点进来」这一条入口，所以有历史就 back 回原来那条记录；
 * 直接落在子页（WebView 刷新、外链）时没有可回的历史，才 replace 到表单页。
 */
export const backToAlbumForm = (router: Router) => {
  if (window.history.state?.back) {
    router.back();
    return;
  }
  router.replace({name: Pages.albumCreate});
};
