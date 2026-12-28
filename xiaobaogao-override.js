// ============================================================================
// 小报告 -> Clash Mi / Clash Verge Rev / Mihomo Party 全局 JS 覆写脚本
// 清单版本: 2026122202 (2026-12-22)
// 作用:
//   1. 自动在所有机场订阅（与纯国内直连配置）最顶部注入小报告隐私黑名单与 3 个可开关隐私组；
//   2. 当检测到代理节点时，自动接管 DNS 为「零 DNS 泄露方案」：
//      - 节点域名 & 国内常见域名走国内加密 DoH (DIRECT)
//      - 所有海外域名及未知域名 100% 经由代理节点走 1.1.1.1 / 8.8.8.8 DoH，杜绝国内 ISP 泄露
//      - 自动开启 sniffer 域名嗅探并关闭 allow-lan 局域网暴露
// 隐私安全: 本脚本不含任何私人订阅链接或账号信息，可放心托管到 GitHub。
// ============================================================================

function main(config) {
  if (!config || typeof config !== "object") {
    return config;
  }

  // 1. 注入 3 个可一键开关的隐私策略组（避免重复添加）
  config["proxy-groups"] = Array.isArray(config["proxy-groups"])
    ? config["proxy-groups"]
    : [];

  const existingNames = new Set(
    config["proxy-groups"].map((g) => g && g.name).filter(Boolean)
  );

  const privacyGroups = [
    {
      name: "🛡️ 隐私拦截-核心",
      type: "select",
      proxies: ["REJECT", "REJECT-DROP", "DIRECT"],
    },
    {
      name: "🔒 隐私加强-反诈与输入法",
      type: "select",
      proxies: ["REJECT", "REJECT-DROP", "DIRECT"],
    },
    {
      name: "📱 小米广告组件断网",
      type: "select",
      proxies: ["REJECT", "REJECT-DROP", "DIRECT"],
    },
  ];

  for (const g of privacyGroups) {
    if (!existingNames.has(g.name)) {
      config["proxy-groups"].push(g);
    }
  }

  // 2. 开启进程匹配 + 域名嗅探 + 关闭局域网暴露
  if (!config["find-process-mode"]) {
    config["find-process-mode"] = "strict";
  }
  config["allow-lan"] = false;
  config["sniffer"] = {
    enable: true,
    "force-dns-mapping": true,
    "parse-pure-ip": true,
    sniff: {
      HTTP: { ports: [80, "8080-8880"], "override-destination": true },
      TLS: { ports: [443, 8443] },
      QUIC: { ports: [443, 8443] },
    },
  };

  // 3. 检测当前是否为含代理节点的订阅配置，若是则强制应用零 DNS 泄露配置
  const realProxies = Array.isArray(config.proxies)
    ? config.proxies.filter((p) => p && p.type && p.type !== "direct")
    : [];
  const hasProxyProvider =
    config["proxy-providers"] &&
    typeof config["proxy-providers"] === "object" &&
    Object.keys(config["proxy-providers"]).length > 0;

  if (realProxies.length > 0 || hasProxyProvider) {
    let mainGroup = "";
    if (Array.isArray(config.rules)) {
      for (let i = config.rules.length - 1; i >= 0; i--) {
        const r = String(config.rules[i] || "").trim();
        if (r.startsWith("MATCH,")) {
          const parts = r.split(",").map((s) => s.trim());
          if (parts.length >= 2 && parts[1] !== "DIRECT" && parts[1] !== "REJECT") {
            mainGroup = parts[1];
            break;
          }
        }
      }
    }
    if (!mainGroup) {
      const privacySet = new Set(privacyGroups.map((g) => g.name));
      const candidate = config["proxy-groups"].find(
        (g) => g && g.name && g.type === "select" && !privacySet.has(g.name)
      );
      if (candidate) mainGroup = candidate.name;
    }

    if (mainGroup) {
      const proxyDoh = [
        `https://1.1.1.1/dns-query#${mainGroup}`,
        `https://8.8.8.8/dns-query#${mainGroup}`,
      ];
      const cnDoh = [
        "https://223.5.5.5/dns-query#DIRECT",
        "https://1.12.12.12/dns-query#DIRECT",
      ];
      const existingFakeIpFilter =
        config.dns && Array.isArray(config.dns["fake-ip-filter"])
          ? config.dns["fake-ip-filter"]
          : [
              "*.lan",
              "*.local",
              "*.localhost",
              "*.test",
              "localhost.ptlogin2.qq.com",
              "+.stun.*.*",
              "+.stun.*.*.*",
              "+.stun.*.*.*.*",
              "lens.l.google.com",
              "*.srv.nintendo.net",
              "+.stun.playstation.net",
              "xbox.*.*.microsoft.com",
              "*.*.xboxlive.com",
              "+.msftncsi.com",
              "+.msftconnecttest.com",
            ];

      config["dns"] = {
        enable: true,
        ipv6: false,
        "enhanced-mode": "fake-ip",
        "fake-ip-range": "198.18.0.1/16",
        "use-hosts": true,
        "respect-rules": true,
        "default-nameserver": ["223.5.5.5", "119.29.29.29"],
        "proxy-server-nameserver": cnDoh,
        "direct-nameserver": cnDoh,
        "nameserver-policy": {
          "+.cn": cnDoh,
          "+.qq.com": cnDoh,
          "+.weixin.qq.com": cnDoh,
          "+.wechat.com": cnDoh,
          "+.baidu.com": cnDoh,
          "+.bilibili.com": cnDoh,
          "+.taobao.com": cnDoh,
          "+.tmall.com": cnDoh,
          "+.jd.com": cnDoh,
          "+.alipay.com": cnDoh,
          "+.163.com": cnDoh,
          "+.zhihu.com": cnDoh,
          "+.douyin.com": cnDoh,
          "+.xiaohongshu.com": cnDoh,
          "+.mi.com": cnDoh,
          "+.xiaomi.com": cnDoh,
          "+.miui.com": cnDoh,
          "+.amap.com": cnDoh,
          "+.meituan.com": cnDoh,
          "+.dianping.com": cnDoh,
          "+.ctrip.com": cnDoh,
          "+.12306.cn": cnDoh,
          "+.chaoxing.com": cnDoh,
          "+.deepseek.com": cnDoh,
          "+.boost1.shop": cnDoh,
        },
        nameserver: proxyDoh,
        "fake-ip-filter": existingFakeIpFilter,
      };
    }
  }

  // 4. 将小报告隐私黑名单插入 rules 最顶部（优先级最高）
  const privacyRules = [
    "DOMAIN-SUFFIX,11-c3.bigdata.ctc.neo.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,5-c3.bigdata.ctc.neo.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,ad.eu.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,ad.india.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,ad.intl.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,ad.intl.xiaomi.com.edgesuite.net,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,ad.intl.xiaomi.com.ksyna.net,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,ad.intl.xiaomi.com.mgslb.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,ad.mi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,ad.miui.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,ad.rus.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,ad.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,ads.mi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,adv.l7.34.sec.miui.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,adv.sec.intl.miui.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,adv.sec.miui.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,adx.tv.mi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,analytics.ff.avast.sec.miui.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,bigdata-lbs-pri-c3.alb.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,br-miuilog.sms.intl.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,bsp.sasdc.pandora.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,bugreport.pt.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,bugreport.xiaomi.net,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,data.sec.intl.miui.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,data.sec.miui.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,dm.wo.com.cn,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,extranet.ap-south-1.miui-l7-feedback.gualne84bg.elb.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,extranet.ap-south-1.miui-l7-feedback.y5qvxdjy6g.elb.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,extranet.ap-southeast-1.miui-l7-feedback.d6ocem01vo.elb.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,extranet.ap-southeast-1.miui-l7-feedback.qkou0akepj.elb.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,extranet.ap-southeast-1.miui-l7-feedback.s3hawgekth.elb.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,extranet.c3.bigdata-l7-dp-lan.x0x8wmy6im.elb.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,extranet.c3.bigdata-l7-trackservice.nbnpzmfyom.elb.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,extranet.c3.feedback.2ddfrkx42q.elb.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,extranet.c3.miui-l7-feedback.1irknwwveg.elb.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,extranet.c4.miui-l7-feedback.izsagsovue.elb.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,extranet.c4.miui-l7-feedback.q2fo3bs76f.elb.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,extranet.eu-east-1.miui-l7-feedback.c7qiwffdmn.elb.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,extranet.eu-east-1.miui-l7-feedback.fvlyh0lisv.elb.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,feedback.miui.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,fxltsbl.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,global-ad-extranet-pri-azams.alb.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,global-ad-extranet-pri-azpn.alb.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,global-ad-intl-pri-alisgp.alb.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,global-ad-pri-alisgp.alb.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,gstat.pandora.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,h.trace.qq.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,in-miuilog.sms.intl.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,intranet.c3.bigdata-l7-trackservice.eup4xvxeqr.elb.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,log-abroad.avlyun.sec.miui.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,log.pt.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,log.zijieapi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,logs.n.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,mibi.stat.pt.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,mistat.india.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,mistat.india.xiaomi.com.edgesuite.net,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,mistat.india.xiaomi.com.ksyna.net,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,mistat.intl.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,mistat.intl.xiaomi.com.edgesuite.net,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,mistat.intl.xiaomi.com.ksyna.net,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,mistat.rus.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,mistat.rus.xiaomi.com.edgesuite.net,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,mistat.rus.xiaomi.com.ksyna.net,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,mistat.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,mistat.xiaomi.com.mgslb.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,miui-l7-data-other-c3.pt.miui.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,miui-l7-data-other.pt.miui.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,mm-miuilog.sms.intl.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,mon.zijieapi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,monitor.pt.ai.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,monitor.scf.pt.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,mqs-log.miui.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,mx-miuilog.sms.intl.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,my-miuilog.sms.intl.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,ph-miuilog.sms.intl.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,port.sec.miui.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,report.n.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,ru-miuilog.sms.intl.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,sdkreport.e.qq.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,secure.report.iss.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,sentry.be.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,sentry.pt.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,sentry.sec.miui.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,staging.stat.pt.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,stat.miui.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,stat.pandora.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,stat.www.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,stat.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,stat.youpin.mi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,static.ptqy.gitv.tv,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,th-miuilog.sms.intl.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,tr-miuilog.sms.intl.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,tracker-preview.ai.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,tracker.ai.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,tracking.eu.miui.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,tracking.india.miui.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,tracking.intl.miui.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,tracking.miui.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,tracking.rus.miui.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,typdm.tydevice.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,vn-miuilog.sms.intl.xiaomi.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,xs.gdt.qq.com,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,zzhc.vnet.cn,🛡️ 隐私拦截-核心",
    "DOMAIN-SUFFIX,detection-aigc.engine.miui.com,🔒 隐私加强-反诈与输入法",
    "DOMAIN-SUFFIX,flash.sec.miui.com,🔒 隐私加强-反诈与输入法",
    "DOMAIN-SUFFIX,fraud-detection.engine.miui.com,🔒 隐私加强-反诈与输入法",
    "DOMAIN-SUFFIX,imeclient.openspeech.cn,🔒 隐私加强-反诈与输入法",
    "DOMAIN-SUFFIX,l1.xfinfr.com,🔒 隐私加强-反诈与输入法",
    "DOMAIN-SUFFIX,mime.baidu.com,🔒 隐私加强-反诈与输入法",
    "DOMAIN-SUFFIX,pinyin.voicecloud.cn,🔒 隐私加强-反诈与输入法",
    "DOMAIN-SUFFIX,push-service.sginput.qq.com,🔒 隐私加强-反诈与输入法",
    "DOMAIN-SUFFIX,ws-keyboard.shouji.sogou.com,🔒 隐私加强-反诈与输入法",
    "PROCESS-NAME,com.miui.systemAdSolution,📱 小米广告组件断网",
    "PROCESS-NAME,com.miui.bugreport,📱 小米广告组件断网"
];

  config.rules = Array.isArray(config.rules) ? config.rules : [];
  config.rules.unshift(...privacyRules);

  return config;
}
