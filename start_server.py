#!/usr/bin/env python3
"""
零依赖本地游戏启动服务器 (支持 Mac 本机游玩 + 同一 Wi-Fi 下 iPad 直接打开游玩/离线安装)
"""
import http.server
import os
import socket
import socketserver
import sys
import webbrowser

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
ROOT_DIR = os.path.dirname(os.path.abspath(__file__))


def get_lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT_DIR, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


if __name__ == "__main__":
    os.chdir(ROOT_DIR)
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("0.0.0.0", PORT), QuietHandler) as httpd:
        lan_ip = get_lan_ip()
        local_url = f"http://127.0.0.1:{PORT}/"
        ipad_url = f"http://{lan_ip}:{PORT}/"
        print("=" * 60)
        print("🏝️  《英语冒险岛 2：失落的精灵小镇》已启动！")
        print(f"💻  Mac 本机打开：  {local_url}")
        print(f"📱  iPad 同Wi-Fi打开：{ipad_url}")
        print("    (在 iPad Safari 点分享 -> 添加到主屏幕，可全屏离线玩！)")
        print("按 Ctrl+C 关闭游戏服务器")
        print("=" * 60)
        if "--no-open" not in sys.argv:
            try:
                webbrowser.open(local_url)
            except Exception:
                pass
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n已安全退出游戏服务器。")
