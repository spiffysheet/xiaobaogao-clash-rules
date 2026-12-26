# 小报告 → Clash Meta / Clash Mi 隐私黑名单规则库

本仓库自动同步开源隐私工具 [**小报告 (bufanche/xiaobaogao)**](https://github.com/bufanche/xiaobaogao) 的官方清单（`https://bufanche.com/xiaobaogao/catalog.json`），每日通过 GitHub Actions 自动转换为 **Clash Meta (Mihomo) / Clash Mi** 可直接使用的规则与全局覆写脚本。

> 本仓库仅包含公开的隐私拦截规则与脚本，不含任何私人代理节点或机场订阅链接。

## 快速接入链接（推荐直接复制）

- **Clash Mi / Clash Verge Rev 全局 JS 覆写（jsDelivr 国内加速）**：
  `https://cdn.jsdelivr.net/gh/spiffysheet/xiaobaogao-clash-rules@main/xiaobaogao-override.js`
- **Clash Mi / Clash Verge Rev 全局 JS 覆写（GitHub Raw）**：
  `https://raw.githubusercontent.com/spiffysheet/xiaobaogao-clash-rules/main/xiaobaogao-override.js`
- **纯国内直连 + 仅小报告隐私拦截配置（Clash Mi）**：
  `https://cdn.jsdelivr.net/gh/spiffysheet/xiaobaogao-clash-rules@main/%E7%BA%AF%E7%9B%B4%E8%BF%9E-%E4%BB%85%E5%B0%8F%E6%8A%A5%E5%91%8A%E9%9A%90%E7%A7%81%E6%8B%A6%E6%88%AA.yaml`

## 文件说明

- `xiaobaogao-override.js`：**Clash Mi / Clash Verge Rev / Mihomo Party 全局 JS 覆写脚本**（推荐直接填写 Raw/CDN 链接作为远程覆写，自动给所有机场订阅置顶注入 3 个可一键开关的隐私拦截组）。
- `纯直连-仅小报告隐私拦截.yaml`：**纯国内直连配置**（不含任何代理节点，配合 `xiaobaogao-override.js` 使用，正常使用国内网络不耗流量同时继续拦截隐私上报）。
- `rules/`：按严格程度分级的 Clash Meta 规则集（`*-domain.yaml` / `*-classical.yaml` / `*-inline-rules.yaml`）：
  - `xiaobaogao-xiaomi-safe`：小米稳妥推荐版（三大运营商 + 小米/腾讯/字节 A 级）
  - `xiaobaogao-xiaomi-enhanced`：小米隐私加强版（稳妥版 + 小米反诈/云查杀 + 讯飞/百度/搜狗输入法）
  - `xiaobaogao-xiaomi-strict`：小米严格全拦版（含小米 B 级可疑域名）
  - `xiaobaogao-all-grade-a`：全品牌 A 级安全版
  - `xiaobaogao-all-full`：小报告全库完整版

## 本地手动更新

```bash
python generate_clash_rules.py --update
```
