// Behind the board (style.css .poster): the character's own background,
// blurred 36px, drifting a few pixels twice a second, under the dark fade.
import 'dart:async';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import 'tokens.dart';

const posterBlur = 36.0;

Future<ui.Image> loadAsset(String path) async {
  final data = await rootBundle.load(path);
  final codec = await ui.instantiateImageCodec(data.buffer.asUint8List());
  return (await codec.getNextFrame()).image;
}

/// The picture at the size of .poster::before (64px past every edge), cover,
/// centred at 22% down, blurred once on the GPU: CSS rasterises the filtered
/// layer once and only moves it, so this does the same.
Future<ui.Image> blurPoster(ui.Image img, Size win, double dpr) async {
  final w = (win.width + 2 * sp64) * dpr, h = (win.height + 2 * sp64) * dpr;
  final rec = ui.PictureRecorder();
  final c = Canvas(rec);
  final k = math.max(w / img.width, h / img.height);
  final dw = img.width * k, dh = img.height * k;
  final dst = Rect.fromLTWH((w - dw) * .5, (h - dh) * .22, dw, dh);
  c.saveLayer(
    Offset.zero & Size(w, h),
    Paint()..imageFilter = ui.ImageFilter.blur(sigmaX: posterBlur * dpr, sigmaY: posterBlur * dpr, tileMode: TileMode.decal),
  );
  c.drawImageRect(img, Offset.zero & Size(img.width.toDouble(), img.height.toDouble()), dst, Paint()..filterQuality = FilterQuality.medium);
  c.restore();
  return rec.endRecording().toImage(w.round(), h.round());
}

class Backdrop extends StatefulWidget {
  final Skin skin;
  final VoidCallback? onReady;
  const Backdrop({super.key, required this.skin, this.onReady});
  @override
  State<Backdrop> createState() => _BackdropState();
}

class _BackdropState extends State<Backdrop> with SingleTickerProviderStateMixin {
  final _src = <String, ui.Image>{};
  ui.Image? _blurred, _grain;
  String _for = '';
  Size _size = Size.zero;
  double _dpr = 1;
  Timer? _debounce, _drift;
  final _sw = Stopwatch()..start();
  final drift = ValueNotifier<Matrix4>(Matrix4.identity());
  late final AnimationController _fade = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: durEnter),
  );

  @override
  void initState() {
    super.initState();
    loadAsset('assets/images/grain.png').then((g) => setState(() => _grain = g));
    // a slow wander a few pixels across and a breath of scale, a few minutes round (app.js drift)
    _drift = Timer.periodic(const Duration(milliseconds: 500), (_) {
      if (_blurred == null || _size.isEmpty) return;
      final t = _sw.elapsedMilliseconds / 1000, w = _size.width;
      const tau = 2 * math.pi;
      final x = math.sin(t * tau / 240) * w * 0.012, y = math.sin(t * tau / 170) * w * 0.006, k = 1.035 + 0.012 * math.sin(t * tau / 310);
      final cx = _size.width / 2, cy = _size.height / 2;
      drift.value = Matrix4.identity()
        ..translateByDouble(cx + x, cy + y, 0, 1)
        ..scaleByDouble(k, k, 1, 1)
        ..translateByDouble(-cx, -cy, 0, 1);
    });
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _drift?.cancel();
    _fade.dispose();
    super.dispose();
  }

  String get _pic => widget.skin.glass ? 'iris-valmont' : 'nyx-arai';

  void _want(Size size, double dpr) {
    final key = '$_pic@${size.width.round()}x${size.height.round()}@$dpr';
    if (key == _for) return;
    _for = key;
    _debounce?.cancel();
    final first = _blurred == null;
    _debounce = Timer(Duration(milliseconds: first ? 0 : 150), () async {
      final pic = _pic;
      final src = _src[pic] ??= await loadAsset('assets/images/$pic.webp');
      final b = await blurPoster(src, size, dpr);
      if (!mounted || key != _for) return;
      final old = _blurred;
      setState(() => _blurred = b);
      // the previous picture is let go once the frame that replaced it is drawn
      if (old != null) WidgetsBinding.instance.addPostFrameCallback((_) => old.dispose());
      if (_fade.value == 0) {
        _fade.forward().then((_) => widget.onReady?.call());
      }
    });
  }

  @override
  void didUpdateWidget(Backdrop old) {
    super.didUpdateWidget(old);
    if (old.skin.id != widget.skin.id) {
      _for = '';
      _fade.value = 0;
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.skin;
    return LayoutBuilder(
      builder: (context, c) {
        _size = c.biggest;
        _dpr = MediaQuery.devicePixelRatioOf(context);
        _want(_size, _dpr);
        final img = _blurred;
        return Stack(
          fit: StackFit.expand,
          children: [
            CustomPaint(painter: _BodyPainter(s)),
            if (img != null)
              FadeTransition(
                opacity: CurvedAnimation(parent: _fade, curve: easeStd),
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    ClipRect(
                      child: ValueListenableBuilder(
                        valueListenable: drift,
                        builder: (_, m, _) => Transform(
                          transform: m,
                          child: OverflowBox(
                            maxWidth: double.infinity,
                            maxHeight: double.infinity,
                            child: SizedBox(
                              width: _size.width + 2 * sp64,
                              height: _size.height + 2 * sp64,
                              child: RawImage(image: img, fit: BoxFit.fill, filterQuality: FilterQuality.low),
                            ),
                          ),
                        ),
                      ),
                    ),
                    CustomPaint(painter: _FadePainter(s, _grain)),
                  ],
                ),
              ),
          ],
        );
      },
    );
  }
}

