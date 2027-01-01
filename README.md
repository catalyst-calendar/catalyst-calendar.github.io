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

| Kind | Source | New dates | Recheck of the dates added by hand |
| --- | --- | --- | --- |
| Merger votes | SEC search | Dates in merger proxies after the words "held on" | Postponed or adjourned meetings with their new date, and closed or ended deals. Court hearings move only when a filing names a new date |
| IPO lockups | SEC search | An estimate: 180 days after pricing | The 180 days, and filings about an early release. Lockups in stages are not rechecked |
| FDA dates | SEC search, openFDA | Goal dates that companies name in their filings | Confirmed, moved or missing in the newest report, and approvals. openFDA has no gene or cell therapies |
| Dividends | SEC search | Special dividends, by record date | The record date. Many companies announce regular dividends outside the SEC |
| Buybacks | SEC search | Offers to holders with an end date, and new programs of $1 billion or more | Newer figures and suspended programs |
| Index changes | S&P Dow Jones Indices news feed | Announced additions and removals | The announced day. Only when `npm run update` is run on a computer, because S&P refuses GitHub's servers |
| OPEC+ meetings | None | By hand | By hand. The OPEC site refuses automatic visitors |
| Options expirations, quarterly rebalances | Fixed rules, with market holidays | Calculated | Not needed |

Nasdaq-100 changes and FDA dates of companies that do not file with the SEC (Roche, Otsuka, Shionogi, Nicox) are not checked automatically either.

The update is a plain script: exact word searches, no AI, no keys and no paid services. The SEC search does not show the text of a filing, so the script asks whether a filing has a wording such as "postponed to February 18, 2027". A date counts only when the wording is clear. Otherwise the event says "Check date" and links the filing. Fetched events have no buy or sell lean.

Each kind is checked on its own. If a source does not answer, that kind keeps its last good list, and the page shows when each kind was last checked. The text written by hand stays, and new dates and warnings are added to it. A run takes about five minutes.

## What it does

- Builds a dated calendar for a chosen window. The default is the next five months.
- Shows companies or instruments, a buy / sell / neutral lean, analysis, a watch note, sources, and a research checklist for each event.
- Lets you save an event for later research and keep private notes in the browser.
- Can send a browser notification for today's events after you enable alerts.

## Data notes

The dates added by hand were checked against public sources on December 30, 2026:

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
