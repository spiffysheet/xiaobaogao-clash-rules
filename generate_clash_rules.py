#!/usr/bin/env python3
"""
将「小报告」(bufanche/xiaobaogao) 的隐私上报拦截清单转换为 Clash Meta (Mihomo) 黑名单规则。

用法:
    python generate_clash_rules.py            # 使用本地 catalog.json（若不存在则自动在线拉取）
    python generate_clash_rules.py --update   # 强制从 https://bufanche.com/xiaobaogao/catalog.json 更新最新清单
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.request
from pathlib import Path

CATALOG_URL = "https://bufanche.com/xiaobaogao/catalog.json"
BASE_DIR = Path(__file__).resolve().parent
CATALOG_PATH = BASE_DIR / "catalog.json"
RULES_DIR = BASE_DIR / "rules"


# 各分级方案包含的小报告 subject id
TIERS: dict[str, dict] = {
    "xiaobaogao-xiaomi-safe": {
        "title": "小米稳妥推荐版（A 级：实锤上报 + 小米/运营商/常见SDK统计广告，一般不影响系统功能）",
        "subject_ids": [
            "g:cmcc",      # 中国移动手机上报（红标 A）
            "g:ctcc",      # 中国电信手机登记（红标 A）
            "g:cucc",      # 中国联通手机上报（红标 A）
            "g:mistat",    # 小米统计（红标 A）
            "g:miqual",    # 小米系统质量服务（红标 A）
            "v:小米:A",     # 小米统计、广告地址（橙标 A）
            "g:txad",      # 腾讯广告和统计（橙标 A）
            "g:bytelog",   # 字节日志地址（橙标 A）
        ],
    },
    "xiaobaogao-xiaomi-enhanced": {
        "title": "小米隐私加强版（稳妥版 + 小米反诈/病毒扫描 + 手机已装讯飞/百度/搜狗输入法后台上报）",
        "subject_ids": [
            "g:cmcc",
            "g:ctcc",
            "g:cucc",
            "g:mistat",
            "g:miqual",
            "v:小米:A",
            "g:txad",
            "g:bytelog",
            "g:mifraud",   # 小米反诈识别（橙标 B，可能影响诈骗提醒）
            "g:miscan",    # 小米病毒扫描（橙标 B，可能影响病毒云查杀）
            "g:xunfei",    # 讯飞输入法（橙标 B，可能影响云联想/语音输入）
            "g:bdime",     # 百度输入法（橙标 B，可能影响云联想）
            "g:sogou",     # 搜狗输入法（橙标 B，可能影响云联想）
        ],
    },
    "xiaobaogao-xiaomi-strict": {
        "title": "小米严格全拦版（加强版 + 小米 B 级可疑域名；可能影响推送、系统更新、应用商店、天气）",
        "subject_ids": [
            "g:cmcc",
            "g:ctcc",
            "g:cucc",
            "g:mistat",
            "g:miqual",
            "v:小米:A",
            "g:txad",
            "g:bytelog",
            "g:mifraud",
            "g:miscan",
            "g:xunfei",
            "g:bdime",
            "g:sogou",
            "v:小米:B",     # 小米可疑地址（橙标 B，318 个域名）
        ],
    },
    "xiaobaogao-all-grade-a": {
        "title": "全品牌 A 级安全版（覆盖小米/华为/OPPO/vivo/三星/苹果/三大运营商 A 级，一般不影响使用）",
        "filter": lambda s: s.get("grade") == "A",
    },
    "xiaobaogao-all-full": {
        "title": "小报告完整全库版（包含所有品牌与运营商 A+B 级全部域名，谨慎使用）",
        "filter": lambda s: True,
    },
}


def download_catalog(dest: Path) -> None:
    req = urllib.request.Request(
        CATALOG_URL,
        headers={"User-Agent": "Mozilla/5.0", "Accept": "*/*"},
    )
    print(f"正在下载最新小报告清单: {CATALOG_URL}")
    with urllib.request.urlopen(req, timeout=20) as resp:
        data = resp.read()
    # 校验 JSON 合法性
    parsed = json.loads(data.decode("utf-8"))
    dest.write_bytes(data)
    print(
        f"更新完成: version={parsed.get('version')}, date={parsed.get('date')}, "
        f"domains={parsed.get('domains')}"
    )


def deduplicate_suffixes(domains: set[str]) -> list[str]:
    """
    去除已被父域名覆盖的子域名（因为 DOMAIN-SUFFIX / '+.' 会自动匹配所有子域名）。
    例如有 fxltsbl.com 时，a.fxltsbl.com 已完全被其覆盖。
    """
    ordered = sorted(domains, key=lambda d: (d.count("."), d))
    kept: list[str] = []
    kept_set: set[str] = set()
    for d in ordered:
        parts = d.split(".")
        covered = any(
            ".".join(parts[i:]) in kept_set for i in range(1, len(parts))
        )
        if not covered:
            kept.append(d)
            kept_set.add(d)
    return sorted(kept)


def collect_tier_groups(cat: dict, spec: dict) -> tuple[list[tuple[dict, list[str]]], list[str], list[str]]:
    subjects_by_id = {s["id"]: s for s in cat["subjects"]}
    selected: list[dict] = []
    if "subject_ids" in spec:
        for sid in spec["subject_ids"]:
            if sid in subjects_by_id:
                selected.append(subjects_by_id[sid])
    else:
        fn = spec["filter"]
        selected = [s for s in cat["subjects"] if fn(s)]

    all_domains: set[str] = set()
    groups: list[tuple[dict, list[str]]] = []
    for s in selected:
        doms = sorted(set(s.get("domains", [])))
        if doms:
            groups.append((s, doms))
            all_domains.update(doms)

    raw_sorted = sorted(all_domains)
    compact_sorted = deduplicate_suffixes(all_domains)
    return groups, raw_sorted, compact_sorted


def write_tier_files(
    tier_name: str,
    title: str,
    cat: dict,
    groups: list[tuple[dict, list[str]]],
    raw_domains: list[str],
    compact_domains: list[str],
) -> None:
    RULES_DIR.mkdir(parents=True, exist_ok=True)
    header = [
        f"# {title}",
        f"# 数据来源: 小报告 (bufanche/xiaobaogao) catalog.json",
        f"# 清单版本: {cat.get('version')} ({cat.get('date')})",
        f"# 原始域名数: {len(raw_domains)} | 合并子域名后等效后缀数: {len(compact_domains)}",
    ]

    # 1. Mihomo behavior: domain (YAML, 使用 '+.' 等效于小报告的 domain_suffix)
    domain_yaml_lines = [
        *header,
        "# 用法: rule-providers 中设置 behavior: domain, format: yaml",
        "payload:",
    ]
    for d in compact_domains:
        domain_yaml_lines.append(f"  - '+.{d}'")
    (RULES_DIR / f"{tier_name}-domain.yaml").write_text(
        "\n".join(domain_yaml_lines) + "\n", encoding="utf-8"
    )

    # 2. Mihomo behavior: classical (YAML, 使用 DOMAIN-SUFFIX)
    classical_lines = [
        *header,
        "# 用法: rule-providers 中设置 behavior: classical, format: yaml",
        "payload:",
    ]
    seen: set[str] = set()
    for s, doms in groups:
        level_cn = {"red": "红标-实锤", "orange": "橙标-风险"}.get(s.get("level", ""), "其它")
        grade = s.get("grade", "")
        impact = s.get("impact", "")
        impact_str = f" | 注意: {impact}" if impact else ""
        group_lines = []
        for d in doms:
            if d in compact_domains and d not in seen:
                seen.add(d)
                group_lines.append(f"  - DOMAIN-SUFFIX,{d}")
        if group_lines:
            classical_lines.append(
                f"  # [{s['id']}] {s.get('name', '')} ({level_cn}, {grade}级){impact_str}"
            )
            classical_lines.extend(group_lines)
    (RULES_DIR / f"{tier_name}-classical.yaml").write_text(
        "\n".join(classical_lines) + "\n", encoding="utf-8"
    )

    # 3. 可直接粘贴到 Clash Meta 配置文件 rules: 顶部的片段
    inline_lines = [
        *header,
        "# 用法: 直接将下列规则粘贴到 Clash Meta 配置文件 rules: 的最顶部（优先于代理/直连规则）",
        "rules:",
    ]
    seen_inline: set[str] = set()
    for s, doms in groups:
        level_cn = {"red": "红标-实锤", "orange": "橙标-风险"}.get(s.get("level", ""), "其它")
        grade = s.get("grade", "")
        impact = s.get("impact", "")
        impact_str = f" | 注意: {impact}" if impact else ""
        group_lines = []
        for d in doms:
            if d in compact_domains and d not in seen_inline:
                seen_inline.add(d)
                group_lines.append(f"  - DOMAIN-SUFFIX,{d},REJECT")
        if group_lines:
            inline_lines.append(
                f"  # [{s['id']}] {s.get('name', '')} ({level_cn}, {grade}级){impact_str}"
            )
            inline_lines.extend(group_lines)
    (RULES_DIR / f"{tier_name}-inline-rules.yaml").write_text(
        "\n".join(inline_lines) + "\n", encoding="utf-8"
    )


XIAOMI_AD_PACKAGES = [
    ("com.miui.systemAdSolution", "小米系统广告服务 MSA"),
    ("com.miui.bugreport", "小米系统反馈/日志上报"),
]


def write_override_js(cat: dict) -> None:
    _, _, core_compact = collect_tier_groups(cat, TIERS["xiaobaogao-xiaomi-safe"])
    _, _, enh_compact = collect_tier_groups(cat, TIERS["xiaobaogao-xiaomi-enhanced"])
    core_set = set(core_compact)
    enh_only = [d for d in enh_compact if d not in core_set]

    all_prepend = (
        [f"DOMAIN-SUFFIX,{d},🛡️ 隐私拦截-核心" for d in core_compact]
        + [f"DOMAIN-SUFFIX,{d},🔒 隐私加强-反诈与输入法" for d in enh_only]
        + [f"PROCESS-NAME,{pkg},📱 小米广告组件断网" for pkg, _ in XIAOMI_AD_PACKAGES]
    )

    js = f"""// ============================================================================
