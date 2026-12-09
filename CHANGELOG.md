# Changelog

This file is the only place release notes are written. `worker/build.py` turns
it into `notes.json` next to the download page, and the app reads them from
there, so publishing a version publishes its notes with it.

One `## x.y.z — a short title` heading per release, newest first, then plain
bullets. Anything above the first heading is ignored.

## 2.23.1 — Your own region

- Finding a game in the welcome now searches the Steam store for your
  own region, set by Windows, instead of the US store for everyone.
- Dates in your list of past watches follow your own system's format.
- Every version is now also published on GitHub, with its SHA-256, so
  the download can be matched to the source it was built from.

## 2.23.0 — Screens that fit, and an honest day

- An empty board says what it is for, with Add A Watch and Run Setup
  Again. Route and the Watches window no longer offer things that are not
  there.
- Paused is said in words over the board, with Resume Testing, and a
  window that reloads while paused still names every watch.
- Last 24 Hours is kept on this PC, so it survives closing Nitpick, and
  Reset Stats no longer wipes it.
- Route labels its columns, and a router that answers in under a
  millisecond shows "<1ms" instead of "--".
- The open watch and the sidebar's windows grow with the window, so at 4K
  they are no longer small islands. Settings is as tall as the page it
  shows.
- The board's watches no longer carry LOCAL, PING and the like; those are
  shown in an open watch.
- The welcome: I Play From Earth is the way through (the planets are still
  there for fun), the country Windows is set to comes first, the Steam
  relay names only the games you picked, each step's question stays in
  view at the smallest size, and a game whose picture will not load shows
  its name.
- Speed Test, before a test, says what each use needs instead of the same
  sentence four times.
- Every Check's terminal no longer has window dots that look like buttons.
- Appearance is hidden until it is unlocked.

## 2.22.0 — One of each thing

- One name for each thing. The open watch's live view of every step is
  called Route, as in the sidebar, and the three-pass look is
  Traceroute. Every screen is called what its sidebar entry says, and
  Release Notes is What's New wherever it appears.
- One way to ask before something cannot be undone: a small window with
  the action and Cancel, like Quit. Removing a watch, removing several,
  resetting stats and quitting all ask this way.
- Remove is the word everywhere; nothing says Delete.
- Every time is shown the way Windows shows the time.
- Every screen opens with the same head: its icon, its name and what it
  is for. Every set of tabs looks the same, Settings included.
- Headings are in Title Case everywhere, and no text is smaller than
  11 pixels.
- Switches are plainly on or off.
- Edit has the same fields, names, order and help as Add.
- Summaries sit right under what they sum up. Your PC's note on what to do
  is no longer red, and Steam's answer times are no longer red when every
  service answered.
- Clearer words in Live Events and elsewhere: "came back after 2 missed
  checks", "1 step", "Your Router". What's New says when it could not load
  the notes instead of saying there are none.
- Fixed from 2.21.0: a window's glass sat a little above the window, so
  the buttons at its foot hung below it.

## 2.21.0 — Depth, and only promises it keeps

- Opening a watch or any window now pushes the board back a little as it
  darkens, so what opens comes forward from it.
- An open watch's menu slides in from the right. The watch steps aside,
  sits back and dims, and the board behind goes darker again.
- Windows and an open watch open below the bar at the top, so the five
  icons there never sit on a window's own close button, even at the
  smallest size.
- Your PC now really checks all five things on Windows: memory speed and
  how many sticks, background apps and overlays, the power plan and power
  mode, the shader cache, and free space. Each says what to do if it needs
  doing.
- A watch you typed in yourself that has never answered shows as a
  problem, in red and in Live Events, and says to check the address.
- The welcome, About and the Edit window no longer promise a plain-words
  verdict the board does not give.

## 2.20.0 — One menu, five icons that always answer

- An open watch no longer carries a row of icons in its corner. One small
  three-dot icon sits there instead. Rest the pointer on it, or press it,
  and a small window comes forward over the watch with Close, Edit, Turn
  Alerts Off (or On), Download JSON and Delete, each with its name. The
  watch sits back and dims while it is open.
- The camera that saves a picture of the window has moved to the top right,
  beside mute. Those two and minimise, maximise and close now work whatever
  is open: a watch, any screen, About, Settings or any other window.

## 2.19.1 — The memory fix, guarded

- A new version of Nitpick can no longer be built if the memory fix from
  2.19.0 stops taking hold, so the leak cannot come back with an update.
- Nitpick's memory record now says whether the fix is on, and its log
  says so plainly if it ever is not.

## 2.19.0 — Memory that stays put

- Nitpick no longer grows the longer it is open. The engine under the
  window kept a copy of every answer the page fetched, a few every second,
  for as long as the window was open: over a hundred megabytes an hour of
  use. Nothing asks for those copies now, so none are kept.
- Nitpick records its own memory once a minute: every process, what
  Windows counts for it, its graphics memory, and the page's own counts.
  The record is memory.jsonl in Nitpick's data folder, the last few days
  of it.

## 2.18.0 — Four screens drawn again

- Packet Size answers one question first, in a sentence: does every packet
  your games send get through in one piece? Under it, the biggest size that
  does and what to do about it. Beside it, the sizes lines usually have,
  from full size down, each with its cause, and yours placed among them.
  It tests against a watch outside your house, or Cloudflare, and you can
  pick another.
- What's Online has no tabs. Games and game services stand on the left,
  everything else on this PC on the right, each program a row that opens
  to show its connections. What you play starts open; the rest starts
  folded.
- Keep Watching draws what it watches: this PC, your internet connection
  and the internet, with the connection named on the line and coloured by
  how it is doing. Every heading names it and asks the question its number
  answers.
- The welcome's games: the most played sit in one row you scroll sideways
  with the mouse wheel; search sits under it and its results under that,
  so you can pick from either; what you have chosen shows as chips at the
  top, each one a press away from being taken out.

## 2.17.0 — Lighter on memory, saving in one press, and a close that asks

- While a game fills the screen in front of it, Nitpick gives back about
  half of the memory it holds, and takes it again the moment you come back
  to it.
- It also holds about a third less graphics memory while it sits open: the
  charts no longer pull every watch into layers of their own or need a
  clipped copy of each watch, nothing is kept for a background that is not
  there, and screens you have left let go of their charts.
- Dragging the window to size keeps its glass the whole way: no solid layer
  under the watches, and no line along the edge as it grows.
- Stopping Keep Watching stops everything on it, the charts included.
- In Game Servers, a service that gives no answer says so in a size that
  fits its tile, clear of its mark.
- Deleting a watch: the note that offers it back now takes the bin's place,
  and picking up another watch turns it back into the bin at once, so you
  can delete one after another. Watches deleted together come back together
  with one Undo.
