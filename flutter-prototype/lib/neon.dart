// Nyx Arai's misbehaving sign: the CSS buzz on every name and ping
// (style.css @keyframes buzz) and skins.js's random faults (neonLoop,
// neonBox, neonText, neonLetter, neonWake). Nothing here ticks every frame:
// each change is a timer at the moment the value steps.
import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';

/// One thing on screen that can act up.
class Flick {
  final String kind; // 'box', 'text', 'letter'
  final opacity = ValueNotifier<double>(1); // a fault's stutter
  final buzz = ValueNotifier<double>(1); // the CSS buzz
  final off = ValueNotifier<bool>(false); // a box's tube dark
  final letter = ValueNotifier<(int, double)?>(null); // one letter out
  final int letters;
  Flick(this.kind, {this.letters = 0});
}

// @keyframes buzz with steps(1): the dark moments and their opacity
const _buzzDark = [(.888, .896, .4), (.906, .912, .6), (.955, .962, .5)];
double buzzAt(double p) {
  for (final d in _buzzDark) {
    if (p >= d.$1 && p < d.$2) return d.$3;
  }
  return 1;
}

class _Buzz {
  final Flick f;
  final double period, delay; // seconds
  double start; // seconds on the clock
  _Buzz(this.f, this.period, this.delay, this.start);
}

class NeonFx {
  final _r = math.Random();
  final _sw = Stopwatch()..start();
  double get _now => _sw.elapsedMicroseconds / 1e6;
  bool active = false, modal = false, still = false;
  final flicks = <String, Flick>{};
  final _buzz = <String, _Buzz>{};
  Timer? _loop, _buzzTimer, _fault;
  String? _last, _running;
  double _wakeUntil = 0;
  String? openCard; // while a card is open, only its parts act up

  Flick reg(String id, String kind, {int letters = 0}) {
    final f = flicks[id];
    if (f != null && f.kind == kind && f.letters == letters) return f;
    return flicks[id] = Flick(kind, letters: letters);
  }

  /// .now (4.6s) and .nm (6.2s, 5.3s on even cards); delays by nth-child, none open
  void buzzCard(int i, bool open) {
    final n = i + 1;
    final delay = open
        ? 0.0
        : n % 3 == 2
        ? -1.7
        : n % 3 == 0
        ? -3.1
        : 0.0;
    final t = _now;
    _buzz['now:$i'] = _Buzz(reg('now:$i', 'text'), 4.6, delay, t);
    _buzz['nm:$i'] = _Buzz(flicks['nm:$i'] ?? reg('nm:$i', 'letter'), open || n % 2 != 0 ? 6.2 : 5.3, delay, t);
    _scheduleBuzz();
  }

  /// any other element's buzz (.panel h3: 6.2s)
  void buzzEl(String id, String kind, double period, {int letters = 0}) {
    _buzz[id] = _Buzz(reg(id, kind, letters: letters), period, 0, _now);
    _scheduleBuzz();
  }

  void start() {
    active = true;
    for (var i = 0; i < 64; i++) {
      if (flicks.containsKey('now:$i') && !_buzz.containsKey('now:$i')) buzzCard(i, false);
    }
    _scheduleBuzz();
    _neonLoop();
  }

  void stop() {
    active = false;
    _loop?.cancel();
    _buzzTimer?.cancel();
    _cancelFault();
    for (final f in flicks.values) {
      f.buzz.value = 1;
      f.opacity.value = 1;
      f.off.value = false;
      f.letter.value = null;
    }
  }

  void _scheduleBuzz() {
    _buzzTimer?.cancel();
    if (!active || still) return;
    final t = _now;
    var next = double.infinity;
    for (final b in _buzz.values) {
      final local = t - b.start - b.delay;
      final p = (local / b.period) - (local / b.period).floorToDouble();
      b.f.buzz.value = buzzAt(p);
      // the next edge after p
      final edges = [
        for (final d in _buzzDark) ...[d.$1, d.$2],
        1.0,
      ];
      final e = edges.firstWhere((x) => x > p + 1e-6, orElse: () => 1.0 + _buzzDark.first.$1);
      next = math.min(next, (e - p) * b.period);
    }
    if (next.isFinite) {
      _buzzTimer = Timer(Duration(microseconds: (next * 1e6).ceil() + 500), _scheduleBuzz);
    }
  }

  // ---- the faults ----
  void _neonLoop() {
    _loop?.cancel();
    if (!active) return;
    _loop = Timer(Duration(milliseconds: (300 + _r.nextDouble() * _r.nextDouble() * 1500).round()), () {
      _neonFire();
      _neonLoop();
    });
  }

  List<String> _pool(bool Function(String id, Flick f) want) {
    final out = <String>[];
    flicks.forEach((id, f) {
      if (id == _last || !want(id, f)) return;
      final oc = openCard;
      if (oc != null && !id.endsWith(':$oc')) return;
      out.add(id);
    });
    return out;
  }