// 小报告 -> Clash Mi / Clash Verge Rev / Mihomo Party 全局 JS 覆写脚本
// 清单版本: {cat.get('version')} ({cat.get('date')})
// 作用: 无论你使用哪家机场订阅（或纯国内直连配置），每次更新都会自动把小报告隐私黑名单
//       置顶注入，并在代理界面提供 3 个可一键开关的隐私策略组（支持随时切 DIRECT 放行）。
// 隐私安全: 本脚本不含任何私人订阅链接或账号信息，可放心托管到 GitHub。
// ============================================================================

function main(config) {{
  if (!config || typeof config !== "object") {{
    return config;
  }}

  // 1. 注入 3 个可一键开关的隐私策略组（避免重复添加）
  config["proxy-groups"] = Array.isArray(config["proxy-groups"])
    ? config["proxy-groups"]
    : [];

  const existingNames = new Set(
    config["proxy-groups"].map((g) => g && g.name).filter(Boolean)
  );

  const privacyGroups = [
    {{
      name: "🛡️ 隐私拦截-核心",
      type: "select",
      proxies: ["REJECT", "REJECT-DROP", "DIRECT"],
    }},
    {{
      name: "🔒 隐私加强-反诈与输入法",
      type: "select",
      proxies: ["REJECT", "REJECT-DROP", "DIRECT"],
    }},
    {{
      name: "📱 小米广告组件断网",
      type: "select",
      proxies: ["REJECT", "REJECT-DROP", "DIRECT"],
    }},
  ];

  for (const g of privacyGroups) {{
    if (!existingNames.has(g.name)) {{
      config["proxy-groups"].push(g);
    }}
  }}

  // 2. 开启进程匹配以支持 Android 包名断网
  if (!config["find-process-mode"]) {{
    config["find-process-mode"] = "strict";
  }}

  // 3. 将小报告隐私黑名单插入 rules 最顶部（优先级最高）
  const privacyRules = {json.dumps(all_prepend, ensure_ascii=False, indent=4)};

  config.rules = Array.isArray(config.rules) ? config.rules : [];
  config.rules.unshift(...privacyRules);

  return config;
}}
"""
    out_path = BASE_DIR / "xiaobaogao-override.js"
    out_path.write_text(js, encoding="utf-8")
    print(f"[OK] xiaobaogao-override.js       | 共 {len(all_prepend)} 条置顶规则（含 3 个可切换隐私组）")


def main() -> int:
    parser = argparse.ArgumentParser(description="生成小报告 -> Clash Meta 黑名单规则")
    parser.add_argument("--update", action="store_true", help="强制从官网拉取最新 catalog.json")
    args = parser.parse_args()

    if args.update or not CATALOG_PATH.exists():
        download_catalog(CATALOG_PATH)

    cat = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    print(f"使用小报告清单: version={cat.get('version')} ({cat.get('date')})\n")

    for tier_name, spec in TIERS.items():
        groups, raw_domains, compact_domains = collect_tier_groups(cat, spec)
        write_tier_files(
            tier_name, spec["title"], cat, groups, raw_domains, compact_domains
        )
        print(
            f"[OK] {tier_name:28s} | 原始={len(raw_domains):4d} | 去重后缀={len(compact_domains):4d} | {spec['title']}"
        )

    write_override_js(cat)
    print(f"\n全部规则已生成至: {RULES_DIR}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