- Saving is two icons and asks nothing. On the board, a camera saves a
  picture of the whole window to your desktop. In an open watch, on Live
  Events and on Speed Test, a JSON icon saves that log to your desktop.
  Pictures of charts and PDFs are gone.
- Updates have moved to a new General page in Settings. About keeps your
  version, Nitpick's links and its credits.
- About no longer lists the easter egg. It is still there to find.
- The window's close button asks first, the same as Quit. Press it again
  while it asks and Nitpick closes.
- In an open watch, the slow line shows its value as soon as you point at
  it, in the same place it stays while you drag it.
- Live Events' tabs sit above the events they filter.
- Hovering an address says it can be copied with a click.
- The watch that follows Valve's fastest relay is now called Your Steam
  Relay, like Your Router; relays added from Game Servers are named by
  their city.
- The welcome screen lost the frames around its planets, countries and
  choices: a picked planet is ringed and a picked country filled, as before.

## 2.16.0 — Every sidebar item is a screen of its own

- Live Events, Speed Test, Packet Size, Route, Last 24 Hours, Game Servers,
  What's Online, FPS, Your PC and Under The Hood each open as a full screen
  in the board's place, beside the sidebar. One shows at a time. Board, at
  the top of the sidebar, brings your watches back; Nitpick opens on them.
- Each screen is laid out for the room it has: side by side when the window
  is wide, one column when it is not.
- Route has its own list of your watches: pick one and it follows the way
  to it. An open watch's Each Step Live tab still does the same.
- Your PC shows every check with its reason and exactly what to do.
- About, Settings and What's New still open as windows, and an open watch
  still opens over whatever screen is showing.

## 2.15.0 — Solid glass, a rim for an edge, and a preview that shows the window

- Only your desktop shows through Nitpick, and only behind the whole
  window, as a hint. The sidebar, the watches, every window and an open
  watch are solid and never show the rest of Nitpick through themselves,
  so nothing flashes behind a watch as it opens.
- The sidebar is solid whether it is folded, slid out or pinned.
- Watches, windows and the sidebar have no border any more. A thin rim of
  light inside the edge marks it instead. Hovering a watch only changes its
  colour. Buttons keep their edge.
- Hovering Nitpick in the taskbar shows the window as it looks, whether or
  not it is in front, with no loading picture.
- Growing the window by a corner no longer draws a line or a box across
  the watches.
- Nothing behind an open window is blurred any more; it only goes dark.

## 2.14.1 — A solid sidebar, and updates that wait for you

- The sidebar is solid again: the same colours, with nothing of the
  desktop showing through it.
- With Update By Itself on, a new version no longer reopens Nitpick.
  It downloads quietly and goes in when you close Nitpick; the next time
  you start it, it is the new version.

## 2.14.0 — Updates that tell you, one glass, and tabs in an open watch

- A new version now tells you by itself, at the top of the window. Nitpick
  asks for one when it starts and every few hours after, so a copy left
  running for days still hears of it.
- Update By Itself, in About, starts off. Turned on, Nitpick gets each new
  version and restarts into it by itself, never while a game is running.
- Every surface wears one glass and one colour: the watches, the sidebar,
  every window and an open watch, lighter at the top, with its grain back
  and a faint edge instead of a frame. The sidebar no longer changes colour
  when the pointer reaches it.
- The window keeps its background in the taskbar's preview, and growing
  the window by a corner no longer shows a darker box behind everything.
- An open watch has tabs: Chart, Each Step Live, Route, Packet Size and
  Every Check. The window stays the same size and needs no back button.
- Keep Watching in Speed Test is off whenever Nitpick opens.
- The readings at the top right are a little smaller, not bold, and have
  more room between them.
- In poster view the icons at the top no longer sit in a container.
- About is laid out again: your version, Nitpick and its easter egg, and
  what it is made with. It still fits the smallest window.
- There is one easter egg now, and it lives in About. Settings no longer
  has an Easter Eggs page.
- Settings' page titles no longer wear a button's edge.
- In the row layout the chart fades out over a longer distance.

## 2.13.1 — A new password for Appearance

- The Appearance tab has a new password, and it is accepted in any
  mix of upper and lower case.

## 2.13.0 — Route, FPS and Your PC in the sidebar, and a resize that follows you

- Route, FPS and Your PC each have their own place in the sidebar and
  open as windows of their own. Watch Each Step Live on an open watch
  opens Route.
- Under The Hood keeps four checks, Address Book, Steam Answers, Spikes
  and Connection, and its tabs now look like tabs.
- Steam's relays, ranked by your ping to each, are now in Game Servers,
  with the button to watch any of them.
- Dragging a corner of the window lays everything out again as you drag.
  The watches wait while the mouse is held and catch up when you let go.
- The watches and the sidebar sit a little raised, on a soft shadow.
- The option to check an open watch every 200 milliseconds is gone.
- Sidebar entries, links, the sidebar's pin and the time range on a
  watch's chart no longer wear a button's frame. The pin is just the pin.
- A watch's trash can turns red under the pointer, as Quit does.
- About no longer leaves a gap above its content, and still fits the
  smallest window.
- The pages an open watch opens are all one size, with the same margins,
  and its row of buttons always sits on one line.
- Keep Watching in Speed Test now says what it watches and what only it
  can tell you.
- In a small window the sidebar's icons sit exactly in the middle, and
  every entry fits.

## 2.12.0 — A welcome that asks about every planet, and finds your games

- No planet in the welcome is greyed out any more. Pick any of them and
  it asks where on it you are, or which of its moons, with one true
  thing about each place. Only then does it say Nitpick does not reach
  there yet, and how long one ping to Earth and back would take from
  there.
- Picking Earth moves the planets up smoothly, then the countries arrive.
- The country you pick is shown large, and clicking it lets you choose
  again. The country list keeps its edge while it fades at the top and
  bottom.
- Finding your games starts with search: look up any game, on Steam or
  in Nitpick's own list, and add as many as you like. Under it, twenty
  of the most played games on Steam, as large posters, to pick from too.
- Once you ask for the servers, the search and the posters fold away
  and the games you picked stay at the top, side by side, above the
  servers suggested for them.
- On a first run the last button reads Start Watching For Me.
- Opened again from About, anything already on your board is greyed out
  and says so.

## 2.11.0 — Live Events in the sidebar, and what can be clicked is plain

- What you can click has a visible edge, and the pointer turns into a
  hand over it. What only shows information has no edge, and nothing
  about it changes under the pointer, so the two are told apart before
  you move the mouse.
- One hover everywhere: whatever you can click lightens very slightly
  under the pointer, at once. Settings' tabs no longer slide; the one
  picked keeps that light.
