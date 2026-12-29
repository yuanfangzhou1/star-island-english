#!/usr/bin/env python3
"""
一键发布新版本到 GitHub Pages（iPad 端下次打开自动检测并 1 秒热更新！）
用法：
  python3 release.py "更新说明"
  python3 release.py "新增烟花特效" --no-push   # 仅更新版本号与提交，不推送
"""
import datetime
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
os.chdir(ROOT)


def bump_version(notes):
    vpath = os.path.join(ROOT, "version.json")
    with open(vpath, "r", encoding="utf-8") as f:
        data = json.load(f)

    new_build = int(data.get("build", 10)) + 1
    parts = data.get("version", "1.0.0").split(".")
    if len(parts) == 3 and parts[2].isdigit():
        parts[2] = str(int(parts[2]) + 1)
    new_ver = ".".join(parts)

    data["build"] = new_build
    data["version"] = new_ver
    data["updatedAt"] = datetime.date.today().isoformat()
    if notes:
        data["notes"] = notes

    with open(vpath, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")

    # Sync ?v=<build> and APP_BUILD in index.html
    idx_path = os.path.join(ROOT, "index.html")
    with open(idx_path, "r", encoding="utf-8") as f:
        html = f.read()
    html = re.sub(r'(\.(?:css|js)\?v=)\d+', rf'\g<1>{new_build}', html)
    html = re.sub(r'data-build="\d+"', f'data-build="{new_build}"', html)
    html = re.sub(r'data-version="[^"]+"', f'data-version="{new_ver}"', html)
    with open(idx_path, "w", encoding="utf-8") as f:
        f.write(html)

    # Sync CACHE_NAME in sw.js
    sw_path = os.path.join(ROOT, "sw.js")
    with open(sw_path, "r", encoding="utf-8") as f:
        sw = f.read()
    sw = re.sub(r"const CACHE_NAME = 'star-island-v\d+';", f"const CACHE_NAME = 'star-island-v{new_build}';", sw)
    with open(sw_path, "w", encoding="utf-8") as f:
        f.write(sw)

    print(f"✅ 已同步版本号：v{new_ver} (Build {new_build}) — {data['notes']}")
    return new_ver, new_build


if __name__ == "__main__":
    no_push = "--no-push" in sys.argv
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    notes = args[0] if args else "玩法与体验优化"

    ver, build = bump_version(notes)
    subprocess.run(["git", "add", "-A"], check=True)
    subprocess.run(["git", "commit", "-m", f"release: v{ver} (build {build}) - {notes}"], check=True)
    if not no_push:
        print("🚀 正在推送到 GitHub Pages...")
        subprocess.run(["git", "push", "origin", "main"], check=True)
        print("🎉 推送成功！约 30 秒后，孩子在 iPad 上打开《星星岛冒险》就会自动弹出更新按钮！")
