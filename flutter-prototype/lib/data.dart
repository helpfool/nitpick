// Fake watches. Nothing here is measured; the numbers wander once a second,
// as the real board's do, so the board redraws as often as the real one.
import 'dart:math' as math;

import 'package:flutter/foundation.dart';

class Watch {
  final String name, addr, group, probe, what;
  final double base, hi;
  final List<double> hist = [];
  final math.Random _r;
  Watch(this.name, this.addr, this.group, this.probe, this.base, this.what, {this.hi = 100, int seed = 1}) : _r = math.Random(seed) {
    for (var i = 0; i < 240; i++) {
      hist.add(_next());
    }
  }
  double _last = 0;
  double _next() {
    final jitter = base * 0.08;
    var v = (_last == 0 ? base : _last * 0.6 + base * 0.4) + (_r.nextDouble() - 0.5) * 2 * jitter;
    if (_r.nextDouble() < 0.03) v += base * (0.3 + _r.nextDouble() * 0.5);
    _last = v;
    return (v * 10).roundToDouble() / 10;
  }

  void tick() {
    hist.add(_next());
    if (hist.length > 240) hist.removeAt(0);
  }

  double get now => hist.last;
  bool get tcp => probe.startsWith('TCP');
  String get tagProbe => tcp ? probe : 'PING';
  List<double> lastN(int n) => hist.sublist(math.max(0, hist.length - n));
  double avg(int n) {
    final l = lastN(n);
    return l.reduce((a, b) => a + b) / l.length;
  }

  double best(int n) => lastN(n).reduce(math.min);
  double worst(int n) => lastN(n).reduce(math.max);
  double q(int n, double f) {
    final s = [...lastN(n)]..sort();
    return s[math.min(s.length - 1, (s.length * f).floor())];
  }

  double jit(int n) {
    final l = lastN(n);
    var d = 0.0;
    for (var i = 1; i < l.length; i++) {
      d += (l[i] - l[i - 1]).abs();
    }
    return d / (l.length - 1);
  }
}

String ms(double v) => v >= 100 ? v.round().toString() : v.toStringAsFixed(v % 1 == 0 ? 0 : 1);

/// The word under the number (app.js trendWord, the parts that can happen here).
String trendWord(List<double> vals) {
  final s = [...vals]..sort();
  double q(double f) => s[math.min(s.length - 1, (s.length * f).floor())];
  final med = q(.5);
  final recent = (vals.sublist(vals.length - 5)..sort())[2];
  if (q(.9) - q(.1) > math.max(8, med * .5)) return 'spiky';
  if (recent > med * 1.25 && recent - med > 5) return 'climbing';
  if (recent < med * .8 && med - recent > 5) return 'easing off';
  return 'steady';
}

class Board extends ChangeNotifier {
  final watches = <Watch>[
    Watch(
      'Steam',
      'api.steampowered.com',
      'Steam',
      'TCP 443',
      31,
      "Steam's web API - the part of Steam your browser and the store talk to. Tested over TCP 443, the same HTTPS your browser uses.",
      seed: 3,
    ),
    Watch(
      'Discord',
      'gateway.discord.gg',
      'Voice',
      'TCP 443',
      38,
      'Where Discord keeps your session alive. If this drops, voice and messages stall at the same moment.',
      seed: 5,
    ),
    Watch(
      'Valve Relay',
      '155.133.248.34',
      'Steam',
      'Ping',
      27,
      'A Steam server. If these fail while the internet landmarks are fine, the problem is between you and Steam specifically.',
      seed: 7,
    ),
    Watch(
      'Cloudflare',
      '1.1.1.1',
      'Internet',
      'Ping',
      9,
      "Cloudflare's free public DNS service. Nothing to do with you personally - it is used as a landmark because it is one of the best-connected addresses on the internet. If you can reach it, the internet works.",
      seed: 11,
    ),
    Watch(
      'Google DNS',
      '8.8.8.8',
      'Internet',
      'Ping',
      12,
      "Google's free public DNS service. A second landmark alongside Cloudflare, so one company having a bad day cannot fool you.",
      seed: 13,
    ),
    Watch(
      'Router',
      '192.168.1.1',
      'Local',
      'Ping',
      1.2,
      'Something inside your home network. If this fails, the fault is on your side of the line.',
      hi: 20,
      seed: 17,
    ),
    Watch('Riot EUW', '104.160.141.3', 'Game', 'Ping', 42, 'A game server. Its ping is the delay you feel in that game.', seed: 19),
    Watch('Battle.net', 'eu.actual.battle.net', 'Game', 'TCP 1119', 46, 'A game server. Its ping is the delay you feel in that game.', seed: 23),
    Watch(
      'Xbox Live',
      'xsts.auth.xboxlive.com',
      'Platform',
      'TCP 443',
      35,
      'Where Xbox signs you in. If it stops answering, games that need Xbox sign-in cannot start.',
      seed: 29,
    ),
    Watch(
      'ISP Gateway',
      '10.32.0.1',
      'Local',
      'Ping',
      6,
      'The first stop past your router, inside your internet provider. If your router answers and this does not, the fault is theirs.',
      hi: 20,
      seed: 31,
    ),
  ];
  void tick() {
    for (final w in watches) {
      w.tick();
    }
    notifyListeners();
  }
}
