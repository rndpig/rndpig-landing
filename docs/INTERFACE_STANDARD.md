# Interface standard: the style guide for every rndpig.com app

Every app at `*.rndpig.com`, present and future, follows this. It takes Apple's Human Interface Guidelines (HIG) and
says what they mean for a web app, plus what we learned by applying them to all the apps on 2026-12-24.
Apple's pages were read that day: Buttons, Accessibility, Color, Dark Mode, Focus and selection, Loading, Motion,
Pointing devices, Toggles, Typography; plus UIKit's `UIControl.State` and `UIButton.Configuration`.

**Each app keeps its own identity.** Accent color, typeface and mood differ by app on purpose. What is shared is
behavior: how a button answers, how big it is, how readable it is.

## How many button states does Apple name?

No fixed number for iPhone, iPad, Mac or Watch. What Apple does say:

- "Always include a press state for a custom button." This is the one state the HIG demands.
- UIKit's control states are normal, highlighted (pressed), disabled, selected and focused. They can combine.
- Loading is a setting on a button, not a state: show an activity indicator "when you need to provide feedback
  about an action that doesn't instantly complete".
- Hover belongs to devices with a pointer.

So we use seven, and a button gets only the ones that apply to it.

| State | When it applies | How it looks and works on the web |
|---|---|---|
| Default | always | Reads as a button without hovering: a fill, an edge, or accent-colored text. Never body gray. |
| Hover | pointer devices only | Small change of fill, inside `@media (hover: hover) and (pointer: fine)`, so it never sticks after a tap. |
| Pressed | always (Apple requires it) | `:active`. Clearly stronger than hover, and immediate. May scale to about 0.97, but the fill must change too. |
| Focused | always | `:focus-visible` ring, at least 2px, 3:1 against what is around it. |
| Disabled | only if the button can be unavailable | Real `disabled` attribute. Looks inactive; no hover, no press. |
| Loading | only if the action waits on something | `aria-busy="true"`. See "Loading, done properly". |
| Selected | only toggles, tabs, segments, filters, navigation | `aria-pressed`, `aria-selected` or `aria-current`, shown by more than color. |

### Which buttons get which

| Kind | Default, pressed, focused, hover | Disabled | Loading | Selected |
|---|---|---|---|---|
| Submit or save (goes to a server) | yes | if it can be invalid | yes | no |
| Delete or other destructive action | yes | if needed | if it goes to a server | no |
| Cancel, close, back | yes | only while the action beside it runs | no | no |
| Tab, segment, filter, toggle | yes | if needed | only if the change waits | yes |
| Menu or sheet opener | yes | if needed | no | `aria-expanded` while open |
| Link styled as a button | yes | no | no | `aria-current` in navigation |
| Row or card that opens something | yes, with a chevron | no | no | only if it can be chosen |
| Opens a pop-up owned by someone else (Google sign-in, share sheet) | yes | no | may show it, must not lock | no |
| Full-screen backdrop, tap to dismiss | focus only | no | no | no |

Do not add a state a button can never be in. A Close button has nothing to load.

## One shared layer, not a patch per button

Put hover, press, focus and disabled in one element-level rule per app. A wash over the existing fill works on every
variant, in both themes, and on selected buttons too:

```css
button { --wash: 0 0 0; -webkit-tap-highlight-color: transparent; } /* a white wash on dark fills */
@media (hover: hover) and (pointer: fine) {
  button:hover:not(:disabled, [aria-busy='true']) {
    background-image: linear-gradient(rgb(var(--wash) / 0.08), rgb(var(--wash) / 0.08));
  }
}
button:active:not(:disabled, [aria-busy='true']) {
  background-image: linear-gradient(rgb(var(--wash) / 0.2), rgb(var(--wash) / 0.2));
  scale: 0.97;
}
button:disabled { opacity: 0.45; cursor: not-allowed; }
button:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { button:active { scale: none; } }
```

What breaks it, seen in several apps:

- A variant that sets `background:` (the shorthand) erases the wash. Variants set `background-color`.
- A more specific selected or hover rule hides the press. Check press on a button that is selected **and** hovered.
- A wash drawn as an inset shadow replaces the button's own shadow and is painted under photos. Photo buttons need
  `filter` or an overlay.