- Windows and an open watch are solid: nothing shows through them, and
  they sit on a strong shadow. The screen behind them goes darker and
  softer than before.
- Opening a watch no longer flashes a picture behind it, and nothing is
  left in the place it came from.
- Live Events has left the board. It is a window of its own in the
  sidebar: the session's problems, recoveries and other changes, a
  filter, and every moment with what it means and the way to its watch.
  A count on its entry says what came in since you last looked.
- Download the whole log as a JSON file from Live Events, or one watch's
  log from that watch, under Save This Watch.
- A watch with little history shows a faint ghost of its chart where the
  line will be, so nothing moves when the data arrives.
- The light that follows the pointer across a window is much fainter.
- Quit is a plain entry until the pointer is on it, then it turns red.
- The padlock at the top of the sidebar is a pin: pushed in and lit
  while the sidebar is kept open, tipped over while it folds away.
- Starting a speed test no longer moves anything in its window.
- About fits the smallest window without scrolling.
- Appearance asks for a password while Nitpick is being tested.
- Fixed a copy of Nitpick that restarted itself (after an update, or
  when the PC was unplugged) sometimes failing with an error box.

## 2.10.2 — Moving the window keeps its content

- Fixed the window going empty while you drag it around by its header.
  Everything stays visible and in place for the whole move.

## 2.10.1 — Snapping fills the window, and Iris Valmont is all glass

- Snapping the window with Windows (to a half, a quarter, or the top to
  maximise, and dragging it back out) now fills the whole window. Before,
  the content could stay at its old size.
- Iris Valmont has no background picture any more. The window's own glass
  is the only thing behind the app, and the watches sit straight on it.

## 2.10.0 — Smooth resizing, real glass, no scrollbars

- Resizing the window follows the mouse. On a 4K screen it went from
  about 6 frames a second to about 90 in Iris Valmont and 75 in Nyx
  Arai, and the page now trails the window's edge by about 15 pixels
  instead of 65 to 75. While you drag, the watches keep their places and
  are laid out once when you let go.
- Iris Valmont's window is real glass: the desktop shows through it,
  blurred, and it stays glass when another window is in front.
- When Nitpick is behind another window or minimised, nothing in it
  moves, so the graphics chip has nothing to draw: about 1 frame a
  second instead of 130, and far less power while you play.
- No scrollbars anywhere. Whatever scrolls fades into its edge where
  there is more, and the wheel and keys scroll as before.
- An open watch is the same glass as every window, and Iris Valmont's
  watches have the same rounded corners at any size.
- Tooltips are Nitpick's own, in each character's look, and come up
  much faster.
- Live Events is a list of rows instead of separate boxes.
- The header's readings are now Running, Connected and Updated, and the
  running time counts the seconds.
- The sidebar lightens under the pointer, its descriptions are easier to
  read, and Quit stands apart.
- The buttons in an open watch are the same height as every other button.
- The watches sit a little closer together, and About is less cramped,
  with its columns lined up top and bottom.

## 2.9.0 — The fast graphics chip, and glass without shadows

- When the PC is plugged in and has a second, faster graphics chip,
  Nitpick now draws on it. Opening a watch freezes about half as long
  and draws two to three times as many frames. On battery it
  stays on the built-in chip; unplugging restarts Nitpick onto it, with
  the window where it was.
- With a watch or a window open, the moving background now waits, so
  the board stays smooth however many watches you have.
- Opening something only darkens what is behind it. Nothing shrinks.
- Iris Valmont: no shadows anywhere. Buttons, boxes and tabs light their
  edge when the pointer is on them. Watches are rounded like the sample
  in Appearance, at any size.
- Nyx Arai: brighter, even glows, and titles glow and flicker more.
- Theodore Blackwell: the YOURS badge is easy to read.
- "Running For" is back in the header. On a narrow window the header
  gives things up one at a time, and Watches keeps its name.
- A saved chart is exactly the chart on screen when you pressed save.
- In the row layout, tags sit under the name and address.
- The sidebar's keep-open button is a padlock, open or shut, and the
  highlight behind a sidebar item has even space on both sides.
- Settings tabs: the marker follows the pointer and settles back on the
  open tab.
- About: a tighter foot, with the credits set apart.
- Every watch name and group name has each word capitalised.

## 2.8.0 — Smooth with a watch open, and a cleaner header

- With a watch or a window open, Nitpick now runs smoothly on large
  screens. The darkened background behind it is drawn once instead of
  being blurred again many times a second. Iris Valmont and Nyx Arai
  went from about 20 frames a second to over 100 on a 4K screen.
- Iris Valmont's windows (Settings, About and the rest) are frosted the
  same way, once, and look exactly as before.
- The header is simpler. The status tag and its line are gone. Watches
  and its plus come first, then the buttons for the board; how you are
  connected and when the numbers last moved sit on the right, by the
  mute button.
- You can drag the window by any part of the header that is not a
  button, its words included.

## 2.7.2 — No more flicker

- Fixed the whole window blinking every few seconds, as if everything
  shrank into the top-left corner for an instant and snapped back. It
  happened while the pointer rested on a watch, even without moving.
  Nothing on screen moves now while the app sits idle.

## 2.7.1 — Updates that survive a dropped connection

- If the connection drops while an update downloads, Nitpick keeps what
  already arrived and carries on from there, instead of starting over.
  It tries up to five times, waiting a little longer each time, and says
  on screen that it is trying again.
- If it still cannot finish, it says so plainly and keeps what arrived,
  so Try Again picks up where it stopped.
- If a newer version is published while a download is half done, the
  half is thrown away and the new version is fetched whole, so two
  versions are never mixed.
- Every download is checked against the fingerprint on the download page
  before it can be installed. Anything that does not match is thrown away.
- Nitpick now asks helpfool.dev/nitpick directly. The old address still
  works, so earlier versions keep updating.

## 2.7.0 — Smoother on large screens

- The soft background behind the watches is blurred once, when it loads or
  the window's size settles, instead of on every frame. It looks the same.
- Iris Valmont's glass sidebar, watches, Live Events column and status tag
  show the background already frosted, instead of frosting it again on
  every frame. They look the same; while the sidebar opens over the board,
  or a watch is picked up or gathered in poster view, the glass frosts live
  as before.
- Opening and closing a watch is drawn with movement alone: the card is
  carried from its place and grows into the open one, and the darkened
  board behind it is a picture blurred once that fades in.
- Nyx Arai's lit words buzz exactly as before, but only the moment of the
  buzz is drawn, so nothing runs in between.
- While the window is moved or resized, the never-ending animations hold
  still and the charts, the board and the background catch up once, the
  moment the mouse is let go. The window is painted in the look's own
  background colour, so its edges never flash while it changes size.
