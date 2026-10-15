// The card's chart: app.js drawLine for one minute of one-second readings,
// with chartScale/scaleY ported as they are. The axes arrive with the open
// state (a = 0 on the board, 1 open).
import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import 'tokens.dart';

const _nice = [1.0, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
double _log10(double x) => math.log(x) / math.ln10;
double niceUp(double x) {
  if (x <= 0) return 1;
  final p = math.pow(10, _log10(x).floor()).toDouble();
  for (final n in _nice) {
    if (n * p >= x - 1e-9) return n * p;
  }
  return 10 * p;
}

double niceDown(double x) {
  if (x <= 0) return 0;
  final p = math.pow(10, _log10(x).floor()).toDouble();
  for (final n in _nice.reversed) {
    if (n * p <= x + 1e-9) return n * p;
  }
  return p;
}

double niceStep(double x) {
  final p = math.pow(10, _log10(math.max(x, 1e-9)).floor()).toDouble(), m = x / p;
  return (m <= 1
          ? 1
          : m <= 2
          ? 2
          : m <= 5
          ? 5
          : 10) *
      p;
}

class Scale {
  final double lo, knee, top, split;
  final List<double> ticks;
  Scale(this.lo, this.knee, this.top, this.split, this.ticks);
}

Scale chartScale(List<double> vals, double hi) {
  final ok = [...vals]..sort();
  double p(double q) => ok[math.min(ok.length - 1, (ok.length * q).floor())];
  final med = p(.5), peak = ok.last;
  var lo = p(.05) > 40 ? niceDown(p(.05) * .8) : 0.0;
  var knee = niceUp([p(.9) * 1.15, med + 6, lo + 8].reduce(math.max));
  final step = niceStep((knee - lo) / 3);
  lo = (lo / step).floor() * step;
  knee = (knee / step).ceil() * step;
  final ticks = <double>[];
  for (var v = lo; v <= knee + 1e-9; v += step) {
    ticks.add((v * 100).roundToDouble() / 100);
  }
  if (peak <= knee * 1.05) {
    while (knee < peak) {
      knee += step;
      ticks.add((knee * 100).roundToDouble() / 100);
    }
    return Scale(lo, knee, knee, 1, ticks);
  }
  final top = niceUp(math.max(peak * 1.1, knee * 2));
  return Scale(lo, knee, top, .72, [...ticks, top]);
}

Scale floorAt0(Scale s) {
  final step = niceStep(s.knee / 3), ticks = <double>[];
  for (var v = 0.0; v <= s.knee + 1e-9; v += step) {
    ticks.add((v * 100).roundToDouble() / 100);
  }
  if (s.split < 1) ticks.add(s.top);
  return Scale(0, s.knee, s.top, s.split, ticks);
}

double scaleY(Scale s, double v) {
  if (v <= s.knee) return math.max(0, (v - s.lo) / (s.knee - s.lo)) * s.split;
  if (s.split >= 1) return 1;
  return math.min(1, s.split + (1 - s.split) * math.log(v / s.knee) / math.log(s.top / s.knee));
}

String msLabel(double v) => v >= 1000 ? '${(v / 1000).toStringAsFixed(v % 1000 != 0 ? 1 : 0)}s' : '${v % 1 != 0 ? v.toStringAsFixed(1) : v.round()}ms';

class ChartPainter extends CustomPainter {
  final List<double> vals;
  final double hi, a, alpha;
  final Skin s;
  ChartPainter(this.vals, this.hi, this.a, this.s, {this.alpha = 1});

  TextPainter _label(String t, Color c) => TextPainter(
    text: TextSpan(
      text: t,
      style: TextStyle(fontFamily: 'Saira', fontSize: 10, fontWeight: FontWeight.w600, color: c, shadows: neonText(s, c)),
    ),
    textDirection: TextDirection.ltr,
  )..layout();

  double _base(TextPainter t) => t.computeDistanceToActualBaseline(TextBaseline.alphabetic);

  @override
  void paint(Canvas c, Size size) {
    final w = size.width, h = size.height;
    if (w <= 0 || h <= 0 || vals.length < 2) return;
    final n = math.max(2, vals.length);
    final S = chartScale(vals, hi);
    Scale? s1;
    if (a > 0 && hi >= S.top) s1 = chartScale([...vals, hi * 1.05], hi);
    if (a > 0 && hi < (s1 ?? S).lo) s1 = floorAt0(s1 ?? S);
    double Y(double v) => s1 != null ? scaleY(S, v) + (scaleY(s1, v) - scaleY(S, v)) * a : scaleY(S, v);
    final ticks = (s1 ?? S).ticks;
    var lw = 0.0;
    final labels = <TextPainter>[];
    if (a > 0) {
      for (final v in ticks) {
        final tp = _label(msLabel(v), s.dim);
        labels.add(tp);
        lw = math.max(lw, tp.width);
      }
    }
    final pl = (lw + 11) * a, pr = 5 * a, pt = 4 + 14 * a, pb = 1 + 20 * a;
    final iw = w - pl - pr, ih = h - pt - pb;
    double xs(int i) => pl + i / (n - 1) * iw;
    double ys(double v) => pt + ih - Y(v) * ih;
    if (a > 0) {
      final line = Paint()
        ..color = withAlpha(s.line2, a * alpha)
        ..strokeWidth = 1;
      for (var i = 0; i < ticks.length; i++) {
        final y = ys(ticks[i]).roundToDouble() + .5;
        c.drawLine(Offset(pl, y), Offset(w - pr, y), line);
        c.saveLayer(null, Paint()..color = Color.fromRGBO(0, 0, 0, a * alpha));
        labels[i].paint(c, Offset(pl - 6 - labels[i].width, y + 3 - _base(labels[i])));
        c.restore();
      }
      c.saveLayer(null, Paint()..color = Color.fromRGBO(0, 0, 0, a * alpha));
      final ago = _label('1 minute ago', s.dim), now = _label('now', s.dim);
      ago.paint(c, Offset(pl, h - 4 - _base(ago)));
      now.paint(c, Offset(w - pr - now.width, h - 4 - _base(now)));
      c.restore();
    }
    // the slow line
    final top = (s1 ?? S).top;
    if (hi < top || s1 != null) {
      final hs = s1 ?? S;
      var hy = hi >= hs.lo ? ys(math.min(hi, top)) : pt + ih;
      hy = math.min(h - 1, hy).roundToDouble() + .5;
      final col = s.thc ?? s.slow;
      final op = s.thc != null ? .7 + .3 * a : .08 + .12 * a;
      final p = Paint()
        ..color = withAlpha(col, op * alpha)
        ..strokeWidth = 1;
      var x = pl;
      final d = s.thd;
      while (x < w - pr) {
        c.drawLine(Offset(x, hy), Offset(math.min(x + d[0], w - pr), hy), p);
        x += d[0] + d[1];
      }
    }
    // the area, then the line
    final base = h - (h - pt - ih) * a;
    final path = Path()..moveTo(xs(0), ys(vals[0]));
    for (var i = 1; i < vals.length; i++) {
      path.lineTo(xs(i), ys(vals[i]));
    }
    if (s.fill) {
      final area = Path.from(path)
        ..lineTo(xs(vals.length - 1), base)
        ..lineTo(xs(0), base)
        ..close();
      c.drawPath(area, Paint()..color = withAlpha(s.fast, .1 * alpha));
    }
    void pass(double width, Color col, double blur) {
      final p = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = width
        ..strokeJoin = StrokeJoin.round
        ..strokeCap = StrokeCap.round
        ..color = withAlpha(col, alpha);
      if (blur > 0) {
        c.drawPath(
          path,
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = width
            ..strokeJoin = StrokeJoin.round
            ..strokeCap = StrokeCap.round
            ..color = withAlpha(s.fast, alpha)
            ..maskFilter = MaskFilter.blur(BlurStyle.normal, blur / 2),
        );
      }
      c.drawPath(path, p);
    }

    if (s.glow > 0) {
      pass(s.lnw, s.fast, s.glow * 2.8);
      pass(s.lnw, s.fast, s.glow);
    } else {
      pass(s.lnw, s.fast, 0);
    }
    final core = s.core;
    if (core != null) pass(math.max(.8, s.lnw * .4), core, 0);
  }

  @override
  bool shouldRepaint(ChartPainter o) => o.a != a || o.alpha != alpha || !identical(o.vals, vals) || o.s != s || o.hi != hi;
}
