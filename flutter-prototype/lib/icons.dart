// The app's own icon paths (app.js ICONPATH), drawn as strokes on a 24 grid.
import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import 'tokens.dart';

const iconPaths = <String, String>{
  'edit': 'M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z M13.5 6.5l4 4',
  'details': 'M4 6h16M4 12h16M4 18h10',
  'pause': 'R6.5,5.5,3.8,13,1 R13.7,5.5,3.8,13,1',
  'trash': 'M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.9 12.2h9.2L17.5 7',
  'add': 'M12 5v14M5 12h14',
  'download': 'M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14',
  'bell': 'M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6M10.5 20h3',
  'close': 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  'winMin': 'M6 12.5h12',
  'chevronRight': 'M9 6l6 6-6 6',
  'winMax': 'R6,6,12,12,2',
  'winRestore': 'R5.5,8.5,10,10,2 M8.5 5.5H16a2.5 2.5 0 0 1 2.5 2.5v7.5',
  'winClose': 'M7 7l10 10M17 7L7 17',
  'reset': 'M20 11a8 8 0 1 0-2 6M20 5v6h-6',
  'syncZoom': 'M4 5.5v6M20 5.5v6M7 8.5h10M9.5 6L7 8.5l2.5 2.5M14.5 6L17 8.5 14.5 11M4 12.5v6M20 12.5v6M7 15.5h10M9.5 13L7 15.5 9.5 18M14.5 13L17 15.5 14.5 18',
  'rows': 'R4,4.5,16,3.8,1.2 R4,10.1,16,3.8,1.2 R4,15.7,16,3.8,1.2',
  'sound': 'M4 9.5h3.5L12 6v12l-4.5-3.5H4z M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10',
  'ok': 'M6.5 12.5l3.6 3.6L17.5 8.5', // HEALTHMARK.ok
  'mon1': 'M8.6 8.6a4.8 4.8 0 0 0 0 6.8M15.4 8.6a4.8 4.8 0 0 1 0 6.8',
  'mon2': 'M5.5 5.5a9.2 9.2 0 0 0 0 13M18.5 5.5a9.2 9.2 0 0 1 0 13',
};

final _cache = <String, Path>{};

/// SVG path data (M L H V C S Q A Z, absolute and relative), plus R x,y,w,h,rx for an SVG rect.
Path parseIcon(String d) => _cache.putIfAbsent(d, () {
  final p = Path();
  for (final part in d.split(RegExp(r'(?=[R])'))) {
    if (part.startsWith('R')) {
      final sp = part.indexOf(' ');
      final head = sp < 0 ? part : part.substring(0, sp);
      final v = head.substring(1).split(',').map(double.parse).toList();
      p.addRRect(RRect.fromRectAndRadius(Rect.fromLTWH(v[0], v[1], v[2], v[3]), Radius.circular(v[4])));
      if (sp > 0) _svg(p, part.substring(sp));
    } else {
      _svg(p, part);
    }
  }
  return p;
});

void _svg(Path p, String d) {
  final tok = RegExp(r'[MmLlHhVvCcSsQqAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?').allMatches(d).map((m) => m[0]!).toList();
  var i = 0, cmd = '';
  var x = 0.0, y = 0.0, sx = 0.0, sy = 0.0, cx = 0.0, cy = 0.0;
  bool isCmd(String t) => RegExp(r'^[A-Za-z]$').hasMatch(t);
  double n() => double.parse(tok[i++]);
  while (i < tok.length) {
    if (isCmd(tok[i])) cmd = tok[i++];
    final rel = cmd == cmd.toLowerCase();
    final ox = rel ? x : 0.0, oy = rel ? y : 0.0;
    switch (cmd.toUpperCase()) {
      case 'M':
        x = ox + n();
        y = oy + n();
        p.moveTo(x, y);
        sx = x;
        sy = y;
        cmd = rel ? 'l' : 'L';
        cx = x;
        cy = y;
      case 'L':
        x = ox + n();
        y = oy + n();
        p.lineTo(x, y);
        cx = x;
        cy = y;
      case 'H':
        x = ox + n();
        p.lineTo(x, y);
        cx = x;
        cy = y;
      case 'V':
        y = oy + n();
        p.lineTo(x, y);
        cx = x;
        cy = y;
      case 'C':
        final x1 = ox + n(), y1 = oy + n(), x2 = ox + n(), y2 = oy + n();
        x = ox + n();
        y = oy + n();
        p.cubicTo(x1, y1, x2, y2, x, y);
        cx = x2;
        cy = y2;
      case 'S':
        final x1 = 2 * x - cx, y1 = 2 * y - cy, x2 = ox + n(), y2 = oy + n();
        x = ox + n();
        y = oy + n();
        p.cubicTo(x1, y1, x2, y2, x, y);
        cx = x2;
        cy = y2;
      case 'Q':
        final x1 = ox + n(), y1 = oy + n();
        x = ox + n();
        y = oy + n();
        p.quadraticBezierTo(x1, y1, x, y);
        cx = x1;
        cy = y1;
      case 'A':
        final rx = n(), ry = n(), rot = n(), large = n() != 0, sweep = n() != 0;
        x = ox + n();
        y = oy + n();
        p.arcToPoint(Offset(x, y), radius: Radius.elliptical(rx, ry), rotation: rot, largeArc: large, clockwise: sweep);
        cx = x;
        cy = y;
      case 'Z':
        p.close();
        x = sx;
        y = sy;
        cx = x;
        cy = y;
    }
  }
}

