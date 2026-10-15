// What the process costs, straight from Windows (kernel32), for the benchmark.
import 'dart:ffi';
import 'dart:io';

import 'package:ffi/ffi.dart';

typedef _TimesC = Int32 Function(IntPtr h, Pointer<Uint64> c, Pointer<Uint64> e, Pointer<Uint64> k, Pointer<Uint64> u);
typedef _TimesD = int Function(int h, Pointer<Uint64> c, Pointer<Uint64> e, Pointer<Uint64> k, Pointer<Uint64> u);
typedef _NowC = Void Function(Pointer<Uint64> t);
typedef _NowD = void Function(Pointer<Uint64> t);
typedef _MemC = Int32 Function(IntPtr h, Pointer<Uint8> pmc, Uint32 cb);
typedef _MemD = int Function(int h, Pointer<Uint8> pmc, int cb);

class Win {
  static final bool ok = Platform.isWindows;
  static final _k = ok ? DynamicLibrary.open('kernel32.dll') : null;
  static final _times = _k?.lookupFunction<_TimesC, _TimesD>('GetProcessTimes');
  static final _now = _k?.lookupFunction<_NowC, _NowD>('GetSystemTimePreciseAsFileTime');
  static final _mem = _k?.lookupFunction<_MemC, _MemD>('K32GetProcessMemoryInfo');
  static const _self = -1; // GetCurrentProcess()

  /// (process created, cpu used) in 100ns units
  static (int, int)? times() {
    final f = _times;
    if (f == null) return null;
    final p = calloc<Uint64>(4);
    try {
      if (f(_self, p, p + 1, p + 2, p + 3) == 0) return null;
      return (p[0], p[2] + p[3]);
    } finally {
      calloc.free(p);
    }
  }

  /// now, as a FILETIME (100ns units)
  static int? now() {
    final f = _now;
    if (f == null) return null;
    final p = calloc<Uint64>();
    try {
      f(p);
      return p.value;
    } finally {
      calloc.free(p);
    }
  }

  /// (working set, private bytes) in bytes
  static (int, int)? memory() {
    final f = _mem;
    if (f == null) return (ProcessInfo.currentRss, 0);
    final p = calloc<Uint8>(80);
    try {
      p.cast<Uint32>().value = 80;
      if (f(_self, p, 80) == 0) return (ProcessInfo.currentRss, 0);
      return ((p + 16).cast<Uint64>().value, (p + 72).cast<Uint64>().value);
    } finally {
      calloc.free(p);
    }
  }

  /// milliseconds from process start to now
  static double? sinceStart() {
    final t = times(), n = now();
    if (t == null || n == null) return null;
    return (n - t.$1) / 1e4;
  }
}
