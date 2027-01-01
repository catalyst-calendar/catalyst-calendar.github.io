# Catalyst Calendar

Local calendar for scheduled market catalysts: material buyback windows, index rebalances, IPO lockups, dividends, FDA PDUFA dates, merger votes and court hearings, options expiration, and OPEC+ oil-production meetings. Weekly EIA oil and gas reports are not included.

## Run

You need [Node.js](https://nodejs.org) 22.18 or newer. Download or clone this repository, open a terminal in its folder, then run:

```bash
npm install
npm run dev
```

Open the local URL Vite prints, usually http://localhost:5173. Press Ctrl+C in the terminal to stop.

To make a production build in `dist/`, run `npm run build`. Preview it with `npm run preview`.

## Deploy

Every push to `main` builds the app and publishes it to GitHub Pages through `.github/workflows/deploy.yml`. In the repository settings, Pages must have its source set to "GitHub Actions".

Saved events and notes stay in each visitor's own browser. They are not uploaded or shared.

## Automatic update

A GitHub job runs every Monday, Wednesday and Friday morning, with a second try later the same morning (`npm run update`), saves what it finds in `src/data/fetched.json`, and publishes the page again:

- **Merger votes:** dates that merger proxies name with the words "held on", from the SEC's public search. A date is marked "Check date" when a later filing talks about moving the meeting.
- **IPO lockups:** an estimate of 180 days after pricing, for new stocks whose prospectus mentions a 180-day lockup.

Options expirations and quarterly index rebalances are calculated from their fixed rules, including market holidays. Buybacks, dividends, FDA dates, and OPEC+ meetings are still added by hand. Fetched events have no buy or sell lean. If the SEC does not answer, the page keeps the last good list and its date.

## What it does

- Builds a dated calendar for a chosen window. The default is the next five months.
- Shows companies or instruments, a buy / sell / neutral lean, analysis, a watch note, sources, and a research checklist for each event.
- Lets you save an event for later research and keep private notes in the browser.
- Can send a browser notification for today's events after you enable alerts.

## Data notes

Dates were checked against public sources on December 30, 2026:

- OPEC+ ministerial statement of November 29, 2026, including the June 6, 2027 production meeting
- S&P DJI 2027 rebalance calendar
- pdufa.bio 2027 PDUFA list
- Stackyear / prospectus-based IPO lockup calendars
- Confirmed large-cap and special dividend calendars
- Material buyback authorizations from company filings, shown once while the window is open
- Merger votes and court hearings from definitive proxies, limited to scheduled dates that can move the listed stock
- S&P DJI index changes announced for January 4 and January 5, 2027

Some lockup calendars disagree by one day. Those rows say so. FDA goal dates and lockup terms can change.

Directional leans are a December 30, 2026 research snapshot. Buy is used only when the setup has support and the catalyst is more likely to help than hurt. Sell is used for large supply overhangs or a deteriorating setup. Neutral is used for binary FDA dates, OPEC+ meetings whose production decision is not yet known, unannounced index names, and mixed evidence. This app is a research calendar, not investment advice.