- On a 4K screen, sitting still, the Keep Watching signal now draws about
  100 frames a second instead of 16 to 28, with the graphics chip about a
  third as busy as before.

## 2.6.3 — Quick again after switching windows

- After switching to another window and back, Nitpick could stay in its
  low-memory mode while it was in front, so every click had to wait for
  its memory to come back first. It now uses that mode only while its
  window is minimised, and leaves it the moment the window is back.

## 2.6.2 — Everything in its place, and less memory in the background

- Under The Hood, Address Book: each address your PC is pointed at is on a
  line of its own, instead of drawn on top of the others.
- In a narrow window the status at the top keeps its symbol and gives up its
  words first, so the mute button and the window buttons always stay in
  view. The line beside it ends in an ellipsis when it is cut short, and
  pointing at it shows all of it.
- Packet Size opens at the same size as the sidebar's other windows, from a
  watch too, and its Closest To Yours tag sits inside the size it marks.
- Your Last 24 Hours says it is still collecting, and to check back in an
  hour, until its first hour is done.
- In the Watches window every heading sits exactly over its column.
- Add Something To Watch: Valve's relays for CS2 and Dota 2 are grouped by
  part of the world, the nearest first, with more room between the rows.
- Release notes are in larger type, with space between them.
- Lucien Charbonneau's and Theodore Blackwell's windows space their lines
  like every other character's, so a page that fits elsewhere fits there
  too, and their speed dials show fewer numbers so they never crowd.
- While its window is minimised or behind other windows, Nitpick asks
  Windows' web engine to use less memory, and the normal amount again when
  you come back. Nothing on screen changes.
- With sound muted, Nitpick no longer starts the engine's audio service.

## 2.6.1 — Only Nitpick in its window, and watch corners that fit

- Nothing of Windows' own window shows any more: its minimise, maximise and
  close buttons no longer show faintly through Iris Valmont's glass, there
  is no strip of frame round the app and no light border on it, in any
  character. The app fills the window edge to edge, with Windows' own round
  corners, shadow and glass.
- Every edge and corner of the window resizes it.
- Iris Valmont's watches have their character's own corner again, the same
  at any window size, so a name never pokes out past it.
- Restored from the taskbar, the window keeps its size, and it always shows
  the app instead of, now and then, an empty window.

## 2.6.0 — The header is the window, real glass, and a speed dial

- Nitpick's window has no Windows title bar any more: the header is the
  title bar. Drag it to move the window, double-click it to maximise, and
  right-click it for the window menu. Minimise, maximise and close sit at
  its far right, and pointing at maximise opens Windows' snap layouts.
- In Iris Valmont the window is real glass over your desktop, with a soft
  shadow around it. Where Windows can't do glass, it is solid instead.
- Every Windows icon is now Nit's body on a clear background, with the same
  room around it at every size.
- The status tag in the header and the alerts that slide in wear each
  character's look. Every alert has a symbol for its kind, a title, and a
  second line under it.
- Titles are capitalised everywhere, Live Events opens with everything
  shown, and pressing a scrollbar never picks up a watch or a panel.
- The sidebar is a panel of its own, with the same surface, edge, corners
  and shadow as the panels on the board, in every character.
- The board is lined up: watches share one gap and one edge, and in rows the
  tags stack, the long ones fade out, and switching between grid and rows
  ripples across the board.
- A watch you pick up lifts on one smooth curve while the others tremble,
  and the background behind the watches is blurred to colour and light.
- The speed test has a live dial, a loaded latency reading, four ratings
  (browsing, gaming, streaming and calls) with the sources they come from,
  your best results, a history kept for good, and a summary you can share.
- About gives its live line a strip of its own, so nothing sits on it.
- Appearance previews a character while you point at it. Alerts now reads at
  a glance: what alerts you and how, in one line, then a row for each kind.
- Easter Eggs holds twenty, numbered, with a riddle for each locked one and
  a button to start the hunt again.
- Iris Valmont's corners and buttons are rounder and quieter, Nyx Arai's
  neon glows and buzzes like the real thing, the heavy dim keeps shapes
  only, and loading placeholders shimmer.
- Code and styles nothing used any more are gone.

## 2.5.0 — Under The Hood in the sidebar, a bin, and pages redone

- Under The Hood is now an ordinary item in the sidebar. It opens a window
  with its eight checks as a row of tabs, and every page now says what that
  check is and when it is worth a look. Live Events is the one column left
  on the board.
- Live Events slides open and shut instead of being cut off, keeps its strip
  on its left wherever it stands, and folds without anything jumping across
  the screen.
- Every title is capitalised, on every word.
- The watches are a little smaller, with more room between them.
- In the row layout, three clicks gather the rows into one tidy column at the
  bottom left, all the same size.
- Hold a watch and a bin appears in the corner of the board. Drop the watch
  on it and it is deleted at once; Undo brings it back for a few seconds
  afterwards, history and all.
- Game Servers leads every tile with the service's own mark, large.
- The packet size test is redone: the answer first, where it sits between
  squeezed and full size, and four sizes you can press to test each one.
- Your Last 24 Hours names every hour as a time of day, ends at now, shows
  every watch together on one row, and reads out any hour you point at:
  its average, its worst, what was lost and how many checks that was.
- About gives Nit's eyes room to look about without being cut off, and they
  blink when you click. The page now fills its window evenly.
- Appearance shows every character at full strength, marks the one you wear
  on a lit ground, grows a character a little when you point at it, previews
  the chosen look underneath, and puts it on with one button at the bottom
  right.
- The speed test's watching sign now leads its name in the sidebar.
- Windows that load show the whole page from the first moment, and nothing
  moves when the numbers arrive.
- Every character's background now drifts, too slowly to notice, for under
  one percent of a CPU core.
- Iris Valmont is no longer flat: watches, rows, tiles and buttons stand on
  soft shadows, and a button you point at rises towards you.

## 2.4.2 — Every character's own background

- Lucien Charbonneau, Vera Brandt, Nyx Arai and Theodore Blackwell now each
  have a background of their own behind the app, like Iris Valmont: a Paris
  rooftop, a concrete city under a yellow sky, a neon city at night, and an
  old city in ink.
- Each background is dimmed by its own amount, so the watches, their
  numbers and the panels read clearly over every one.
- Nyx Arai can still put a game's poster in place of that background.
- Three clicks on an empty part of the board show the whole picture, in
  every character, in the grid and in rows.

## 2.4.1 — A flowing chart, characters whole, and faster windows

- At 200 ms the chart in an open watch now flows on smoothly, drawing the
  line in as each reading arrives, instead of moving in steps. Switching
  between one second and 200 ms still never jumps. It uses about 30% of one
  CPU core while it is on.
