#!/usr/bin/env python3
"""
Sinh toàn bộ file thuyết minh tiếng Việt miền Nam offline cho game "Bếp Nhỏ Của Con"
sử dụng edge-tts với giọng Microsoft Neural: vi-VN-HoaiMyNeural
- rate: -2% (tự nhiên, rõ ràng cho bé 8-10 tuổi)
- pitch: +2Hz (ấm áp, gần gũi như mẹ hoặc chị hai)
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import shutil
import sys
from pathlib import Path

try:
    import edge_tts
except ImportError as exc:
    print(f"Thiếu thư viện edge-tts: {exc}", file=sys.stderr)
    sys.exit(1)

ROOT = Path(__file__).resolve().parent.parent
LINES_FILE = ROOT / "src" / "data" / "voiceLines.json"
CACHE_DIR = ROOT / ".voice-cache"
OUT_AUDIO_DIR = ROOT / "public" / "audio" / "vi"
OUT_MANIFEST = ROOT / "src" / "data" / "voiceManifest.ts"

VOICE = "vi-VN-HoaiMyNeural"
RATE = "-2%"
PITCH = "+2Hz"
CACHE_VER = "hoaimy-bepnho-v1"
MIN_BYTES = 1024


def cache_path_for(item_id: str, text: str) -> Path:
    digest = hashlib.sha256(f"{CACHE_VER}|{VOICE}|{RATE}|{PITCH}|{text}".encode("utf-8")).hexdigest()[:16]
    return CACHE_DIR / f"{item_id}-{digest}.mp3"


async def synthesize_item(text: str, out_path: Path, max_attempts: int = 8) -> None:
    last_err: Exception | None = None
    clean_text = " ".join(text.replace("…", ", ").split())
    for attempt in range(1, max_attempts + 1):
        try:
            communicate = edge_tts.Communicate(clean_text, voice=VOICE, rate=RATE, pitch=PITCH)
            tmp_path = out_path.with_suffix(".tmp.mp3")
            await communicate.save(str(tmp_path))
            if tmp_path.exists() and tmp_path.stat().st_size > MIN_BYTES:
                tmp_path.replace(out_path)
                return
            size = tmp_path.stat().st_size if tmp_path.exists() else 0
            raise RuntimeError(f"File MP3 quá nhỏ ({size} bytes)")
        except Exception as exc:  # noqa: BLE001
            last_err = exc
            wait_s = min(3.5, 0.35 * attempt)
            await asyncio.sleep(wait_s)
    raise RuntimeError(f"Không thể sinh thoại sau {max_attempts} lần thử: {last_err}")


async def main() -> int:
    if not LINES_FILE.exists():
        print(f"Không tìm thấy {LINES_FILE}", file=sys.stderr)
        return 1

    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    OUT_AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    OUT_MANIFEST.parent.mkdir(parents=True, exist_ok=True)

    lines = json.loads(LINES_FILE.read_text(encoding="utf-8"))
    if not isinstance(lines, list) or not lines:
        print("voiceLines.json rỗng hoặc không hợp lệ.", file=sys.stderr)
        return 1

    sem = asyncio.Semaphore(4)
    to_generate: list[dict[str, str]] = []
    for item in lines:
        cp = cache_path_for(item["id"], item["text"])
        if not cp.exists() or cp.stat().st_size <= MIN_BYTES:
            to_generate.append(item)

    print(f"Tổng số câu thoại: {len(lines)} | Cần sinh mới: {len(to_generate)} | Giọng: {VOICE} ({RATE}, {PITCH})")

    failed: list[dict[str, str]] = []

    async def worker(item: dict[str, str]) -> None:
        cp = cache_path_for(item["id"], item["text"])
        async with sem:
            try:
                await synthesize_item(item["text"], cp, max_attempts=6)
                print(f"  [OK] {item['id']} ({cp.stat().st_size} bytes)")
            except Exception as exc:  # noqa: BLE001
                print(f"  [THỬ LẠI SAU] {item['id']}: {exc}")
                failed.append(item)

    if to_generate:
        await asyncio.gather(*(worker(item) for item in to_generate))

    if failed:
        print(f"Pass 2 tuần tự cho {len(failed)} câu...")
        still_failed: list[str] = []
        for item in failed:
            cp = cache_path_for(item["id"], item["text"])
            try:
                await synthesize_item(item["text"], cp, max_attempts=8)
                print(f"  [PASS 2 OK] {item['id']} ({cp.stat().st_size} bytes)")
            except Exception as exc:  # noqa: BLE001
                print(f"  [LỖI] {item['id']}: {exc}", file=sys.stderr)
                still_failed.append(item["id"])
        if still_failed:
            print(f"Các câu thoại bị lỗi không sinh được: {still_failed}", file=sys.stderr)
            return 1

    manifest_entries: list[str] = []
    total_bytes = 0
    for item in lines:
        item_id = item["id"]
        text = item["text"]
        category = item["category"]
        cp = cache_path_for(item_id, text)
        dst = OUT_AUDIO_DIR / f"{item_id}.mp3"
        shutil.copy2(cp, dst)
        size = dst.stat().st_size
        if size <= MIN_BYTES:
            print(f"KIỂM TRA THẤT BẠI: {dst} quá nhỏ ({size} bytes)", file=sys.stderr)
            return 1
        total_bytes += size
        url = f"./audio/vi/{item_id}.mp3"
        manifest_entries.append(
            f"  {json.dumps(item_id, ensure_ascii=False)}: "
            f"{{ id: {json.dumps(item_id, ensure_ascii=False)}, "
            f"category: {json.dumps(category, ensure_ascii=False)}, "
            f"text: {json.dumps(text, ensure_ascii=False)}, "
            f"url: {json.dumps(url, ensure_ascii=False)}, "
            f"bytes: {size} }},"
        )

    manifest_ts = "\n".join([
        "// Tự động sinh bởi scripts/generate_voices.py — KHÔNG sửa tay.",
        "export interface VoiceManifestEntry {",
        "  id: string;",
        "  category: string;",
        "  text: string;",
        "  url: string;",
        "  bytes: number;",
        "}",
        "",
        "export const VOICE_MANIFEST: Record<string, VoiceManifestEntry> = {",
        *manifest_entries,
        "};",
        "",
        "export type VoiceId = keyof typeof VOICE_MANIFEST;",
        "",
    ])
    OUT_MANIFEST.write_text(manifest_ts, encoding="utf-8")
    print(f"HOÀN TẤT: {len(lines)} file MP3 hợp lệ ({total_bytes / 1024:.1f} KB) -> {OUT_AUDIO_DIR}")
    print(f"Đã ghi manifest -> {OUT_MANIFEST}")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
