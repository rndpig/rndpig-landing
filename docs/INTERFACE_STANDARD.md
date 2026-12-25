# Interface standard: Apple's guidelines, applied to rndpig.com

Every app at `*.rndpig.com` follows this. It takes Apple's Human Interface Guidelines (HIG) and says what
they mean for a web app. Read on 2026-12-24 from developer.apple.com (pages: Buttons, Accessibility, Color,
Dark Mode, Focus and selection, Loading, Motion, Pointing devices, Toggles, Typography; plus UIKit's
`UIControl.State` and `UIButton.Configuration`).

**Each app keeps its own identity.** Accent color, typeface and mood differ by app on purpose. What is shared
is behavior: how a button answers, how big it is, how readable it is.

## How many button states does Apple name?

No fixed number for iPhone, iPad, Mac or Watch. What Apple does say:

- "Always include a press state for a custom button." This is the one state the HIG demands.
- UIKit's control states are normal, highlighted (pressed), disabled, selected and focused. They can combine.
- Loading is a setting on a button, not a state: show an activity indicator "when you need to provide feedback
  about an action that doesn't instantly complete", and consider changing the label ("Checkout" to "Checking out…").
- Hover belongs to devices with a pointer.

So we use seven, and a button gets only the ones that apply to it.

| State | When it applies | How it looks and works on the web |
|---|---|---|
| Default | always | Reads as a button without hovering. |
| Hover | pointer devices only | Small change of fill. Wrapped in `@media (hover: hover) and (pointer: fine)`, so it never sticks after a tap on a phone. |
| Pressed | always (Apple requires it) | `:active`. Clearly stronger than hover, and immediate. May scale to about 0.97, but the fill or opacity must change too, so it still shows with reduced motion. |
| Focused | always | `:focus-visible` ring, at least 2px, 3:1 against what is around it. Never `outline: none` without a replacement. |
| Disabled | only if the button can be unavailable | Real `disabled` attribute (or `aria-disabled`). Looks inactive, and shows no hover or press. |
| Loading | only if the action waits on something | `aria-busy="true"` while it runs. An indicator takes the icon's place, the width does not jump, a second tap does nothing, and it always ends, on failure too. |
| Selected | only toggles, tabs, segments, filters and navigation | `aria-pressed`, `aria-selected` or `aria-current`. Shown by more than color alone (fill, weight, a check or an underline). |

### Which buttons get which

| Kind | Default, pressed, focused, hover | Disabled | Loading | Selected |
|---|---|---|---|---|
| Submit or save (goes to a server) | yes | if it can be invalid | yes | no |
| Delete or other destructive action | yes | if needed | if it goes to a server | no |
| Cancel, close, back | yes | rarely | no | no |
| Tab, segment, filter, toggle | yes | if needed | no, unless the change waits | yes |
| Menu or sheet opener | yes | if needed | no | `aria-expanded` while open |
| Link styled as a button | yes | no | no | `aria-current` in navigation |
| Row or card that opens something | yes | no | no | only if it can be chosen |

Do not add a state a button can never be in. A Close button has nothing to load.

## Button roles

- **Primary:** the most likely action, in the app's accent color. One or two prominent buttons per view at most.
- **Destructive:** red. Never the primary, prominent choice, even when it is the likely one.
- **Cancel:** quiet, and always available where there is something to cancel.
- Avoid a white fill with black text as an ordinary button style: Apple reserves it for "switched on".

## Size and spacing

- Phone and tablet: a hit region of at least 44 x 44. The visible part may be smaller if the area around it responds.
  28 x 28 is Apple's floor, for dense tools only.
- Mouse and trackpad only: 28 x 28, floor 20 x 20.
- Leave about 12px around controls that have a visible edge, about 24px around those that do not.

## Text and color

- Contrast at least 4.5:1, or 3:1 for text of 18px and up or bold. Aim for 7:1 on small text.
- Body text 17px on a phone where the design allows. Nothing under 11px on a phone or 10px on a desktop.
- Never carry meaning by color alone.
- Text must survive being enlarged to 200 percent.

## Motion and appearance

- `prefers-reduced-motion: reduce` removes scaling, sliding and repeated movement. A fade may stay.
- No animation on things people do many times a day beyond the press feedback itself.
- An app with light and dark must pass everything above in both.

## Labels

- Start with a verb and say what happens: "Add plant", not "Submit" or "OK".
- An icon-only button needs an `aria-label`, and a `title` on desktop.
- Add "…" when the button opens something that asks for more.

## Checking an app

`scripts/hig/check-buttons.cjs` opens a page in Chrome, puts every visible button through its states without
clicking anything, and lists what fails: no press state, no focus ring, too small, too faint, no name.

```
node scripts/hig/check-buttons.cjs --url http://localhost:5173/ [--setup steps.cjs] [--themes light,dark] [--out dir]
```

`steps.cjs` exports `{ before(page), screens: [{ name, go(page) }] }`: `before` installs fake API answers, each
`go` opens one screen. The checker cannot judge taste, or whether a loading state is wired to the real request.
Look at the screenshots and read the code for those.