- A fill that ignores the theme (Google's white button, controls over a photo) needs its own wash.
- Look at old `:hover` rules too: most hovers that stuck on phones were already there. With Tailwind, turn on
  `hoverOnlyWhenSupported`.
- iOS applies `:active` reliably only if something listens for touches: add an empty passive `touchstart` listener.

## Loading, done properly

- **How it looks:** an icon is replaced by the spinner. Without an icon, the label stays but turns invisible, with the
  spinner centered over it, so the width cannot change. Full strength, not dimmed: busy must not look like disabled.
  With reduced motion the spinner fades instead of turning. Windows contrast themes bring a transparent label back
  under the spinner: check once with `forced-colors: active`.
- **Which one:** record which button was pressed. One shared `saving` flag makes every button spin.
- **Second tap:** ignored by a guard in the code. While one action runs, its rivals on the same item wait, and so does a
  Cancel or Keep beside it, because it cannot stop the request.
- **It lives in the data,** keyed by item, not on a button that the next redraw replaces.
- **It always ends:** on failure too, which means every request has a time limit and a visible message.
  Put the limit (about 15 seconds) in the one shared busy helper, not in each call. The request may still finish
  later, so the message says what is unknown: "The change may still save when you are back online."
- **It ends when the screen is right:** busy lasts until the new data shows, not just until the server answers.
- **A late answer belongs to the item it was asked about.** If the person moved on, it must not change, close or fill
  in what is open now.
- **Offline-first apps:** a write that is only queued may never answer. Show no spinner and never lock the button.
- **An empty list must be a real answer.** Firestore's `getDocs` returns an empty list from its cache when there is no
  connection. Use `getDocsFromServer`, or treat empty plus `metadata.fromCache` as a failed load with a Retry.
- **Pop-ups that belong to someone else** may never answer either. A second tap must work.

## Telling the truth afterwards

- Success only after confirmed success. A handler that catches its error must still report it to its caller.
- A failed load never looks like an empty list. Say what failed and offer Retry.
- For things in the real world (sprinklers, machines, messages): with no answer, say what is unknown and what to do.
  "Zones may still be running. Try Stop All again." No raw error text.
- The message must be visible from where the person tapped, must not cover the button it is about, and a safety
  warning stays longer than an ordinary one.

## Button roles

- **Primary:** the most likely action, in the accent color. One or two prominent buttons per view at most. A sign-in
  page has one button, so it is prominent.
- **The same action on every row or card:** tinted, not solid. A list of solid buttons has no main action.
- **Several switches on at once** (map layers, filters): tinted with an accent edge, for the same reason.
- **Destructive:** red lettering or a red edge, never the prominent choice. Links called Remove are red too.
- **Cancel:** quiet, and always there when there is something to cancel.
- White fill with black text is Apple's sign for "switched on". Google's own sign-in button is the one exception.
- Filled buttons need their own accent step and ink: white on a mid accent often fails (weather's gold was 1.88:1).

## Size and spacing

- Phone and tablet: a hit region of at least 44 x 44. The visible part may be smaller if the area around it responds,
  but an invisible area must not reach over a neighbor, least of all from a delete button.
- Mouse and trackpad only: 28 x 28, floor 20 x 20.
- About 12px around controls with a visible edge, about 24px around those without.
- Dense chart columns are the one exception to the width. Give them full height and a keyboard path.
- Text fields and selects: 16px text on touch, or iOS zooms in, and 44px tall.
- Sticky bars leave the content usable on a short phone with text at 200 percent. Only the buttons of a toolbar stick,
  not its instructions.
- After making things bigger, look again at every menu, pop-up, dialog title and sticky bar that grew.

## Text and color

- Contrast at least 4.5:1, or 3:1 for text of 18px and up or bold. Icons and edges 3:1. Aim for 7:1 on small text.
- Body text 17px on a phone where the design allows. Nothing under 11px on a phone or 10px on a desktop.
- Never carry meaning by color alone. A colored dot also gets its word: Stale, Offline, Due.
- A name that identifies the thing on screen wraps. It is never cut off.
- Text must survive 200 percent: grid tracks like `minmax(min(100%, 9rem), 1fr)`, never a fixed pixel minimum.
  Tab bar labels and the header title may stop growing earlier, as Apple's do.
- Icons come from the app's icon set, not from emoji or characters such as ✕ and ✎. iOS turns some into color emoji.

## Focus

- The ring is measured on every surface it lands on. On dark bars a lightened accent works:
  `color-mix(in srgb, var(--accent) 65%, white)`.
- Inside anything that clips or masks (rounded lists, scrolling chip rows, photo tiles) draw the ring inside the button.
- Hover and selected rules never set `outline`.

## Motion and appearance

- `prefers-reduced-motion: reduce` removes scaling, sliding and repeated movement. A fade may stay.
- No animation on things people do many times a day beyond the press feedback itself.
- An app with light and dark must pass everything above in both, by eye as well as by the checker.

## Labels and structure

- Entering a mode never moves or hides the button just tapped, or the instructions for that mode.
- Start with a verb and say what happens: "Add plant", not "Submit" or "OK".
- A toggle keeps one label in both states. If the label changes, it should not also look selected.
- An icon-only button needs an `aria-label`, and a `title` on desktop.
- Add "…" when the button opens something that asks for more. A plain Add with a plus icon does not need it.
- Anything that can be tapped is a real button or link: table headings, cards, rows. For a whole card, stretch the
  title's button over it with `::after` and paint the states there.
- A file picker styled as a button hides its input visually, not with `display: none`, or the keyboard cannot reach it.
- `{count && <X/>}` in React prints a stray 0. Write `{!!count && <X/>}`.

## Checking an app

1. `node scripts/hig/check-buttons.cjs --url <address> [--setup steps.cjs] [--themes light,dark] [--out dir]` opens
   the page in Chrome, puts every visible button through its states without clicking anything, and lists what fails.
   `steps.cjs` exports `{ before(page), screens: [{ name, go(page), views }] }`: `before` installs fake answers and
   blocks writes, each `go` opens one screen, and `views` can limit it to `['phone']` or `['desktop']`.
2. **Look at the screenshots**, phone and desktop, in each theme. Include the sign-in, access-denied and
   failed-load screens. The checker cannot tell whether a change is big enough to see.
3. For each button that writes: hold the request, tap twice, tap its neighbor, move to another item, then let it
   answer, fail and time out. The checker never clicks, so it cannot find any of this.
4. Open it once with real data. Made-up data hid a stray zero, a cut-off title and a wrong "nothing here".
5. Desktop Chrome does not show what only an iPhone does. Say so in the report if no phone was used.
