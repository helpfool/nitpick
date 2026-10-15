// A watch card, drawn at any point between the board (e = 0) and open (e = 1),
// the way growCard animates it: the card's own box, its padding, the name and
// the ping growing, the parts only the open state has opening out of nothing.
import 'dart:math' as math;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import 'chart.dart';
import 'data.dart';
import 'icons.dart';
import 'neon.dart';
import 'squircle.dart';
import 'tokens.dart';

/// Lerp two CSS shadow lists; lists whose inset-ness differs flip at the midpoint, as CSS does.
List<CssShadow> lerpShadows(List<CssShadow> a, List<CssShadow> b, double t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  final n = math.max(a.length, b.length);
  CssShadow at(List<CssShadow> l, int i, bool inset) => i < l.length ? l[i] : CssShadow(0, 0, 0, 0, const Color(0x00000000), inset: inset);
  for (var i = 0; i < n; i++) {
    final x = at(a, i, i < b.length ? b[i].inset : a[i].inset), y = at(b, i, x.inset);
    if (x.inset != y.inset) return t < .5 ? a : b;
  }
  return [
    for (var i = 0; i < n; i++)
      () {
        final x = at(a, i, i < b.length ? b[i].inset : false), y = at(b, i, x.inset);
        return CssShadow(
          lerp(x.x, y.x, t),
          lerp(x.y, y.y, t),
          lerp(x.blur, y.blur, t),
          lerp(x.spread, y.spread, t),
          Color.lerp(x.color, y.color, t)!,
          inset: x.inset,
        );
      }(),
  ];
}

class Flickering extends StatelessWidget {
  final Flick? f;
  final Widget Function(BuildContext, double opacity, bool off, (int, double)? letter) builder;
  const Flickering(this.f, this.builder, {super.key});
  @override
  Widget build(BuildContext context) {
    final f = this.f;
    if (f == null) return builder(context, 1, false, null);
    return ListenableBuilder(
      listenable: Listenable.merge([f.opacity, f.buzz, f.off, f.letter]),
      builder: (c, _) => builder(c, f.opacity.value * f.buzz.value, f.off.value, f.letter.value),
    );
  }
}

/// Text that can lose one letter for a moment.
Widget flickText(String text, TextStyle st, (int, double)? letter, {double opacity = 1, TextOverflow overflow = TextOverflow.ellipsis}) {
  Widget w;
  if (letter == null || letter.$1 >= text.length) {
    w = Text(text, style: st, maxLines: 1, softWrap: false, overflow: overflow);
  } else {
    final i = letter.$1;
    final c = st.color ?? const Color(0xFFFFFFFF);
    w = Text.rich(
      TextSpan(
        style: st,
        children: [
          TextSpan(text: text.substring(0, i)),
          TextSpan(
            text: text[i],
            style: st.copyWith(
              color: withAlpha(c, letter.$2),
              shadows: [
                for (final s in st.shadows ?? const <Shadow>[]) Shadow(offset: s.offset, blurRadius: s.blurRadius, color: withAlpha(s.color, letter.$2)),
              ],
            ),
          ),
          TextSpan(text: text.substring(i + 1)),
        ],
      ),
      maxLines: 1,
      softWrap: false,
      overflow: overflow,
    );
  }
  return opacity >= 1 ? w : Opacity(opacity: opacity, child: w);
}

class CardView extends StatefulWidget {
  final Watch w;
  final int i;
  final Skin s;
  final double e; // how open: eased progress of the grow, 0 on the board
  final double extras; // the parts only the open state has
  final double edgeT, shadowT; // the border's 120ms and the shadow's 180ms transitions
  final bool lifted;
  final NeonFx fx;
  final VoidCallback? onTap, onClose;
  const CardView({
    super.key,
    required this.w,
    required this.i,
    required this.s,
    required this.e,
    required this.extras,
    required this.edgeT,
    required this.shadowT,
    required this.lifted,
    required this.fx,
    this.onTap,
    this.onClose,
  });
  @override
  State<CardView> createState() => _CardViewState();
}

