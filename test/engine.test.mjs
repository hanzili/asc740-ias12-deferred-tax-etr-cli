import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  PRESET_IDS,
  PROVISION_PRESETS,
  applyBpsCents,
  applyMicroBpsCents,
  clonePresetPayload,
  computeBlendedMicroBps,
  computeRateBpsOfPbt,
  findPresetById,
  formatDtaDtlCsv,
  formatEtrCsv,
  formatGlJeCsv,
  formatPctFromBps,
  formatReportCsv,
  formatUsdExactCents,
  formatUsdFromCents,
  formatUtpCsv,
  getPresetById,
  normalizeProvisionPayload,
  runAsc740Engine,
  verifyGlEntriesBalanced,
} from "../src/index.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const CLI_PATH = path.join(REPO_ROOT, "bin", "cli.mjs");

function runCli(args, options = {}) {
  return spawnSync(process.execPath, [CLI_PATH, ...args], {
    cwd: REPO_ROOT,
    encoding: "utf8",
    ...options,
  });
}

describe("1. Integer-Cent & Micro-Bps Math, FBOS Blended Rate & Formatters", () => {
  it("computes exact Federal Benefit of State Taxes (FBOS) blended rate (21% + 6.5%)", () => {
    const r = computeBlendedMicroBps(2100, 650);
    assert.equal(r.stateNetOfFedMicro, 5_135_000);
    assert.equal(r.blendedMicro, 26_135_000);
    assert.equal(r.stateNetOfFedBps, 514);
    assert.equal(r.blendedBps, 2614);
  });

  it("computes exact 25.74% blended rate for 21% Federal + 6.00% State (vs 27% additive bug)", () => {
    const r = computeBlendedMicroBps(2100, 600);
    assert.equal(r.stateNetOfFedMicro, 4_740_000);
    assert.equal(r.blendedMicro, 25_740_000);
    assert.equal(r.stateNetOfFedBps, 474);
    assert.equal(r.blendedBps, 2574);
  });

  it("handles 0% state tax cleanly (TX/NV/WY)", () => {
    const r = computeBlendedMicroBps(2100, 0);
    assert.equal(r.stateNetOfFedBps, 0);
    assert.equal(r.blendedBps, 2100);
  });

  it("handles California 8.84% C-Corp rate cleanly", () => {
    const r = computeBlendedMicroBps(2100, 884);
    assert.equal(r.stateNetOfFedBps, 698);
    assert.equal(r.blendedBps, 2798);
  });

  it("clamps out-of-range statutory rates safely to [0, 10000]", () => {
    const low = computeBlendedMicroBps(-500, -100);
    assert.equal(low.blendedBps, 0);
    const high = computeBlendedMicroBps(15000, 2000);
    assert.equal(high.blendedBps, 10000);
  });

  it("computes integer-cent bps and micro-bps without floating drift", () => {
    assert.equal(applyBpsCents(10_000_000, 2100), 2_100_000);
    assert.equal(applyMicroBpsCents(10_000_000, 26_135_000), 2_613_500);
    assert.equal(computeRateBpsOfPbt(257_400_00, 1_000_000_00), 2574);
    assert.equal(computeRateBpsOfPbt(100_00, 0), 0);
  });

  it("formats currency and basis points deterministically", () => {
    assert.equal(formatUsdFromCents(12_500_000), "$125,000");
    assert.equal(formatUsdFromCents(-4_500_000), "($45,000)");
    assert.equal(formatUsdFromCents(4_500_000, true), "+$45,000");
    assert.equal(formatUsdExactCents(123456), "$1,234.56");
    assert.equal(formatUsdExactCents(-123456), "($1,234.56)");
    assert.equal(formatUsdExactCents(-123456, false), "-$1,234.56");
    assert.equal(formatPctFromBps(2614), "26.14%");
    assert.equal(formatPctFromBps(-105, true), "-1.05%");
    assert.equal(formatPctFromBps(514, true), "+5.14%");
  });
});

