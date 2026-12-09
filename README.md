# 奥瑞尔经销商城用户端

uni-app（Vue 3 + TypeScript）用户端。正式交付是微信小程序；H5 是同一套代码的浏览器版本，宽屏下收进居中的手机框。H5 默认手机号 + 登录密码，可切到短信验证码登录，不提供微信网页授权，也不发公众号模板消息。

对接 `aurel-mall-api` 的 `/api/v1`。成功响应是 `{ code: 0, message, data }`，失败时 HTTP 状态与 `code` 相同。

- 小程序登录：`wx.login` 后 `POST /api/v1/auth/mini/login`，body `{ "code": "<wx.login 的 code>" }`。之后的用户接口带 `Authorization: Bearer`。已有会话时，手机号按钮调用 `POST /api/v1/auth/mini/phone`，body `{ "code": "<手机号快速验证的 code>" }`。手机号不是登录键。停用账号返回 401「账号已停用」，不保存令牌。
- H5 登录：默认「手机号 + 登录密码」（`POST /api/v1/auth/password/login`），可切到「验证码登录」。验证码登录用 `POST /api/v1/auth/sms/code` 发一次码、`POST /api/v1/auth/sms/login` 验证。后端先按手机号判断新老用户和昵称/邀请码/密码完整度：三项齐全直接登录，否则返回凭证（`need_profile`），同一页面补全昵称、6 位邀请码和两次一致的登录密码（6–64 位、不含空格），补全阶段不再输入验证码；`POST /api/v1/auth/sms/register` 完成建号或补全并写入密码凭据。已设置的昵称回填、邀请码回填且不可更改；没有密码的老用户走同一条验证码路径。登录密码在「我的 → 设置 → 登录密码」短信验证后重设（`GET`/`POST /api/v1/me/password`）。已有令牌时 `GET /api/v1/auth/session` 恢复资料并续期，响应里的 `passwordSet` 表示是否已设置登录密码。H5 没有开发预览身份或站点口令闸，也不是微信网页授权。
- 实名：`GET` / `POST /api/v1/me/kyc`。提交 `{ "realName", "idNumber", "mobile" }`，读取 `realName`、`idNumber`、`mobile`、`verified`。
- 地址：`GET` / `POST /api/v1/me/addresses`，`PUT` / `DELETE /api/v1/me/addresses/:id`。写入 `contactName`、`contactPhone`、`province`、`city`、`district`、`detail`、`isDefault`。设为默认是 `POST /api/v1/me/addresses/:id/default`。
- 商品：登录后 `GET /api/v1/catalog/products?zone=startup|mall|all` 和 `GET /api/v1/catalog/products/:id`。使用 `priceFen`、`pvFen`、`freightFen`、`stockQuantity`、`subtitle`、`coverUrl`、`category`。金额是分，商城 `pvFen` 的 100 等于 1 PV，不是售价。`zone` 不传或传 `all` 时创业专区与会员商城混排返回，这是商城页的默认列表；注册用户都能浏览，非会员下单商城商品时才提示「该产品只有会员才能下单」。未上架或不存在是 404。
- 邀请码：登录不传 `inviteCode`。登录后单独 `POST /api/v1/me/inviter`，body `{ "inviteCode": "000000" }`。成功 `data` 为 `{ inviteCode, inviterId }`。不会自动绑定根账户。没有邀请关系时，创业专区下单返回 400「缺少邀请关系」。会员的邀请二维码只编码本人的 6 位邀请码；非会员没有可分享的邀请码。H5 扫码地址带 `?inviteCode=`，小程序读页面查询或 `scene`。注册必须等这次绑定成功才算完成。
- 钱包：`GET /api/v1/me/wallets`。`points`、`withdrawable`、`consumption` 各自有 `balanceFen`、`frozenFen`、`availableFen`，都是十进制字符串。流水是 `GET /api/v1/me/wallets/:walletType/ledger`。可提现分类是 `GET /api/v1/me/wallets/withdrawable/categories`，分类流水再加 `?displayName=`。分类名称用接口返回的 `displayName`，相同名称合成一项。三个账户之间不能互转。
- 支付密码：`GET /api/v1/me/payment-password` 返回 `{ set }`。`POST /api/v1/me/payment-password` 的 body 是 `{ password }`，只负责首次设置，格式是 6 到 64 位且不含空格。只在确认消费划转时使用。
- 消费划转：双方都必须已是会员。`POST /api/v1/me/transfers/lookup` 的 body 是 `{ payeeId }`，返回 `{ payeeId, nickname }`。确认后再 `POST /api/v1/me/transfers`，body 是 `{ payeeId, amountFen, paymentPassword }`。`amountFen` 是正整数分的十进制字符串。不收手续费，也不另设每日限额。
- 收款账户：`GET` / `PUT /api/v1/me/bank-account`，字段是 `accountName`、`bankName`、`accountNo`、`branchName`。未设置时 `data` 为 `null`。
- 提现：会员且已实名才能申请。`POST /api/v1/me/withdrawals` 的 body 是 `{ amountFen }`，最低 10000 分。列表和详情是 `GET /api/v1/me/withdrawals` 与 `GET /api/v1/me/withdrawals/:id`。状态是 `pending`、`rejected`、`paid`。打款结果在 `settlement`，未处理时为 `null`。手续费在打款时才确定，申请页不展示锁定手续费。系统不自动打款。
- 订单：`POST /api/v1/orders`，body `{ zone, addressId, items: [{ productId, quantity }] }`。列表 `GET /api/v1/orders?page=&pageSize=`，详情 `GET /api/v1/orders/:id`。金额字段是 JSON 数字，单位是分。状态是 `pending_payment`、`paid`、`shipped`、`closed`。
- 支付：`POST /api/v1/orders/:id/pay`。来源顺序由服务端固定。账户够付时 `wechat` 为 `null` 且订单为 `paid`；否则 `wechat.amountFen` 是微信部分。H5 不实现微信网页授权，微信支付部分需在小程序内完成。`POST /api/v1/orders/:id/cancel` 与 `POST /api/v1/orders/:id/timeout` 只用于仍待支付的订单，本阶段不自动关单。
- 商城退款：只有会员商城里已支付或已发货的订单可以 `POST /api/v1/orders/:id/refunds`。创业专区不提供退款。列表和详情是 `GET /api/v1/me/refunds` 与 `GET /api/v1/me/refunds/:id`。申请时展示 `deductionHint`，不把运费自动算进减扣。审核后的金额字段以接口返回为准。已发放的奖励不在用户端回滚或展示。
- 订阅消息：只在微信小程序里使用。已登录后 `GET /api/v1/notifications/subscribe-templates` 返回 `{ templates: [{ event, templateId, page }] }`。申请退款请求 `refund_result`，申请提现请求 `withdrawal_outcome`，支付成功请求 `order_paid`、`order_shipped`（创业专区再加幸运返还），三种钱包入账一直一起请求。已支付还没发货时，订单详情有「订阅发货通知」按钮，只补一次 `order_shipped`。`wx.requestSubscribeMessage` 只用 `templateId`，一次最多 3 个。H5 不请求这个接口。列表为空、用户拒绝或授权失败都不改变退款、提现和支付的结果。
- 创业团队：登录后 `GET /api/v1/me/team`。`marketCount` 是数字。`totalPerformanceFen` 与每个市场的 `monthPerformanceFen`、`recent7DaysPerformanceFen`、`todayPerformanceFen` 都是十进制字符串，单位分。市场只有 `name`，是该市场直接下级的称呼。没有市场时 `markets` 为空。
- 福利专场：登录后首页入口读取 `GET /api/v1/me/welfare/entry` 的 `copy` 与 `imageUrl`。页面读取 `GET /api/v1/me/welfare`，报名是 `POST /api/v1/me/welfare/signups`。这两处 `data` 只使用 `eligible` 和 `signedUpToday`。不具备资格时展示「不具备资格」，「立即报名」不可点，也不发起报名。具备资格且当天未报名时，点击立即报名。当天已报名只反映这一状态，重复点击不会变成第二次报名。不展示轮次、上限、已领金额或剩余名额。自然日由接口决定。
- 联合创始人：登录后 `GET /api/v1/me/cofounder`。首页卡片只用 `entry.copy` 和 `entry.imageUrls` 的第一张。介绍页用 `intro.title`、`intro.body`、`intro.imageUrls`，以及 `enrolled`、`button.available`、`button.reason`、`activationAmountFen`（十进制字符串，单位分）。已开通只显示「你已是联合创始人」，不再发起支付。未开通且 `button.available` 为 false 时，「成为联合创始人」不可点，并按 `reason` 说明（`cap_full`、`closed`、`amount_unset`、`not_member`、`already_enrolled`）。可开通时 `POST /api/v1/me/cofounder/activations`，`purpose` 为 `cofounder_activation`，`orderId` 为 null。小程序用返回的 JSAPI 字段调起微信支付；H5 不发起支付，提示到小程序内完成。不使用积分、提现或消费账户，也不实现微信网页授权。名额、来源和分红不在这个页面展示。登录响应不增加联合创始人字段。

