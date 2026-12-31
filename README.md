# Budget tracker

A budget tracker that runs in your browser. Log what you spend, save and earn, then see where the money went by day, week, month or year.

**About this project:** a personal side project I built for fun. It's free and isn't monetized.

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

## Product notes

**Who it's for:** One person or household who wants to see where money goes without linking a bank account.

**Goals:** log an expense quickly, answer "where did it go?" for any period, and keep working year after year.

**Not goals:** bank syncing, shared accounts, tax reports or financial advice.

### Key decisions

| Decision | Why | What it costs |
|---|---|---|
| Entries stay on your device | No account, server or analytics to trust | No syncing, and clearing browser data erases them, so there's a backup button |
| You type entries yourself | No bank login to hand over, and you notice each purchase | More effort than an automatic feed |
| Bills tick themselves off | An expense pays a bill if its note names it, then if the amount matches, then if it's the only bill in that category | An unusual payment can be missed |
| Saving isn't spending | Money moved to savings changes account balances but not net worth | Needs its own entry type |
| Money is stored in whole cents | Avoids rounding errors like 0.1 + 0.2 | Amounts are converted for display |
| Delete comes with undo | Faster than an "are you sure?" box | Undo has to be noticed in time |

### Background research

- **Budgets can work.** [University of St Andrews research](https://news.st-andrews.ac.uk/?p=22327) using a UK budgeting app found that setting budgets reduced spending, and the effect was still there six months later.
- **Tracking is a chore.** The [US Consumer Financial Protection Bureau](https://consumerfinance.gov/data-research/research-reports/consumer-insights-managing-spending) reported that people often find it overwhelming and rarely compare spending with their budget. This app shows limits and spending together on the Budget tab.

I haven't tested whether this app changes anyone's spending.

### What I'd measure

- People still logging after four weeks
- Time to add one entry
- Months where spending stayed inside the budget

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

## License

[MIT](LICENSE). You're welcome to use it, change it and share it. The Inter font in `fonts/` has its own [license](fonts/LICENSE-Inter.txt).
