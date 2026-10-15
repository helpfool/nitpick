# Nitpick — Flutter prototype

A throwaway build that answers one question: would Nitpick's board, rebuilt in
Flutter on Windows, look the same and run properly at 4K? It is not the product
and is never released.

It draws the board, ten fake watches, the open-a-watch animation and the two
looping animations, in Iris Valmont and Nyx Arai, with every value copied from
`web/tokens.css`, `web/style.css`, `web/skins.js` and `web/nit-shape.js`.

- **S** switches skin, **B** runs the benchmark, **Esc** closes an open watch.
- `NitpickFlutterPrototype.exe --bench` runs the benchmark on launch.
- It writes only to `%LOCALAPPDATA%\NitpickFlutterPrototype` (benchmark results
  and launch times), never to Nitpick's own folder.

Built by `.github/workflows/flutter-prototype.yml` on the `flutter-prototype`
branch only.
