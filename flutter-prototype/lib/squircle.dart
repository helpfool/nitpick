// The squircle, as web/nit-shape.js draws it (seCorner, n = 4), which is the
// curve CSS corner-shape: squircle gives every surface in the app.
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/widgets.dart';

import 'tokens.dart';

const _sen = 4.0, _steps = 24;

void _corner(Path p, Offset s, Offset v, Offset e) {
  final c = s + e - v, a = s - c, b = e - c;
  const k = 2 / _sen;
  for (var i = 1; i <= _steps; i++) {
    final t = i / _steps * math.pi / 2;
    final u = math.pow(math.cos(t).abs(), k).toDouble(), w = math.pow(math.sin(t).abs(), k).toDouble();
    p.lineTo(c.dx + a.dx * u + b.dx * w, c.dy + a.dy * u + b.dy * w);
  }
}

Path squircle(Rect r, double radius, {bool round = false}) {
  final p = Path();
  if (round) {
    final rad = math.max(0.0, math.min(radius, math.min(r.width, r.height) / 2));
    return p..addRRect(RRect.fromRectAndRadius(r, Radius.circular(rad)));
  }
  final rad = math.max(0.0, math.min(radius, math.min(r.width, r.height) / 2));
  if (rad <= 0.01) return p..addRect(r);
  final l = r.left, t = r.top, rr = r.right, b = r.bottom;
  p.moveTo(l + rad, t);
  p.lineTo(rr - rad, t);
  _corner(p, Offset(rr - rad, t), Offset(rr, t), Offset(rr, t + rad));
  p.lineTo(rr, b - rad);
  _corner(p, Offset(rr, b - rad), Offset(rr, b), Offset(rr - rad, b));
  p.lineTo(l + rad, b);
  _corner(p, Offset(l + rad, b), Offset(l, b), Offset(l, b - rad));
  p.lineTo(l, t + rad);
  _corner(p, Offset(l, t + rad), Offset(l, t), Offset(l + rad, t));
  return p..close();
}

class SquircleClipper extends CustomClipper<Path> {
  final double radius;
  final bool round;
  const SquircleClipper(this.radius, {this.round = false});
  @override
  Path getClip(Size size) => squircle(Offset.zero & size, radius, round: round);
  @override
  bool shouldReclip(SquircleClipper old) => old.radius != radius || old.round != round;
}

/// A surface the way CSS paints one: outer shadows (outside the box only),
/// background, inset shadows, border.
class BoxLook {
  final double radius;
  final List<Color>? fill; // one colour, or a top-to-bottom gradient
  final double borderW;
  final Color? border;
  final List<CssShadow> shadows;
  final bool round; // corner-shape: round (pills and circles)
  const BoxLook({required this.radius, this.fill, this.borderW = 0, this.border, this.shadows = const [], this.round = false});
}

void paintOuter(Canvas c, Size size, BoxLook l) {
  final rect = Offset.zero & size;
  final outer = l.shadows.where((s) => !s.inset && s.color.a > 0).toList();
  if (outer.isEmpty) return;
  final shape = squircle(rect, l.radius, round: l.round);
  c.save();
  c.clipPath(
    Path()
      ..fillType = PathFillType.evenOdd
      ..addRect(rect.inflate(400))
      ..addPath(shape, Offset.zero),
  );
  for (final s in outer) {
    final p = Paint()..color = s.color;
    if (s.blur > 0) p.maskFilter = MaskFilter.blur(BlurStyle.normal, s.blur / 2);
    c.drawPath(squircle(rect.inflate(s.spread).shift(Offset(s.x, s.y)), l.radius + s.spread, round: l.round), p);
  }
  c.restore();
}

