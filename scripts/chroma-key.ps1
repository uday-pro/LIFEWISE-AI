param(
  [string]$InputPath,
  [string]$OutputPath,
  [int]$MaxSize = 768
)

Add-Type -AssemblyName System.Drawing

$srcBmp = [System.Drawing.Bitmap]::FromFile($InputPath)
$scale = [Math]::Min(1.0, [double]$MaxSize / [Math]::Max($srcBmp.Width, $srcBmp.Height))
$w = [int][Math]::Round($srcBmp.Width * $scale)
$h = [int][Math]::Round($srcBmp.Height * $scale)

$bmp = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($srcBmp, 0, 0, $w, $h)
$g.Dispose()
$srcBmp.Dispose()

# Fast byte-buffer processing with LockBits
$rect = New-Object System.Drawing.Rectangle(0, 0, $w, $h)
$data = $bmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadWrite, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$len = [Math]::Abs($data.Stride) * $h
$bytes = New-Object byte[] $len
[System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $bytes, 0, $len)

$stride = $data.Stride
$cs = @'
using System;
public static class ChromaKey {
    public static void Process(byte[] buf, int w, int h, int stride) {
        for (int y = 0; y < h; y++) {
            int row = y * stride;
            for (int x = 0; x < w; x++) {
                int i = row + x * 4;
                double b = buf[i];
                double g = buf[i + 1];
                double r = buf[i + 2];

                // Green dominance score: pure #00FF00 has g - max(r, b) ~= 255
                // Cyan thruster glow has high b AND high g, low r -> preserve b dominance!
                double maxRB = Math.Max(r, b);
                double gExcess = g - maxRB;

                // Protect cyan/blue glow pixels where blue is close to or above red
                bool isCyanGlow = (b > r + 25) && (b > 95) && (g > 110);

                double alpha = 255.0;
                if (isCyanGlow) {
                    // Gently key out green background behind translucent cyan thruster plumes
                    double greenBgAmount = Math.Max(0.0, g - b * 1.05);
                    if (greenBgAmount > 18) {
                        double t = Math.Min(1.0, (greenBgAmount - 18.0) / 140.0);
                        alpha = 255.0 * (1.0 - t);
                        g = Math.Min(g, b * 1.02 + r * 0.1);
                    }
                    // Fade very faint far thruster haze
                    double brightness = Math.Max(b, g * 0.8);
                    if (g > 160 && b < 175 && r < 95) {
                        double k = Math.Min(1.0, Math.Max(0.0, (g - b) / 90.0));
                        alpha *= (1.0 - k * 0.92);
                        g = Math.Min(g, b * 1.05);
                    }
                    if (brightness < 40) alpha = 0;
                } else {
                    if (gExcess > 65) {
                        alpha = 0.0;
                    } else if (gExcess > 16) {
                        double t = (gExcess - 16.0) / 49.0;
                        // Smoothstep falloff for clean anti-aliased edges
                        double s = t * t * (3.0 - 2.0 * t);
                        alpha = 255.0 * (1.0 - s);
                    }
                }

                // Precision green despill on semi-transparent & rim pixels
                if (alpha > 0 && g > maxRB + 4) {
                    double targetG = (r + b) * 0.52 + 2.0;
                    double strength = isCyanGlow ? 0.65 : (alpha < 250 ? 1.0 : 0.72);
                    g = g * (1.0 - strength) + Math.Min(g, Math.Max(maxRB, targetG)) * strength;
                }

                // Also softly kill pure green bleed into white edges
                if (alpha > 0 && g > 180 && r < 145 && b < 145 && !isCyanGlow) {
                    double ex = (g - Math.Max(r, b)) / 90.0;
                    alpha *= Math.Max(0.0, 1.0 - Math.Min(1.0, ex));
                }

                buf[i]     = (byte)Math.Max(0, Math.Min(255, Math.Round(b)));
                buf[i + 1] = (byte)Math.Max(0, Math.Min(255, Math.Round(g)));
                buf[i + 2] = (byte)Math.Max(0, Math.Min(255, Math.Round(r)));
                buf[i + 3] = (byte)Math.Max(0, Math.Min(255, Math.Round(alpha)));
            }
        }
    }
}
'@
if (-not ([System.Management.Automation.PSTypeName]'ChromaKey').Type) {
  Add-Type -TypeDefinition $cs
}
[ChromaKey]::Process($bytes, $w, $h, $stride)

[System.Runtime.InteropServices.Marshal]::Copy($bytes, 0, $data.Scan0, $len)
$bmp.UnlockBits($data)
$bmp.Save($OutputPath, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
Write-Output "Saved transparent PNG: $OutputPath ($w x $h)"
