// The prototype measures itself. Every number is taken from Flutter's own
// frame timings (FrameTiming, from the engine) and from Windows (winapi.dart);
// nothing is clicked or moved: the benchmark opens and closes watches itself.
import 'dart:async';
import 'dart:developer' show Timeline;
import 'dart:io';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';
import 'package:window_manager/window_manager.dart';

import 'tokens.dart';
import 'winapi.dart';

int frameNow() => ui.PlatformDispatcher.instance.frameData.frameNumber;

class FrameLog {
  static final FrameLog i = FrameLog._();
  final byNumber = <int, ui.FrameTiming>{};
  bool? clockOk; // does Timeline.now run on the engine's frame clock?
  int? _probeFrame, _probeAt;
  FrameLog._() {
    SchedulerBinding.instance.addTimingsCallback((list) {
      for (final t in list) {
        byNumber[t.frameNumber] = t;
        if (t.frameNumber == _probeFrame && _probeAt != null) {
          final b = t.timestampInMicroseconds(ui.FramePhase.buildStart), r = t.timestampInMicroseconds(ui.FramePhase.rasterFinish);
          clockOk = _probeAt! >= b - 2000 && _probeAt! <= r + 2000;
        }
      }
      if (byNumber.length > 6000) {
        final keys = byNumber.keys.toList()..sort();
        for (final k in keys.take(3000)) {
          byNumber.remove(k);
        }
      }
    });
  }

  /// in the middle of a frame: note the time, and check it against that frame's timing later
  void probe() {
    SchedulerBinding.instance.addPostFrameCallback((_) {
      _probeFrame = frameNow();
      _probeAt = Timeline.now;
    });
    SchedulerBinding.instance.scheduleFrame();
  }

  /// timings arrive in batches: wait until these frames are in
  Future<List<ui.FrameTiming>> wait(Iterable<int> frames) async {
    final want = frames.toSet();
    for (var k = 0; k < 40; k++) {
      if (want.every(byNumber.containsKey)) break;
      SchedulerBinding.instance.scheduleFrame();
      await Future.delayed(const Duration(milliseconds: 100));
    }
    return [
      for (final f in want.toList()..sort())
        if (byNumber[f] != null) byNumber[f]!,
    ];
  }
}

/// one opening or closing, as recorded by the board
class AnimRun {
  final int triggerUs; // Timeline.now when it was asked for
  final frames = <int>{};
  int endUs = 0;
  AnimRun(this.triggerUs);
}

class RunStats {
  final int frames;
  final double clickToDoneMs, fps, worstGapMs, worstFrameMs;
  RunStats(this.frames, this.clickToDoneMs, this.fps, this.worstGapMs, this.worstFrameMs);
}

Future<RunStats?> measure(AnimRun r) async {
  final t = await FrameLog.i.wait(r.frames);
  if (t.isEmpty) return null;
  int fin(ui.FrameTiming x) => x.timestampInMicroseconds(ui.FramePhase.rasterFinish);
  final ok = FrameLog.i.clockOk ?? false;
  final last = fin(t.last);
  final done = ok ? (last - r.triggerUs) / 1000 : (r.endUs - r.triggerUs) / 1000 + t.last.rasterDuration.inMicroseconds / 1000;
  var gap = ok ? (fin(t.first) - r.triggerUs) / 1000 : 0.0;
  for (var k = 1; k < t.length; k++) {
    gap = math.max(gap, (fin(t[k]) - fin(t[k - 1])) / 1000);
  }
  final span = (last - fin(t.first)) / 1e6;
  final fps = t.length > 1 && span > 0 ? (t.length - 1) / span : 0.0;
  final worst = t.map((x) => x.totalSpan.inMicroseconds / 1000).reduce(math.max);
  return RunStats(t.length, done, fps, gap, worst);
}

double median(List<double> v) {
  if (v.isEmpty) return double.nan;
  final s = [...v]..sort();
  final m = s.length ~/ 2;
  return s.length.isOdd ? s[m] : (s[m - 1] + s[m]) / 2;
}

String f1(double v) => v.isNaN ? '-' : v.toStringAsFixed(1);

/// What the board lets the benchmark do.
abstract class BenchHost {
  Future<void> setSkinFor(String id);
  Future<AnimRun> benchOpen(int i);
  Future<AnimRun> benchClose();
  void benchStatus(String? text);
  BuildContext get benchContext;
}

Directory dataDir() {
  final base = Platform.environment['LOCALAPPDATA'] ?? Directory.systemTemp.path;
  return Directory('$base${Platform.pathSeparator}NitpickFlutterPrototype')..createSync(recursive: true);
}

