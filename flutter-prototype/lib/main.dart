// Nitpick, Flutter prototype: the board, the watches and the open-a-watch
// motion, to compare with the WebView2 app at 4K. Not the product.
import 'package:flutter/widgets.dart';
import 'package:window_manager/window_manager.dart';

import 'bench.dart';
import 'board.dart';
import 'winapi.dart';

const title = 'Nitpick — Flutter prototype (not the real app)';

Future<void> main(List<String> args) async {
  WidgetsFlutterBinding.ensureInitialized();
  await windowManager.ensureInitialized();
  const options = WindowOptions(
    size: Size(1500, 940), // nitpick.py create_window
    minimumSize: Size(1000, 640),
    center: true,
    title: title,
    titleBarStyle: TitleBarStyle.hidden,
    windowButtonVisibility: false,
    backgroundColor: Color(0xFF010409),
  );
  windowManager.waitUntilReadyToShow(options, () async {
    await windowManager.show();
    await windowManager.focus();
    Startup.shownMs = Win.sinceStart();
  });
  runApp(
    WidgetsApp(
      title: title,
      color: const Color(0xFF010409),
      debugShowCheckedModeBanner: false,
      textStyle: const TextStyle(fontFamily: 'Saira'),
      builder: (context, _) => Nit(autoBench: args.contains('--bench') || args.contains('--bench-quick'), quick: args.contains('--bench-quick')),
    ),
  );
}
