// The board: the window, the header, the grid of watches, and the open-a-watch
// motion (app.js growCard, showPanel/hidePanel): the card is lifted onto its
// own layer and grows into its detail while the scrim darkens and blurs the
// board and the board recedes.
import 'dart:async';
import 'dart:developer' show Timeline;
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:window_manager/window_manager.dart';

import 'background.dart';
import 'bench.dart';
import 'card.dart';
import 'data.dart';
import 'header.dart';
import 'icons.dart';
import 'panel.dart';
import 'neon.dart';
import 'tokens.dart';
import 'winapi.dart';

const railW = 232.0; // --railOpen: the sidebar is not built, but its room is kept so every watch is its real size
const _wctlW = 8 + 1 + 4 + 4 + 32 * 3 + 4 * 2.0; // .wctl: padding, hairline, its margin, the gap, three buttons

class Nit extends StatefulWidget {
  final bool autoBench, quick;
  const Nit({super.key, this.autoBench = false, this.quick = false});
  @override
  State<Nit> createState() => _NitState();
}

class _NitState extends State<Nit> with TickerProviderStateMixin implements BenchHost {
  Skin skin = iris;
  final board = Board();
  final fx = NeonFx();
  Timer? _tick;
  final _focus = FocusNode();

  int? open; // the lifted card
  bool closing = false;
  Rect from = Rect.zero, to = Rect.zero;
  late final AnimationController grow = AnimationController(vsync: this);
  late final AnimationController scrim = AnimationController(vsync: this); // 0 board, 1 dimmed and receded
  late final AnimationController edge = AnimationController(vsync: this); // border-color, 120ms
  late final AnimationController shade = AnimationController(vsync: this); // box-shadow, 180ms
  bool modal = false;
  AnimRun? _run;
  String? _status, _results;
  bool _benching = false;
  Size _win = Size.zero;

  @override
  void initState() {
    super.initState();
    _tick = Timer.periodic(const Duration(seconds: 1), (_) => board.tick());
    grow.addListener(_frame);
    FrameLog.i;
    fx.still = WidgetsBinding.instance.platformDispatcher.accessibilityFeatures.disableAnimations;
    WidgetsBinding.instance.waitUntilFirstFrameRasterized.then((_) {
      Startup.firstFrameMs = Win.sinceStart();
      FrameLog.i.probe();
    });
  }

  @override
  void dispose() {
    _tick?.cancel();
    grow.dispose();
    scrim.dispose();
    edge.dispose();
    shade.dispose();
    fx.stop();
    super.dispose();
  }

  void _frame() {
    final r = _run;
    if (r != null) r.frames.add(frameNow());
  }

  // ---- layout (style.css .app, header, .stage, .grid; app.js layout()) ----
  double get _appLeft => railW + skin.boardGap;
  Rect _stage(Size w) => Rect.fromLTRB(_appLeft + sp16, sp16 + 32 + skin.gap, w.width - sp16, w.height - sp16);
  double _evw(Size w) => (w.width * .18).clamp(260.0, 340.0); // --evw
  /// Live Events, the column beside the watches
  Rect _events(Size w) {
    final st = _stage(w);
    return Rect.fromLTRB(st.right - _evw(w), st.top, st.right, st.bottom);
  }

  Rect _grid(Size w) {
    final st = _stage(w);
    return Rect.fromLTRB(st.left, st.top, st.right - _evw(w) - skin.boardGap, st.bottom);
  }

  List<Rect> _slots(Size w) {
    final st = _grid(w), n = board.watches.length, gap = skin.boardGap;
    var rows = math.max(1, math.sqrt(n / 1.35).round());
    var best = double.infinity;
    for (var r = 1; r <= n; r++) {
      final c = (n / r).ceil();
      final d = (math.log((st.width / c) / (st.height / r) / 1.35)).abs() + 2 * (r * c - n) / (r * c);
      if (d < best) {
        best = d;
        rows = r;
      }
    }
    final cols = (n / rows).ceil();
    final cw = (st.width - (cols - 1) * gap) / cols, ch = (st.height - (rows - 1) * gap) / rows;
    return [for (var i = 0; i < n; i++) Rect.fromLTWH(st.left + (i % cols) * (cw + gap), st.top + (i ~/ cols) * (ch + gap), cw, ch)];
  }

