// The board's header, which is also the window's bar (index.html <header>,
// .wctl), in each skin's own look.
import 'package:flutter/widgets.dart';
import 'package:window_manager/window_manager.dart';

import 'card.dart';
import 'icons.dart';
import 'neon.dart';
import 'squircle.dart';
import 'tokens.dart';

class HIcon extends StatefulWidget {
  final String icon;
  final Skin s;
  final NeonFx fx;
  final String id;
  final VoidCallback? onTap;
  final bool close, pcol; // pcol: a column's fold button, in the quieter ink
  const HIcon(this.icon, this.s, this.fx, this.id, {super.key, this.onTap, this.close = false, this.pcol = false});
  @override
  State<HIcon> createState() => _HIconState();
}

class _HIconState extends State<HIcon> {
  bool hover = false;
  @override
  Widget build(BuildContext context) {
    final s = widget.s;
    final f = s.neon ? widget.fx.reg('hicon:${widget.id}', 'box') : null;
    return MouseRegion(
      onEnter: (_) => setState(() => hover = true),
      onExit: (_) => setState(() => hover = false),
      child: GestureDetector(
        onTap: widget.onTap,
        child: Flickering(f, (c, op, off, _) {
          final ink = s.neon
              ? const Color(0xFFFF9EC6)
              : (hover
                    ? s.txt
                    : widget.pcol
                    ? s.dim
                    : s.mute);
          // hover: --sk-icohover; the close button's var(--red-9) is undefined under data-theme, so it clears
          final List<Color>? fill = widget.close && hover
              ? null
              : s.neon
              ? (hover ? [rgba(255, 94, 168, .16)] : null)
              : [rgba(240, 246, 252, .05)];
          final look = BoxLook(
            radius: s.neon ? 16 : rMd,
            fill: fill,
            border: off ? null : (s.neon ? rgba(255, 158, 198, .45) : rgba(240, 246, 252, .06)),
            borderW: s.neon ? 1.5 : 1,
          );
          final glow = s.neon && !off ? [dropShadow(2, const Color(0xFFFFFFFF)), dropShadow(6, ink), dropShadow(12, ink)] : null;
          return SizedBox.square(
            dimension: 32,
            child: Opacity(
              opacity: op,
              child: SkinBox(
                look: look,
                child: Center(
                  child: Ic(widget.icon, color: ink, glow: glow),
                ),
              ),
            ),
          );
        }),
      ),
    );
  }
}

class Header extends StatelessWidget {
  final Skin s;
  final NeonFx fx;
  final double width; // the header's content box, for its container queries
  const Header({super.key, required this.s, required this.fx, required this.width});