- Opening and closing watches is quick again in Nyx Arai's look. Every open
  dimmed the whole wall of glowing tubes through a filter, which made each
  frame of the animation slow; the wall now goes dark under one veil.
- Settings, Appearance shows each character whole, head to foot, with
  nothing behind them. The one you wear is in colour with a bar under its
  name; the one you click is shown beside its look before you confirm.
- Every character has a background of its own behind the app. Iris
  Valmont's is here now; the others arrive soon.
- The game posters now belong to Nyx Arai: pick a game there and its poster
  replaces Nyx Arai's own background.
- Three clicks on an empty part of the board now show the background in
  every character. In the row layout each row shrinks to its name and ping
  instead of piling up.
- In the row layout the tags sit under the address.
- Folded panels no longer show a selected tab or any counts, only each
  tab's dot.
- Nyx Arai: watches are pure glowing tubes with an even glow all round, the
  thing you picked lights up, the signs flicker more, an open watch is easy
  to read over a darkened wall, and the folded sidebar opens on a proper
  surface. The 1s / 200 ms switch's glow is no longer cut off.

## 2.4.0 — Five characters, a 200 ms view, and rows

- Nitpick's looks are now five characters: Iris Valmont, Lucien
  Charbonneau, Vera Brandt, Nyx Arai and Theodore Blackwell. Pick one in
  Settings, Appearance: you see the look first, and it only changes when you
  confirm.
- Iris Valmont brings a background of her own, a hall of crystal and violet
  light. Everything on top of it stays easy to read, and three clicks on an
  empty part of the board still show it whole.
- An open watch has a switch above its chart: one check a second, or one
  every 200 ms for a closer look. It starts at one second every time and
  goes back when you close the watch. The history and every number stay at
  one a second, so nothing is lost, and the chart never jumps when you
  switch. It costs about 12% of one CPU core while it is on. Connection
  watches stay at one second, because five connections a second can trip a
  server's limits and show losses that are not real.
- The board can show your watches as rows: one watch to a row, its numbers
  on the left and its live chart running in from the right. The new icon at
  the top right switches between rows and the grid, and Nitpick remembers.
- Leaving poster view, every watch goes back at once, quickly.
- Every look now reaches every corner: switches, the Watches window, the
  packet size test, Last 24 hours and loading placeholders, and a watch you
  pick up, all wear the look you chose.

## 2.3.0 — Watches, truer numbers, and Neon made of light

- The things on the board are called watches now, everywhere in Nitpick.
- The button at the top right is now Watches, in two halves. Watches opens a
  window with every watch in a list: its address, group, how it is tested,
  where slow starts, its ping right now and whether it may alert you, with
  edit and remove on each, a handle to drag them into a new order, and reset
  or remove for all of them at once. The plus beside it adds one straight away.
- Pings now match Windows' own ping. Every watch used to be checked at the
  same instant each second, so the checks queued behind each other on your
  line and most came back a few milliseconds late. They are spread across the
  second now. A reply under a millisecond reads <1, as ping writes it, and a
  connection check is timed by Windows itself.
- The speed test shows the speed your line keeps up: the average once the test
  has got going, not its best moment. Upload no longer counts data that was
  only queued to send, which made it read far too high on slower lines.
- Click any address, IP or link to copy it, wherever it is. A small note says
  Copied right beside it.
- Point at any chart to read it: the nearest real reading is marked, with its
  number and the time it was taken.
- Poster view always starts the same way: open panels fold first, then
  everything gathers. Three clicks in poster view put it back as it started,
  and the pile moves as one when a panel opens or folds. The icons at the top
  right sit on a plate of their own, so they read over any poster.
- Folding a panel is smooth again, and the watches make use of the room it
  gives them.
- Glass windows use the professional recipe: a lens of brighter glass round
  the edge, light along the top and bottom edges, and a cleaner frost.
- Neon is nothing but lit tube: no fills anywhere, and the charts are tubes
  too. Open a window or a watch and the rest of the wall goes dark; close it
  and the tubes come back on, a few of them stuttering.
- Ink writes everything in its own face.
- Doodle's folded sidebar has icons the right size again, and the speed test
  never cuts off its last rows.
- Settings always opens on its first page. Alerts uses the whole page, and the
  easter eggs have a page of their own, where every locked one has a riddle.
- Gone: the Chrome skin, the Motion switch (Windows' own animation setting
  still applies), the switch for watches giving when pulled, and the light
  mode button.

## 2.2.1 — Skins that cover everything, and the original posters

- Every skin now changes the whole app, not just the windows: the sidebar,
  both panels open or folded, every box small or open, the header, every
  window, button, field, menu, notice and tooltip, and all the text.
- Glass is frosted glass everywhere: boxes, panels, the sidebar and menus
  too, over your game's poster.
- Windows in Glass are glass from the first moment they appear. They no
  longer open solid and snap to glass a moment later.
- Skins keep their look whatever you do: hovering, picking a box up and
  dragging it, opening and closing a box, folding a panel, poster view, a
  box going slow or down. In Neon a dragged box stays lit.
- Nothing flickers, jumps or redraws after it appears when you switch skin,
  open a window or open a box. Doodle's hand-drawn lines are there from the
  first moment, at every size.
- Neon lights every word and icon, and now and then a different part of the
  screen misbehaves like a real neon sign: a word stutters, a letter drops
  out and comes back, an edge buzzes. Turning motion off in Accessibility
  stops it.
- The game themes show their original posters again, at the sharpest size
  Steam has them.
- In poster view the picture is shown clean, with nothing over it, finished
  with a faint line of light round its edge.
- In poster view, folding or opening a panel no longer throws the gathered
  boxes out of order.

## 2.2.0 — Six skins, glass windows, and easter eggs to find

- Six skins in Settings, Appearance, each a whole look: Glass (the one you
  know, now with frosted windows), Chrome, Doodle, Slab, Neon and Ink. Each
  is shown drawn in itself. Game posters belong to Glass, so they sit under
  it as Glass's own setting.
- Windows are frosted glass: the board and your game's poster stay visible
  through them, frosted at the top and clearer at the bottom. The coloured
  glows are gone. Asked by Windows for less transparency, they are solid.
- A game theme changes the background only. Windows, boxes, panels and the
  main button keep their own colours again.
- Poster view: the boxes gather at the bottom left, level with the panels'
  foot. Each panel stays on the side you put it. The pile opens smoothly
  under the pointer, the boxes go back quickly one after another, the front
  one first, and a double click on the poster brings everything back.
- While you hold a box out of the board, the others wiggle gently, like
  icons on a phone, until you put it down. The jolt is gone.