class _CardViewState extends State<CardView> {
  bool hover = false;

  @override
  Widget build(BuildContext context) {
    final s = widget.s, e = widget.e, i = widget.i;
    final fx = s.neon ? widget.fx : null;
    final boxFlick = fx?.reg('card:$i', 'box');
    return MouseRegion(
      onEnter: (_) => setState(() => hover = true),
      onExit: (_) => setState(() => hover = false),
      cursor: widget.lifted ? MouseCursor.defer : SystemMouseCursors.basic,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: widget.onTap,
        child: Flickering(boxFlick, (context, op, off, _) {
          final edgeOn = widget.edgeT > 0 ? widget.edgeT : (hover && !widget.lifted ? 1.0 : 0.0);
          final border = off ? const Color(0x00000000) : Color.lerp(s.cardBorder, s.edgeHi, edgeOn)!;
          final shadows = off ? const <CssShadow>[] : lerpShadows(s.cardShadow, s.openShadow, widget.shadowT);
          List<Color>? fill = s.cardFill;
          final of = s.cardOpenFill;
          if (of != null) fill = [Color.lerp(const Color(0x00000000), of, e)!]; // neon: transparent to its own dark
          final look = BoxLook(radius: s.rad, fill: fill, borderW: s.cardBorderW, border: border, shadows: shadows);
          return SkinBox(
            look: look,
            backdrop: s.glass ? glassFilter(glassBlur) : null,
            grouped: !widget.lifted,
            child: LayoutBuilder(builder: (context, c) => _content(context, c.biggest)),
          );
        }),
      ),
    );
  }

  Widget _content(BuildContext context, Size size) {
    final s = widget.s, e = widget.e, w = widget.w, i = widget.i;
    final fx = s.neon ? widget.fx : null;
    final bw = snapBorder(s.cardBorderW); // padding sits inside the border
    final pad = EdgeInsets.fromLTRB(lerp(16, 24, e) + bw, lerp(8, 16, e) + bw, lerp(16, 24, e) + bw, lerp(8, 16, e) + bw);
    final cqi = (size.width - 2 * bw - 32) / 100; // the card's content box, as cqi measures it
    final nowPx = lerp(math.min(60 * fontSize, 18 * cqi), 60 * 1.33 * fontSize, e);
    final nmPx = lerp(18 * 1.12, 24, e) * fontSize;
    List<Shadow>? txtShadow(Color c) => neonText(s, c);

    // ---- the name, its address, the status and the tags ----
    final nmColor = s.neon ? const Color(0xFF9FF7FF) : s.txt;
    final nmStyle = s.neon
        ? sairaPx(nmPx, FontWeight.w600, 1.3, .17, nmColor, shadows: tshadow([(0, 0, 7, rgba(110, 243, 255, .75))]))
        : sairaPx(nmPx, FontWeight.w700, 1.3, fontTrack, nmColor);
    final nmText = s.neon ? w.name.toUpperCase() : w.name;
    final nm = Flickering(fx?.reg('nm:$i', 'letter', letters: nmText.length), (c, op, off, letter) => flickText(nmText, nmStyle, letter, opacity: op));
    var addrStyle = saira(13, FontWeight.w400, 1.5, 0, s.mute, shadows: txtShadow(s.mute));
    if (s.neon) {
      addrStyle = addrStyle.copyWith(
        decoration: TextDecoration.underline,
        decorationStyle: TextDecorationStyle.dotted,
        decorationColor: withAlpha(s.mute, .55),
      );
    }
    final addr = Text(w.addr, maxLines: 1, overflow: TextOverflow.ellipsis, style: addrStyle);
    // .sub: one that does not fit drops out whole onto a second line that is never shown
    final sub = SizedBox(
      height: 20,
      child: ClipRect(
        child: OverflowBox(
          alignment: Alignment.topLeft,
          minHeight: 0,
          maxHeight: double.infinity,
          child: Wrap(
            spacing: 4,
            runSpacing: 24,
            children: [
              Padding(padding: const EdgeInsets.only(right: 4), child: Flickering(fx?.reg('badge:$i', 'box'), (c, op, off, _) => _badge(off))),
              Flickering(fx?.reg('tag0:$i', 'box'), (c, op, off, _) => _tag(w.group.toUpperCase(), off)),
              Flickering(fx?.reg('tag1:$i', 'box'), (c, op, off, _) => _tag(w.tagProbe, off)),
            ],
          ),
        ),
      ),
    );
    final who = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        nm,
        SizedBox(height: lerp(4, 8, e)),
        addr,
        SizedBox(height: lerp(4, 8, e)),
        sub,
      ],
    );

    // ---- the ping and its word ----
    final nowShadows = s.neon ? tshadow([(0, 0, 3, const Color(0xFFFFFFFF)), (0, 0, 10, s.fastInk), (0, 0, 24, s.fastInk), (0, 0, 50, s.fastInk)]) : null;
    final now = Flickering(
      fx?.reg('now:$i', 'text'),
      (c, op, off, _) => Opacity(
        opacity: op,
        child: Text(ms(w.now), style: sairaPx(nowPx, FontWeight.w500, 1, -.02 + fontTrack, s.fastInk, shadows: nowShadows, tabular: true)),
      ),
    );
    final readout = Column(
      crossAxisAlignment: CrossAxisAlignment.end,
      mainAxisSize: MainAxisSize.min,
      children: [
        Row(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.baseline,
          textBaseline: TextBaseline.alphabetic,
          children: [
            now,
            const SizedBox(width: 4),
            Text('ms', style: saira(13, FontWeight.w400, 1.4, 0, s.dim, shadows: txtShadow(s.dim))),
          ],
        ),
        SizedBox(height: lerp(4, 0, e)),
        TrimEnd(
          child: Text(trendWord(w.lastN(60)), style: saira(13, FontWeight.w400, 1.4, 0, Color.lerp(s.dim, s.mute, e)!, shadows: txtShadow(s.dim))),
        ),
      ],
    );
    final top = Padding(
      padding: EdgeInsets.only(right: lerp(0, sp32 + sp16, e)),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(child: who),
          const SizedBox(width: 8),
          readout,
        ],
      ),
    );

    // ---- what only the open state has: in over the second half going out ----
    final x = widget.extras;
    Widget grow(Widget child) => ClipRect(
      child: Align(
        alignment: Alignment.topLeft,
        heightFactor: e,
        child: Opacity(opacity: x, child: child),
      ),
    );
    final what = grow(
      Padding(
        padding: const EdgeInsets.only(top: 4, right: sp32 + sp16),
        child: Text(w.what, style: saira(13, FontWeight.w400, 1.5, 0, s.dim, shadows: txtShadow(s.dim))),
      ),
    );
    final tools = grow(_tools());

    // ---- the chart: edge to edge on the board, inside the padding open ----
    final bleedX = lerp(16, 0, e), bleedB = lerp(8, 0, e); // margin 8 -16 -8 on the board, 8 0 0 open
    final spark = Expanded(
      child: Padding(
        padding: const EdgeInsets.only(top: 8),
        child: LayoutBuilder(
          builder: (context, c) => OverflowBox(
            alignment: Alignment.topCenter,
            minWidth: c.maxWidth + 2 * bleedX,
            maxWidth: c.maxWidth + 2 * bleedX,
            minHeight: c.maxHeight + bleedB,
            maxHeight: c.maxHeight + bleedB,
            child: RepaintBoundary(
              child: CustomPaint(painter: ChartPainter(w.lastN(60), w.hi, e, s), size: Size.infinite),
            ),
          ),
        ),
      ),
    );
    final stats = grow(_stats());

    return Stack(
      children: [
        Positioned.fill(
          child: Padding(
            padding: pad,
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [top, what, tools, spark, stats]),
          ),
        ),
        if (x > 0)
          Positioned(
            top: 8 + bw,
            right: 8 + bw,
            child: Opacity(opacity: x, child: _acts()),
          ),
      ],
    );
  }

  BoxLook _pillLook(Color? fill, Color? border, double bw, double rad) {
    final s = widget.s;
    return BoxLook(
      radius: rad,
      fill: fill == null ? null : [fill],
      border: border,
      borderW: bw,
      shadows: s.neon
          ? [CssShadow(0, 0, 6, 0, rgba(110, 243, 255, .28)), CssShadow(0, 0, 4, 0, rgba(110, 243, 255, .12), inset: true)]
          : [
              CssShadow(0, 1, 0, 0, rgba(255, 255, 255, .07), inset: true),
              CssShadow(0, 1, 3, 0, rgba(1, 4, 9, .32)),
              CssShadow(0, 6, 16, 0, rgba(1, 4, 9, .26)),
            ],
    );
  }

  Widget _badge(bool off) {
    final s = widget.s;
    final ink = s.neon ? const Color(0xFF7DFFD0) : s.fastInk;
    final look = s.neon ? _pillLook(null, off ? null : rgba(125, 255, 208, .55), 1.5, 99) : _pillLook(s.fastBg, null, 0, rSm);
    return SizedBox(
      height: 20,
      child: SkinBox(
        look: off ? BoxLook(radius: look.radius, fill: look.fill) : look,
        padding: EdgeInsets.symmetric(horizontal: 8 + snapBorder(look.borderW)), // padding 0 8, inside the border
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 6,
              height: 6,
              decoration: BoxDecoration(color: ink, shape: BoxShape.circle),
            ),
            const SizedBox(width: 4),
            Text('ONLINE', style: saira(10, FontWeight.w600, 1.2, .16, ink, shadows: neonText(s, ink))),
          ],
        ),
      ),
    );
  }

  Widget _tag(String t, bool off) {
    final s = widget.s;
    final open = widget.lifted;
    final ink = Color.lerp(s.mute, s.txt, open ? widget.e : 0)!;
    final look = _pillLook(s.neon ? null : s.panel, off ? null : s.line2, 1, rSm);
    return SizedBox(
      height: 20,
      child: SkinBox(
        look: off ? BoxLook(radius: rSm, fill: look.fill) : look,
        padding: EdgeInsets.symmetric(horizontal: 8 + snapBorder(1)),
        child: Center(
          widthFactor: 1,
          child: Text(t, style: saira(10, FontWeight.w600, 1.2, .16, ink, shadows: neonText(s, ink))),
        ),
      ),
    );
  }

  Widget _iconBtn(String icon, {double size = 18, VoidCallback? onTap, bool dclose = false}) {
    final s = widget.s;
    final ink = s.neon ? const Color(0xFFFF9EC6) : s.dim;
    final glow = s.neon
        ? (dclose ? [dropShadow(2, const Color(0xFFFFFFFF)), dropShadow(6, ink), dropShadow(12, ink)] : [dropShadow(1.5, ink), dropShadow(5, ink)])
        : null;
    return GestureDetector(
      onTap: onTap,
      child: SizedBox.square(
        dimension: 32,
        child: SkinBox(
          look: BoxLook(
            radius: s.neon ? 16 : rMd,
            fill: s.neon ? null : [rgba(240, 246, 252, .05)],
            border: s.neon ? rgba(255, 158, 198, .45) : rgba(240, 246, 252, .06),
            borderW: s.neon ? 1.5 : 1,
          ),
          child: Center(
            child: Ic(icon, size: size, color: ink, glow: glow),
          ),
        ),
      ),
    );
  }

  Widget _acts() => Column(
    mainAxisSize: MainAxisSize.min,
    children: [
      _iconBtn('close', onTap: widget.onClose, dclose: true),
      const SizedBox(height: 4),
      _iconBtn('edit'),
      const SizedBox(height: 4),
      _iconBtn('bell'),
      const SizedBox(height: 4),
      _iconBtn('trash'),
    ],
  );

  Widget _tb(String t, {String? icon}) {
    final s = widget.s;
    final ink = s.txt;
    final glow = s.neon ? tshadow([(0, 0, 2, const Color(0xFFFFFFFF)), (0, 0, 8, ink), (0, 0, 16, ink)]) : null;
    return SkinBox(
      look: BoxLook(radius: rMd, fill: s.neon ? null : [rgba(240, 246, 252, .08)], border: s.edgeHi, borderW: s.neon ? 1.5 : 1),
      padding: EdgeInsets.symmetric(horizontal: 8 - (s.neon ? 1.5 : 1) + 1, vertical: 4 - (s.neon ? 1.5 : 1) + 1),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Ic(icon, color: ink, glow: s.neon ? [dropShadow(1.5, ink), dropShadow(5, ink)] : null),
            const SizedBox(width: 8),
          ],
          Text(t, style: saira(15, FontWeight.w600, 1, 0, ink, shadows: glow)),
        ],
      ),
    );
  }

  Widget _tools() {
    final s = widget.s;
    const ranges = [1, 2, 5, 10, 15, 30, 60, 120, 240];
    double pos(int m) => ranges.indexOf(m) / (ranges.length - 1);
    final thumbGlow = s.neon
        ? [CssShadow(0, 0, 4, 0, const Color(0xFFFFFFFF)), CssShadow(0, 0, 12, 0, rgba(110, 243, 255, .7))]
        : [CssShadow(0, 0, 0, 4, s.glass ? gray8 : const Color(0xFF0C0818))];
    return Padding(
      padding: const EdgeInsets.only(right: sp32 + sp16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          const SizedBox(height: 16),
          Row(
            children: [
              _tb('Watch Each Step Live'),
              const SizedBox(width: 8),
              _tb('Show The Route'),
              const SizedBox(width: 8),
              _tb('Packet Size Test'),
              const SizedBox(width: 8),
              _tb('See Every Check'),
              const Spacer(),
              _tb('Save This Chart', icon: 'download'),
            ],
          ),
          const SizedBox(height: 16),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8),
            child: LayoutBuilder(
              builder: (context, c) {
                final W = c.maxWidth;
                return SizedBox(
                  height: 48,
                  child: Stack(
                    clipBehavior: Clip.none,
                    children: [
                      Positioned(
                        left: 0,
                        right: 0,
                        top: 10,
                        height: 4,
                        child: DecoratedBox(
                          decoration: BoxDecoration(color: withAlpha(s.txt, .18), borderRadius: BorderRadius.circular(2)),
                        ),
                      ),
                      Positioned(left: -8, top: 4, width: 16, height: 16, child: CustomPaint(painter: _Dot(s.txt, thumbGlow))),
                      for (final m in ranges)
                        Positioned(
                          left: pos(m) * W - 30,
                          width: 60,
                          top: 24,
                          child: Center(
                            child: Text(
                              m >= 60 ? '${m ~/ 60}h' : '${m}m',
                              style: saira(13, FontWeight.w400, 1.4, 0, m == 1 ? s.txt : s.dim, shadows: neonText(s, m == 1 ? s.txt : s.dim), tabular: true),
                            ),
                          ),
                        ),
                    ],
                  ),
                );
              },
            ),
          ),
          const SizedBox(height: 8),
          // .drate: a connection watch stays at once a second, so its switch is off and says why
          Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              Opacity(
                opacity: widget.w.tcp ? .5 : 1,
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text('1s', style: saira(13, FontWeight.w400, 1.5, 0, s.txt, shadows: neonText(s, s.txt))),
                    const SizedBox(width: 8),
                    SizedBox(width: 40, height: 22, child: CustomPaint(painter: _Switch(s))),
                    const SizedBox(width: 8),
                    Text('200 ms', style: saira(13, FontWeight.w400, 1.5, 0, s.dim, shadows: neonText(s, s.dim))),
                  ],
                ),
              ),
              if (widget.w.tcp) ...[
                const SizedBox(width: 16),
                Flexible(
                  child: Text(
                    'Connection watches stay at one check a second: five connections a second can trip a server\'s rate limit and show losses that are not real.',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: saira(13, FontWeight.w400, 1.5, 0, s.dim, shadows: neonText(s, s.dim)),
                  ),
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }

  Widget _stats() {
    final s = widget.s, w = widget.w;
    String m(double v) => '${ms(v)}ms';
    final cells = [
      ('Average', '${w.avg(60).floor()}ms'), // the engine sends whole numbers for these two
      ('Best', m(w.best(60))),
      ('Worst', m(w.worst(60))),
      ('95% under', m(w.q(60, .95))),
      ('99% under', m(w.q(60, .99))),
      ('Varies by', '${w.jit(60).floor()}ms'),
      ('Lost, 1 min', '0%'),
      ('Lost, 1 hour', '0%'),
      ('Spikes, 10 min', '0'),
      ('Missed checks', '0'),
    ];
    final dd = sairaPx(30 * .8 * fontSize, FontWeight.w500, 1, fontTrack, s.txt, shadows: neonText(s, s.txt), tabular: true);
    final dt = saira(13, FontWeight.w400, 1.5, 0, s.dim, shadows: neonText(s, s.dim));
    Widget cell((String, String) c) => Container(
      padding: const EdgeInsets.only(top: 8),
      decoration: BoxDecoration(
        border: Border(top: BorderSide(color: s.line, width: 1)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(c.$2, style: dd, maxLines: 1),
          const SizedBox(height: 4),
          Text(c.$1, style: dt, maxLines: 1, overflow: TextOverflow.ellipsis),
        ],
      ),
    );
    Widget row(int from) => Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (var k = from; k < from + 5; k++) ...[if (k > from) const SizedBox(width: 24), Expanded(child: cell(cells[k]))],
      ],
    );
    // ::before (4px and its 1px edge), then the row gap
    return Column(mainAxisSize: MainAxisSize.min, children: [const SizedBox(height: 13), row(0), const SizedBox(height: 8), row(5)]);
  }
}