/// body: the skin's ground and its texture
class _BodyPainter extends CustomPainter {
  final Skin s;
  _BodyPainter(this.s);
  @override
  void paint(Canvas c, Size size) {
    final r = Offset.zero & size;
    c.drawRect(r, Paint()..color = s.bg);
    if (s.neon) {
      // radial-gradient(90% 70% at 50% 110%, #120a1e, #05030a 70%)
      c.save();
      final center = Offset(size.width * .5, size.height * 1.1);
      c.translate(center.dx, center.dy);
      c.scale(1, (size.height * .7) / (size.width * .9));
      c.drawCircle(
        Offset.zero,
        size.width * .9,
        Paint()..shader = ui.Gradient.radial(Offset.zero, size.width * .9, const [Color(0xFF120A1E), Color(0xFF05030A)], const [0, .7]),
      );
      c.restore();
    }
  }

  @override
  bool shouldRepaint(_BodyPainter o) => o.s != s;
}

/// .poster::after: grain, the character's veil, the fade from the top and bottom and both sides
class _FadePainter extends CustomPainter {
  final Skin s;
  final ui.Image? grain;
  _FadePainter(this.s, this.grain);
  @override
  void paint(Canvas c, Size size) {
    final r = Offset.zero & size, f = s.fade;
    Color at(double p) => withAlpha(f, p);
    c.drawRect(r, Paint()..shader = ui.Gradient.linear(r.topLeft, r.topRight, [at(.72), at(0), at(0), at(.72)], const [0, .3, .7, 1]));
    c.drawRect(r, Paint()..shader = ui.Gradient.linear(r.topCenter, r.bottomCenter, [at(.84), at(.66), at(.80), at(1), at(1)], const [0, .24, .55, .92, 1]));
    if (s.veil > 0) c.drawRect(r, Paint()..color = at(s.veil));
    final g = grain;
    if (g != null) {
      c.drawRect(r, Paint()..shader = ImageShader(g, TileMode.repeated, TileMode.repeated, Matrix4.identity().storage, filterQuality: FilterQuality.none));
    }
  }

  @override
  bool shouldRepaint(_FadePainter o) => o.s != s || o.grain != grain;
}