  Rect _detail(Size w) {
    final W = math.min(1040.0, w.width - sp32 * 2), H = math.min(760.0, w.height - sp32 * 2);
    return Rect.fromLTWH((w.width - W) / 2, (w.height - H) / 2, W, H);
  }

  // ---- open and close ----
  TickerFuture? openCard(int i) {
    if (open != null || _win.isEmpty) return null;
    final slots = _slots(_win);
    setState(() {
      open = i;
      closing = false;
      from = slots[i];
      to = _detail(_win);
      modal = true;
    });
    if (skin.neon) {
      fx.modalOn();
      fx.openCard = '$i';
      fx.buzzCard(i, true);
    }
    grow.duration = const Duration(milliseconds: durGrow);
    final f = grow.forward(from: 0);
    scrim.animateTo(
      1,
      duration: const Duration(milliseconds: durEnter),
      curve: easeOut,
    );
    edge.animateTo(
      1,
      duration: const Duration(milliseconds: durState),
      curve: easeStd,
    );
    shade.animateTo(
      1,
      duration: const Duration(milliseconds: durMove),
      curve: easeStd,
    );
    return f;
  }

  Future<void> closeCard() async {
    final i = open;
    if (i == null || closing) return;
    if (grow.isAnimating) grow.value = 1; // a running grow finishes first
    final slots = _slots(_win);
    setState(() {
      closing = true;
      from = _detail(_win);
      to = slots[i];
      modal = false; // the blur goes at once; the dim fades out
    });
    if (skin.neon) fx.modalOff();
    scrim.animateTo(
      0,
      duration: const Duration(milliseconds: durExit),
      curve: easeIn,
    );
    grow.duration = const Duration(milliseconds: durShrink);
    await grow.forward(from: 0);
    if (!mounted) return;
    setState(() {
      open = null;
      closing = false;
    });
    // back in the grid, the open look transitions away
    edge.animateTo(
      0,
      duration: const Duration(milliseconds: durState),
      curve: easeStd,
    );
    shade.animateTo(
      0,
      duration: const Duration(milliseconds: durMove),
      curve: easeStd,
    );
    if (skin.neon) {
      fx.openCard = null;
      fx.buzzCard(i, false);
    }
  }

