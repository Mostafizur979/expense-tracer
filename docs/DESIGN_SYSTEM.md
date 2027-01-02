# Design System

Tokens live in `src/theme`. Components use tokens only, never raw values.

## 1. Theme colors

The user picks one. Ratios are measured: light is white text on the color, dark is `#0E1116` text on the color. WCAG AA needs 4.5.

| Name | Light | Ratio | Dark | Ratio |
|---|---|---|---|---|
| Teal | `#0F766E` | 5.47 | `#2DD4BF` | 10.16 |
| Magenta (default) | `#D4145F` | 5.17 | `#F9A8D4` | 10.43 |
| Blue | `#1D4ED8` | 6.70 | `#93C5FD` | 10.49 |
| Indigo | `#4338CA` | 7.90 | `#A5B4FC` | 9.49 |
| Violet | `#6D28D9` | 7.10 | `#C4B5FD` | 10.24 |
| Amber | `#92400E` | 7.09 | `#FCD34D` | 13.12 |
| Slate | `#334155` | 10.35 | `#CBD5E1` | 12.74 |

Magenta gives the bKash feeling the owner asked for without using bKash's own pink (D-21). `src/theme/tokens.test.ts` checks every pair in this file.

The header (`hero`) uses the light value of these colors in both schemes, with white text.

**Custom** accepts any color (D-28), chosen in `features/settings/color-picker.tsx`. `colorsFor` derives the rest:

| Token | Custom color |
|---|---|
| `hero`, `fill` | Exactly as chosen. `fill` uses `primary` when the color would vanish on a card, such as white in light mode |
| `onHero`, `onFill` | White where it is readable, otherwise black |
| `primary` | The nearest shade that reaches 4.5 on every background |

So never assume that text on the header is white: use `onHero`. On a photo use `onPhoto`. Tests check random colors in both schemes.

## 2. Semantic colors

| Token | Light | Dark | Lowest measured ratio |
|---|---|---|---|
| `background` | `#FFFFFF` | `#0E1116` | |
| `soft` (round icon spots) | `#F5F5F7` | `#181C23` | |
| `surface` | `#FFFFFF` | `#181C23` | |
| `text` | `#111827` | `#F1F5F9` | 15.59 |
| `textSecondary` | `#4B5563` | `#A7B0BE` | 7.05 |
| `border` (controls) | `#7B8494` | `#6B7585` | 3.67 (needs 3) |
| `income` | `#15803D` | `#4ADE80` | 4.68 |
| `expense`, `danger` | `#B91C1C` | `#FCA5A5` | 6.04 |
| `warning` | `#92400E` | `#FBBF24` | 6.61 |
| `loan` | `#4338CA` | `#A5B4FC` | 7.37 |

Semantic colors do not change with the theme color. Transfers use `textSecondary`.

## 3. Typography

| Font option | Bangla | Note |
|---|---|---|
| System (default) | From the operating system | No download, best performance |
| Inter | Falls back to the system font | Also for the ৳ sign |
| Hind Siliguri | Yes | Bangla and Latin designed together |
| Noto Sans Bengali | Yes | |

| Style | Size / line | Weight | Use |
|---|---|---|---|
| `display` | 34 / 42 | 700 | Balance, amount input |
| `title` | 22 / 30 | 700 | Screen title |
| `heading` | 18 / 26 | 600 | Card title |
| `body` | 16 / 24 | 400 | Default |
| `label` | 14 / 20 | 500 | Fields, buttons, list details |
| `caption` | 12 / 18 | 400 | Dates, hints |

Amounts use tabular figures. The size preference multiplies by 0.9, 1, 1.15 or 1.3, on top of the phone's own setting. Bangla text needs the listed line heights; do not tighten them.

## 4. Space, shape, motion

- Spacing: 2, 4, 8, 12, 16, 24, 32, 64. Screen edge 16, card padding 16, between cards 12.
- Radius: control 8, card 10, sheet 16, pill 999. Pills only for round things: avatars, icon spots, switches, small badges. The sheet on Home has 28 and is the only large one.
- Elevation: cards have a 1 px `divider` border and no shadow. Only what floats (menus, messages) has a shadow.
- Motion uses the durations in `motion` (`src/theme/tokens.ts`): 90 ms when pressed, 160 ms for small changes, 240 ms for transitions. What a finger can throw uses `motion.spring`. Only loading and syncing repeat. The animation library follows the phone's reduced-motion setting.