- In an open box, edit, alerts and remove stand in a column under close.
- The slow line drags down to 1 ms.
- See every check behaves like a real terminal: it follows the newest line,
  stays where you scrolled to while you read back, and never jumps to the top.
- Folded panels: a count sits on its icon as a badge, nothing shifts under
  the pointer, the icons line up with the fold button, and Under the hood no
  longer opens on hover. New moments slide into folded Live events.
- Settings has one Alerts page with the sounds in it: what alerts you, how it
  sounds, and every box as a chip you click to keep quiet.
- Motion is on by default; Accessibility has one Motion switch that turns
  every animation off.
- While Keep watching is on, a small signal sends out its waves on Speed
  test in the sidebar and in front of Keep watching in its window.
- Easter eggs: About shows how many you have found, and each one found
  explains itself and how to do it again. See the welcome again lives in
  About too.
- Game posters are sharper: 4K pictures where Steam has them.

## 2.1.0 — Poster view in its place, one zoom on a slider, and no motion if you want

- Holding a box to pick it up feels right again. Press and pull straight away
  and the box gives a few pixels and springs back; hold still for a moment and
  it creeps a little larger, then pops out in one quick burst. The other boxes
  now jump with it, clearly, as if the table took a knock.
- Poster view: the pile of boxes now stands right beside the two panels, level
  with their foot. Each box shows just its name, larger, and its ping; the
  tags come out when you point at the pile. A faint shadow shows how they sit
  on one another.
- Clicking the pile brings the boxes back one after another, the front one
  first, into the first place, and so on down the pile.
- Opening or closing the sidebar in poster view no longer scatters the piles.
  They follow the new width, and pointing or clicking works on them as before.
- The two panels in poster view overlap by at most half, so both stay readable.
- The zoom button in the header opens a small box with the same zoom slider a
  box has. Whatever you pick there, every box moves to it.
- Folded Live events: the time under each mark is the hour over the minute,
  and big enough to read. Hovering a mark no longer lights its background.
- Folded Under the hood opens a little, names and all, when you point at it.
  Its icons keep one size, rows no longer light up under the pointer, and the
  fold button stays at the edge in both states.
- The fold buttons, close buttons and every other icon button are one size,
  the size of the buttons at the top right. The folded panels are a little
  wider to match.
- The sidebar: larger icons, as tall as the two lines beside them, quieter
  lines under each name, and the What's new dot at the end of its row.
- Speed test: while Keep watching is on, a small live dot pulses beside Speed
  test in the sidebar and in front of Keep watching in its window.
- Windows over the app carry a soft, faint light in their background.
- Each game theme now also tints the window, the boxes and panels, and the
  main buttons with its own colour. What means good or bad never changes.
- Settings has an Accessibility section, with one switch for now: turn off
  every animation in Nitpick.
- Appearance in Settings fits without scrolling.
- A new version is no longer announced by a tab sliding in from the edge of
  the screen. About and the update offer still say so, as before.
- Anything Nitpick is waiting on now simply says what it is doing, in words.

## 2.0.1 — A clearer update check

- When Nitpick cannot reach the site to check for an update, the small note
  beside your version now says the check failed, instead of claiming it has
  not been checked yet. The line underneath still says what went wrong.

## 2.0.0 — Poster view, a fiery reset, and one zoom for every box

- Dragging to select text in a field no longer closes the window when you let
  go outside it. A window only closes when you click outside it to begin with.
- Text fields remember what you typed in them before and offer it back in a
  list drawn like the rest of Nitpick. The engine's own white autofill list is
  gone for good.
- Closing a box no longer makes its chart sit low and then jump into place.
  The chart stays put all the way back into the board.
- The board holds at most nine boxes. When it is full, Nitpick says so
  instead of adding another.
- Moving the mouse while you hold a box no longer cancels the lift. It pops
  out as usual and then comes to wherever your pointer is.
- With a game theme on, triple-click an empty spot to reveal the poster. Your
  boxes now stack neatly in the corner in your own order, each one's name and
  ping still showing, and Under the hood and Live events tuck in together
  too. Hover a pile to fan it out; click the boxes to bring everything back,
  or click the two panels to bring back just them. The poster sits softly
  blurred behind your boxes and turns sharp while you look at it, and the
  header slims down to the essentials.
- A new Reset stats button in the header. It asks first, right where you
  clicked; confirm and every box's old readings burn away, then fresh ones
  slide in from the right, every chart back to its last minute.
- A new button in the header puts every box on the same zoom at once, easing
  each chart there.

## 1.9.0 — Tidier panels, a quicker hold, and no box added twice

- A box is never added twice. Add an address you already watch, from Add a
  box, the welcome, a relay or a connection, and Nitpick tells you which box
  already has it instead.
- The welcome adds every box you ticked, all at once, including your closest
  Valve relay, and none of them can go missing if you add another straight
  after.
- In the welcome, planet names are larger, and going back to the countries
  no longer leaves you a button to press: picking a country moves on by
  itself.
- Iran is shown with the Lion and Sun flag.
- Under the hood and Live events fold to a slimmer strip that fits snugly
  around the fold button, and their titles line up with it.
- Under the hood's title fits, and its tabs read better: open, each shows its
  icon with the name beside it and its count at the end; folded, a larger
  icon with the count underneath.
- Folded Live events show each time and count small enough to fit under its
  mark.
- The sidebar's names are a little larger and no longer spill over.
- Dropdowns in the paste tab open downward and take your choice at once,
  without the menu sliding around.
- Add a box names its fields in plain words rather than capitals.
- The speed test switches to Keep watching, and back, with one plain button.
- About links to Nitpick's source code, with a button to copy the address.
- In the release notes, the lines either side of a version step aside while
  you hover it.
- Holding a box picks it up sooner, in well under a second, and it grows
  more clearly while you hold. Moving a panel still takes a full second's
  hold.
- In an open box, the slow line now really drags all the way down to 2 ms,
  and it sits back fainter on the small boxes.

## 1.8.0 — Panels side by side, a new welcome, and a speed test that stops

- Under the hood (the panel with the address book, routes, spikes and the
  rest) and Live events now stand side by side as two tall columns. Fold
  either one to a thin strip that still shows its counts and newest events,
  and hold one to move it to the left or the right of your boxes.
- Holding a box to move it: it grows clearly, a small wobble no longer
  cancels it, it pops out right under your mouse, and swapping places with
  other boxes is much easier. Add as many boxes as you like.
- In an open box, the slow line drags down to 2ms with the exact number
  following your mouse, and closing a box no longer makes its chart jump.
- See every check now looks exactly like ping running in a terminal.
- The speed test has a new layout, Stop really stops, and you can save a
  picture of a result. Keep watching has Start and Stop buttons and the
  same zoom slider as your boxes.
