// Values copied from web/tokens.css and web/style.css. Names follow the CSS tokens.
import 'dart:math' as math;

import 'package:flutter/animation.dart';
import 'package:flutter/painting.dart';

// ---- motion (tokens.css) ----
const easeStd = Cubic(0.2, 0, 0, 1); // --ease
const easeOut = Cubic(0.16, 1, 0.3, 1); // --ease-out
const easeIn = Cubic(0.4, 0, 1, 1); // --ease-in
const easeSwing = Cubic(0.37, 0, 0.63, 1); // --ease-swing
const durGrow = 260, durShrink = 220, durEnter = 300, durExit = 220;
const durState = 120, durMove = 180, durLive = 1800;
const recede = 0.985;

// ---- spacing, radii (squircle rungs, since WebView2 has corner-shape) ----
const sp4 = 4.0, sp8 = 8.0, sp16 = 16.0, sp24 = 24.0, sp32 = 32.0, sp48 = 48.0, sp64 = 64.0;
const rSm = 11.0, rMd = 18.0, rLg = 29.0;

// ---- type (Saira row: --fontSize .98, --fontTrack -.007em) ----
const fontSize = 0.980, fontTrack = -0.007;

TextStyle saira(double size, FontWeight w, double line, double trackEm, Color c, {bool upper = false, List<Shadow>? shadows, bool tabular = false}) {
  final fs = size * fontSize;
  return TextStyle(
    fontFamily: 'Saira',
    fontSize: fs,
    fontWeight: w,
    height: line,
    leadingDistribution: TextLeadingDistribution.even,
    letterSpacing: (trackEm + fontTrack) * fs,
    color: c,
    shadows: shadows,
    fontFeatures: tabular ? const [FontFeature.tabularFigures()] : null,
  );
}

// ---- CSS helpers ----
/// CSS color-mix(in srgb, a p, b), premultiplied as the spec says.
Color mix(Color a, double p, Color b) {
  final q = 1 - p;
  final al = a.a * p + b.a * q;
  if (al == 0) return const Color(0x00000000);
  double ch(double x, double y) => (x * a.a * p + y * b.a * q) / al;
  return Color.from(alpha: al, red: ch(a.r, b.r), green: ch(a.g, b.g), blue: ch(a.b, b.b));
}

Color withAlpha(Color c, double a) => c.withValues(alpha: c.a * a);
Color rgba(int r, int g, int b, double a) => Color.fromRGBO(r, g, b, a);

/// CSS blur radius to a Flutter Shadow.blurRadius (CSS sigma is blur/2).
double cssBlur(double b) => b <= 1 ? b * 0.5 : math.max(0, (b / 2 - 0.5) / 0.57735);

/// A CSS text-shadow list.
List<Shadow> tshadow(List<(double, double, double, Color)> s) => [
  for (final x in s) Shadow(offset: Offset(x.$1, x.$2), blurRadius: cssBlur(x.$3), color: x.$4),
];

class CssShadow {
  final double x, y, blur, spread;
  final Color color;
  final bool inset;
  const CssShadow(this.x, this.y, this.blur, this.spread, this.color, {this.inset = false});
  CssShadow scale(double k) => CssShadow(x, y, blur, spread, withAlpha(color, k), inset: inset);
}

// ---- Primer dark (tokens.css) ----
const black = Color(0xFF010409);
const gray0 = Color(0xFFF0F6FC), gray1 = Color(0xFFC9D1D9), gray3 = Color(0xFF8B949E);
const gray5 = Color(0xFF484F58), gray6 = Color(0xFF30363D), gray7 = Color(0xFF21262D);
const gray8 = Color(0xFF161B22), gray9 = Color(0xFF0D1117);
const cyan3 = Color(0xFF22D3EE), gold3 = Color(0xFFFBBF24), crimson3 = Color(0xFFFB4870);
final cyan2 = mix(cyan3, .85, gray0), cyan9 = mix(cyan3, .16, gray9);

// ---- glass (tokens.css) ----
final glassTintTop = rgba(10, 14, 20, .62), glassTintBottom = rgba(10, 14, 20, .40);
final glassRing = rgba(255, 255, 255, .07), glassEdgeTop = rgba(255, 255, 255, .14);
const glassBlur = 10.0, glassFrost = 30.0, glassSat = 1.6, glassBright = 1.04, glassContrast = 1.04;
final glassShadow = [CssShadow(0, 2, 9, 0, rgba(0, 0, 0, .55)), CssShadow(0, 46, 90, 0, rgba(0, 0, 0, .46))];

/// A skin: every value the board, the cards and the header read.
class Skin {
  final String id, name;
  final Color bg, txt, mute, dim, line, line2, ctl, panel, fast, fastInk, slow, ovBg;
  final Color fastBg; // the badge's fill
  final double veil, gap, rad;
  final bool glass;
  final List<Color>? cardFill; // vertical gradient, or null for none
  final Color? cardOpenFill;
  final double cardBorderW;
  final Color cardBorder, edgeHi;
  final List<CssShadow> cardShadow, openShadow;
  final List<Shadow>? bodyText; // body text-shadow
  // chart (skinChart())
  final double lnw, glow;
  final bool fill;
  final Color? core, thc;
  final List<double> thd;
  const Skin({
    required this.id,
    required this.name,
    required this.bg,
    required this.txt,
    required this.mute,
    required this.dim,
    required this.line,
    required this.line2,
    required this.ctl,
    required this.panel,
    required this.fast,
    required this.fastInk,
    required this.fastBg,
    required this.slow,
    required this.ovBg,
    required this.veil,
    required this.gap,
    required this.rad,
    required this.glass,
    required this.cardFill,
    required this.cardOpenFill,
    required this.cardBorderW,
    required this.cardBorder,
    required this.edgeHi,
    required this.cardShadow,
    required this.openShadow,
    required this.bodyText,
    required this.lnw,
    required this.glow,
    required this.fill,
    required this.core,
    required this.thc,
    required this.thd,
  });
  bool get neon => id == 'neon';
  double get boardGap => gap + sp8; // --board-gap
  Color get fade => withAlpha(bg, .94); // color-mix(--gt 6%, --bg) with --gt transparent
}