| Where | Motion |
|---|---|
| Buttons, icons, chips | Shrink slightly while pressed (`Touchable`) |
| List rows | Background highlight, because a shrinking wide row looks restless |
| Screen content | Cards fade in one after another (`Reveal`) |
| Sheets and dialogs | The background fades while the panel slides or grows (`usePresence`) |
| Progress bars | The bar moves to its new length |
| Pages | Slide in from the side; forms rise from the bottom |

### The ten interaction principles (D-30)

| Principle | Where | Code |
|---|---|---|
| Glass | Tab bar: full width, content shows through blurred (D-29) | `TabBar` |
| Progressive blur | Under the tab bar, top of the sheet and last row of the shortcuts on Home | `EdgeBlur` |
| Search-expand | Header of Transactions, Loans, Contacts | `search` of `Screen` |
| Momentum projection | Segmented choices, switches, balance pill, closing a sheet or the menu, account cards | `project`, `landing` in `src/theme/physics.ts` |
| Rubber banding | The ends of sliding thumbs, and pulling a sheet up | `rubberBand` |
| Specular tracking | A soft light under the finger on the hold button | `HoldButton` |
| Origin-aware menu | Every `SelectField`; it opens upwards when there is no room below | `Menu` |
| Toggle squash | Switches | `SwitchField` |
| Hold to confirm | Only deleting or reversing a money record, deleting a loan, and logging out with removal of all data. Everything else is a tap | `HoldButton`, `hold` of `confirm()` |
| Island morph | Messages from `notify()` | `FeedbackHost` |

A control with a sliding thumb uses `useSlider`. A list in `Screen` with `scroll={false}` takes its padding from `useListPadding`. A `Modal` with gestures needs its own `GestureHandlerRootView`.

## 5. Icons

One set on all platforms: filled Material Symbols, drawn as vectors and centered on what is visible (D-27). To add or change one, edit the list in `scripts/make-icons.mjs` and run `node scripts/make-icons.mjs`. The database stores our own key, such as `food`. Give a box an even size and an even icon, center both ways, and avoid icons with a dollar sign. Category and account colors come from a fixed set of 12, shown as an icon on a tinted circle.

## 6. Components

| Group | Components | Sprint |
|---|---|---|
| common | Text, Icon, EntityIcon, Touchable, Button, ButtonRow, IconButton, Card, Chip, Segmented, ListRow, SectionHeader, MessageState (empty and error), MoneyText, Avatar, ProgressBar, SkeletonRows, Sheet, Drawer, Menu, EdgeBlur, HoldButton, Reveal, FeedbackHost (dialogs and messages) | 1, then by feature |
| forms | Built: TextField with its error, AmountField. Built when first used: SelectField, CategoryPicker, AccountPicker, Switch (3), DateField, AttachmentField (4), ContactPicker (6) | 1, then by feature |
| layout | Built: Screen with its header and search, TabBar. OfflineBar and SyncIndicator come with sync (7) | 1, 7 |
| finance | BalancePill (built), AccountCard, TransactionRow, LoanRow, StatusBadge | 3–6 |
| charts | IncomeExpenseChart (bars), TrendChart (line), ChartCard (legend, table view) | 9 |

`MoneyText` is the only component that shows amounts. It handles formatting, sign, color, hiding and the spoken label.

Each component supports disabled, pressed and loading states where they apply, both color schemes, 200% font size and an accessibility role.

### Buttons

One component, `Button`, for the whole app. Never style a button by hand.

| Kind | Use |
|---|---|
| `primary` | The one main action of a screen |
| `secondary` | Other useful actions |
| `outline` | An equal alternative, such as Cancel |
| `ghost` | Link-like, such as See all |
| `danger` | Confirms something destructive, only in dialogs. Money records use `HoldButton` |
| `dangerSoft` | Opens that question |

`large` (52) is for main actions at full width, `small` (48) for cards and rows. Two buttons side by side go in `ButtonRow`, with the main one on the right. A loading button keeps its size.

## 7. Charts

Three forms: bars for income against expense, a line for the balance, and ranked rows with a progress bar for categories. There is no pie chart: ranked rows show the share, the name and the amount at once, and need no color code.

Income is **blue** and expense is **orange** in charts, not green and red, which look alike to many color-blind people (measured difference 4.2 against a needed 8). `CHART_COLORS` in `tokens.ts` holds the checked pairs: `#1D4ED8` / `#C2410C` on light and `#3B82F6` / `#EA7A3B` on dark cards.

A tap shows the amounts of a bar or point. Color is never the only difference: add labels, patterns or position. Every chart has a table view.