- Game servers worldwide shows just the number for each service, quickest
  first, and keeps checking only while it is open.
- The welcome is one page now: planet, country, then as many games as you
  play from a list of over a hundred, and the servers they use are added
  to the boxes you already have.
- Add a box is a proper button. It remembers everything you added before,
  suggests servers for your region, and has a scroll wheel for numbers.
- Every window from the sidebar opens at the same size, the sidebar has
  shorter names with a line under each, and dragging its edge folds it.
- About shows your connection live behind Nit, who now watches your mouse
  and blinks. The update offer links to what is new in that version.
- With a game theme on, triple-click an empty spot to pile your boxes in a
  corner and see the picture; one click brings them back.
- New, quieter sounds throughout (JC Sounds, CC BY 4.0), and Saira as the
  only font.

## 1.7.0 — Calmer sounds, panels you can move, and your games as themes

- The shading under each chart line is back, and on your boxes the chart
  now runs right to the edges. With the extra numbers on, the chart sits
  on a thin line with the numbers under it.
- Pick a time range in a box and it stays: the small box shows it too, and
  opening it again starts there.
- Hold a box: it grows gently for a second, then pops out so you can move
  it. Boxes no longer jump to other places on their own after a move.
- In an open box, drag the dashed "slow above" line up or down to change
  when it turns gold. The number shows as you drag.
- Edit, remove and close sit together in the top corner of an open box,
  and opening or closing one no longer jumps.
- Missed checks are wide marks again, and ones close together stay apart
  and say how many there were.
- Each box can be kept quiet: no alerts from it, from the bell on the box
  or in Settings. Mute at the top still silences everything.
- Very quiet sounds when you click, switch or move things. Settings has a
  new Sound page to turn them down or off.
- The packet size test, Your last 24 hours, Game servers worldwide (now
  with each service's logo) and Programs using your internet (it used to
  be called Apps online now) all have new layouts.
- The welcome: pick Earth and your country list slides in right away,
  untick any box you do not want, and anything it sets up is added to your
  boxes instead of replacing them.
- Game themes now show that game's own poster behind your boxes.
- The two panels at the bottom now stand on the right. Fold either one
  down to a strip, or hold its top and drag it anywhere.
- About has a working link to the website, with a copy button, and adding
  a box has one place to find things and a clearer way to paste an address.

## 1.6.1 — Charts that fit, and one Nitpick at a time

- The charts on your boxes, small and opened up, now fit inside their
  boxes. Nothing runs into the edges, and the shading under the line fades
  out instead of ending in a hard block.
- The numbers up the side of a chart are always round, like 50, 100 and
  150, and the line never gets flattened against the top.
- The word under the ping now matches what the chart shows: if replies
  went missing in the time you are looking at, it says how many.
- Two games had the wrong names: it is Warhammer: Vermintide 2, not Total
  War: Warhammer II, and DOOM: The Dark Ages, not DOOM Eternal. Fixed in
  the welcome and in the game themes, with the right pictures.
- Switching quickly between tabs, or between parts of a window, could
  leave an empty space or two things on top of each other. Fixed.
- Opening Nitpick twice no longer starts a second copy that fights the
  first one. It tells you Nitpick is already open. This is also why an
  update could fail to restart while two copies were open.
- Reset stats has left the sidebar; it is still in Settings.

## 1.6.0 — A real speed test, and a board that knows what you play

- New speed test. Download, upload and ping, plus how much your ping
  jumps while something else is downloading or uploading, and how many
  packets go missing. It tells you in plain words what your line is good
  for: gaming, watching streams and video calls. Pick 10 seconds, 20, 30
  or a minute. It replaces Lag under load.
- Keep watching: leave the speed test measuring quietly in the
  background for hours. It uses so little data no game will notice, and
  graphs your delay, how much it varies, and what gets lost on the way
  down and on the way up.
- First time you open Nitpick, it asks where you play from, which
  country, and which games. Your board then watches the servers those
  games actually use, instead of a generic list. You can see it again
  from Settings.
- New: Game servers worldwide. Twenty big game services, from Steam to
  PlayStation to Battle.net, checked from your PC right now, plus Valve's
  game servers around the world and your ping to each.
- Game themes: a faint touch of Halo, Doom, Cyberpunk and nine more
  behind the board. Nothing else changes.
- The boxes you start with no longer include anyone's own router
  address: Nitpick finds your router and your internet provider on your
  PC. A box that never answers, because it is blocked where you live,
  now says so in grey instead of looking broken.
- Hold a box for a second to pick it up and move it. The lock is gone.
- Clicking a box opens it noticeably faster. Its chart fits properly,
  goes back up to four hours, keeps small wobbles and big spikes both
  visible, and the zoom slider follows your mouse without lag.
- Alerts: each kind has its own switch for the note at the top and for
  its sound, and the bell is now a mute button for every sound.
- Nothing on the main screen moves or flashes on its own any more while
  you are only watching it.
- Release notes have their own window, and after an update a What's new
  item waits in the sidebar until you have read them.
- Calmer details everywhere: tabs that stay the same height, scrollbars
  that only show up when your mouse is there, windows that keep their
  size, a new About page, and fonts down to Saira, Barlow and Inter.
- Fixed: Battle.net boxes watched a door Battle.net never opens, so they
  always looked down.
- Nit, the little robot, is taking a break. He will be back.

## 1.5.1 — Updates that finish

- Fixed: choosing to restart into a new version closed Nitpick and nothing
  came back. The step that swaps the program file stopped before it did
  anything, every time, so the new version was never put in place.
- The new version now puts itself in place. It waits for the old one to
  close, swaps the file, starts, and checks that it is running before it
  calls the update done.
- If an update cannot finish, you stay on the version you had, it opens
  again, and Nit tells you why in plain words. When another program, like
  antivirus, is holding the file, it keeps trying for half a minute first.
- Every step of an update is written to update.log in the Nitpick folder in
  your app data, so a problem can be looked into later.
- On 1.5.0 or older, download this version from the site once. Those
  versions cannot install an update themselves. From 1.5.1 on, updating
  from inside the app works.

## 1.5.0 — Boxes that open up, and a chart you can send

- New colours for how things are going: cyan is fine, gold is slow, red is
  broken. They are easier to tell apart and look better side by side.
- Click a box and that same box grows into the big view. Everything it
  showed moves to its new place, the extra buttons and numbers open up
  around it, and closing shrinks it back into its spot.
- Every box now draws a line chart, the same one you see when it is open.
- How far back the chart goes is now just minutes. Dragging the slider,
  clicking the numbers under it and scrolling over the chart all move it
  the same smooth way.