describe("2. All 4 Built-In Presets — Exact $0.00 ETR Variance & $0.00 GL Balance", () => {
  for (const preset of PROVISION_PRESETS) {
    it(`preset "${preset.id}" reconciles ETR bridge to $0.00 and balances every GL entry`, () => {
      const res = runAsc740Engine(
        preset.config,
        preset.permDiffs,
        preset.tempDiffs,
        preset.utpPositions
      );
      assert.equal(res.etrVarianceCents, 0);
      assert.equal(res.etrBridgeSumCents, res.totalIncomeTaxExpenseCents);
      assert.equal(res.glOutOfBalanceCents, 0);
      assert.equal(res.glTotalDebitsCents, res.glTotalCreditsCents);
      assert.ok(res.glEntries.length >= 4);

      const glCheck = verifyGlEntriesBalanced(res.glEntries);
      assert.equal(glCheck.allBalanced, true);
      for (const entry of glCheck.entries) {
        assert.equal(entry.varianceCents, 0, `${preset.id} ${entry.entryNo}`);
      }
    });
  }

  it("returns fallback preset on getPresetById and null on strict findPresetById for unknown id", () => {
    assert.equal(getPresetById("nonexistent").id, "mfg_ccorp");
    assert.equal(findPresetById("nonexistent"), null);
    assert.deepEqual(PRESET_IDS, [
      "mfg_ccorp",
      "saas_growth",
      "multinational_ias12",
      "pe_ma_ppa",
    ]);
  });
});

