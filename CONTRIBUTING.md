# Contributing

Thanks for taking a look.

## Read this first

[PERSONA.md](PERSONA.md) describes the one person Nitpick is for: a young player with very
limited technical knowledge, at their machine for most of the day. Every word on screen has
to make sense to them without looking anything up, and nothing may interrupt them without
earning it. When a choice comes down to taste, that file is the tie-break.

## The one hard rule

**No feature may change a setting on the user's machine.** Nitpick measures and explains.
It does not tweak, optimise, clean, or write to the registry. If a problem needs a change,
the app tells the user exactly how to make it themselves, with every option laid out.

A pull request that changes a system setting will be declined no matter how good it is.

## Good contributions

- A new read-only check that explains a real cause of lag or stutter
- Better plain-English wording — the explanations are the product, not a garnish
- Support for another platform, or a fix for one
- A bug fix with a clear description of what went wrong

## Running it while you work on it

There is no build step. From a checkout:

```bash
python3 nitpick.py
```

On a Mac you can double-click **Nitpick (dev).command** instead. It pulls the latest
from GitHub, then starts the app from source, so what you are looking at is always the
current code and never a published build. If the pull cannot run it says so plainly and
carries on with the code you already have.

## Before you open a pull request

1. Say what problem it solves. A screenshot helps.
2. Keep it to one thing. Small pull requests get merged; large ones stall.
3. Match the surrounding style. No build step, no framework, no dependencies — that is
   deliberate and it is what keeps the app a single file.
4. Test it on the platform you changed, and say which one you tested on.

## Writing explanations

Explanations are written for someone who does not know the terms. Some rules:

- Say what it means, not what it is called.
- No jargon without immediately explaining it.
- Say why it matters to the person playing the game.
- Short sentences.

Bad: "P95 latency indicates the 95th percentile RTT distribution."
Good: "95 out of every 100 pings were faster than this. The other 5 are the ones that got
you killed."

## Reporting a bug

Include your operating system, what you expected, what happened, and a screenshot if it is
visual. If the engine printed an error, paste it.