class _Dot extends CustomPainter {
  final Color c;
  final List<CssShadow> sh;
  _Dot(this.c, this.sh);
  @override
  void paint(Canvas canvas, Size size) {
    final r = Offset.zero & size;
    for (final s in sh) {
      final p = Paint()..color = s.color;
      if (s.blur > 0) p.maskFilter = MaskFilter.blur(BlurStyle.normal, s.blur / 2);
      canvas.drawOval(r.inflate(s.spread), p);
    }
    canvas.drawOval(r, Paint()..color = c);
  }

  @override
  bool shouldRepaint(_Dot o) => o.c != c;
}

class _Switch extends CustomPainter {
  final Skin s;
  _Switch(this.s);
  @override
  void paint(Canvas c, Size size) {
    final r = Offset.zero & size;
    final track = RRect.fromRectAndRadius(r, Radius.circular(size.height / 2));
    if (s.neon) {
      c.drawRRect(
        track.deflate(.75),
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.5
          ..color = rgba(190, 250, 255, .55),
      );
      c.drawCircle(const Offset(1.5 + 8 + .75, 11), 8, Paint()..color = const Color(0xFF6B5A84));
    } else {
      c.drawRRect(track, Paint()..color = s.ctl);
      c.drawCircle(const Offset(3 + 8, 11), 8, Paint()..color = s.mute);
    }
  }

  @override
  bool shouldRepaint(_Switch o) => o.s != s;
}

/// text-box: trim-end cap alphabetic: the box ends at the baseline
class TrimEnd extends SingleChildRenderObjectWidget {
  const TrimEnd({super.key, super.child});
  @override
  RenderObject createRenderObject(BuildContext context) => _RenderTrimEnd();
}

class _RenderTrimEnd extends RenderProxyBox {
  @override
  void performLayout() {
    final c = child!;
    c.layout(constraints.loosen(), parentUsesSize: true);
    final b = c.getDistanceToBaseline(TextBaseline.alphabetic) ?? c.size.height;
    size = constraints.constrain(Size(c.size.width, b));
  }

  @override
  double? computeDistanceToActualBaseline(TextBaseline baseline) => child!.getDistanceToActualBaseline(baseline);
}