describe("3. Schedule M-1/M-3, TCJA 80% NOL Cap & IRC §163(j) Engine", () => {
  it("enforces TCJA 80% taxable income cap on post-2017 NOL utilization (saas_growth)", () => {
    const saas = getPresetById("saas_growth");
    const res = runAsc740Engine(
      saas.config,
      saas.permDiffs,
      saas.tempDiffs,
      saas.utpPositions
    );
    assert.ok(res.taxableIncomeBeforeNolCents > 0);
    const expectedMaxNol = applyBpsCents(res.taxableIncomeBeforeNolCents, 8000);
    assert.equal(res.maxNolUtilizableCents, expectedMaxNol);
    assert.equal(res.nolUtilizedCents, expectedMaxNol);
    assert.equal(
      res.taxableIncomeAfterNolCents,
      res.taxableIncomeBeforeNolCents - expectedMaxNol
    );
    assert.ok(res.currentStateTaxCents > 0);
  });

  it("allows 100% NOL offset when TCJA 80% cap toggle is disabled (Pre-2018 NOLs)", () => {
    const saas = getPresetById("saas_growth");
    const res = runAsc740Engine(
      { ...saas.config, applyTcja80PctNolCap: false },
      saas.permDiffs,
      saas.tempDiffs,
      saas.utpPositions
    );
    assert.equal(res.nolUtilizedCents, res.taxableIncomeBeforeNolCents);
    assert.equal(res.taxableIncomeAfterNolCents, 0);
    assert.equal(res.currentFederalTaxCents, 0);
    assert.equal(res.currentStateTaxCents, 0);
    assert.equal(res.etrVarianceCents, 0);
    assert.equal(res.glOutOfBalanceCents, 0);
  });

  it("generates current-year NOL when taxable income before NOL is negative", () => {
    const base = getPresetById("mfg_ccorp");
    const res = runAsc740Engine(
      {
        ...base.config,
        preTaxIncomeCents: -500_000_000,
        openingNolCents: 100_000_000,
      },
      [],
      [],
      []
    );
    assert.equal(res.taxableIncomeBeforeNolCents, -500_000_000);
    assert.equal(res.cyNolGeneratedCents, 500_000_000);
    assert.equal(res.closingNolCents, 600_000_000);
    assert.equal(res.currentFederalTaxCents, 0);
    assert.equal(res.etrVarianceCents, 0);
    assert.equal(res.glOutOfBalanceCents, 0);
  });

  it("computes IRC §163(j) 30% ATI interest disallowance accurately on pe_ma_ppa", () => {
    const pe = getPresetById("pe_ma_ppa");
    const res = runAsc740Engine(
      pe.config,
      pe.permDiffs,
      pe.tempDiffs,
      pe.utpPositions
    );
    assert.equal(res.sec163jLimitCents, 435_000_000);
    assert.equal(res.sec163jDisallowedCents, 185_000_000);
  });

  it("caps §163(j) disallowance at $0 when business interest is below 30% ATI limit", () => {
    const base = getPresetById("mfg_ccorp");
    const res = runAsc740Engine(
      {
        ...base.config,
        businessInterestExpenseCents: 50_000_000,
        atiCents: 500_000_000,
      },
      [],
      [],
      []
    );
    assert.equal(res.sec163jLimitCents, 150_000_000);
    assert.equal(res.sec163jDisallowedCents, 0);
  });

  it("deducts current state tax from federal taxable income under IRC §164 FBOS", () => {
    const base = getPresetById("mfg_ccorp");
    const res = runAsc740Engine(
      {
        ...base.config,
        preTaxIncomeCents: 100_000_000,
        federalRateBps: 2100,
        stateRateBps: 600,
        priorFederalRateBps: 2100,
        priorStateRateBps: 600,
        rdCreditSec41Cents: 0,
        otherCreditsCents: 0,
        rtpCurrentTaxTrueUpCents: 0,
        rtpDeferredTaxTrueUpCents: 0,
      },
      [],
      [],
      []
    );
    assert.equal(res.currentStateTaxCents, 6_000_000);
    assert.equal(res.federalTaxableIncomeCents, 94_000_000);
    assert.equal(res.currentFederalTaxCents, 19_740_000);
    assert.equal(res.totalCurrentTaxExpenseCents, 25_740_000);
    assert.equal(res.effectiveTaxRateBps, 2574);
    assert.equal(res.etrVarianceCents, 0);
    assert.equal(res.glOutOfBalanceCents, 0);
  });

  it("treats favorable permanent differences as negative ETR impact", () => {
    const base = getPresetById("mfg_ccorp");
    const res = runAsc740Engine(
      {
        ...base.config,
        preTaxIncomeCents: 100_000_000,
        stateRateBps: 0,
        priorStateRateBps: 0,
        rdCreditSec41Cents: 0,
        otherCreditsCents: 0,
        rtpCurrentTaxTrueUpCents: 0,
        rtpDeferredTaxTrueUpCents: 0,
      },
      [
        {
          id: "windfall",
          label: "ASC 718 Stock Comp Windfall",
          code: "M1-P5",
          category: "sbc_shortfall",
          amountCents: -10_000_000,
        },
      ],
      [],
      []
    );
    assert.equal(res.taxableIncomeBeforeNolCents, 90_000_000);
    assert.equal(res.currentFederalTaxCents, 18_900_000);
    assert.equal(res.effectiveTaxRateBps, 1890);
    assert.equal(res.etrVarianceCents, 0);
  });

  it("treats unfavorable permanent differences as positive ETR impact", () => {
    const base = getPresetById("mfg_ccorp");
    const res = runAsc740Engine(
      {
        ...base.config,
        preTaxIncomeCents: 100_000_000,
        stateRateBps: 0,
        priorStateRateBps: 0,
        rdCreditSec41Cents: 0,
        otherCreditsCents: 0,
        rtpCurrentTaxTrueUpCents: 0,
        rtpDeferredTaxTrueUpCents: 0,
      },
      [
        {
          id: "sec162m",
          label: "IRC §162(m) Executive Comp > $1M",
          code: "M1-P6",
          category: "sec_162m",
          amountCents: 10_000_000,
        },
      ],
      [],
      []
    );
    assert.equal(res.taxableIncomeBeforeNolCents, 110_000_000);
    assert.equal(res.currentFederalTaxCents, 23_100_000);
    assert.equal(res.effectiveTaxRateBps, 2310);
    assert.equal(res.etrVarianceCents, 0);
  });

  it("recognizes excess non-refundable tax credits as credit carryforward DTA", () => {
    const base = getPresetById("mfg_ccorp");
    const res = runAsc740Engine(
      {
        ...base.config,
        preTaxIncomeCents: 10_000_000,
        rdCreditSec41Cents: 50_000_000,
      },
      [],
      [],
      []
    );
    assert.equal(res.currentFederalTaxCents, 0);
    const creditRow = res.tempRows.find(
      (r) => r.id === "tax_credit_carryforward"
    );
    assert.ok(creditRow);
    assert.ok(creditRow.closingDtaCents > 0);
    assert.equal(res.etrVarianceCents, 0);
    assert.equal(res.glOutOfBalanceCents, 0);
  });
});