/// launch to a usable window, kept per launch so five launches give a median
class Startup {
  static double? firstFrameMs, shownMs;
  static Future<List<double>> record() async {
    final ms = math.max(firstFrameMs ?? 0, shownMs ?? 0);
    final f = File('${dataDir().path}${Platform.pathSeparator}startup-times.txt');
    final old = f.existsSync() ? f.readAsLinesSync().map(double.tryParse).whereType<double>().toList() : <double>[];
    if (ms > 0) {
      old.add(ms);
      f.writeAsStringSync('${old.map(f1).join('\n')}\n');
    }
    return old;
  }
}

int folderBytes(Directory d) {
  var n = 0;
  for (final e in d.listSync(recursive: true, followLinks: false)) {
    if (e is File) n += e.lengthSync();
  }
  return n;
}

bool get impellerOn => ui.ImageFilter.isShaderFilterSupported;

class Bench {
  final BenchHost host;
  final bool quick; // a short run, for checking the benchmark itself works
  Bench(this.host, {this.quick = false});
  int get opens => quick ? 1 : 7;
  int get idleWindows => quick ? 1 : 5;
  int get resizes => quick ? 2 : 15;
  final out = StringBuffer();

  void _line(String s) => out.writeln(s);

  Future<(double, double, double, double)> _idle() async {
    // 5 windows of 2 s, nothing touched; the looping animations run
    final cpu = <double>[], ws = <double>[], priv = <double>[], fps = <double>[];
    for (var k = 0; k < idleWindows; k++) {
      final t0 = Win.times(), n0 = Win.now(), f0 = frameNow();
      await Future.delayed(const Duration(seconds: 2));
      final t1 = Win.times(), n1 = Win.now(), f1 = frameNow(), m = Win.memory();
      if (t0 != null && t1 != null && n0 != null && n1 != null) cpu.add((t1.$2 - t0.$2) / (n1 - n0) * 100);
      if (m != null) {
        ws.add(m.$1 / 1048576);
        priv.add(m.$2 / 1048576);
      }
      fps.add((f1 - f0) / 2);
    }
    return (median(cpu), median(ws), median(priv), median(fps));
  }

  Future<List<double>> _resize() async {
    if (await windowManager.isMaximized() || await windowManager.isFullScreen()) return [];
    final base = await windowManager.getSize();
    final lat = <double>[];
    // ignore: use_build_context_synchronously
    final view = View.of(host.benchContext);
    for (var k = 1; k <= resizes; k++) {
      final want = Size(base.width + (k.isOdd ? 24 : -16), base.height + (k.isOdd ? 16 : -12));
      final before = view.physicalSize;
      final t0 = Timeline.now;
      unawaited(windowManager.setSize(want));
      int? frame;
      for (var j = 0; j < 30 && frame == null; j++) {
        await SchedulerBinding.instance.endOfFrame;
        if (view.physicalSize != before) frame = frameNow();
        SchedulerBinding.instance.scheduleFrame();
      }
      final tDart = Timeline.now;
      if (frame != null) {
        final t = await FrameLog.i.wait([frame]);
        if (t.isNotEmpty) {
          final fin = t.first.timestampInMicroseconds(ui.FramePhase.rasterFinish);
          lat.add((FrameLog.i.clockOk ?? false) ? (fin - t0) / 1000 : (tDart - t0) / 1000 + t.first.rasterDuration.inMicroseconds / 1000);
        }
      }
      await Future.delayed(const Duration(milliseconds: 120));
    }
    await windowManager.setSize(base);
    return lat;
  }

