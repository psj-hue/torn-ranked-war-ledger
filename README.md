# Torn Ranked War Ledger (v5.0.0)

A free, open-source, **100% local** ranked war payout calculator, payment checklist, and dynamic report generator built for **Torn PDA** (Android & iOS) and desktop userscript managers (**Tampermonkey / Violentmonkey**).

No external servers. No tracking. No spreadsheets required. Works automatically for **any faction in Torn City**.

---

## Features
- **Zero-setup auto-detection** — Automatically detects your faction ID, faction name, current respect, and default sign-off name.
- **Custom payout rules** — Set any member/vault split (`0–100%`), payout mode (**Hits only**, **War score only**, or **Hybrid** with custom hit/score weights), and optional minimum-hit threshold.
- **Exact BigInt math** — Largest-remainder rounding guarantees payouts sum down to the exact dollar with zero floating-point drift.
- **Safety guards** — Blocks payouts if member hit sums don't match the official report total, if duplicate IDs appear, or if a report changes after saving. Locks amounts and rules while paid checkmarks exist.
- **Unpaid-on-top checklist** — Groups members into **Unpaid → Paid (with TCT timestamp & Undo) → Excluded → Zero hits**.
- **Persistent Armoury slip** — Pinned floating slip survives navigating to `Armoury` / reloading pages on Torn PDA so you can copy name & amount, send cash manually, and tap **Mark paid**.
- **Pre-sale loot estimator** — On-demand estimate using Torn daily average item prices & points cost (clearly flagged as **ESTIMATE** until final sales are entered).
- **Dynamic war messages** — Adapts to **win / close win / blowout / forfeit / defeat**, **Bronze → Diamond (I–IV)** rank changes, war duration, hits/hour, optional Top 3 Performers, and live respect-goal progress. Export as **Plain text**, **Discord Markdown**, **BBCode**, chunked parts, **CSV**, or **Sheets TSV**.
- **War history & JSON backup/restore** — Move all saved ledgers and faction defaults between devices (API keys are never included in backups).

---

## Installation

### Torn PDA (Android / iOS)
1. Open the raw script file:
   `https://raw.githubusercontent.com/<YOUR-USERNAME>/torn-ranked-war-ledger/main/torn-ranked-war-ledger.user.js`
2. Copy the entire script.
3. In Torn PDA, go to **Settings → Advanced Browser Settings → Userscripts → Add**.
4. Paste the script, set Injection Time to **End**, enable **API key substitution**, and save.
5. Reload any Torn faction or war page and tap the floating **War Ledger** button.

### Desktop (Tampermonkey / Violentmonkey)
1. Open the raw script URL above and confirm installation.
2. Visit `https://www.torn.com/factions.php` and click **War Ledger**.
3. Enter your Torn API key when prompted (saved strictly in your browser's `localStorage`).

---

## API Access & Privacy
- **Required key level:** **Limited Access** with **Faction API permission** enabled.
- **Storage:** 100% client-side in `localStorage` (`rwledger.*`). Zero external servers, zero telemetry, zero third-party data sharing.
- **Transfers:** Payments are **never** sent automatically — you send cash manually in Torn and check members off locally.
- **Exact Torn API endpoints called:**
  - `https://api.torn.com/v2/faction/basic` (auto-detect faction ID, name & respect)
  - `https://api.torn.com/v2/user/basic` (optional — default sign-off name)
  - `https://api.torn.com/v2/faction/rankedwars` (war list & completion checks)
  - `https://api.torn.com/v2/faction/{id}/rankedwarreport` (official war report data)
  - `https://api.torn.com/v2/torn/items?cat=All&sort=ASC` (optional — only when estimating loot value, cached 12h)
  - `https://api.torn.com/torn/?selections=stats` (optional — only when estimating points value, cached 12h)

---

## License
Released under the **MIT License** — free to use, share, and fork for the Torn City community. Happy Holidays!
