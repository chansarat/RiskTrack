# RiskTrack

A lightweight IT risk register and audit follow-up workspace built with HTML, CSS, vanilla JavaScript, and Chart.js.

## Run locally

Open `index.html` in a modern browser, or serve this folder with a static web server:

```sh
python3 -m http.server 8000
```

Then visit `http://localhost:8000`. Chart.js and the optional web fonts are loaded from CDNs, so those features need an internet connection.

## Demo workspace

Enter any valid email and a password of at least four characters on the sign-in screen. Choose a role to explore its access:

- **Auditor:** Create and manage IT risks and audit findings; record follow-up and verify corrective actions.
- **Auditee:** Submit corrective action plans, assign owners and due dates, and update progress.
- **Audit manager:** Review risks and findings, record follow-up, and approve closure after a successful verification.

Sample risks, findings, and action plans are included. Changes persist in the current browser using `localStorage`; sign-in state uses `sessionStorage`.

## Risk scoring

Risk score is likelihood multiplied by impact, with both values on a 1–5 scale:

| Score | Severity |
| --- | --- |
| 1–4 | Low |
| 5–9 | Medium |
| 10–16 | High |
| 17–25 | Critical |

## Prototype limitations

This is a front-end demonstration, not a production security boundary. Sign-in is not authenticated, role access is enforced only in the browser, and browser storage is not a shared or backed-up database. Use a server-side identity provider, authorization, and persistent data service before deploying for real audit information.
