# Budget tracker

A budget tracker that runs in your browser. Log what you spend, save and earn, then see where the money went by day, week, month or year.

**[Try it with sample data](https://jhyunpark05.github.io/budget-tracker/?demo)**. No sign-up, and nothing you do in the demo is saved.

![Overview for one month: income, spending, bills and a chart of spending by category](docs/overview.png)

## Why I built it

I wanted one place to track daily expenses, monthly spending and how much goes to savings, and to keep using it year after year. I started with a spreadsheet and didn't like working in it, so I turned it into something interactive.

## What it does

- **Overview:** income, spending and savings for a month, with a category chart and daily or weekly bars.
- **Bills:** a monthly checklist that ticks itself off when you log the payment.
- **Subscriptions:** mark the ones you could cancel and see what that saves in a year.
- **Budget:** monthly limits, savings goals and expected income for each category.
- **Month vs month:** any two months side by side.
- **Net worth:** accounts and debts that move with the entries you log.
- **Your data:** search, CSV download, and backup and restore.

<p>
  <img src="docs/net-worth.png" width="66%" alt="Net worth page with accounts, debts and a line chart over six months">
  <img src="docs/phone.png" width="27%" alt="The overview on a phone in dark mode">
</p>

## Decisions worth explaining

- **Entries stay on your device.** They are kept in the browser's local storage, with no account, server or analytics. The cost is that they don't sync between devices, and clearing browser data erases them, so there is a backup button.
- **Bills are matched, not ticked by hand.** An expense pays a bill if its note names the bill, then if the amount matches, then if it's the only bill in that category.
- **Saving isn't spending.** Money moved to savings changes account balances but not net worth.
- **Money is stored in whole cents,** which avoids rounding errors like 0.1 + 0.2.
- **Delete comes with undo** rather than an "are you sure?" box.

## How it's built

Plain HTML, CSS and JavaScript, with no framework, build step or dependencies.

| File | What's in it |
| --- | --- |
| `src/calc.js` | Totals, bill matching and net worth, as pure functions |
| `src/views.js` | The HTML for each tab |
| `src/app.js` | Forms, clicks and startup |
| `src/state.js` | The current data and what's on screen |
| `src/storage.js` | Local storage, and checking backup files |
| `src/sample.js` | Made-up data for the demo |
| `src/dates.js`, `src/format.js` | Date and money helpers |

I built this with Claude, Anthropic's AI assistant.

## Run it yourself

```sh
npm start   # then open http://localhost:8000 (uses Python 3)
npm test    # needs Node 20 or newer, nothing to install
```

Opening `index.html` directly won't work, because browsers block JavaScript modules in local files.

## Credits

The Inter font in `fonts/` is used under its own [license](fonts/LICENSE-Inter.txt).