  void setSkin(Skin s) {
    if (s.id == skin.id) return;
    if (open != null) {
      grow.stop();
      scrim.value = 0;
      edge.value = 0;
      shade.value = 0;
      open = null;
      modal = false;
    }
    fx.stop();
    setState(() => skin = s);
    if (s.neon) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        for (var i = 0; i < board.watches.length; i++) {
          fx.buzzCard(i, false);
        }
        fx.buzzEl('ph3:events', 'letter', 6.2, letters: 11);
        fx.start();
      });
    }
  }

  // ---- the benchmark's handles ----
  @override
  BuildContext get benchContext => context;
  @override
  void benchStatus(String? t) => setState(() => _status = t);
  @override
  Future<void> setSkinFor(String id) async {
    setSkin(id == 'neon' ? nyx : iris);
    await SchedulerBinding.instance.endOfFrame;
  }

  @override
  Future<AnimRun> benchOpen(int i) async {
    final r = _run = AnimRun(Timeline.now);
    final f = openCard(i);
    if (f != null) await f;
    await SchedulerBinding.instance.endOfFrame;
    r.endUs = Timeline.now;
    _run = null;
    return r;
  }

  @override
  Future<AnimRun> benchClose() async {
    final r = AnimRun(Timeline.now);
    await closeCard();
    r.endUs = Timeline.now;
    return r;
  }

  Future<void> runBench() async {
    if (_benching) return;
    _benching = true;
    setState(() => _results = null);
    if (open != null) await closeCard();
    final text = await Bench(this, quick: widget.quick).run();
    _benching = false;
    if (mounted) setState(() => _results = text);
  }

  void _posterReady() {
    if (widget.autoBench && !_benching) {
      Future.delayed(const Duration(seconds: 2), runBench);
    }
  }

  KeyEventResult _key(FocusNode n, KeyEvent e) {
    if (e is! KeyDownEvent) return KeyEventResult.ignored;
    if (e.logicalKey == LogicalKeyboardKey.escape) {
      if (_results != null) {
        setState(() => _results = null);
      } else {
        closeCard();
      }
      return KeyEventResult.handled;
    }
    if (_benching) return KeyEventResult.ignored;
    if (e.logicalKey == LogicalKeyboardKey.keyS) {
      setSkin(skin.neon ? iris : nyx);
      return KeyEventResult.handled;
    }
    if (e.logicalKey == LogicalKeyboardKey.keyB) {
      runBench();
      return KeyEventResult.handled;
    }
    return KeyEventResult.ignored;
  }

  void _drag(DragStartDetails _) => windowManager.startDragging();
  Future<void> _toggleMax() async {
    if (await windowManager.isMaximized()) {
      windowManager.unmaximize();
    } else {
      windowManager.maximize();
    }
  }

  // ---- drawing ----
  @override
  Widget build(BuildContext context) {
    return Focus(
      focusNode: _focus,
      autofocus: true,
      onKeyEvent: _key,
      child: DragToResizeArea(
        resizeEdgeSize: 8,
        child: LayoutBuilder(
          builder: (context, c) {
            _win = c.biggest;
            dpr = MediaQuery.devicePixelRatioOf(context);
            return Stack(
              fit: StackFit.expand,
              children: [
                Backdrop(skin: skin, onReady: _posterReady),
                _app(),
                _scrim(),
                if (open != null) _lifted(),
                Positioned(
                  top: sp16,
                  right: sp16,
                  child: WinControls(s: skin, fx: fx),
                ),
                Positioned(left: sp16, top: sp16, bottom: sp16, width: 160, child: _strip()),
                if (_status != null) _toast(_status!),
                if (_results != null)
                  Positioned.fill(
                    child: ColoredBox(
                      color: withAlpha(black, .6),
                      child: ResultsPanel(
                        text: _results!,
                        s: skin,
                        onClose: () => setState(() => _results = null),
                        onCopy: () => Clipboard.setData(ClipboardData(text: _results!)),
                      ),
                    ),
                  ),
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _app() {
    final slots = _slots(_win);
    final appW = _win.width - _appLeft;
    return AnimatedBuilder(
      animation: scrim,
      builder: (context, child) {
        final k = lerp(1, recede, scrim.value);
        return Transform(
          alignment: Alignment.topLeft,
          transform: Matrix4.identity()
            ..translateByDouble(_appLeft + appW * .5, _win.height * .4, 0, 1)
            ..scaleByDouble(k, k, 1, 1)
            ..translateByDouble(-(_appLeft + appW * .5), -_win.height * .4, 0, 1),
          child: child,
        );
      },
      child: BackdropGroup(
        child: Stack(
          fit: StackFit.expand,
          children: [
            // the bare background and the header drag the window, as Windows' own bar would
            GestureDetector(behavior: HitTestBehavior.opaque, onPanStart: _drag, onDoubleTap: _toggleMax),
            Positioned(
              left: _appLeft + sp16,
              top: sp16,
              right: sp16 + _wctlW + sp4, // header{padding-right: wctl's width + 4}
              height: 32,
              child: GestureDetector(
                behavior: HitTestBehavior.translucent,
                onPanStart: _drag,
                onDoubleTap: _toggleMax,
                child: ListenableBuilder(
                  listenable: board, // "updated" moves every second, as the real one does
                  builder: (context, _) => Header(s: skin, fx: fx, width: _win.width - _appLeft - 2 * sp16 - _wctlW - sp4),
                ),
              ),
            ),
            if (skin.neon) _wetFloor(),
            Positioned.fromRect(
              rect: _events(_win),
              child: EventsPanel(s: skin, fx: fx),
            ),
            ListenableBuilder(
              listenable: board,
              builder: (context, _) => Stack(
                fit: StackFit.expand,
                children: [
                  for (var i = 0; i < slots.length; i++)
                    if (i != open)
                      Positioned.fromRect(
                        rect: slots[i],
                        child: RepaintBoundary(
                          child: CardView(
                            key: ValueKey('card$i'),
                            w: board.watches[i],
                            i: i,
                            s: skin,
                            e: 0,
                            extras: 0,
                            edgeT: 0,
                            shadowT: 0,
                            lifted: false,
                            fx: fx,
                            onTap: () => openCard(i),
                          ),
                        ),
                      ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  /// Nyx Arai: the wet floor under the board
  Widget _wetFloor() {
    final st = _stage(_win);
    final h = st.height * .34;
    return Positioned(
      left: st.left,
      width: st.width,
      top: st.bottom - h,
      height: h,
      child: IgnorePointer(
        child: ImageFiltered(
          imageFilter: cssBlurFilter(5),
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [const Color(0x00000000), rgba(110, 243, 255, .05)]),
            ),
          ),
        ),
      ),
    );
  }

  Widget _scrim() => AnimatedBuilder(
    animation: scrim,
    builder: (context, _) {
      if (scrim.value <= 0 && !modal) return const SizedBox.shrink();
      Widget dim = ColoredBox(color: skin.ovBg);
      if (modal) dim = BackdropFilter(filter: cssBlurFilter(4), child: dim);
      return GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: closeCard,
        onPanStart: _drag,
        child: Opacity(opacity: scrim.value, child: dim),
      );
    },
  );

  Widget _lifted() {
    final i = open!;
    return AnimatedBuilder(
      animation: Listenable.merge([grow, edge, shade, board]),
      builder: (context, _) {
        final p = grow.value;
        final q = closing ? easeStd.transform(p) : easeOut.transform(p);
        final rect = Rect.lerp(from, to, q)!;
        final e = closing ? 1 - q : q;
        final extras = closing ? math.max(0.0, 1 - q / .6) : (q < .35 ? 0.0 : (q - .35) / .65);
        return Positioned.fromRect(
          rect: rect,
          child: CardView(
            key: ValueKey('card$i'),
            w: board.watches[i],
            i: i,
            s: skin,
            e: e,
            extras: extras,
            edgeT: edge.value,
            shadowT: shade.value,
            lifted: true,
            fx: fx,
            onClose: closeCard,
          ),
        );
      },
    );
  }

  Widget _strip() {
    Widget btn(String label, String hint, VoidCallback f) => GestureDetector(
      onTap: _benching ? null : f,
      child: Container(
        height: 40,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: withAlpha(gray0, .08),
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: withAlpha(gray0, .12)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(label, style: saira(13, FontWeight.w600, 1.1, 0, skin.txt)),
            Text(hint, style: saira(10, FontWeight.w500, 1.1, .09, skin.dim)),
          ],
        ),
      ),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text('FLUTTER PROTOTYPE', textAlign: TextAlign.center, style: saira(10, FontWeight.w600, 1.2, .1, skin.dim)),
        const SizedBox(height: 8),
        Text(
          impellerOn ? 'IMPELLER' : 'SKIA',
          textAlign: TextAlign.center,
          style: saira(9, FontWeight.w600, 1.2, .08, impellerOn ? skin.fastInk : const Color(0xFFFB4870)),
        ),
        const SizedBox(height: 24),
        // the "Keep watching" signal, which the real sidebar shows on Speed Test
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            MonIcon(color: skin.fastInk),
            const SizedBox(width: 4),
            Text('Keep watching', style: saira(13, FontWeight.w400, 1.5, 0, skin.mute)),
          ],
        ),
        const Spacer(),
        btn('Skin', 'KEY S', () => setSkin(skin.neon ? iris : nyx)),
        const SizedBox(height: 8),
        btn('Test', 'KEY B', runBench),
      ],
    );
  }

  Widget _toast(String t) => Positioned(
    left: 0,
    right: 0,
    bottom: 40,
    child: Center(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        decoration: BoxDecoration(
          color: gray8,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: gray6),
        ),
        child: Text('$t  Hands off until it finishes.', style: saira(13, FontWeight.w500, 1.4, 0, gray0)),
      ),
    ),
  );
}

/// CSS blur(r): r is the standard deviation
ui.ImageFilter cssBlurFilter(double r) => ui.ImageFilter.blur(sigmaX: r, sigmaY: r, tileMode: TileMode.clamp);