- Save a chart as a picture or a PDF, from the new button in the big view.
  It explains itself: what was tested, the exact time it covers, what the
  line and the red bands mean, and how your PC was connected. Send it to
  your internet provider when something keeps going wrong.
- The ping number sits in the top right corner of each box. The name, how
  it is doing and what kind of box it is sit together on the left.
- The boxes have a bit more room between them.
- Moving boxes around is now a lock button: locked is normal, unlock it to
  drag the boxes, lock it again to keep the order. Dragging is calmer.
- You can remove a box straight from it: hover over it and click the bin.
  It asks first, right there in the box.
- Fixed: after adding a box, the events list could fill up with the same
  line twenty or thirty times. The events list will never show the same
  line twice in a row now, whatever happens.
- No more pointless scrollbars. Something only scrolls when it really does
  not fit, and when it does the scrollbar keeps a little space from what is
  next to it and gets bigger when your mouse is on it.
- Windows now change shape instead of closing and opening a new one when you
  go from one thing to another, like from a box to its route. Nothing jumps
  around before it changes any more.
- The tabs at the bottom always stay on one line. The ones that do not fit
  sit behind the last tab. Smoothness is now called FPS.
- The Connection tab finally shows how fast your link is, and tells you if a
  VPN is in the way, with what each thing means. Before, a PC with both a
  cable and Wi-Fi could be shown as Wi-Fi.
- The outline around a selected box in a form no longer sits in the wrong
  place or disappears when you click.
- Number boxes, drop-down lists and the little words under each field look
  like the rest of Nitpick. Drop-down lists open out of the box you clicked.
- Settings are reworded so they make sense at a glance. Resetting and
  removing things are four separate buttons, and each one tells you exactly
  what it will remove before it does anything.
- About has its own place in the sidebar. "Who your games talk to" is now
  "Game connections", "Reset the numbers" is now "Reset stats", and the top
  of the window says SOMETHING SLOW or SOMETHING DOWN instead of DEGRADED and
  OUTAGE.

## 1.4.0 — Numbers you can trust

- Nitpick could say a server was down while it was answering perfectly well.
  Google DNS was the usual victim: side by side with Windows' own ping, the
  old version lost about one ping in four that had in fact come back. That
  is fixed. Every check now waits up to four seconds for its answer, the
  same as Windows does, so a slow answer counts as slow and never as lost.
  Checked against Windows' ping again afterwards, the two agree.
- If a number ever looks wrong, open the box and press "See every check".
  It lists every check from the last 15 minutes: when it was sent, how long
  the answer took, and what happened.
- A box only turns "slow" when it has been slow three times running, not
  for one unlucky second.
- A much darker look. The window is close to black and everything sits on
  calm, dark greys that are easier to have beside a game for hours. Every
  piece of text was checked to stay clearly readable. Light mode is coming
  later.
- Simpler boxes. Each one now shows the name, the address, how it is doing
  and the ping, and the ping number is twice the size. The extra numbers
  (average, best, spikes and the rest) are one click away on the new icon at
  the top, and are laid out so it is obvious which number is which.
- Boxes fit themselves to the window. Make it smaller and they drop the
  extras on their own instead of cutting them off; long addresses no longer
  run into anything.
- When a box is down, its number turns red too, not just its label.
- Settings is sorted into clear groups, and About now lives with the
  version and the release notes.
- Alerts are rebuilt. Turn them all on or off, choose which kinds you want,
  and choose which ones make a sound. An alert is now a short line at the
  top of the window that goes away by itself. Nothing sits on your screen
  waiting to be closed.
- "Traceroute" is now "Show the route", and it is a picture, not a wall of
  text: every step between you and the server, named in words (your router,
  your internet provider, who owns the rest), with how long each one takes,
  and a plain sentence on top saying where the delay comes from.
- The graph in each box has a slider for how far back it goes, from one
  minute to an hour, and the mouse wheel over the graph zooms it smoothly.
- Clearer names for the tools: Lag under load, Packet size test, Your last
  24 hours, Who your games talk to.
- Everything moves smoothly now. Windows, panels and boxes slide and fade
  instead of jumping, and nothing flashes. If Windows is set to show fewer
  animations, Nitpick fades instead of moving.
- The game smoothness measurement works again, and it no longer leaves a
  file behind that can grow to hundreds of megabytes. When it stops, it
  stops completely.
- Two typefaces are gone because their numbers wobbled sideways as they
  changed. Saira is the default and Exo 2 is the other choice.
- Right click no longer explains things for now.

## 1.3.0 — You can see when it is working

- Every old spinning circle is gone.

## 1.2.1 — A window without a browser in it

- Nitpick draws its own window using the web engine Windows already has,
  instead of carrying one. The download is a fraction of the size.
- Nothing about the app itself changed. Same screens, same Nit, same
  everything.
- Your theme, your alert choices and where you parked Nit come with you from
  the old version.
- If a Windows 10 PC has not got that engine, Nitpick now says so in plain
  words and points at Microsoft's free installer, instead of opening a window
  that never works.

## 1.2.0 — Right click anything

- Nit is no longer something you switch on. He is always there and always
  listening.
- Right click anything in Nitpick and he tells you what it is. That is now the
  only way to ask him, and the browser's own menu never appears.
- He shows you the thing you asked about: a still copy of that exact button,
  number or box sits at the top of his bubble, with the explanation under it.
- Where a picture explains faster than a sentence he draws one - a ping scale,
  the four things a box can say, what packet loss looks like, the route out of
  your house.
- His bubble is bigger and lighter to read.
- Every message in the app now comes from him. There are no more pop-ups in the
  corner.
- Anything he suggests comes with buttons in his own bubble.
- He has a parking space in the bottom-left. Drag him into it and he stays put,
  click him and he comes out and follows you. Where you left him is remembered.

## 1.1.0 — Updating from inside the app

- Nitpick now checks for a new version once when it starts, and Nit asks you
  himself whether you want it. Nothing else announces it.
- Updates download in the background. You are never interrupted, and nothing
  restarts until you say so.
- Skip a version and it is never mentioned again. The next one still is.
- Settings has a permanent row showing your version, the latest version, and a
  button when there is something to install.
- A small marker appears on Settings in the sidebar, and at the right edge of
  the screen, when an update is waiting.
- These release notes, in the app, with the full history.

## 1.0.0 — First release

- Watches any address once a second and tells you in plain language which part
  of the chain is at fault: your router, the internet, Steam, or the long path
  out.
- DNS, Steam relays, Steam access, per-hop path, spikes, frametimes, your PC's
  own stutter causes, and what your link actually negotiated.
- Frametime capture on Windows through Intel PresentMon, with a session report.
- Nit, who explains anything on screen if you point at it.
- Two themes, both built from the same four colours.
- One executable. No installer, no account, nothing written beside it.
