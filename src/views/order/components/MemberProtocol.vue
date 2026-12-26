<template>
  <div class="protocol-page">
    <van-nav-bar title="会员服务协议" left-arrow @click-left="$router.back()" />

    <div class="content">
      <h2 id="1">一、服务说明</h2>
      <p>本协议是用户与本平台之间关于会员服务的使用协议。</p>

      <h2 id="2">二、会员权益</h2>
      <p>会员在有效期内可以享受包括但不限于以下权益：</p>
      <ul>
        <li>专属内容特权</li>
        <li>评论优先展示</li>
        <li>免广告特权</li>
      </ul>

      <h2 id="3">三、自动续费规则</h2>
      <p>
        为了确保服务不间断，本服务支持自动续费。
        开通自动续费后，若用户未主动取消，系统会在会员到期时自动扣费续期。
      </p>

      <h3 id="3-1">1. 扣费时间</h3>
      <p>会员有效期到期当日发起扣费；扣费前 3 天通过站内信提醒扣费金额、时间与取消方式。</p>

      <h3 id="3-2">2. 扣费方式</h3>
      <p>当前仅支持从账户余额中扣费；余额不足时不扣费、不产生欠费，会员到期后自动停止。</p>

      <h3 id="3-3">3. 如何取消</h3>
      <p>可随时在「我的 - 我的订阅」中关闭对应订阅的自动续费开关；关闭后当前周期权益不受影响，下个周期不再扣费。</p>

      <h2 id="4">四、退款规则</h2>
      <p>
        会员服务为虚拟商品。全额退款时订阅立即终止；部分退款时按退款金额比例折算剩余会员时长。
        退款申请请在订单详情页提交，具体处理进度可在售后服务中查询。
      </p>

      <h2 id="5">五、其他</h2>
      <p>若用户违反平台规则，平台有权终止会员资格。</p>
    </div>
  </div>
</template>

<style scoped lang="scss">
.protocol-page {
  background: #fff;
  min-height: 100vh;

  .content {
    padding: 16px;
    color: #333;
    font-size: 14px;
    line-height: 1.6;

    h2 {
      font-size: 17px;
      font-weight: 600;
      margin-top: 20px;
    }

    h3 {
      font-size: 15px;
      font-weight: 600;
      margin-top: 12px;
    }

    ul {
      padding-left: 18px;
      list-style: disc;
    }
  }
}
</style>