  Widget _health() {
    final k = s.fast, ki = s.fastInk;
    final look = s.neon
        ? BoxLook(
            radius: 16,
            round: true,
            border: mix(k, .8, const Color(0xFFFFFFFF)),
            borderW: 1.5,
            shadows: [
              CssShadow(0, 0, 1, 0, rgba(255, 255, 255, .85)),
              CssShadow(0, 0, 6, 0, k),
              CssShadow(0, 0, 16, 0, mix(k, .45, const Color(0x00000000))),
              CssShadow(0, 0, 7, 0, mix(k, .35, const Color(0x00000000)), inset: true),
            ],
          )
        : BoxLook(
            radius: 16,
            round: true,
            fill: [mix(k, .18, glassTintTop), mix(k, .09, glassTintBottom)],
            border: mix(k, .32, glassRing),
            borderW: 1,
            shadows: [CssShadow(0, 1, 0, 0, glassEdgeTop, inset: true), CssShadow(0, 1, 3, 0, rgba(1, 4, 9, .32)), CssShadow(0, 6, 16, 0, rgba(1, 4, 9, .26))],
          );
    final textShadow = s.neon ? tshadow([(0, 0, 2, const Color(0xFFFFFFFF)), (0, 0, 8, k), (0, 0, 18, k)]) : tshadow([(0, 1, 2, rgba(1, 4, 9, .55))]);
    final mark = s.neon
        ? BoxLook(
            radius: 12,
            round: true,
            border: k,
            borderW: 1.5,
            shadows: [CssShadow(0, 0, 6, 0, k), CssShadow(0, 0, 5, 0, mix(k, .4, const Color(0x00000000)), inset: true)],
          )
        : BoxLook(
            radius: 12,
            round: true,
            fill: [k],
            shadows: [CssShadow(0, 0, 0, 3, mix(k, .16, const Color(0x00000000))), CssShadow(0, 0, 12, 0, mix(k, .5, const Color(0x00000000)))],
          );
    return Flickering(
      s.neon ? fx.reg('health', 'text') : null,
      (c, op, off, _) => Opacity(
        opacity: op,
        child: SizedBox(
          height: 32,
          child: SkinBox(
            look: look,
            backdrop: s.glass ? glassFilter(glassFrost) : null,
            grouped: true,
            padding: const EdgeInsets.fromLTRB(4, 0, 16, 0),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                SizedBox.square(
                  dimension: 24,
                  child: CustomPaint(
                    painter: _CirclePainter(mark),
                    child: Center(
                      child: Ic('ok', size: 16, stroke: 2.6, color: s.neon ? k : gray9, glow: s.neon ? [dropShadow(3, k)] : null),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Text('ALL CLEAR', style: sairaPx(15 * fontSize, FontWeight.w500, 1.2, .08 + fontTrack, ki, shadows: textShadow)),
              ],
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final glassText = s.glass ? tshadow([(0, 1, 2, rgba(1, 4, 9, .55))]) : null;
    List<Shadow>? sh(Color c) => s.neon ? neonText(s, c) : glassText;
    final meta = saira(13, FontWeight.w400, 1.4, 0, s.dim, shadows: sh(s.dim), tabular: true);
    final metaB = meta.copyWith(color: s.mute, fontWeight: FontWeight.w700, shadows: sh(s.mute));
    final hslabInk = s.neon ? const Color(0xFF6EF3FF) : black;
    final t = DateTime.now();
    final clock =
        '${(t.hour % 12 == 0 ? 12 : t.hour % 12).toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}:${t.second.toString().padLeft(2, '0')} ${t.hour < 12 ? 'AM' : 'PM'}';
    // @container hdr: the small print gives way first
    final showRun = width > 1180, showLink = width > 1020, showMeta = width > 860;
    return SizedBox(
      height: 32,
      child: Row(
        children: [
          Expanded(
            child: Row(
              children: [
                _health(),
                const SizedBox(width: 16),
                Flexible(
                  child: Flickering(
                    s.neon ? fx.reg('diag', 'text') : null,
                    (c, op, off, _) => Opacity(
                      opacity: op,
                      child: Text(
                        'Everything is answering normally.',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: saira(15, FontWeight.w400, 1.55, 0, s.fastInk, shadows: sh(s.fastInk)),
                      ),
                    ),
                  ),
                ),
                if (showMeta) ...[
                  if (showRun) ...[
                    const SizedBox(width: 16),
                    Text.rich(
                      TextSpan(
                        style: meta,
                        children: [
                          const TextSpan(text: 'running for '),
                          TextSpan(text: '2h 14m', style: metaB),
                        ],
                      ),
                    ),
                  ],
                  if (showLink) ...[
                    const SizedBox(width: 16),
                    Text.rich(
                      TextSpan(
                        style: meta,
                        children: [
                          const TextSpan(text: 'connected by '),
                          TextSpan(text: 'cable', style: metaB),
                        ],
                      ),
                    ),
                  ],
                  const SizedBox(width: 16),
                  Text.rich(
                    TextSpan(
                      style: meta,
                      children: [
                        const TextSpan(text: 'updated '),
                        TextSpan(text: clock, style: metaB),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(width: 16),
          HIcon('pause', s, fx, 'pause'),
          const SizedBox(width: 4),
          HIcon('details', s, fx, 'details'),
          const SizedBox(width: 4),
          HIcon('rows', s, fx, 'rows'),
          const SizedBox(width: 4),
          HIcon('syncZoom', s, fx, 'zoom'),
          const SizedBox(width: 4),
          HIcon('reset', s, fx, 'reset'),
          const SizedBox(width: 8),
          Flickering(
            s.neon ? fx.reg('hsplit', 'box') : null,
            (c, op, off, _) => Opacity(
              opacity: op,
              child: SizedBox(
                height: 32,
                child: SkinBox(
                  look: BoxLook(
                    radius: s.neon ? 16 : rMd,
                    fill: s.neon ? null : [gray0],
                    border: s.neon && !off ? rgba(110, 243, 255, .45) : null,
                    borderW: s.neon ? 1.5 : 0,
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        child: Center(
                          child: Text(
                            'Watches',
                            style: saira(
                              15,
                              FontWeight.w600,
                              1,
                              0,
                              hslabInk,
                              shadows: s.neon ? tshadow([(0, 0, 2, const Color(0xFFFFFFFF)), (0, 0, 8, hslabInk), (0, 0, 16, hslabInk)]) : null,
                            ),
                          ),
                        ),
                      ),
                      Container(width: 1, margin: const EdgeInsets.symmetric(vertical: 8), color: withAlpha(hslabInk, .32)),
                      SizedBox(
                        width: 32,
                        child: Center(
                          child: Ic(
                            'add',
                            color: hslabInk,
                            glow: s.neon ? [dropShadow(2, const Color(0xFFFFFFFF)), dropShadow(6, hslabInk), dropShadow(12, hslabInk)] : null,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          const SizedBox(width: 4),
          Container(width: 1, height: 18, margin: const EdgeInsets.symmetric(horizontal: 4), color: s.line2),
          HIcon('sound', s, fx, 'mute'),
        ],
      ),
    );
  }
}

/// .wctl: minimise, maximise, close, after a hairline
class WinControls extends StatefulWidget {
  final Skin s;
  final NeonFx fx;
  const WinControls({super.key, required this.s, required this.fx});
  @override
  State<WinControls> createState() => _WinControlsState();
}

class _WinControlsState extends State<WinControls> with WindowListener {
  bool max = false;
  @override
  void initState() {
    super.initState();
    windowManager.addListener(this);
    windowManager.isMaximized().then((m) => setState(() => max = m));
  }

  @override
  void dispose() {
    windowManager.removeListener(this);
    super.dispose();
  }

  @override
  void onWindowMaximize() => setState(() => max = true);
  @override
  void onWindowUnmaximize() => setState(() => max = false);

  @override
  Widget build(BuildContext context) {
    final s = widget.s;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        const SizedBox(width: 8),
        Container(width: 1, height: 18, color: s.line2),
        const SizedBox(width: 8),
        HIcon('winMin', s, widget.fx, 'wmin', onTap: () => windowManager.minimize()),
        const SizedBox(width: 4),
        HIcon(
          max ? 'winRestore' : 'winMax',
          s,
          widget.fx,
          'wmax',
          onTap: () async {
            if (await windowManager.isMaximized()) {
              windowManager.unmaximize();
            } else {
              windowManager.maximize();
            }
          },
        ),
        const SizedBox(width: 4),
        HIcon('winClose', s, widget.fx, 'wclose', close: true, onTap: () => windowManager.close()),
      ],
    );
  }
}

class _CirclePainter extends CustomPainter {
  final BoxLook l;
  _CirclePainter(this.l);
  @override
  void paint(Canvas c, Size s) {
    paintOuter(c, s, l);
    paintInner(c, s, l);
  }

  @override
  bool shouldRepaint(_CirclePainter o) => !identical(o.l, l);
}
