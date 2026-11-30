# asc740-ias12-deferred-tax-etr-cli

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js >= 18](https://img.shields.io/badge/Node.js-%3E%3D18-339933.svg)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-brightgreen.svg)](package.json)
[![Tests: 51 Passing](https://img.shields.io/badge/Tests-51%20passing-brightgreen.svg)](test/engine.test.mjs)

A zero-dependency, 100% offline Node.js CLI & ESM library (`asc740-tax`) for corporate tax directors, controllers, CFOs, auditors, and financial engineers computing **US GAAP ASC 740** and **IFRS IAS 12** income tax provisions — with **zero pre-tax earnings, Schedule M-3 workpapers, R&D credit documentation, FIN 48 UTP audit reserves, or M&A purchase accounting models ever leaving your machine**:

1. **Exact Integer-Cent & Micro-Bps Arithmetic (Zero Floating-Point Drift):** Computes the **Federal Benefit of State Taxes (`FBOS`)** blended rate in exact micro-basis-points (`Fed + State × (1 - Fed)` under `IRC §164`), eliminating additive state-rate distortion bugs and floating-point penny drift across every schedule.
2. **Schedule M-1 / M-3 Book-to-Tax, TCJA 80% NOL Cap & IRC §163(j):** Separates permanent differences (`§274(n)` 50% meals, `§162(f)` penalties, `§103` municipal interest, `§162(m)`, `§280C(c)`, `ASC 718` ISO/SBC) from temporary differences (`MACRS`, `§174` R&E capitalization, `ASC 842` / `IFRS 16` leases, `CECL` bad debt, `§404` bonuses), enforces the **TCJA 80% taxable income NOL cap (`IRC §172(a)(2)`)** with a pre-TCJA 100% toggle, and checks the **IRC §163(j) 30% ATI** business interest limitation.
3. **DTA/DTL Rollforward, Enacted Rate-Change Remeasurement, ASC 805 PPA & 4-Sources Valuation Allowance:** Tracks Opening → Rate-Change Remeasurement → CY Activity → **ASC 805 PPA Goodwill DTL (`JE-03`, zero Day-1 P&L impact)** → Closing Gross DTA / DTL, evaluates **3-year cumulative pre-tax loss** negative evidence, and schedules **ASC 740-10-30-5 Valuation Allowance** across all 4 statutory sources of taxable income including the **80% indefinite-lived "naked credit" DTL cap**.
4. **FIN 48 (`ASC 740-10`) UTP Rollforward & Return-to-Provision (`RTP`) True-Up:** Executes the mandatory two-step FIN 48 assessment (**Step 1** `>50%` More-Likely-Than-Not technical merits; **Step 2** largest cumulative `>50%` settlement benefit), accrues statutory underpayment interest & penalties, handles statute-of-limitations lapses (`JE-04`), and posts prior-year current/deferred **RTP true-ups (`JE-05`)**.
5. **ASU 2023-09 Disaggregation, IAS 12 Foreign Statutory Differential & `$0.00`-Balanced ETR Bridge + GL JEs:** Flags every ETR reconciling item meeting the **ASU 2023-09 5% statutory threshold** (`>= 1.05%` / `105 bps` at 21% Federal), disaggregates **Cash Taxes Paid (Federal / State / Foreign)**, models **IAS 12** multi-jurisdiction foreign rate differentials & foreign loss DTAs, and guarantees exact **`$0.00`** ETR bridge variance and **`$0.00`** balanced GL journal entries (`JE-01` through `JE-05` individually and in total).

> **Prefer an interactive, 100% browser-local ASC 740 / IAS 12 Income Tax Provision, DTA/DTL Rollforward, ETR Bridge & FIN 48 UTP workbench (zero tax data uploaded to any server)?**
> Use **[DeferredTaxASC740 (`https://asc740.hanzilla.co`)](https://asc740.hanzilla.co)** · Explore the full offline B2B finance toolkit at **[tools.hanzilla.co (`https://tools.hanzilla.co`)](https://tools.hanzilla.co)**.

## Quick Start

Requires Node.js `>= 18.0.0` (zero runtime dependencies — no `npm install` needed).

```bash
# 1. Run built-in Manufacturing C-Corp demo (Midwest Precision Components Corp.)
node bin/cli.mjs --demo

# 2. Run targeted subcommands across any of the 4 built-in presets
node bin/cli.mjs etr    --preset mfg_ccorp
node bin/cli.mjs dtadtl --preset saas_growth
node bin/cli.mjs etr    --preset multinational_ias12
node bin/cli.mjs utp    --preset mfg_ccorp
node bin/cli.mjs je     --preset pe_ma_ppa

# 3. Export structured JSON, subcommand CSV, or balanced $0.00 GL JE CSV
node bin/cli.mjs report --preset mfg_ccorp --json
node bin/cli.mjs etr    --preset multinational_ias12 --csv -o out/etr-bridge.csv
node bin/cli.mjs je     --preset pe_ma_ppa --je-csv -o out/asc740-provision-je.csv

# 4. Generate a JSON fixture with `sample` and pipe into `-i -` (stdin)
node bin/cli.mjs sample pe_ma_ppa | node bin/cli.mjs report --input - --json

# 5. Load a local JSON file with live what-if overrides (e.g. disable TCJA 80% cap, test 5.00% state rate)
node bin/cli.mjs report -i samples/saas_growth.json --no-tcja-80 --state-rate 500

# 6. Run CI audit guardrails (exit code 2 on policy breach)
node bin/cli.mjs report --preset mfg_ccorp --fail-on-etr-variance --fail-on-gl-imbalance # exits 0
node bin/cli.mjs dtadtl --preset mfg_ccorp --fail-on-va-required                         # exits 0 ($0 VA)
node bin/cli.mjs dtadtl --preset saas_growth --fail-on-va-required                       # exits 2 ($8.72M VA)

# 7. CLI metadata
node bin/cli.mjs --help
node bin/cli.mjs --version
```

## Built-In Synthetic Presets & Verified Outputs

| Preset ID | Entity & Standard | Consolidated PBT | Blended FBOS Rate | Total Tax Provision | Effective Tax Rate (ETR) | Closing VA / Net DTA(DTL) | FIN 48 Liability | GL JE Proof (DR = CR) |
| --- | --- | ---: | :---: | ---: | :---: | ---: | ---: | ---: |
| `mfg_ccorp` | **Midwest Precision Components Corp.** (`ASC 740`) | `$12,500,000.00` | `26.14%` | `$2,999,669.00` | `24.00%` | `$0.00` / `($431,227.50)` | `$221,850.00` | `$3,368,485.00` (`$0.00`) |
| `saas_growth` | **CloudPulse Analytics Inc.** (`ASC 740`) | `($4,200,000.00)` | `27.98%` | `$161,159.60` | `-3.84%` | `$8,715,185.68` / `($89,547.52)` | `$86,400.00` | `$1,587,828.24` (`$0.00`) |
| `multinational_ias12` | **EuroAtlantic Industrial Holdings PLC** (`IAS 12`) | `$32,000,000.00` | `24.95%` | `$7,695,452.50` | `24.05%` | `$0.00` / `($2,644,700.00)` | `$286,200.00` | `$7,765,452.50` (`$0.00`) |
| `pe_ma_ppa` | **Apex MedTech Holdings Corp.** (`ASC 740 · ASC 805`) | `$6,800,000.00` | `26.53%` | `$2,058,253.00` | `30.27%` | `$0.00` / `($5,000,905.00)` | `$83,200.00` | `$8,637,693.00` (`$0.00`) |

*(All 4 presets reconcile to exact **`$0.00`** ETR Bridge variance and exact **`$0.00`** GL debit/credit variance across every individual entry `JE-01`–`JE-05`.)*

## Verified Example Output (`asc740-tax etr --preset mfg_ccorp`)

```markdown
# ETR Reconciliation Bridge & ASU 2023-09 Disaggregation — Midwest Precision Components Corp.

- **Fiscal Year:** FY 2025 | **Standard:** ASC 740 (US GAAP) | **Consolidated PBT:** $12,500,000.00
- **Blended Federal + State Rate (FBOS):** 26.14% (Fed 21.00% + State Net of Fed 5.14% | Prior Blended: 25.74%)
- **Total Income Tax Provision:** **$2,999,669.00** | **Effective Tax Rate (ETR):** **24.00%**
- **ETR Bridge Tie-Out:** Sum $2,999,669.00 vs. Provision $2,999,669.00 (**Variance: $0.00**)
- **ASU 2023-09 5% Statutory Threshold:** `>= 1.05%` (105 bps) — **2** material reconciling categories

## Effective Tax Rate (ETR) Reconciliation Bridge

| Reconciling Item | ASU 2023-09 Category | Tax Impact (USD) | Rate Impact | >=5% Threshold | Notes |
| --- | --- | ---: | ---: | :---: | --- |
| Expected Tax at Statutory Federal Rate (21.00%) | Statutory Tax Rate Baseline | $2,625,000.00 | 21.00% | Base | Consolidated PBT $12,500,000 × 21.00% |
| State & Local Income Taxes, Net of Federal Benefit | State and local income tax, net of federal effect | $670,117.50 | +5.36% | YES | State 6.50% × (1 - 21.00%) = 5.14% net |
| Nondeductible / Nontaxable Permanent Differences | Nontaxable or nondeductible items | $115,500.00 | +0.92% | No | Net M-1/M-3 permanent items +$550,000 × 21.00% |
| Research & Development (§41) & General Business Credits | Tax credits | ($470,000.00) | -3.76% | YES | R&D §41 $420,000 + Other $50,000 |
| Enacted Tax Rate Change DTA/DTL Remeasurement | Effect of changes in tax laws or rates enacted | $6,201.50 | +0.05% | No | Blended rate 25.74% → 26.14% on opening temp diffs |
| Change in Valuation Allowance (ASC 740-10-30-5) | Changes in valuation allowances | $0.00 | 0.00% | No | Opening VA $0 → Closing VA $0 |
| Uncertain Tax Positions (FIN 48 Reserve, Interest & Penalties) | Changes in unrecognized tax benefits | $77,850.00 | +0.62% | No | Closing FIN 48 Liability $221,850 |
| Prior-Year Return-to-Provision (RTP) True-Up | Other adjustments (Prior-year RTP true-up) | ($25,000.00) | -0.20% | No | Current RTP ($45,000) / Deferred RTP +$20,000 |
| **Total Income Tax Provision / ETR** | **Exact Tie-Out ($0.00 Variance)** | **$2,999,669.00** | **24.00%** | — | Current $2,952,559.50 + Deferred $47,109.50 |
```

## Included Sample Fixtures (`samples/`)

| Sample File | Preset | Scenario & ASC 740 / IAS 12 Mechanics Exercised |
| --- | :---: | --- |
| [`samples/mfg_ccorp.json`](samples/mfg_ccorp.json) | `mfg_ccorp` | `$12.5M` PBT US Manufacturer — MACRS DTL, `§174` R&E DTA, `§41` R&D credit, enacted state rate change (`6.00% → 6.50%`), `ASC 842` lease gross-up, FIN 48 pass/fail + statute lapse, and `JE-05` RTP true-up |
| [`samples/saas_growth.json`](samples/saas_growth.json) | `saas_growth` | `-$4.2M` GAAP loss Venture SaaS — 3-year cumulative loss (`-$15.6M`), heavy `§174` capitalization pushing TI positive, **TCJA 80% NOL cap**, **4-sources Valuation Allowance (`$8.72M`)** with **80% naked-credit indefinite DTL cap** |
| [`samples/multinational_ias12.json`](samples/multinational_ias12.json) | `multinational_ias12` | `$32.0M` Consolidated PBT IFRS Group — `$18M` US parent + `$14M` Foreign subs at `25.00%` substantively enacted rate (`+$560K` foreign rate diff), `IFRS 16` (`IAS 12.22A`), cross-border `IFRIC 23` UTP, and **ASU 2023-09** Cash Taxes Paid split |
| [`samples/pe_ma_ppa.json`](samples/pe_ma_ppa.json) | `pe_ma_ppa` | Post-LBO PE Platform — `$22M` acquired intangible step-up creating **`$5,836,600.00` ASC 805 PPA Goodwill DTL (`JE-03`, zero Day-1 P&L impact)**, `IRC §163(j)` 30% ATI interest disallowance (`$1.85M`), and `Rev. Proc. 2011-29` M&A fee UTP |

## Programmatic ESM Library API

```js
import {
  computeBlendedMicroBps,
  formatPctFromBps,
  formatUsdExactCents,
  getPresetById,
  runAsc740Engine,
  verifyGlEntriesBalanced,
} from "asc740-ias12-deferred-tax-etr-cli";

const preset = getPresetById("mfg_ccorp");
const result = runAsc740Engine(
  preset.config,
  preset.permDiffs,
  preset.tempDiffs,
  preset.utpPositions
);

console.log(computeBlendedMicroBps(2100, 600).blendedBps); // 2574 (25.74% FBOS vs 27% additive bug)
console.log(formatUsdExactCents(result.totalIncomeTaxExpenseCents)); // $2,999,669.00
console.log(formatPctFromBps(result.effectiveTaxRateBps));           // 24.00%
console.log(result.etrVarianceCents);                                // 0
console.log(verifyGlEntriesBalanced(result.glEntries).allBalanced);  // true ($0.00 across JE-01..JE-05)
```

## CI / Automated Audit Guardrails

Guardrail flags exit with status code **`2`** when triggered (while runtime/input errors exit **`1`** and clean passes exit **`0`**):

- `--fail-on-etr-variance` — Exits `2` if the ETR reconciliation bridge variance is non-zero (`result.etrVarianceCents !== 0`).
- `--fail-on-va-required` — Exits `2` if a closing Valuation Allowance is required (`result.closingVaCents > 0`, e.g., triggers `2` on `saas_growth` and `0` on `mfg_ccorp`).
- `--fail-on-gl-imbalance` — Exits `2` if the grand total or any individual journal entry (`JE-01` through `JE-05`) fails exact `$0.00` debit/credit balance.

## Testing

```bash
npm test
# Runs 51 zero-dependency unit & CLI tests across 7 suites via `node --test`
```

## Disclaimer & License

> **Non-CPA / Non-Tax-Advice Disclaimer:** This open-source CLI and ESM library is a 100% offline technical accounting and educational preparation utility for US GAAP **ASC 740** (`Income Taxes`), **ASC 805** (`Business Combinations`), **FIN 48 (`ASC 740-10`)**, **ASU 2023-09**, and IFRS **IAS 12** / **IFRIC 23** income tax provision workpapers. It is **not** a CPA firm, tax attorney, financial statement auditor, or statutory tax filing service. Multi-state apportionment (`P.L. 86-272` & throwback rules), state non-conformity to federal `IRC §168(k)`/`§174`/`§163(j)`, `IRC §382` NOL ownership-change limits, Pillar Two `15%` GloBE top-up tax, `ASC 740-270` interim annual effective tax rate rules, and entity-specific footnote disclosures require review by a qualified tax CPA or financial statement auditor before closing books or filing returns.

Licensed under the [MIT License](LICENSE). Built as the open-source CLI companion to **[DeferredTaxASC740 (`https://asc740.hanzilla.co`)](https://asc740.hanzilla.co)** and the offline B2B finance toolkit at **[tools.hanzilla.co (`https://tools.hanzilla.co`)](https://tools.hanzilla.co)**.
