# 在浏览器里测试 H5（uni-app 小程序代码的 H5 版）

小程序正式登录走 `wx.login`，浏览器里没有微信环境。开发与测试用
**预览登录**通道在浏览器里完成登录，验证购物、下单、钱包、团队等全链路。
所有页面代码都是 uni-app 跨端写法，改动同时适用于微信小程序与 H5。

## 1. 启动后端

```bash
# aurel-mall-api
cp .env.example .env
# 打开预览登录开关（仅测试环境，生产必须保持 false）：
#   ALLOW_PREVIEW_AUTH=true
npm run start:dev
```

- `ALLOW_PREVIEW_AUTH=false`（默认）时预览登录一律 403，不看来源。
- 该开关只影响 `/auth/preview/login`，不影响微信支付回调与小程序登录。

## 2. 启动 H5

```bash
# aurel-mall-uniapp
cp .env.example .env        # 有 VITE_API_BASE_URL 示例
npm run dev:h5
```

浏览器打开终端输出的地址（默认 http://localhost:5173）。
API 根地址默认 `http://localhost:3000/api/v1`，可在 `.env` 里改 `VITE_API_BASE_URL`。

## 3. 用预览身份登录

- H5 登录页提供预览身份入口（内置「会员 / 非会员」两个快捷身份，也可输入任意
  1–64 位字母数字点下划线中划线的自定义身份，例如 `wx.Tester001`）。
- 第一次登录会按这个身份自动创建测试用户；同一身份再次登录回到同一账号。
- 这不是微信登录，也不走微信 OAuth，仅用于本地与联调测试。

## 4. 注意

- 预览用户没有支付密码、KYC、微信身份，微信支付在商户资料未配置时走沙箱成功。
- 邀请码在创业专区订单支付成功（入座）后发放；预览身份同样遵循这条规则。
- 生产环境（`NODE_ENV=production`）部署时不要打开 `ALLOW_PREVIEW_AUTH`。
