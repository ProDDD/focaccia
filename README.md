# Focaccia

A baking companion in a pane beside your Claude Code chat. Pick how much bread you want, get the amounts, and go back to work. It rings when the dough wants you.

![The focaccia pane: amounts, the time until the next fold, and the folding slideshow](docs/preview.png)

## Install

In a terminal session of Claude Code:

```
/plugin install focaccia --marketplace ProDDD/focaccia
```

Answer `y` to add the marketplace and pick a scope. Then type `/focaccia`.

## What it does

- **A resting screen.** While the dough rests you see the time until you are needed again, and a picture of the dough as it is now.
- **Pictures for every move.** Stretch and fold plays by itself as a slideshow, so you can follow it with dough on your hands.
- **How much bread.** Choose the weight of the finished bread, in steps of 50 g or 2 oz.
- **Two methods.** *Today* takes about five hours, with folds an hour apart. *Overnight* rests in the fridge for at least 18 hours.
- **Amounts that make sense.** Baker's percentages beside every weight of the dough, teaspoons for what a kitchen scale cannot catch, dry and fresh yeast, grams or ounces.
- **A schedule with clock times.** It moves when you are late. The oven is a step of its own: say how long yours takes to heat up, and it rings in time.
- **A bell.** A sound and a notification for each step. The fridge never rings at night.
- **The weather, if you like.** Name your town, and the resting times adjust to how warm it is today.
- **A very cheerful voice.** She is delighted with everything you do. Nothing is wrong with her.

The pictures show in the Claude Code desktop app and in VS Code. In a terminal you get the same recipe as text.

## Use it

Type `/focaccia` to open the pane, or `/focaccia 800` for 800 g of bread. A bake lives on when you close the window. The bell needs a running session.

## In your language

The mod speaks English. To change that, write a language into the field **Your language** on the start screen and press Enter. Your own Claude rewrites every word once, in about a minute, and the mod keeps the result. It takes a tone of voice as well: try `Español`, `Plattdeutsch`, `French like a strict grandmother`, or `English like a tired pirate`. German comes ready-made: type `Deutsch`. Type `English` to go back.

To write a translation by hand, copy `hooks/german.ts`, import your copy in `hooks/register.tsx`, and add your language to `speak()` next to German.

## Data

Your settings and the running bake stay on your machine. If you enter a town, its name and a two-letter language code go to [Open-Meteo](https://open-meteo.com) to find it, then its rounded coordinates for the temperature. If you ask for a translation, the mod's own texts and the language you typed go to Claude through your session and count towards your usage. Nothing else leaves your computer.

## Credits

The overnight method is adapted from *Homemade Focaccia* by Sasha Marx at [Serious Eats](https://www.seriouseats.com), retold in new words and with a salamoia in place of the oil on top. The pictures were drawn with the help of an image model.

Made by [Agentur Waldmann](https://waldmann.ai) in Zürich. MIT licence.