  Future<String> run() async {
    FrameLog.i.probe();
    await Future.delayed(const Duration(milliseconds: 600));
    final views = ui.PlatformDispatcher.instance.views;
    final v = views.isEmpty ? null : views.first;
    final disp = v?.display;
    _line('NITPICK FLUTTER PROTOTYPE - BENCHMARK');
    _line('Date: ${DateTime.now().toIso8601String().substring(0, 19)}');
    _line('Windows: ${Platform.operatingSystemVersion}');
    _line('Renderer: ${impellerOn ? 'Impeller (GPU)' : 'Skia (Impeller is NOT active)'}');
    if (disp != null) {
      _line(
        'Display: ${disp.size.width.round()} x ${disp.size.height.round()} px, scale ${(disp.devicePixelRatio * 100).round()}%, ${disp.refreshRate.round()} Hz',
      );
    }
    if (v != null) {
      _line('Window: ${v.physicalSize.width.round()} x ${v.physicalSize.height.round()} px');
    }
    _line('Frame clock check: ${FrameLog.i.clockOk == true ? 'ok (times are engine frame times)' : 'not aligned (times from the app side, slightly higher)'}');
    _line('');
    for (final id in ['glass', 'neon']) {
      final name = id == 'glass' ? 'IRIS VALMONT' : 'NYX ARAI';
      host.benchStatus('Benchmark: $name, settling...');
      await host.setSkinFor(id);
      await Future.delayed(const Duration(seconds: 2));
      host.benchStatus('Benchmark: $name, idle cost (10 s)...');
      final idle = await _idle();
      final runs = <RunStats>[];
      for (var k = 0; k < opens; k++) {
        host.benchStatus('Benchmark: $name, opening a watch ${k + 1} of $opens...');
        final r = await host.benchOpen(k % 10);
        await Future.delayed(const Duration(milliseconds: 400));
        final st = await measure(r);
        if (st != null) runs.add(st);
        await host.benchClose();
        await Future.delayed(const Duration(milliseconds: 600));
      }
      host.benchStatus('Benchmark: $name, resizing...');
      final rs = await _resize();
      _line('== $name ==');
      _line('Opening a watch (median of ${runs.length}):');
      _line('  frames drawn ............ ${f1(median(runs.map((r) => r.frames.toDouble()).toList()))}');
      _line('  click to finished ....... ${f1(median(runs.map((r) => r.clickToDoneMs).toList()))} ms   (the animation is 260 ms)');
      _line('  frames per second ....... ${f1(median(runs.map((r) => r.fps).toList()))}');
      _line('  worst gap between frames  ${f1(median(runs.map((r) => r.worstGapMs).toList()))} ms');
      _line('  worst single frame ...... ${f1(median(runs.map((r) => r.worstFrameMs).toList()))} ms to build and draw');
      _line('  every run (frames / ms) . ${runs.map((r) => '${r.frames}/${r.clickToDoneMs.round()}').join('  ')}');
      _line('Idle, looping animations on (median of $idleWindows x 2 s):');
      _line('  CPU ..................... ${f1(idle.$1)}% of one core  (${f1(idle.$1 / Platform.numberOfProcessors)}% of all ${Platform.numberOfProcessors})');
      _line('  memory .................. ${f1(idle.$2)} MB working set, ${f1(idle.$3)} MB private');
      _line('  frames drawn while idle . ${f1(idle.$4)} per second');
      _line('Resizing (median of ${rs.length} steps):');
      _line(
        rs.isEmpty
            ? '  skipped: the window is maximised'
            : '  resize request to frame drawn at the new size: ${f1(median(rs))} ms (worst ${f1(rs.reduce(math.max))} ms)',
      );
      _line('');
    }
    await host.setSkinFor('glass');
    final st = await Startup.record();
    final last = st.length > 5 ? st.sublist(st.length - 5) : st;
    _line('== BOTH ==');
    _line(
      'Startup, launch to usable window: this launch ${f1(st.isEmpty ? double.nan : st.last)} ms; median of the last ${last.length} launches ${f1(median(last))} ms',
    );
    _line('  (close and reopen the prototype 5 times, then run this again, for a 5-launch median)');
    final dir = File(Platform.resolvedExecutable).parent;
    _line('Installed size: ${f1(folderBytes(dir) / 1048576)} MB  (${dir.path})');
    _line('');
    _line(
      'How these were taken: frames and their times come from the Flutter engine\'s own frame timings for exactly the frames the animation produced; "click to finished" runs from the moment the open was asked for to the moment the last frame finished drawing. Idle CPU and memory come from Windows (GetProcessTimes, GetProcessMemoryInfo) over five 2-second windows with nothing touched. Resizing is the window being resized by the app itself (no mouse), timed to the first frame drawn at the new size.',
    );
    final text = out.toString();
    final stamp = DateTime.now().toIso8601String().substring(0, 19).replaceAll(':', '').replaceAll('-', '').replaceAll('T', '-');
    final file = File('${dataDir().path}${Platform.pathSeparator}benchmark-$stamp.txt');
    file.writeAsStringSync(text);
    host.benchStatus(null);
    return '$text\nSaved to ${file.path}';
  }
}

/// the results, over everything
class ResultsPanel extends StatelessWidget {
  final String text;
  final Skin s;
  final VoidCallback onClose, onCopy;
  const ResultsPanel({super.key, required this.text, required this.s, required this.onClose, required this.onCopy});
  @override
  Widget build(BuildContext context) {
    final st = saira(13, FontWeight.w400, 1.5, 0, s.txt, tabular: true);
    Widget btn(String t, VoidCallback f) => GestureDetector(
      onTap: f,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        decoration: BoxDecoration(color: gray0, borderRadius: BorderRadius.circular(10)),
        child: Text(t, style: saira(15, FontWeight.w600, 1, 0, black)),
      ),
    );
    return Center(
      child: Container(
        width: 900,
        constraints: const BoxConstraints(maxHeight: 760),
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: gray8,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: gray6),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Benchmark results', style: saira(18, FontWeight.w700, 1.3, 0, s.txt)),
            const SizedBox(height: 16),
            Expanded(
              child: SingleChildScrollView(child: Text(text, style: st)),
            ),
            const SizedBox(height: 16),
            Row(mainAxisAlignment: MainAxisAlignment.end, children: [btn('Copy all', onCopy), const SizedBox(width: 8), btn('Close', onClose)]),
          ],
        ),
      ),
    );
  }
}
