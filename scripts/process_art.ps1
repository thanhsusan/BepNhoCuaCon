param(
  [string]$Root = (Split-Path -Parent $PSScriptRoot)
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$srcDir = Join-Path $Root 'art_source'
$outDir = Join-Path $Root 'public\images'
New-Item -ItemType Directory -Force -Path `
  (Join-Path $outDir 'bg'), `
  (Join-Path $outDir 'family'), `
  (Join-Path $outDir 'dishes') | Out-Null

$ffmpeg = Get-ChildItem "$env:LOCALAPPDATA\Microsoft\WinGet\Packages" -Filter 'ffmpeg.exe' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
if (-not $ffmpeg) {
  $cmd = Get-Command ffmpeg -ErrorAction SilentlyContinue
  if ($cmd) { $ffmpeg = $cmd.Source } else { $ffmpeg = 'ffmpeg' }
}

Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class BepNhoCutoutHelper {
    public static void RemoveWhiteBgAndCrop(string inPath, string outPath, int maxSize, int threshold = 238, int softBand = 24) {
        using (Bitmap orig = new Bitmap(inPath))
        using (Bitmap bmp = new Bitmap(orig.Width, orig.Height, PixelFormat.Format32bppArgb)) {
            using (Graphics g = Graphics.FromImage(bmp)) {
                g.DrawImage(orig, 0, 0, orig.Width, orig.Height);
            }
            int w = bmp.Width;
            int h = bmp.Height;
            Rectangle rect = new Rectangle(0, 0, w, h);
            BitmapData data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
            int stride = data.Stride;
            byte[] buf = new byte[stride * h];
            Marshal.Copy(data.Scan0, buf, 0, buf.Length);

            bool[] visited = new bool[w * h];
            Queue<int> q = new Queue<int>(w * 4);

            Func<int, bool> isBgLike = (idx) => {
                int p = (idx / w) * stride + (idx % w) * 4;
                int b = buf[p];
                int gr = buf[p + 1];
                int r = buf[p + 2];
                int maxC = Math.Max(r, Math.Max(gr, b));
                int minC = Math.Min(r, Math.Min(gr, b));
                return (minC >= threshold - softBand) && ((maxC - minC) <= 28);
            };

            Action<int, int> enqueue = (x, y) => {
                if (x < 0 || x >= w || y < 0 || y >= h) return;
                int idx = y * w + x;
                if (visited[idx]) return;
                if (isBgLike(idx)) {
                    visited[idx] = true;
                    q.Enqueue(idx);
                }
            };

            for (int x = 0; x < w; x++) { enqueue(x, 0); enqueue(x, h - 1); }
            for (int y = 0; y < h; y++) { enqueue(0, y); enqueue(w - 1, y); }

            while (q.Count > 0) {
                int idx = q.Dequeue();
                int x = idx % w;
                int y = idx / w;
                enqueue(x + 1, y);
                enqueue(x - 1, y);
                enqueue(x, y + 1);
                enqueue(x, y - 1);
            }

            int minX = w, minY = h, maxX = 0, maxY = 0;
            for (int y = 0; y < h; y++) {
                for (int x = 0; x < w; x++) {
                    int idx = y * w + x;
                    int p = y * stride + x * 4;
                    if (visited[idx]) {
                        int b = buf[p];
                        int gr = buf[p + 1];
                        int r = buf[p + 2];
                        int minC = Math.Min(r, Math.Min(gr, b));
                        if (minC >= threshold) {
                            buf[p + 3] = 0;
                        } else {
                            float a = Math.Max(0f, Math.Min(1f, (threshold - minC) / (float)softBand));
                            buf[p + 3] = (byte)(a * 160);
                        }
                    } else if (buf[p + 3] > 20) {
                        bool nearBg = (x > 0 && visited[idx - 1]) || (x < w - 1 && visited[idx + 1])
                                   || (y > 0 && visited[idx - w]) || (y < h - 1 && visited[idx + w]);
                        if (nearBg) {
                            int minC = Math.Min(buf[p + 2], Math.Min(buf[p + 1], buf[p]));
                            if (minC > 200) {
                                buf[p + 3] = (byte)(buf[p + 3] * 0.45);
                            }
                        }
                        if (x < minX) minX = x;
                        if (x > maxX) maxX = x;
                        if (y < minY) minY = y;
                        if (y > maxY) maxY = y;
                    }
                }
            }
            Marshal.Copy(buf, 0, data.Scan0, buf.Length);
            bmp.UnlockBits(data);

            if (maxX <= minX || maxY <= minY) {
                bmp.Save(outPath, ImageFormat.Png);
                return;
            }
            int pad = 10;
            minX = Math.Max(0, minX - pad);
            minY = Math.Max(0, minY - pad);
            maxX = Math.Min(w - 1, maxX + pad);
            maxY = Math.Min(h - 1, maxY + pad);
            int cw = maxX - minX + 1;
            int ch = maxY - minY + 1;
            float scale = Math.Min(1f, (float)maxSize / Math.Max(cw, ch));
            int dw = Math.Max(1, (int)Math.Round(cw * scale));
            int dh = Math.Max(1, (int)Math.Round(ch * scale));

            using (Bitmap outBmp = new Bitmap(dw, dh, PixelFormat.Format32bppArgb)) {
                using (Graphics g = Graphics.FromImage(outBmp)) {
                    g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
                    g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.HighQuality;
                    g.PixelOffsetMode = System.Drawing.Drawing2D.PixelOffsetMode.HighQuality;
                    g.DrawImage(bmp, new Rectangle(0, 0, dw, dh), new Rectangle(minX, minY, cw, ch), GraphicsUnit.Pixel);
                }
                outBmp.Save(outPath, ImageFormat.Png);
            }
        }
    }
}
"@

function Encode-WebP([string]$inFile, [string]$outFile, [int]$quality, [string]$scaleFilter = '') {
  $argsList = @('-y', '-loglevel', 'error', '-i', $inFile)
  if ($scaleFilter) { $argsList += @('-vf', $scaleFilter) }
  $argsList += @('-c:v', 'libwebp', '-lossless', '0', '-q:v', "$quality", '-compression_level', '5', $outFile)
  $prevPref = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    & $ffmpeg @argsList
    $exit = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $prevPref
  }
  if ($exit -ne 0) { throw "WebP encode failed ($exit) for $inFile" }
}

function Find-ArtFile([string]$baseName) {
  foreach ($ext in @('.png', '.jpg', '.jpeg', '.webp')) {
    $candidate = Join-Path $srcDir "$baseName$ext"
    if (Test-Path $candidate) { return $candidate }
  }
  return $null
}

# Backgrounds
$bgs = @(
  @{ base = 'bg_dining'; out = 'bg\dining.webp'; scale = 'scale=1600:-2' },
  @{ base = 'bg_counter'; out = 'bg\counter.webp'; scale = 'scale=1600:-2' }
)
foreach ($b in $bgs) {
  $in = Find-ArtFile $b.base
  if ($in) {
    $out = Join-Path $outDir $b.out
    Encode-WebP $in $out 84 $b.scale
    Write-Output "BG OK: $($b.out) ($([math]::Round((Get-Item $out).Length/1KB)) KB)"
  } else {
    Write-Output "BG MISSING: $($b.base)"
  }
}

# Family & Dish cutouts (keep interior white intact via flood-fill from border only)
$cutouts = @(
  @{ base = 'char_ba'; out = 'family\ba.webp'; size = 460 },
  @{ base = 'char_me'; out = 'family\me.webp'; size = 460 },
  @{ base = 'char_ba_noi'; out = 'family\ba_noi.webp'; size = 460 },
  @{ base = 'char_em_nho'; out = 'family\em_nho.webp'; size = 460 },
  @{ base = 'dish_trung_chien'; out = 'dishes\trung_chien.webp'; size = 560 },
  @{ base = 'dish_rau_muong_xao'; out = 'dishes\rau_muong_xao.webp'; size = 560 },
  @{ base = 'dish_canh_cai_ngot'; out = 'dishes\canh_cai_ngot.webp'; size = 560 },
  @{ base = 'dish_dau_hu_sot_ca'; out = 'dishes\dau_hu_sot_ca.webp'; size = 560 },
  @{ base = 'dish_thit_kho'; out = 'dishes\thit_kho.webp'; size = 560 }
)
foreach ($c in $cutouts) {
  $in = Find-ArtFile $c.base
  if ($in) {
    $tmp = Join-Path $srcDir ($c.base + '.cut.png')
    $out = Join-Path $outDir $c.out
    [BepNhoCutoutHelper]::RemoveWhiteBgAndCrop($in, $tmp, $c.size, 236, 26)
    Encode-WebP $tmp $out 86 ''
    Remove-Item $tmp -Force -ErrorAction SilentlyContinue
    Write-Output "CUTOUT OK: $($c.out) ($([math]::Round((Get-Item $out).Length/1KB)) KB)"
  } else {
    Write-Output "CUTOUT MISSING: $($c.base)"
  }
}