describe("4. DTA/DTL Rollforward, Rate Change, ASC 805 PPA & Valuation Allowance", () => {
  it("isolates enacted tax rate increase remeasurement on opening temp diffs", () => {
    const mfg = getPresetById("mfg_ccorp");
    const res = runAsc740Engine(
      mfg.config,
      mfg.permDiffs,
      mfg.tempDiffs,
      mfg.utpPositions
    );
    assert.equal(res.priorBlendedRateBps, 2574);
    assert.equal(res.blendedRateBps, 2614);
    assert.ok(res.totalRateChangePnlImpactCents > 0);
    for (const r of res.tempRows) {
      assert.equal(
        r.openingDeferredCents +
          r.rateChangeRemeasureCents +
          r.cyDeferredMovementCents +
          r.ppaDeferredMovementCents,
        r.closingDeferredCents
      );
    }
  });

  it("produces deferred tax BENEFIT when enacted tax rate decreases on a Net DTL balance", () => {
    const mfg = getPresetById("mfg_ccorp");
    const res = runAsc740Engine(
      {
        ...mfg.config,
        federalRateBps: 1800,
        priorFederalRateBps: 2100,
        stateRateBps: 600,
        priorStateRateBps: 600,
      },
      mfg.permDiffs,
      mfg.tempDiffs,
      mfg.utpPositions
    );
    assert.ok(res.blendedRateBps < res.priorBlendedRateBps);
    assert.ok(res.totalRateChangePnlImpactCents < 0);
    assert.equal(res.etrVarianceCents, 0);
    assert.equal(res.glOutOfBalanceCents, 0);
  });

  it("books ASC 805 M&A PPA intangible DTL strictly to Goodwill (JE-03) with zero Day-1 P&L impact", () => {
    const pe = getPresetById("pe_ma_ppa");
    const res = runAsc740Engine(
      pe.config,
      pe.permDiffs,
      pe.tempDiffs,
      pe.utpPositions
    );
    assert.equal(res.totalPpaGoodwillDtlCents, 583_660_000);
    const je03 = res.glEntries.filter((l) => l.entryNo === "JE-03");
    assert.equal(je03.length, 2);
    assert.equal(je03[0].accountCode, "1900");
    assert.equal(je03[0].debitCents, res.totalPpaGoodwillDtlCents);
    assert.equal(je03[1].accountCode, "2810");
    assert.equal(je03[1].creditCents, res.totalPpaGoodwillDtlCents);
    assert.equal(res.glOutOfBalanceCents, 0);
  });

  it("detects 3-year cumulative loss and schedules 4-sources VA with 80% naked credit cap", () => {
    const saas = getPresetById("saas_growth");
    const res = runAsc740Engine(
      saas.config,
      saas.permDiffs,
      saas.tempDiffs,
      saas.utpPositions
    );
    assert.equal(res.hasThreeYearCumulativeLoss, true);
    assert.ok(res.closingIndefiniteDtlCents > 0);
    assert.ok(res.closingFiniteDtlCents > 0);
    assert.ok(res.closingVaCents > 0);
    assert.ok(res.closingNetDtaOrDtlCents < 0);
    assert.equal(
      res.vaFourSourcesBreakdown.indefiniteDtlNolOffsetCents,
      applyBpsCents(res.closingIndefiniteDtlCents, 8000)
    );
  });

  it("releases Valuation Allowance to $0 when Source 2 Future Taxable Income covers Gross DTA", () => {
    const saas = getPresetById("saas_growth");
    const res = runAsc740Engine(
      {
        ...saas.config,
        vaMode: "four_sources",
        vaFutureTaxableIncomeCents: 10_000_000_000,
      },
      saas.permDiffs,
      saas.tempDiffs,
      saas.utpPositions
    );
    assert.equal(res.closingVaCents, 0);
    assert.ok(res.vaChangePnlExpenseCents < 0);
    assert.equal(res.etrVarianceCents, 0);
    assert.equal(res.glOutOfBalanceCents, 0);
  });

  it("supports Source 3 (Carryback) and Source 4 (Tax Planning Strategies) in 4-sources VA", () => {
    const saas = getPresetById("saas_growth");
    const resNone = runAsc740Engine(
      {
        ...saas.config,
        vaMode: "four_sources",
        vaFutureTaxableIncomeCents: 0,
        vaCarrybackCapacityCents: 0,
        vaTaxPlanningStrategiesCents: 0,
      },
      saas.permDiffs,
      saas.tempDiffs,
      saas.utpPositions
    );
    const resWith = runAsc740Engine(
      {
        ...saas.config,
        vaMode: "four_sources",
        vaFutureTaxableIncomeCents: 0,
        vaCarrybackCapacityCents: 200_000_000,
        vaTaxPlanningStrategiesCents: 500_000_000,
      },
      saas.permDiffs,
      saas.tempDiffs,
      saas.utpPositions
    );
    assert.ok(resWith.closingVaCents < resNone.closingVaCents);
    assert.equal(resWith.etrVarianceCents, 0);
  });

  it("supports manual_pct Valuation Allowance mode at 0%, 50%, and 100%", () => {
    const base = getPresetById("mfg_ccorp");
    for (const vaBps of [0, 5000, 10000]) {
      const res = runAsc740Engine(
        { ...base.config, vaMode: "manual_pct", closingVaPctBps: vaBps },
        base.permDiffs,
        base.tempDiffs,
        base.utpPositions
      );
      assert.equal(
        res.closingVaCents,
        applyBpsCents(res.closingGrossDtaCents, vaBps)
      );
      assert.equal(res.etrVarianceCents, 0);
      assert.equal(res.glOutOfBalanceCents, 0);
    }
  });

  it("recognizes ASC 842 ROU Asset DTL and Lease Liability DTA symmetrically without net ETR distortion", () => {
    const base = getPresetById("mfg_ccorp");
    const res = runAsc740Engine(
      {
        ...base.config,
        preTaxIncomeCents: 100_000_000,
        stateRateBps: 0,
        priorStateRateBps: 0,
        rdCreditSec41Cents: 0,
        otherCreditsCents: 0,
        rtpCurrentTaxTrueUpCents: 0,
        rtpDeferredTaxTrueUpCents: 0,
      },
      [],
      [
        {
          id: "rou",
          label: "ASC 842 ROU Asset",
          category: "leases",
          openingBasisDiffCents: 0,
          cyActivityCents: -50_000_000,
          ppaOrOciBasisAdjCents: 0,
          indefiniteLived: false,
        },
        {
          id: "lease_liab",
          label: "ASC 842 Lease Liability",
          category: "leases",
          openingBasisDiffCents: 0,
          cyActivityCents: 50_000_000,
          ppaOrOciBasisAdjCents: 0,
          indefiniteLived: false,
        },
      ],
      []
    );
    assert.equal(res.closingGrossDtaCents, 10_500_000);
    assert.equal(res.closingGrossDtlCents, 10_500_000);
    assert.equal(res.closingNetDtaOrDtlCents, 0);
    assert.equal(res.effectiveTaxRateBps, 2100);
  });
});

