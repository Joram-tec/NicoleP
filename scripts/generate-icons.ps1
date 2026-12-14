$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$source = @"
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

public static class NicoleIconRenderer {
    private static PointF P(float x, float y) { return new PointF(x, y); }

    private static GraphicsPath Rounded(float x, float y, float width, float height, float radius) {
        var path = new GraphicsPath();
        float diameter = radius * 2;
        path.AddArc(x, y, diameter, diameter, 180, 90);
        path.AddArc(x + width - diameter, y, diameter, diameter, 270, 90);
        path.AddArc(x + width - diameter, y + height - diameter, diameter, diameter, 0, 90);
        path.AddArc(x, y + height - diameter, diameter, diameter, 90, 90);
        path.CloseFigure();
        return path;
    }

    private static GraphicsPath Crescent() {
        var path = new GraphicsPath();
        path.AddBezier(P(78, 210), P(105, 226), P(153, 226), P(180, 210));
        path.AddBezier(P(180, 210), P(166, 242), P(142, 248), P(128, 248));
        path.AddBezier(P(128, 248), P(102, 248), P(84, 232), P(78, 210));
        path.CloseFigure();
        return path;
    }

    private static GraphicsPath Heart() {
        var path = new GraphicsPath();
        path.AddBezier(P(128, 68), P(119, 56), P(102, 61), P(102, 73));
        path.AddBezier(P(102, 73), P(102, 85), P(116, 95), P(128, 104));
        path.AddBezier(P(128, 104), P(141, 94), P(155, 85), P(155, 73));
        path.AddBezier(P(155, 73), P(155, 61), P(138, 56), P(128, 68));
        path.CloseFigure();
        return path;
    }

    private static void Draw(Graphics g, bool maskable) {
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
        g.PixelOffsetMode = PixelOffsetMode.HighQuality;
        using (var background = Rounded(7, 7, 242, 242, 66))
        using (var fill = new LinearGradientBrush(P(26, 18), P(229, 244), Color.FromArgb(255, 255, 248, 245), Color.FromArgb(255, 255, 214, 224)))
            g.FillPath(fill, background);

        GraphicsState state = g.Save();
        if (maskable) {
            g.TranslateTransform(38, 38, MatrixOrder.Append);
            g.ScaleTransform(.70f, .70f, MatrixOrder.Append);
        }

        using (var moon = Crescent())
        using (var fill = new LinearGradientBrush(P(78, 210), P(180, 244), Color.FromArgb(255, 216, 27, 74), Color.FromArgb(255, 242, 85, 125)))
            g.FillPath(fill, moon);
        using (var inner = new GraphicsPath()) {
            inner.AddBezier(P(91, 209), P(116, 218), P(145, 216), P(167, 204));
            inner.AddBezier(P(167, 204), P(155, 227), P(123, 236), P(91, 209));
            g.FillPath(new SolidBrush(Color.FromArgb(255, 255, 240, 244)), inner);
        }

        using (var stem = new Pen(Color.FromArgb(255, 176, 18, 63), 5)) {
            stem.StartCap = LineCap.Round;
            stem.EndCap = LineCap.Round;
            g.DrawLine(stem, 117, 143, 121, 206);
        }
        using (var leftLeaf = new GraphicsPath()) {
            leftLeaf.AddBezier(P(119, 190), P(97, 171), P(80, 177), P(70, 185));
            leftLeaf.AddBezier(P(70, 185), P(82, 205), P(101, 209), P(120, 200));
            g.FillPath(new SolidBrush(Color.FromArgb(255, 216, 27, 74)), leftLeaf);
        }
        using (var rightLeaf = new GraphicsPath()) {
            rightLeaf.AddBezier(P(121, 199), P(136, 179), P(158, 177), P(170, 182));
            rightLeaf.AddBezier(P(170, 182), P(160, 205), P(141, 215), P(121, 208));
            g.FillPath(new SolidBrush(Color.FromArgb(255, 242, 85, 125)), rightLeaf);
        }

        using (var rose = new LinearGradientBrush(P(92, 47), P(164, 127), Color.FromArgb(255, 242, 85, 125), Color.FromArgb(255, 176, 18, 63))) {
            g.FillEllipse(rose, 91, 43, 74, 79);
            g.FillEllipse(rose, 77, 61, 43, 55);
            g.FillEllipse(rose, 139, 61, 43, 55);
        }
        using (var heart = Heart())
            g.FillPath(Brushes.White, heart);
        using (var bud = new SolidBrush(Color.FromArgb(255, 247, 178, 103)))
            g.FillEllipse(bud, 123, 52, 12, 12);
        using (var detail = new Pen(Color.FromArgb(210, 216, 27, 74), 5)) {
            detail.StartCap = LineCap.Round;
            detail.EndCap = LineCap.Round;
            g.DrawBezier(detail, P(73, 135), P(105, 154), P(150, 158), P(186, 131));
        }
        g.Restore(state);
    }

    public static void Save(string path, int size, bool maskable) {
        using (var bitmap = new Bitmap(size, size, PixelFormat.Format32bppArgb))
        using (var graphics = Graphics.FromImage(bitmap)) {
            graphics.Clear(Color.Transparent);
            graphics.ScaleTransform(size / 256f, size / 256f);
            Draw(graphics, maskable);
            bitmap.Save(path, ImageFormat.Png);
        }
    }
}
"@

Add-Type -TypeDefinition $source -ReferencedAssemblies System.Drawing
$assetDirectory = Join-Path (Split-Path $PSScriptRoot -Parent) "assets"
[NicoleIconRenderer]::Save((Join-Path $assetDirectory "icon-192.png"), 192, $false)
[NicoleIconRenderer]::Save((Join-Path $assetDirectory "icon-512.png"), 512, $false)
[NicoleIconRenderer]::Save((Join-Path $assetDirectory "icon-maskable-512.png"), 512, $true)
[NicoleIconRenderer]::Save((Join-Path $assetDirectory "apple-touch-icon-180.png"), 180, $false)
Write-Output "Generated app, maskable, and Apple touch icons in $assetDirectory"