  String? _pick(List<String> a) => a.isEmpty ? null : a[_r.nextInt(a.length)];

  void _neonFire() {
    if (!active || still || modal && openCard == null || _running != null || _now < _wakeUntil) return;
    final kind = _r.nextDouble();
    String? id;
    if (kind < .5) {
      id = _pick(_pool((i, f) => i.startsWith('card:'))) ?? _pick(_pool((i, f) => f.kind == 'box'));
      if (id != null) _box(id);
    } else if (kind < .62) {
      id = _pick(_pool((i, f) => f.kind == 'box'));
      if (id != null) _box(id);
    } else if (kind < .8) {
      id = _pick(_pool((i, f) => f.kind == 'letter'));
      if (id != null) _letter(id);
    } else {
      id = _pick(_pool((i, f) => f.kind == 'text' || f.kind == 'letter'));
      if (id != null) _text(id, .12);
    }
    if (id != null) _last = id;
  }

  /// steps(1,end): each value holds from its offset to the next
  void _run(String id, List<(double, void Function())> steps, double dur, void Function() done) {
    _running = id;
    final t0 = _now;
    var k = 0;
    void step() {
      final p = (_now - t0) / dur;
      while (k < steps.length && steps[k].$1 <= p) {
        steps[k].$2();
        k++;
      }
      if (p >= 1) {
        done();
        _running = null;
        _fault = null;
        return;
      }
      final nextAt = k < steps.length ? steps[k].$1 : 1.0;
      _fault = Timer(Duration(microseconds: math.max(1, ((nextAt - p) * dur * 1e6).ceil())), step);
    }

    step();
  }

  List<double> _offsets(int n, double lo, double span) => [for (var i = 0; i < n; i++) lo + _r.nextDouble() * span]..sort();

  void _box(String id) {
    final f = flicks[id]!;
    final t = _offsets(4 + _r.nextInt(7), .04, .9);
    _run(id, [for (var i = 0; i < t.length; i++) (t[i], () => f.off.value = i.isEven)], .3 + _r.nextDouble() * .6, () => f.off.value = false);
  }

  void _text(String id, double lo) {
    final f = flicks[id]!;
    final t = _offsets(3 + _r.nextInt(5), .05, .85);
    _run(
      id,
      [for (var i = 0; i < t.length; i++) (t[i], () => f.opacity.value = i.isOdd ? 1 : lo + _r.nextDouble() * .35)],
      .42 + _r.nextDouble() * .7,
      () => f.opacity.value = 1,
    );
  }

  void _letter(String id) {
    final f = flicks[id]!;
    if (f.letters < 1) return _text(id, .12);
    final at = _r.nextInt(f.letters);
    final t = _offsets(4 + _r.nextInt(4), .05, .85);
    _run(
      id,
      [for (var i = 0; i < t.length; i++) (t[i], () => f.letter.value = (at, i.isOdd ? 1 : _r.nextDouble() * .15))],
      .9 + _r.nextDouble() * 1.4,
      () => f.letter.value = null,
    );
  }

  void _cancelFault() {
    _fault?.cancel();
    _fault = null;
    final id = _running;
    _running = null;
    if (id != null) {
      final f = flicks[id];
      f?.opacity.value = 1;
      f?.off.value = false;
      f?.letter.value = null;
    }
  }

  /// a window opens: whatever is acting up stops at once
  void modalOn() {
    modal = true;
    _cancelFault();
  }

  /// a window closes: a few tubes come back out of the dark, stuttering
  void modalOff() {
    modal = false;
    if (!active || still) return;
    final pool = flicks.keys.where((k) => k.startsWith('card:') || k.startsWith('hicon:') || k == 'health' || k == 'hsplit').toList();
    final n = math.min(pool.length, 2 + _r.nextInt(3));
    var longest = 0.0;
    for (var i = 0; i < n; i++) {
      final id = pool.removeAt(_r.nextInt(pool.length));
      final f = flicks[id]!;
      final steps = 3 + _r.nextInt(5), delay = _r.nextDouble() * .26, dur = .38 + _r.nextDouble() * .52;
      final t = _offsets(steps, .08, .8);
      final t0 = _now + delay;
      f.opacity.value = .15;
      void tick() {
        final p = (_now - t0) / dur;
        if (p >= 1) {
          f.opacity.value = 1;
          return;
        }
        var v = .15;
        for (var j = 0; j < t.length; j++) {
          if (p >= t[j]) v = j.isOdd ? .15 : 1;
        }
        f.opacity.value = p < 0 ? .15 : v;
        Timer(const Duration(milliseconds: 8), tick);
      }

      Timer(Duration(microseconds: (delay * 1e6).round()), tick);
      longest = math.max(longest, delay + dur);
    }
    _wakeUntil = _now + longest + 1.2;
  }
}