// Iris Valmont: style.css ":root:not([data-skin])" over tokens.css
final iris = Skin(
  id: 'glass',
  name: 'Iris Valmont',
  bg: black,
  txt: gray0,
  mute: gray1,
  dim: gray3,
  line: rgba(240, 246, 252, .08),
  line2: rgba(240, 246, 252, .15),
  ctl: rgba(240, 246, 252, .08),
  panel: rgba(13, 17, 23, .5),
  fast: cyan3,
  fastInk: cyan2,
  fastBg: cyan9,
  slow: gold3,
  ovBg: withAlpha(black, .7),
  veil: 0,
  gap: sp16,
  rad: rLg,
  glass: true,
  cardFill: [glassTintTop, glassTintBottom],
  cardOpenFill: null,
  cardBorderW: 1,
  cardBorder: glassRing,
  edgeHi: rgba(255, 255, 255, .11),
  cardShadow: [
    CssShadow(0, 1, 0, 0, rgba(255, 255, 255, .05), inset: true),
    CssShadow(0, 2, 6, 0, rgba(1, 4, 9, .22)),
    CssShadow(0, 10, 22, 0, rgba(1, 4, 9, .2)),
  ],
  openShadow: [...glassShadow, CssShadow(0, 1, 0, 0, glassEdgeTop, inset: true)],
  bodyText: null,
  lnw: 1.6,
  glow: 0,
  fill: true,
  core: null,
  thc: null,
  thd: const [4, 4],
);

// Nyx Arai: style.css ":root[data-skin=neon]"
final nyx = Skin(
  id: 'neon',
  name: 'Nyx Arai',
  bg: const Color(0xFF05030A),
  txt: const Color(0xFFF3E9FF),
  mute: const Color(0xFFA08CBA),
  dim: const Color(0xFF6B5A84),
  line: rgba(190, 250, 255, .16),
  line2: rgba(190, 250, 255, .32),
  ctl: const Color(0xFF1D1530),
  panel: const Color(0xFF0A0614),
  fast: const Color(0xFF6EF3FF),
  fastInk: const Color(0xFF6EF3FF),
  fastBg: const Color(0x00000000),
  slow: const Color(0xFFFFE36E),
  ovBg: rgba(3, 2, 8, .82),
  veil: .55,
  gap: 20,
  rad: 16,
  glass: false,
  cardFill: null,
  cardOpenFill: const Color(0xFF07040D),
  cardBorderW: 2,
  cardBorder: const Color(0xFFDFFDFF),
  edgeHi: const Color(0xFFE6FEFF),
  cardShadow: [
    CssShadow(0, 0, 1, 0, rgba(255, 255, 255, .95)),
    CssShadow(0, 0, 4, 0, rgba(110, 243, 255, 1)),
    CssShadow(0, 0, 10, 1, rgba(110, 243, 255, .7)),
    CssShadow(0, 0, 22, 2, rgba(110, 243, 255, .28)),
  ],
  openShadow: [
    CssShadow(0, 0, 1, 0, rgba(255, 255, 255, .95)),
    CssShadow(0, 0, 4, 0, rgba(110, 243, 255, 1)),
    CssShadow(0, 0, 10, 1, rgba(110, 243, 255, .7)),
    CssShadow(0, 0, 22, 2, rgba(110, 243, 255, .28)),
  ],
  bodyText: null, // set per colour in widgets: 0 0 1px rgba(255,255,255,.4), 0 0 6px currentColor
  lnw: 1.2,
  glow: 4,
  fill: false,
  core: rgba(255, 255, 255, .85),
  thc: rgba(255, 94, 168, .45),
  thd: const [5, 4],
);

/// Neon's body text-shadow, in the text's own colour.
List<Shadow>? neonText(Skin s, Color c) => s.neon ? tshadow([(0, 0, 1, rgba(255, 255, 255, .4)), (0, 0, 6, c)]) : null;

/// A size already in px (the CSS rule's own calc, --fontSize included).
TextStyle sairaPx(double px, FontWeight w, double line, double trackEm, Color c, {List<Shadow>? shadows, bool tabular = false}) => TextStyle(
  fontFamily: 'Saira',
  fontSize: px,
  fontWeight: w,
  height: line,
  leadingDistribution: TextLeadingDistribution.even,
  letterSpacing: trackEm * px,
  color: c,
  shadows: shadows,
  fontFeatures: tabular ? const [FontFeature.tabularFigures()] : null,
);

/// filter: drop-shadow(0 0 r c): r is the standard deviation itself.
Shadow dropShadow(double r, Color c) => Shadow(color: c, blurRadius: math.max(0, (r - 0.5) / 0.57735));

double lerp(double a, double b, double t) => a + (b - a) * t;

/// The window's device pixel ratio, set by the board on every build.
double dpr = 1;

/// Chrome draws a border wider than one device pixel at a whole number of device pixels.
double snapBorder(double w) {
  final d = w * dpr;
  return d <= 1 ? w : d.floorToDouble() / dpr;
}