不提供报单、幸运返还、奖励明细或职位页面。联合创始人身份不出现在「我的」或其他页面。当前用户自己的邀请码只读登录响应里的 `user.inviteCode`。会员编号是登录响应里的 `user.id`，用于消费划转。

## 技术栈

- uni-app Vue 3 + TypeScript，官方 Vite CLI 工程（`@dcloudio/vite-plugin-uni`）
- Pinia
- 可用 HBuilder X 直接打开，也可以用命令行跑 H5

源码在 `src/`。请打开**仓库根目录**（能看到 `package.json` 和 `index.html` 的那一层），不要只打开 `src`。HBuilder X 3.6.7 及以上支持这种 CLI 工程。

## 用 HBuilder X 打开（Windows）

1. 安装 [HBuilder X](https://www.dcloud.io/hbuilderx.html) 正式版（建议 4.x，不要低于 3.6.7）和 Node.js 22。
2. 用仓库自带的依赖，不要让 HBuilder X 再套一层旧编译器。菜单 **工具 → 设置 → 运行配置**，把 **node 路径** 指到 Node 22，然后完全退出并重启 HBuilder X。
3. **文件 → 导入 → 从本地目录导入**，选择本仓库根目录。
4. 在项目根目录执行一次 `npm install`（HBuilder X 内置终端或系统终端都可以）。CLI 工程的编译器在 `node_modules` 里，不安装无法运行。
5. 按下一节把 API 根地址改成远程 Linux 主机，再点 **运行 → 运行到浏览器 → Chrome**。

H5 开发服务端口是 `5173`（`src/manifest.json` 的 `h5.devServer.port` 与 `vite.config.ts` 一致）。

## 命令行跑 H5

```bash
nvm use
npm install
cp .env.example .env
npm run dev:h5
```

Windows 命令提示符复制环境文件：

```bat
copy .env.example .env
```

浏览器打开 <http://localhost:5173>。宽屏会把页面收进居中的手机框里；窄屏铺满，不再套外框。路由仍是 hash。

其他脚本：

| 命令                      | 作用                                          |
| ------------------------- | --------------------------------------------- |
| `npm run dev:h5`          | H5 开发                                       |
| `npm run build:h5`        | H5 生产构建，输出 `dist/build/h5`             |
| `npm run dev:mp-weixin`   | 微信小程序开发编译，输出 `dist/dev/mp-weixin` |
| `npm run build:mp-weixin` | 微信小程序生产构建                            |
| `npm run type-check`      | `vue-tsc`                                     |
| `npm run lint`            | ESLint                                        |

Node 版本见 `.nvmrc`（22）。`package.json` 的 `engines` 要求 Node 20 及以上，是为了给 HBuilder X 自带的较新 Node 留余地；本机开发请用 22。

## 稍后用微信开发者工具

1. 安装微信开发者工具，并在 HBuilder X **工具 → 设置 → 运行配置** 里填好安装路径。
2. 在 `src/manifest.json` 的 `mp-weixin.appid` 填入小程序 AppID。
3. HBuilder X：**运行 → 运行到小程序模拟器 → 微信开发者工具**。  
   或命令行 `npm run dev:mp-weixin`，再用微信开发者工具导入 `dist/dev/mp-weixin`。
4. 开发阶段 `mp-weixin.setting.urlCheck` 已设为 `false`。工具里也可以勾选「不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书」。
5. 上线前把远程 API 的 **HTTPS 域名** 配进小程序后台的 request 合法域名。

### staging 要准备的三样

1. **小程序 AppId**：`src/manifest.json` 的 `mp-weixin.appid` 目前是空字符串，没填就没法真机预览、没法申请订阅消息、没法获取 openid。staging 建议单独申请一个小程序，不要和正式共用，否则体验版和正式版的登录态、订阅消息授权会互相干扰。
2. **request 合法域名**：微信要求 HTTPS、域名已备案，且不能带端口和路径。staging 的 API 域名要加进「开发管理 → 开发设置 → 服务器域名」，开发阶段可以先在开发者工具里勾「不校验合法域名」绕过。
3. **订阅消息模板**：在公众平台「订阅消息」里申请 `order_paid`、`order_shipped` 以及账户入账几类模板，拿到模板 ID 后交给管理端「消息推送」填写。模板里每个关键词对应一个空位，字段名见 `aurel-mall-api` README 的「消息推送」。

## API 根地址（远程 Linux）

接口和数据库部署在**远程 Linux 主机的 Docker** 里，不在你的 Windows 电脑上启动。用户端只配置「请求打到哪台机器」，不要在本机起数据库。

默认示例是 `http://localhost:3000/api/v1`，只表示路径形状（`/api/v1`）。开发时请改成那台服务器实际公布的地址，例如：

```text
http://10.0.0.8:3000/api/v1
https://api.example.com/api/v1
```

两种改法，任选其一，改完后停掉再重新运行：

1. **环境变量（命令行，以及会读取 Vite env 的 HBuilder X 运行）**  
   复制 `.env.example` 为项目根目录的 `.env`，修改 `VITE_API_BASE_URL`。`.env` 已在 `.gitignore` 中，不要提交。
2. **小配置文件（HBuilder X 没注入环境变量时用这个）**  
   直接改 `src/config/api.ts` 里的 `FALLBACK_API_BASE_URL`。解析顺序是：环境变量有值就用环境变量，否则用这个常量。

请求封装在 `src/api/http.ts`，各业务模块只写自己的路径，页面里不要直接调用 `uni.request`。

浏览器里跑 H5 时，页面源（如 `http://localhost:5173`）和远程 API 不同源，需要 API 允许该来源跨域。微信小程序不走浏览器 CORS，走上面的合法域名。

## 目录约定

```text
src/pages/        页面，按功能分目录，路由只登记在 src/pages.json
src/components/   组件，按功能分目录
src/api/          接口模块。新增接口放这里，不要写进页面
src/stores/       Pinia
src/config/       API 根地址
src/platform/     仅微信小程序可用的能力占位
src/navigation/   路由表。底部四个 Tab 用 reLaunch，其余页面用 navigateTo
src/types/        按功能分的类型
src/static/       静态资源（含 Tab 图标）
```

页面保持薄。单个源文件尽量不要堆成大文件。不要加一个什么都往里放的 `utils`。

H5 资讯详情对应常见的 `#/article/:id`，在 uni-app 里是：

```text
/#/pages/article/detail?id=文章ID
```

商品、订单详情同样用 `?id=`。

## 页面骨架

底部 Tab：首页、商城、钱包、我的。创业专区从首页进入，不占 Tab。购物车从商城导航进入。

商城把创业专区与会员商城放在同一个列表里：顶部是搜索和分类，下面是双列商品流，商品封面左上角用「创业专区」或「会员专享」角标区分。分类只筛会员商城商品，创业专区商品没有分类，选了分类也留在列表里；搜索则同时作用于两者。创业专区价格就是锁定单价（例如 ¥1000.00），带「成为会员」标签；商城商品带 PV。注册用户都能浏览和下单创业专区商品，非会员点会员商城商品时详情页底部显示「成为会员后购买」，点击提示「该产品只有会员才能下单」并给出去创业专区的入口。

列表顺序、以及哪些商品出现在首页，都由管理端配置（`sort_order` 升序、勾选了「首页展示」的才进首页流），前端不再做截断。商城分页按 `pageSize` 一页拉到底，客户端的 `collectProducts` 会把后续页全部收齐后再渲染。

**两种下单路径，互不影响：**

- **购物车只装会员商城商品。** 会员商城的商品可以加入购物车、跨商品合并结算，走的是常驻购物车（`src/stores/cart.ts`，本地存储 7 天时效）。
- **创业专区不进购物车，在专区页直接勾选。** 每行商品有「加入清单」和数量步进器，底部固定栏显示「已选 N 件 / 合计 ¥X / 去结算」。点去结算时把这批勾选写进 `src/stores/checkout.ts`（临时清单，内存态，2 小时过期，取一次即清空），跳 `pages/order/checkout?zone=startup&source=selection`，结算页按多行展示、一次性下单。

创业专区多件合并下单只占一个座位：一个会员对应一个座位，第一次在创业专区下单时入座，之后重复下单不再入座。

首页是电商货架结构：问候区带搜索条（点击进商城并聚焦搜索），下面是轮播图、滚动字幕、创业专区与福利专场/联合创始人入口，再往下是「创业专区」横滑和「全部好物」混排双列，最后是资讯和知识。问候区不展示「本月职位」或任何职位名称。「全部好物」取的是 `GET /api/v1/catalog/products?home=1`，由管理端逐件勾选。

已登录用户即可读取首页内容，不要求会员。列表为空时不显示占位图、占位字幕或占位文章。

- `GET /api/v1/home/banners`：轮播图。点击后打开该项配置的小程序页面，不打开 http(s) 地址。
- `GET /api/v1/home/tickers`：滚动字幕。
- `GET /api/v1/home/articles`：文章、新闻和通知的分页列表，不含正文。
- `GET /api/v1/home/articles/:id`：正文。页面是 `pages/article/detail?id=`。不存在时显示「内容不存在」。

「我的」里依次是实名状态条、积分/提现/消费、邀请好友与创业团队双入口、订单状态，以及地址管理/收款设置/系统通知/我要反馈。实名状态条点击进实名认证页，已实名时显示姓名。会员在昵称下方显示皇冠图标和邀请码，点击复制「我在康链荟，邀请你也来逛逛～」加换行的带参 H5 登录链接（`?inviteCode=<邀请码>#/pages/auth/login`），对方打开后浏览器记住邀请码，登录/注册时自动填入，点「暂不登录」不影响下次预填。不展示用户 ID 与会员码区块。设置是头像旁的齿轮。收款账户、收货地址、用户协议、隐私政策、支付密码都在设置下面。

钱包可以查看三个账户、流水和可提现分类。会员可以划转消费账户、申请提现。会员商城订单可以申请退款。创业专区订单不能退款。进入页面、回到前台，以及划转、提现、退款成功后刷新余额，不轮询。

创业团队页读取 `GET /api/v1/me/team`，展示「我的市场」（单位是「个」）、「总业绩」（只表示本月合计）和「市场情况」（最多 3 个市场，每项含本月 / 最近 7 天 / 当日）。业绩按分转成元。没有数据时显示「暂无市场」。

福利专场从首页和「我的」进入，路由是 `pages/welfare/index`。首页卡片使用管理端配置的文案和图片；未配置图片时仍用原有入口图形。进入页面后只显示是否具备参与资格、今天是否已报名，以及「立即报名」。

联合创始人从首页进入，路由是 `pages/founder/index`。首页卡片使用管理端配置的入口文案和图片；未配置图片时仍用原有入口图形。介绍页使用管理端配置的标题、正文和图片。未开通时按接口决定「成为联合创始人」能否点击，能点击就只走微信支付。已开通后显示「你已是联合创始人」。

用户能看见的文案不要出现「市场树」「节点」，也不要出现「本月职位」「我的职位」「奖励明细」。可提现分类只展示接口返回的名称。

## 配套仓库

本仓库只做用户端。另外两个仓库：

- `aurel-mall-api`：后端 API，部署在远程 Linux，使用 Docker
- `aurel-mall-admin`：管理端

三者分开维护，不要把管理端或数据库脚本放进这个仓库。