describe("5. FIN 48 UTP, RTP True-Up, ASU 2023-09 & IAS 12 Multinational Engine", () => {
  it("reserves 100% of gross benefit when Step 1 MLTN probability <= 50%", () => {
    const base = getPresetById("mfg_ccorp");
    const res = runAsc740Engine(base.config, base.permDiffs, base.tempDiffs, [
      {
        id: "utp_fail",
        label: "Fails MLTN Test",
        jurisdiction: "State",
        grossBenefitCents: 5_000_000,
        openingUtbCents: 0,
        mltnProbabilityPct: 50,
        largestSettlementBenefitCents: 4_000_000,
        lapseOrSettlementCents: 0,
        interestRateBps: 800,
        penaltyRateBps: 2000,
        yearsAccrued: 1.0,
      },
    ]);
    const row = res.utpRows[0];
    assert.equal(row.mltnPassed, false);
    assert.equal(row.recognizedBenefitCents, 0);
    assert.equal(row.closingUtbCents, 5_000_000);
    assert.equal(row.accruedInterestCents, 400_000);
    assert.equal(row.accruedPenaltyCents, 1_000_000);
    assert.equal(row.totalFin48LiabilityCents, 6_400_000);
    assert.equal(res.etrVarianceCents, 0);
    assert.equal(res.glOutOfBalanceCents, 0);
  });

  it("recognizes Step 2 largest >50% settlement benefit and releases UTB on statute lapse (JE-04)", () => {
    const base = getPresetById("mfg_ccorp");
    const res = runAsc740Engine(base.config, base.permDiffs, base.tempDiffs, [
      {
        id: "utp_pass",
        label: "Passes MLTN",
        jurisdiction: "Federal",
        grossBenefitCents: 10_000_000,
        openingUtbCents: 3_000_000,
        mltnProbabilityPct: 70,
        largestSettlementBenefitCents: 7_000_000,
        lapseOrSettlementCents: 3_000_000,
        interestRateBps: 800,
        penaltyRateBps: 0,
        yearsAccrued: 1.0,
      },
    ]);
    const row = res.utpRows[0];
    assert.equal(row.mltnPassed, true);
    assert.equal(row.recognizedBenefitCents, 7_000_000);
    assert.equal(row.closingUtbCents, 0);
    assert.equal(row.cyPnlImpactCents, -3_000_000);
    const je04 = res.glEntries.filter((e) => e.entryNo === "JE-04");
    assert.ok(je04.length >= 2);
    assert.equal(verifyGlEntriesBalanced(je04).allBalanced, true);
  });

  it("handles RTP pure balance-sheet reclass (+$100k current / -$100k deferred = $0 total ETR impact)", () => {
    const mfg = getPresetById("mfg_ccorp");
    const baseRes = runAsc740Engine(
      {
        ...mfg.config,
        rtpCurrentTaxTrueUpCents: 0,
        rtpDeferredTaxTrueUpCents: 0,
      },
      mfg.permDiffs,
      mfg.tempDiffs,
      mfg.utpPositions
    );
    const reclassRes = runAsc740Engine(
      {
        ...mfg.config,
        rtpCurrentTaxTrueUpCents: 10_000_000,
        rtpDeferredTaxTrueUpCents: -10_000_000,
      },
      mfg.permDiffs,
      mfg.tempDiffs,
      mfg.utpPositions
    );
    assert.equal(
      reclassRes.totalIncomeTaxExpenseCents,
      baseRes.totalIncomeTaxExpenseCents
    );
    assert.equal(reclassRes.etrVarianceCents, 0);
    const je05 = reclassRes.glEntries.filter((e) => e.entryNo === "JE-05");
    assert.equal(je05.length, 4);
    assert.equal(verifyGlEntriesBalanced(je05).allBalanced, true);
  });

  it("models IAS 12 foreign statutory rate differential and ASU 2023-09 Cash Taxes Paid split", () => {
    const ias = getPresetById("multinational_ias12");
    const res = runAsc740Engine(
      ias.config,
      ias.permDiffs,
      ias.tempDiffs,
      ias.utpPositions
    );
    assert.equal(res.consolidatedPbtCents, 3_200_000_000);
    assert.equal(res.currentForeignTaxCents, 350_000_000);
    const foreignRow = res.etrBridge.find((r) => r.id === "foreign_rate_diff");
    assert.ok(foreignRow);
    assert.equal(foreignRow.taxImpactCents, 56_000_000);
    assert.equal(res.totalCashTaxesPaidCents, 773_000_000);
    assert.ok(res.cashTaxForeignPctBps > 4000);
  });

  it("creates Foreign Loss DTA under IAS 12 when foreignPreTaxIncomeCents < 0", () => {
    const ias = getPresetById("multinational_ias12");
    const res = runAsc740Engine(
      {
        ...ias.config,
        foreignPreTaxIncomeCents: -200_000_000,
        foreignStatutoryRateBps: 2500,
      },
      ias.permDiffs,
      ias.tempDiffs,
      ias.utpPositions
    );
    const fRow = res.tempRows.find((r) => r.id === "foreign_nol_dta");
    assert.ok(fRow);
    assert.equal(fRow.closingDtaCents, 50_000_000);
    assert.equal(res.etrVarianceCents, 0);
    assert.equal(res.glOutOfBalanceCents, 0);
  });

  it("identifies ASU 2023-09 5% statutory threshold items (>= 105 bps at 21% Fed)", () => {
    const mfg = getPresetById("mfg_ccorp");
    const res = runAsc740Engine(
      mfg.config,
      mfg.permDiffs,
      mfg.tempDiffs,
      mfg.utpPositions
    );
    assert.equal(res.asu2023ThresholdBps, 105);
    assert.ok(res.asu2023MaterialItems.length >= 2);
  });

  it("handles zero pre-tax income and zero cash taxes paid without NaN", () => {
    const base = getPresetById("mfg_ccorp");
    const res = runAsc740Engine(
      {
        ...base.config,
        preTaxIncomeCents: 0,
        foreignPreTaxIncomeCents: 0,
        cashTaxPaidFederalCents: 0,
        cashTaxPaidStateCents: 0,
        cashTaxPaidForeignCents: 0,
      },
      base.permDiffs,
      base.tempDiffs,
      base.utpPositions
    );
    assert.equal(Number.isFinite(res.effectiveTaxRateBps), true);
    assert.equal(res.effectiveTaxRateBps, 0);
    assert.equal(res.totalCashTaxesPaidCents, 0);
    assert.equal(res.cashTaxFederalPctBps, 0);
    assert.equal(res.etrVarianceCents, 0);
    assert.equal(res.glOutOfBalanceCents, 0);
  });

  it("maintains exact $0.00 ETR and GL variance across 20 randomized stress scenarios", () => {
    const base = getPresetById("mfg_ccorp");
    for (let i = 0; i < 20; i++) {
      const pbt = (i % 2 === 0 ? 1 : -1) * (250_000_000 + i * 7_312_345);
      const fed = 1500 + (i % 10) * 100;
      const state = (i % 9) * 115;
      const priorState = ((i + 3) % 9) * 115;
      const res = runAsc740Engine(
        {
          ...base.config,
          preTaxIncomeCents: pbt,
          foreignPreTaxIncomeCents: i % 3 === 0 ? 120_000_000 : 0,
          foreignStatutoryRateBps: 1900 + (i % 5) * 200,
          federalRateBps: fed,
          stateRateBps: state,
          priorFederalRateBps: 2100,
          priorStateRateBps: priorState,
          openingNolCents: i * 40_000_000,
          vaMode: i % 2 === 0 ? "manual_pct" : "four_sources",
          closingVaPctBps: (i * 1700) % 10000,
          rtpCurrentTaxTrueUpCents: (i - 10) * 33_333,
          rtpDeferredTaxTrueUpCents: (5 - i) * 22_222,
        },
        base.permDiffs,
        base.tempDiffs,
        base.utpPositions
      );
      assert.equal(res.etrVarianceCents, 0);
      assert.equal(res.glOutOfBalanceCents, 0);
      assert.equal(verifyGlEntriesBalanced(res.glEntries).allBalanced, true);
    }
  });
});