class _IconPainter extends CustomPainter {
  final List<String> names;
  final Color color;
  final double stroke;
  final List<Shadow>? glow;
  final List<double> alphas;
  _IconPainter(this.names, this.color, this.stroke, this.glow, this.alphas);
  @override
  void paint(Canvas c, Size s) {
    c.scale(s.width / 24, s.height / 24);
    final w = stroke; // in the 24 grid, as SVG's stroke-width
    for (var k = 0; k < names.length; k++) {
      final path = parseIcon(iconPaths[names[k]] ?? names[k]);
      final a = alphas.length > k ? alphas[k] : 1.0;
      for (final g in glow ?? const <Shadow>[]) {
        c.drawPath(
          path,
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = w
            ..strokeCap = StrokeCap.round
            ..strokeJoin = StrokeJoin.round
            ..color = withAlpha(g.color, a)
            ..maskFilter = MaskFilter.blur(BlurStyle.normal, g.blurSigma * 24 / s.width),
        );
      }
      c.drawPath(
        path,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = w
          ..strokeCap = StrokeCap.round
          ..strokeJoin = StrokeJoin.round
          ..color = withAlpha(color, a),
      );
    }
  }

  @override
  bool shouldRepaint(_IconPainter o) => o.color != color || o.names.join() != names.join() || o.alphas.join() != alphas.join() || o.stroke != stroke;
}

/// stroke is in the 24 grid, as SVG's stroke-width scales with the icon.
class Ic extends StatelessWidget {
  final String name;
  final double size, stroke;
  final Color color;
  final List<Shadow>? glow;
  const Ic(this.name, {super.key, this.size = 18, this.stroke = 1.75, required this.color, this.glow});
  @override
  Widget build(BuildContext context) => SizedBox.square(
    dimension: size,
    child: CustomPaint(painter: _IconPainter([name], color, stroke, glow, const [])),
  );
}

/// The "Keep watching" signal (speed.js monIcon): a dot and two waves that go
/// out one after the other (style.css monwave, --dur-live, --ease-swing).
class MonIcon extends StatefulWidget {
  final Color color;
  const MonIcon({super.key, required this.color});
  @override
  State<MonIcon> createState() => _MonIconState();
}

class _MonIconState extends State<MonIcon> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: durLive),
  )..repeat();

  // keyframes 0%,100% .25; 35% 1; the curve applies to each stretch
  static double wave(double t) {
    t = t - t.floorToDouble();
    if (t < .35) return .25 + .75 * easeSwing.transform(t / .35);
    return 1 - .75 * easeSwing.transform((t - .35) / .65);
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => RepaintBoundary(
    child: SizedBox.square(
      dimension: 16,
      child: AnimatedBuilder(
        animation: _c,
        builder: (_, _) => CustomPaint(painter: _MonPainter(widget.color, wave(_c.value), wave(_c.value - .25))),
      ),
    ),
  );
}

class _MonPainter extends CustomPainter {
  final Color color;
  final double a1, a2;
  _MonPainter(this.color, this.a1, this.a2);
  @override
  void paint(Canvas c, Size s) {
    c.scale(s.width / 24);
    c.drawCircle(const Offset(12, 12), 1.8, Paint()..color = color);
    for (final (n, a) in [('mon1', a1), ('mon2', a2)]) {
      c.drawPath(
        parseIcon(iconPaths[n]!),
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2
          ..strokeCap = StrokeCap.round
          ..color = withAlpha(color, a),
      );
    }
  }

  @override
  bool shouldRepaint(_MonPainter o) => o.a1 != a1 || o.a2 != a2 || o.color != color;
}

double clamp01(double v) => math.max(0, math.min(1, v));
