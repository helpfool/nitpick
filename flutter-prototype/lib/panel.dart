// Live Events, the column beside the watches (index.html #panelEvents), as it
// stands open with nothing in it yet. It is a surface of the board, so it is
// frosted in Iris Valmont like a watch, and costs what a watch costs.
import 'package:flutter/widgets.dart';

import 'card.dart';
import 'header.dart';
import 'neon.dart';
import 'squircle.dart';
import 'tokens.dart';

class EventsPanel extends StatelessWidget {
  final Skin s;
  final NeonFx fx;
  const EventsPanel({super.key, required this.s, required this.fx});

  @override
  Widget build(BuildContext context) {
    final bw = snapBorder(s.cardBorderW);
    final h3 = s.neon
        ? sairaPx(
            11 * fontSize,
            FontWeight.w500,
            1.2,
            .1,
            const Color(0xFF9FF7FF),
            shadows: tshadow([(0, 0, 2, const Color(0xFFFFFFFF)), (0, 0, 8, rgba(110, 243, 255, .8))]),
          )
        : saira(11, FontWeight.w500, 1.2, .09, s.dim);
    final empty = saira(13, FontWeight.w400, 1.5, 0, s.dim, shadows: neonText(s, s.dim));
    return Flickering(s.neon ? fx.reg('panel:events', 'box') : null, (c, op, off, _) {
      final look = BoxLook(radius: s.rad, fill: s.cardFill, borderW: s.cardBorderW, border: off ? null : s.cardBorder, shadows: off ? const [] : s.cardShadow);
      return SkinBox(
        look: look,
        backdrop: s.glass ? glassFilter(glassBlur) : null,
        child: Stack(
          children: [
            Positioned(top: 8 + bw, right: 8 + bw, child: HIcon('chevronRight', s, fx, 'pcol', pcol: true)),
            Positioned(
              left: 16 + bw,
              right: 48 + bw,
              top: 8 + bw,
              height: 32,
              child: Align(
                alignment: Alignment.centerLeft,
                child: Flickering(
                  s.neon ? fx.reg('ph3:events', 'letter', letters: 11) : null,
                  (c, op, off, letter) => flickText('LIVE EVENTS', h3, letter, opacity: op),
                ),
              ),
            ),
            Positioned(
              left: 16 + bw,
              right: 8 + bw,
              top: 48 + bw,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                child: Text('Nothing yet.', style: empty),
              ),
            ),
          ],
        ),
      );
    });
  }
}