describe("6. Payload Normalization, CSV Formatters & Sample Fixtures", () => {
  it("validates and normalizes minimal config JSON payloads", () => {
    const norm = normalizeProvisionPayload({
      config: {
        entityName: "Minimal Corp",
        preTaxIncomeCents: 100_000_000,
        federalRateBps: 2100,
        stateRateBps: 600,
      },
    });
    assert.equal(norm.config.standard, "ASC_740");
    assert.equal(norm.config.vaMode, "manual_pct");
    assert.equal(norm.config.priorStateRateBps, 600);
    assert.deepEqual(norm.permDiffs, []);
  });

  it("rejects invalid accounting standards and VA modes cleanly", () => {
    assert.throws(
      () =>
        normalizeProvisionPayload({
          config: { standard: "INVALID_STD", preTaxIncomeCents: 1000 },
        }),
      /Invalid accounting standard/
    );
    assert.throws(
      () =>
        normalizeProvisionPayload({
          config: { vaMode: "bogus", preTaxIncomeCents: 1000 },
        }),
      /Invalid vaMode/
    );
  });

  it("validates all 4 JSON fixtures in samples/ match exact engine tie-outs", () => {
    for (const id of PRESET_IDS) {
      const p = path.join(REPO_ROOT, "samples", `${id}.json`);
      assert.equal(fs.existsSync(p), true, `Missing sample ${id}.json`);
      const parsed = JSON.parse(fs.readFileSync(p, "utf8"));
      const norm = normalizeProvisionPayload(parsed);
      const res = runAsc740Engine(
        norm.config,
        norm.permDiffs,
        norm.tempDiffs,
        norm.utpPositions
      );
      assert.equal(res.etrVarianceCents, 0);
      assert.equal(res.glOutOfBalanceCents, 0);
    }
  });

  it("generates well-formed RFC-4180 CSVs for report, etr, dtadtl, utp, and je", () => {
    const preset = clonePresetPayload(getPresetById("mfg_ccorp"));
    const res = runAsc740Engine(
      preset.config,
      preset.permDiffs,
      preset.tempDiffs,
      preset.utpPositions
    );
    assert.match(formatReportCsv(preset.config, res), /^Section,Metric \/ Category/);
    assert.match(formatEtrCsv(preset.config, res), /ASU_2023_09_Category/);
    assert.match(formatDtaDtlCsv(preset.config, res), /RateChangeRemeasure_USD/);
    assert.match(formatUtpCsv(preset.config, res), /TotalFin48Liability_USD/);
    assert.match(formatGlJeCsv(preset.config, res), /TOTAL,Grand Total Proof/);
  });
});