void paintInner(Canvas c, Size size, BoxLook l) {
  final rect = Offset.zero & size;
  final shape = squircle(rect, l.radius, round: l.round);
  final f = l.fill;
  if (f != null && f.isNotEmpty && f.any((x) => x.a > 0)) {
    final p = Paint();
    if (f.length == 1) {
      p.color = f.first;
    } else {
      p.shader = ui.Gradient.linear(rect.topCenter, rect.bottomCenter, f);
    }
    c.drawPath(shape, p);
  }
  final inset = l.shadows.where((s) => s.inset && s.color.a > 0).toList();
  if (inset.isNotEmpty) {
    c.save();
    c.clipPath(shape);
    for (final s in inset) {
      final hole = squircle(rect.deflate(s.spread).shift(Offset(s.x, s.y)), math.max(0, l.radius - s.spread), round: l.round);
      final p = Paint()..color = s.color;
      if (s.blur > 0) p.maskFilter = MaskFilter.blur(BlurStyle.normal, s.blur / 2);
      c.drawPath(
        Path()
          ..fillType = PathFillType.evenOdd
          ..addRect(rect.inflate(s.blur + 4))
          ..addPath(hole, Offset.zero),
        p,
      );
    }
    c.restore();
  }
  final b = l.border;
  if (b != null && l.borderW > 0 && b.a > 0) {
    final w = snapBorder(l.borderW);
    c.drawPath(
      squircle(rect.deflate(w / 2), math.max(0, l.radius - w / 2), round: l.round),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = w
        ..color = b,
    );
  }
}

class _OuterPainter extends CustomPainter {
  final BoxLook l;
  _OuterPainter(this.l);
  @override
  void paint(Canvas c, Size s) => paintOuter(c, s, l);
  @override
  bool shouldRepaint(_OuterPainter o) => !identical(o.l, l);
}

class _InnerPainter extends CustomPainter {
  final BoxLook l;
  _InnerPainter(this.l);
  @override
  void paint(Canvas c, Size s) => paintInner(c, s, l);
  @override
  bool shouldRepaint(_InnerPainter o) => !identical(o.l, l);
}

/// CSS filter: blur() saturate() brightness() contrast(), in that order.
ui.ImageFilter glassFilter(double blur, {double sat = glassSat, double bright = glassBright, double contrast = glassContrast}) {
  List<double> mul(List<double> a, List<double> b) {
    // 4x5 colour matrices, a after b
    final o = List<double>.filled(20, 0);
    for (var r = 0; r < 4; r++) {
      for (var col = 0; col < 5; col++) {
        var v = col == 4 ? a[r * 5 + 4] : 0.0;
        for (var k = 0; k < 4; k++) {
          v += a[r * 5 + k] * b[k * 5 + col];
        }
        o[r * 5 + col] = v;
      }
    }
    return o;
  }

  final s = sat;
  final satM = <double>[
    0.213 + 0.787 * s,
    0.715 - 0.715 * s,
    0.072 - 0.072 * s,
    0,
    0,
    0.213 - 0.213 * s,
    0.715 + 0.285 * s,
    0.072 - 0.072 * s,
    0,
    0,
    0.213 - 0.213 * s,
    0.715 - 0.715 * s,
    0.072 + 0.928 * s,
    0,
    0,
    0,
    0,
    0,
    1,
    0,
  ];
  final briM = <double>[bright, 0, 0, 0, 0, 0, bright, 0, 0, 0, 0, 0, bright, 0, 0, 0, 0, 0, 1, 0];
  final o = (0.5 - 0.5 * contrast) * 255;
  final conM = <double>[contrast, 0, 0, 0, o, 0, contrast, 0, 0, o, 0, 0, contrast, 0, o, 0, 0, 0, 1, 0];
  final m = mul(conM, mul(briM, satM));
  return ui.ImageFilter.compose(
    outer: ui.ColorFilter.matrix(m),
    inner: ui.ImageFilter.blur(sigmaX: blur, sigmaY: blur, tileMode: TileMode.clamp),
  );
}

/// A box with the skin's look. Glass ones blur what is behind them, for real.
class SkinBox extends StatelessWidget {
  final BoxLook look;
  final Widget? child;
  final ui.ImageFilter? backdrop;
  final bool grouped;
  final EdgeInsets padding;
  const SkinBox({super.key, required this.look, this.child, this.backdrop, this.grouped = true, this.padding = EdgeInsets.zero});

  @override
  Widget build(BuildContext context) {
    Widget inner = CustomPaint(
      painter: _InnerPainter(look),
      child: Padding(padding: padding, child: child),
    );
    final f = backdrop;
    if (f != null) {
      inner = grouped ? BackdropFilter.grouped(filter: f, child: inner) : BackdropFilter(filter: f, child: inner);
    }
    return CustomPaint(
      painter: _OuterPainter(look),
      child: ClipPath(
        clipper: SquircleClipper(look.radius, round: look.round),
        child: inner,
      ),
    );
  }
}