describe("7. CLI Integration, Subcommands, Output Modes & Exit-Code-2 Guardrails", () => {
  it("prints version with --version and help with --help", () => {
    const v = runCli(["--version"]);
    assert.equal(v.status, 0);
    assert.equal(v.stdout.trim(), "1.0.0");

    const h = runCli(["--help"]);
    assert.equal(h.status, 0);
    assert.match(h.stdout, /asc740-tax v1\.0\.0/);
    assert.match(h.stdout, /https:\/\/asc740\.hanzilla\.co/);
  });

  it("runs --demo successfully and renders balanced report", () => {
    const r = runCli(["--demo"]);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Midwest Precision Components Corp\./);
    assert.match(r.stdout, /Variance: \$0\.00/);
    assert.match(r.stdout, /BALANCED/);
  });

  it("supports presets subcommand in Markdown and --json modes", () => {
    const md = runCli(["presets"]);
    assert.equal(md.status, 0);
    assert.match(md.stdout, /`mfg_ccorp`/);
    assert.match(md.stdout, /`pe_ma_ppa`/);

    const js = runCli(["presets", "--json"]);
    assert.equal(js.status, 0);
    const list = JSON.parse(js.stdout);
    assert.equal(list.length, 4);
  });

  it("supports sample subcommand piped into report -i - --json", () => {
    const sample = runCli(["sample", "pe_ma_ppa"]);
    assert.equal(sample.status, 0);
    const piped = runCli(["report", "-i", "-", "--json"], {
      input: sample.stdout,
    });
    assert.equal(piped.status, 0);
    const parsed = JSON.parse(piped.stdout);
    assert.equal(parsed.source, "stdin");
    assert.equal(parsed.totalPpaGoodwillDtlCents, 583_660_000);
    assert.equal(parsed.etrVarianceCents, 0);
    assert.equal(parsed.glOutOfBalanceCents, 0);
  });

  it("supports etr, dtadtl, utp, and je subcommands in Markdown, JSON, and CSV", () => {
    for (const cmd of ["etr", "dtadtl", "utp", "je"]) {
      const md = runCli([cmd, "--preset", "mfg_ccorp"]);
      assert.equal(md.status, 0, `${cmd} markdown failed`);
      assert.ok(md.stdout.length > 100);

      const js = runCli([cmd, "--preset", "mfg_ccorp", "--json"]);
      assert.equal(js.status, 0, `${cmd} json failed`);
      const obj = JSON.parse(js.stdout);
      assert.equal(obj.entityName, "Midwest Precision Components Corp.");

      const csv = runCli([cmd, "--preset", "mfg_ccorp", "--csv"]);
      assert.equal(csv.status, 0, `${cmd} csv failed`);
      assert.ok(csv.stdout.split("\n").length >= 3);
    }
  });

  it("exports balanced GL JE CSV via --je-csv and writes to disk via -o", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "asc740-cli-"));
    const outFile = path.join(tmpDir, "provision-je.csv");
    try {
      const r = runCli(["je", "--preset", "pe_ma_ppa", "--je-csv", "-o", outFile]);
      assert.equal(r.status, 0);
      assert.equal(fs.existsSync(outFile), true);
      const content = fs.readFileSync(outFile, "utf8");
      assert.match(content, /JE-03/);
      assert.match(content, /BALANCED/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("loads sample file via -i and applies CLI override flags (--no-tcja-80, --state-rate, --standard)", () => {
    const r = runCli([
      "report",
      "-i",
      "samples/saas_growth.json",
      "--no-tcja-80",
      "--state-rate",
      "500",
      "--standard",
      "IAS_12",
      "--json",
    ]);
    assert.equal(r.status, 0);
    const data = JSON.parse(r.stdout);
    assert.equal(data.config.standard, "IAS_12");
    assert.equal(data.config.applyTcja80PctNolCap, false);
    assert.equal(data.taxableIncomeAfterNolCents, 0);
    assert.equal(data.etrVarianceCents, 0);
    assert.equal(data.glOutOfBalanceCents, 0);
  });

  it("triggers exit code 2 on --fail-on-va-required for saas_growth and exits 0 for mfg_ccorp", () => {
    const failRun = runCli([
      "dtadtl",
      "--preset",
      "saas_growth",
      "--fail-on-va-required",
    ]);
    assert.equal(failRun.status, 2);

    const passRun = runCli([
      "dtadtl",
      "--preset",
      "mfg_ccorp",
      "--fail-on-va-required",
    ]);
    assert.equal(passRun.status, 0);
  });

  it("passes --fail-on-etr-variance and --fail-on-gl-imbalance with exit code 0 on all 4 presets", () => {
    for (const id of PRESET_IDS) {
      const r = runCli([
        "report",
        "--preset",
        id,
        "--fail-on-etr-variance",
        "--fail-on-gl-imbalance",
      ]);
      assert.equal(r.status, 0, `Preset ${id} failed audit guardrails`);
    }
  });

  it("exits with code 1 on unknown preset, missing input file, or unknown subcommand", () => {
    assert.equal(runCli(["report", "--preset", "does_not_exist"]).status, 1);
    assert.equal(runCli(["report", "-i", "samples/missing.json"]).status, 1);
    assert.equal(runCli(["bogus_command"]).status, 1);
  });
});
