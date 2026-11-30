import {
  formatPctFromBps,
  formatUsdExactCents,
  verifyGlEntriesBalanced,
} from "./engine.mjs";

function csvEscape(value) {
  const s = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function toCsvLine(cells) {
  return cells.map(csvEscape).join(",");
}

function centsToDecimal(cents) {
  const rounded = Math.round(cents);
  const neg = rounded < 0;
  const abs = Math.abs(rounded);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${neg ? "-" : ""}${whole}.${frac}`;
}

function standardLabel(standard) {
  return standard === "IAS_12" ? "IAS 12 (IFRS)" : "ASC 740 (US GAAP)";
}

export function formatEtrMarkdown(config, result) {
  const lines = [
    `# ETR Reconciliation Bridge & ASU 2023-09 Disaggregation — ${config.entityName}`,
    "",
    `- **Fiscal Year:** FY ${config.fiscalYear} | **Standard:** ${standardLabel(config.standard)} | **Consolidated PBT:** ${formatUsdExactCents(result.consolidatedPbtCents)}`,
    `- **Blended Federal + State Rate (FBOS):** ${formatPctFromBps(result.blendedRateBps)} (Fed ${formatPctFromBps(config.federalRateBps)} + State Net of Fed ${formatPctFromBps(result.stateNetOfFedBps)} | Prior Blended: ${formatPctFromBps(result.priorBlendedRateBps)})`,
    `- **Total Income Tax Provision:** **${formatUsdExactCents(result.totalIncomeTaxExpenseCents)}** | **Effective Tax Rate (ETR):** **${formatPctFromBps(result.effectiveTaxRateBps)}**`,
    `- **ETR Bridge Tie-Out:** Sum ${formatUsdExactCents(result.etrBridgeSumCents)} vs. Provision ${formatUsdExactCents(result.totalIncomeTaxExpenseCents)} (**Variance: ${formatUsdExactCents(result.etrVarianceCents)}**)`,
    `- **ASU 2023-09 5% Statutory Threshold:** \`>= ${formatPctFromBps(result.asu2023ThresholdBps)}\` (${result.asu2023ThresholdBps} bps) — **${result.asu2023MaterialItems.length}** material reconciling categories`,
    "",
    "## Effective Tax Rate (ETR) Reconciliation Bridge",
    "",
    "| Reconciling Item | ASU 2023-09 Category | Tax Impact (USD) | Rate Impact | >=5% Threshold | Notes |",
    "| --- | --- | ---: | ---: | :---: | --- |",
  ];

  for (const row of result.etrBridge) {
    const isMaterial =
      row.id !== "statutory_federal" &&
      Math.abs(row.rateBps) >= result.asu2023ThresholdBps;
    lines.push(
      `| ${row.category} | ${row.asu2023Category} | ${formatUsdExactCents(row.taxImpactCents)} | ${formatPctFromBps(row.rateBps, row.id !== "statutory_federal")} | ${row.id === "statutory_federal" ? "Base" : isMaterial ? "YES" : "No"} | ${row.notes} |`
    );
  }

  lines.push(
    `| **Total Income Tax Provision / ETR** | **Exact Tie-Out (${formatUsdExactCents(result.etrVarianceCents)} Variance)** | **${formatUsdExactCents(result.etrBridgeSumCents)}** | **${formatPctFromBps(result.effectiveTaxRateBps)}** | — | Current ${formatUsdExactCents(result.totalCurrentTaxExpenseCents)} + Deferred ${formatUsdExactCents(result.totalDeferredTaxExpenseCents)} |`
  );

  lines.push(
    "",
    "## ASU 2023-09 Cash Taxes Paid Disaggregation (Net of Refunds)",
    "",
    "| Jurisdiction | Cash Taxes Paid (USD) | Share of Total |",
    "| --- | ---: | ---: |",
    `| Federal | ${formatUsdExactCents(config.cashTaxPaidFederalCents)} | ${formatPctFromBps(result.cashTaxFederalPctBps)} |`,
    `| State & Local | ${formatUsdExactCents(config.cashTaxPaidStateCents)} | ${formatPctFromBps(result.cashTaxStatePctBps)} |`,
    `| Foreign | ${formatUsdExactCents(config.cashTaxPaidForeignCents)} | ${formatPctFromBps(result.cashTaxForeignPctBps)} |`,
    `| **Total Cash Taxes Paid** | **${formatUsdExactCents(result.totalCashTaxesPaidCents)}** | **100.00%** |`
  );

  return lines.join("\n");
}

export function formatDtaDtlMarkdown(config, result) {
  const b = result.vaFourSourcesBreakdown;
  const lines = [
    `# DTA / DTL Rollforward & Valuation Allowance — ${config.entityName}`,
    "",
    `- **Fiscal Year:** FY ${config.fiscalYear} | **Standard:** ${standardLabel(config.standard)} | **Blended Rate:** ${formatPctFromBps(result.priorBlendedRateBps)} → **${formatPctFromBps(result.blendedRateBps)}**`,
    `- **Closing Gross DTA:** ${formatUsdExactCents(result.closingGrossDtaCents)} | **Closing Valuation Allowance:** ${formatUsdExactCents(result.closingVaCents)} | **Closing Gross DTL:** ${formatUsdExactCents(result.closingGrossDtlCents)}`,
    `- **Closing Net DTA / (DTL):** **${formatUsdExactCents(result.closingNetDtaOrDtlCents)}** (Opening Net: ${formatUsdExactCents(result.openingNetDtaOrDtlCents)})`,
    `- **Enacted Rate-Change P&L Impact:** ${formatUsdExactCents(result.totalRateChangePnlImpactCents)} | **ASC 805 PPA Goodwill DTL (JE-03):** ${formatUsdExactCents(result.totalPpaGoodwillDtlCents)}`,
    `- **3-Year Cumulative PBT:** ${formatUsdExactCents(result.threeYearCumulativePbtCents)} (${result.hasThreeYearCumulativeLoss ? "**3-YEAR CUMULATIVE LOSS — NEGATIVE EVIDENCE**" : "Profitable — Positive Evidence"})`,
    "",
    "## Temporary Difference & Deferred Tax Rollforward",
    "",
    "| Temporary Difference | Life | Opening Basis | CY M-1/M-3 | PPA / OCI Adj | Closing Basis | Opening Def. | Rate Change | CY Deferred | PPA Deferred | **Closing Def.** |",
    "| --- | :---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];

  for (const r of result.tempRows) {
    lines.push(
      `| ${r.label} | ${r.indefiniteLived ? "Indef." : "Finite"} | ${formatUsdExactCents(r.openingBasisDiffCents)} | ${formatUsdExactCents(r.cyActivityCents)} | ${formatUsdExactCents(r.ppaOrOciBasisAdjCents)} | ${formatUsdExactCents(r.closingBasisDiffCents)} | ${formatUsdExactCents(r.openingDeferredCents)} | ${formatUsdExactCents(r.rateChangeRemeasureCents)} | ${formatUsdExactCents(r.cyDeferredMovementCents)} | ${formatUsdExactCents(r.ppaDeferredMovementCents)} | **${formatUsdExactCents(r.closingDeferredCents)}** |`
    );
  }

  lines.push(
    "",
    `## ASC 740-10-30-5 Valuation Allowance Assessment (Mode: \`${config.vaMode}\`)`,
    "",
    "| Source / Metric | Tax-Effected Amount (USD) | Notes |",
    "| --- | ---: | --- |",
    `| Closing Gross Deferred Tax Assets (DTA) | ${formatUsdExactCents(result.closingGrossDtaCents)} | Total deductible temp diffs + NOL + credit carryforwards |`,
    `| Source 1: Reversing Finite-Lived DTLs | ${formatUsdExactCents(b.closingFiniteDtlCents)} | Scheduled taxable temp difference reversals |`,
    `| Source 1b: 80% Indefinite-Lived DTL Offset (TCJA Naked Credit Relief) | ${formatUsdExactCents(b.indefiniteDtlNolOffsetCents)} | Indefinite DTLs ${formatUsdExactCents(result.closingIndefiniteDtlCents)} × 80% capped at NOL DTA |`,
    `| Source 2: Future Taxable Income (Excl. Reversals) | ${formatUsdExactCents(b.source2FutureIncomeTaxEffCents)} | Pre-tax ${formatUsdExactCents(config.vaFutureTaxableIncomeCents)} at ${formatPctFromBps(result.blendedRateBps)} |`,
    `| Source 3: Taxable Income in Carryback Years | ${formatUsdExactCents(b.source3CarrybackTaxEffCents)} | Pre-tax ${formatUsdExactCents(config.vaCarrybackCapacityCents)} |`,
    `| Source 4: Qualifying Tax-Planning Strategies | ${formatUsdExactCents(b.source4PlanningTaxEffCents)} | Pre-tax ${formatUsdExactCents(config.vaTaxPlanningStrategiesCents)} |`,
    `| **Total 4-Sources Realizability Support** | **${formatUsdExactCents(result.vaFourSourcesSupportCents)}** | Compare against Closing Gross DTA |`,
    `| Opening Valuation Allowance | ${formatUsdExactCents(result.openingVaCents)} | Opening VA% ${formatPctFromBps(config.openingVaPctBps)} |`,
    `| **Closing Valuation Allowance** | **${formatUsdExactCents(result.closingVaCents)}** | **P&L VA Expense / (Release): ${formatUsdExactCents(result.vaChangePnlExpenseCents)}** |`
  );

  return lines.join("\n");
}

export function formatUtpMarkdown(config, result) {
  const lines = [
    `# FIN 48 (ASC 740-10) / IFRIC 23 Uncertain Tax Positions — ${config.entityName}`,
    "",
    `- **Fiscal Year:** FY ${config.fiscalYear} | **Standard:** ${standardLabel(config.standard)} | **Positions Evaluated:** ${result.utpRows.length}`,
    `- **Opening UTB Balance:** ${formatUsdExactCents(result.totalOpeningUtbCents)} | **Closing UTB Balance:** ${formatUsdExactCents(result.totalClosingUtbCents)}`,
    `- **Accrued Interest:** ${formatUsdExactCents(result.totalUtpInterestCents)} | **Accrued Penalties:** ${formatUsdExactCents(result.totalUtpPenaltyCents)} | **Total FIN 48 Liability:** **${formatUsdExactCents(result.totalFin48LiabilityCents)}**`,
    `- **Current-Year FIN 48 P&L Impact:** **${formatUsdExactCents(result.totalFin48PnlExpenseCents)}**`,
    "",
  ];

  if (result.utpRows.length === 0) {
    lines.push("_No uncertain tax positions recorded for this period._");
    return lines.join("\n");
  }

  lines.push(
    "| Position | Jurisd. | Gross Benefit | Step 1 MLTN (>50%) | Step 2 Recognized | Opening UTB | Lapse / Settle | Closing UTB | Interest | Penalty | **Total Liability** | **CY P&L Impact** |",
    "| --- | :---: | ---: | :---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |"
  );

  for (const r of result.utpRows) {
    lines.push(
      `| ${r.label} | ${r.jurisdiction} | ${formatUsdExactCents(r.grossBenefitCents)} | ${r.mltnPassed ? "PASS" : "FAIL (0%)"} | ${formatUsdExactCents(r.recognizedBenefitCents)} | ${formatUsdExactCents(r.openingUtbCents)} | ${formatUsdExactCents(r.lapseOrSettlementCents)} | ${formatUsdExactCents(r.closingUtbCents)} | ${formatUsdExactCents(r.accruedInterestCents)} | ${formatUsdExactCents(r.accruedPenaltyCents)} | **${formatUsdExactCents(r.totalFin48LiabilityCents)}** | **${formatUsdExactCents(r.cyPnlImpactCents)}** |`
    );
  }

  lines.push(
    `| **TOTAL FIN 48 / UTP** | — | — | — | — | **${formatUsdExactCents(result.totalOpeningUtbCents)}** | — | **${formatUsdExactCents(result.totalClosingUtbCents)}** | **${formatUsdExactCents(result.totalUtpInterestCents)}** | **${formatUsdExactCents(result.totalUtpPenaltyCents)}** | **${formatUsdExactCents(result.totalFin48LiabilityCents)}** | **${formatUsdExactCents(result.totalFin48PnlExpenseCents)}** |`
  );

  return lines.join("\n");
}

export function formatJeMarkdown(config, result) {
  const check = verifyGlEntriesBalanced(result.glEntries);
  const lines = [
    `# Balanced $0.00 Income Tax Provision GL Journal Entries — ${config.entityName}`,
    "",
    `- **Fiscal Year:** FY ${config.fiscalYear} | **Standard:** ${standardLabel(config.standard)} | **Entries:** ${check.entries.length} (${result.glEntries.length} lines)`,
    `- **Grand Total Proof:** DR ${formatUsdExactCents(result.glTotalDebitsCents)} = CR ${formatUsdExactCents(result.glTotalCreditsCents)} (**Variance: ${formatUsdExactCents(result.glOutOfBalanceCents)} — ${check.allBalanced ? "BALANCED" : "OUT OF BALANCE"}**)`,
    "",
    "## Per-Entry Balance Verification",
    "",
    "| Entry | Title | Total Debits (USD) | Total Credits (USD) | Variance | Status |",
    "| :---: | --- | ---: | ---: | ---: | :---: |",
  ];

  for (const e of check.entries) {
    lines.push(
      `| \`${e.entryNo}\` | ${e.entryTitle} | ${formatUsdExactCents(e.debitCents)} | ${formatUsdExactCents(e.creditCents)} | ${formatUsdExactCents(e.varianceCents)} | ${e.isBalanced ? "BALANCED" : "IMBALANCED"} |`
    );
  }

  lines.push(
    "",
    "## Detailed General Ledger Lines",
    "",
    "| Entry | Account | Account Name | Debit (USD) | Credit (USD) | Memo |",
    "| :---: | :---: | --- | ---: | ---: | --- |"
  );

  for (const l of result.glEntries) {
    lines.push(
      `| \`${l.entryNo}\` | \`${l.accountCode}\` | ${l.accountName} | ${l.debitCents > 0 ? formatUsdExactCents(l.debitCents) : ""} | ${l.creditCents > 0 ? formatUsdExactCents(l.creditCents) : ""} | ${l.memo} |`
    );
  }

  lines.push(
    `| **TOTAL** | — | **Balanced Check (${formatUsdExactCents(result.glOutOfBalanceCents)} variance)** | **${formatUsdExactCents(result.glTotalDebitsCents)}** | **${formatUsdExactCents(result.glTotalCreditsCents)}** | ${check.allBalanced ? "All JE-01..JE-05 balanced $0.00" : "IMBALANCE DETECTED"} |`
  );

  return lines.join("\n");
}

export function formatFullReportMarkdown(config, permDiffs, result) {
  const glCheck = verifyGlEntriesBalanced(result.glEntries);
  const lines = [
    `# ASC 740 / IAS 12 Income Tax Provision Workpaper — ${config.entityName}`,
    "",
    `- **Fiscal Year:** FY ${config.fiscalYear} | **Standard:** ${standardLabel(config.standard)} | **Preset:** \`${config.presetId}\``,
    `- **Consolidated Pre-Tax Book Income (PBT):** ${formatUsdExactCents(result.consolidatedPbtCents)} (Domestic ${formatUsdExactCents(config.preTaxIncomeCents)} + Foreign ${formatUsdExactCents(config.foreignPreTaxIncomeCents)})`,
    `- **Blended Federal + State Rate (FBOS):** **${formatPctFromBps(result.blendedRateBps)}** (Fed ${formatPctFromBps(config.federalRateBps)} + State ${formatPctFromBps(config.stateRateBps)} × (1 - Fed) = ${formatPctFromBps(result.stateNetOfFedBps)} net; Prior Blended: ${formatPctFromBps(result.priorBlendedRateBps)})`,
    `- **Total Income Tax Provision:** **${formatUsdExactCents(result.totalIncomeTaxExpenseCents)}** (Current ${formatUsdExactCents(result.totalCurrentTaxExpenseCents)} + Deferred ${formatUsdExactCents(result.totalDeferredTaxExpenseCents)})`,
    `- **Effective Tax Rate (ETR):** **${formatPctFromBps(result.effectiveTaxRateBps)}** | **ETR Bridge Variance:** **${formatUsdExactCents(result.etrVarianceCents)}** | **GL Balance Check:** **${formatUsdExactCents(result.glOutOfBalanceCents)}** (${glCheck.allBalanced ? "BALANCED" : "IMBALANCED"})`,
    "",
    "## 1. Schedule M-1 / M-3 Book-to-Tax, TCJA 80% NOL Cap & IRC §163(j)",
    "",
    "| Line Item | Reference | Amount (USD) | Notes |",
    "| --- | --- | ---: | --- |",
    `| Domestic Pre-Tax GAAP Income (Book) | M-1 Line 1 | ${formatUsdExactCents(config.preTaxIncomeCents)} | Starting domestic PBT |`,
    `| Total Permanent Differences (${permDiffs.length} items) | M-1 / M-3 | ${formatUsdExactCents(result.totalPermDiffsCents)} | Alters ETR permanently; zero DTA/DTL |`,
    `| Total Current-Year Temporary Differences | M-1 / M-3 | ${formatUsdExactCents(result.totalCyNonNolTempDiffsCents)} | Shifts tax timing; creates DTA/DTL |`,
    `| Taxable Income / (Loss) Before NOL | Pre-NOL TI | ${formatUsdExactCents(result.taxableIncomeBeforeNolCents)} | Book + Perm + CY Temp |`,
    `| NOL Utilized / (CY NOL Generated) | IRC §172(a)(2) | ${result.nolUtilizedCents > 0 ? formatUsdExactCents(-result.nolUtilizedCents) : formatUsdExactCents(result.cyNolGeneratedCents)} | ${config.applyTcja80PctNolCap ? "TCJA 80% Cap Active" : "Pre-TCJA 100%"} · Opening ${formatUsdExactCents(config.openingNolCents)} → Closing ${formatUsdExactCents(result.closingNolCents)} |`,
    `| Taxable Income After NOL (State Base) | State TI | ${formatUsdExactCents(result.taxableIncomeAfterNolCents)} | Current State Tax @ ${formatPctFromBps(config.stateRateBps)} = ${formatUsdExactCents(result.currentStateTaxCents)} |`,
    `| Less: Current State Income Tax Deduction | IRC §164 FBOS | ${formatUsdExactCents(-result.currentStateTaxCents)} | Deductible before Federal tax |`,
    `| Federal Taxable Income | Form 1120 L30 | ${formatUsdExactCents(result.federalTaxableIncomeCents)} | Gross Fed Tax @ ${formatPctFromBps(config.federalRateBps)} = ${formatUsdExactCents(result.currentFederalTaxBeforeCreditsCents)} |`,
    `| Tax Credits Applied (§41 R&D + Other) | Form 6765 / 3800 | ${formatUsdExactCents(-result.utilizedCreditsCents)} | Gross Credits ${formatUsdExactCents(result.totalTaxCreditsCents)} · Carryforward ${formatUsdExactCents(result.unusedCreditCarryforwardCents)} |`,
    `| **Current Federal + State + Foreign Tax** | **Pre-RTP/UTP** | **${formatUsdExactCents(result.totalCurrentTaxBeforeRtpUtpCents)}** | Fed ${formatUsdExactCents(result.currentFederalTaxCents)} + State ${formatUsdExactCents(result.currentStateTaxCents)} + Foreign ${formatUsdExactCents(result.currentForeignTaxCents)} |`,
    `| IRC §163(j) 30% ATI Interest Limitation | Form 8990 | ${formatUsdExactCents(result.sec163jDisallowedCents)} | 30% ATI Limit ${formatUsdExactCents(result.sec163jLimitCents)} vs Interest ${formatUsdExactCents(config.businessInterestExpenseCents)} |`,
    `| Net Income Taxes Payable / (Refundable) | Est. Paid ${formatUsdExactCents(config.estimatedTaxPaymentsMadeCents)} | ${formatUsdExactCents(result.incomeTaxPayableOrReceivableCents)} | Incl. Current RTP ${formatUsdExactCents(config.rtpCurrentTaxTrueUpCents)} |`,
    "",
    formatEtrMarkdown(config, result).replace(/^# .*\n/, "## 2. Effective Tax Rate (ETR) Bridge & ASU 2023-09 Disaggregation\n"),
    "",
    formatDtaDtlMarkdown(config, result).replace(/^# .*\n/, "## 3. DTA / DTL Rollforward & Valuation Allowance\n"),
    "",
    formatUtpMarkdown(config, result).replace(/^# .*\n/, "## 4. FIN 48 (ASC 740-10) / IFRIC 23 Uncertain Tax Positions\n"),
    "",
    formatJeMarkdown(config, result).replace(/^# .*\n/, "## 5. Balanced $0.00 Year-End Provision GL Journal Entries\n"),
    "",
    "> *Disclaimer: 100% offline technical accounting preparation utility for US GAAP ASC 740 & IFRS IAS 12 — not CPA, tax attorney, financial statement audit, or statutory filing advice. Companion browser workbench: https://asc740.hanzilla.co*",
  ];

  return lines.join("\n");
}

export function formatReportCsv(config, result) {
  const rows = [
    toCsvLine([
      "Section",
      "Metric / Category",
      "ASU 2023-09 / Reference",
      "Amount_USD",
      "Rate_Pct",
      "Notes",
    ]),
    toCsvLine([
      "Summary",
      "Entity",
      config.presetId,
      "",
      "",
      `${config.entityName} (FY ${config.fiscalYear}, ${standardLabel(config.standard)})`,
    ]),
    toCsvLine([
      "Summary",
      "Consolidated Pre-Tax Income",
      "Consolidated PBT",
      centsToDecimal(result.consolidatedPbtCents),
      "",
      `Domestic ${centsToDecimal(config.preTaxIncomeCents)} + Foreign ${centsToDecimal(config.foreignPreTaxIncomeCents)}`,
    ]),
    toCsvLine([
      "Summary",
      "Blended Federal + State Rate (FBOS)",
      "IRC §164",
      "",
      formatPctFromBps(result.blendedRateBps),
      `Fed ${formatPctFromBps(config.federalRateBps)} + State Net of Fed ${formatPctFromBps(result.stateNetOfFedBps)}`,
    ]),
    toCsvLine([
      "Summary",
      "Total Current Income Tax Expense",
      "Current Provision",
      centsToDecimal(result.totalCurrentTaxExpenseCents),
      "",
      `Fed ${centsToDecimal(result.currentFederalTaxCents)} + State ${centsToDecimal(result.currentStateTaxCents)} + Foreign ${centsToDecimal(result.currentForeignTaxCents)} + FIN48 ${centsToDecimal(result.totalFin48PnlExpenseCents)} + RTP ${centsToDecimal(config.rtpCurrentTaxTrueUpCents)}`,
    ]),
    toCsvLine([
      "Summary",
      "Total Deferred Income Tax Expense / (Benefit)",
      "Deferred Provision",
      centsToDecimal(result.totalDeferredTaxExpenseCents),
      "",
      `CY Temp ${centsToDecimal(result.deferredTaxBeforeVaRateChangeCents)} + Rate Change ${centsToDecimal(result.totalRateChangePnlImpactCents)} + VA ${centsToDecimal(result.vaChangePnlExpenseCents)} + RTP ${centsToDecimal(config.rtpDeferredTaxTrueUpCents)}`,
    ]),
    toCsvLine([
      "Summary",
      "Total Income Tax Provision",
      "Total Tax Expense",
      centsToDecimal(result.totalIncomeTaxExpenseCents),
      formatPctFromBps(result.effectiveTaxRateBps),
      `ETR Bridge Variance: ${centsToDecimal(result.etrVarianceCents)}`,
    ]),
    toCsvLine([
      "Summary",
      "Closing Net DTA / (DTL)",
      "Balance Sheet",
      centsToDecimal(result.closingNetDtaOrDtlCents),
      "",
      `Gross DTA ${centsToDecimal(result.closingGrossDtaCents)} - VA ${centsToDecimal(result.closingVaCents)} - Gross DTL ${centsToDecimal(result.closingGrossDtlCents)}`,
    ]),
    toCsvLine([
      "Summary",
      "Closing FIN 48 UTP Liability",
      "ASC 740-10",
      centsToDecimal(result.totalFin48LiabilityCents),
      "",
      `UTB ${centsToDecimal(result.totalClosingUtbCents)} + Int ${centsToDecimal(result.totalUtpInterestCents)} + Pen ${centsToDecimal(result.totalUtpPenaltyCents)}`,
    ]),
    toCsvLine([
      "Summary",
      "GL Out-of-Balance Variance",
      "GL Audit Proof",
      centsToDecimal(result.glOutOfBalanceCents),
      "",
      `DR ${centsToDecimal(result.glTotalDebitsCents)} = CR ${centsToDecimal(result.glTotalCreditsCents)}`,
    ]),
  ];

  for (const row of result.etrBridge) {
    rows.push(
      toCsvLine([
        "ETR_Bridge",
        row.category,
        row.asu2023Category,
        centsToDecimal(row.taxImpactCents),
        formatPctFromBps(row.rateBps, row.id !== "statutory_federal"),
        row.notes,
      ])
    );
  }

  return rows.join("\n");
}

export function formatEtrCsv(config, result) {
  const rows = [
    toCsvLine([
      "Entity",
      "FiscalYear",
      "RowId",
      "Category",
      "ASU_2023_09_Category",
      "TaxImpact_USD",
      "RateImpact_Bps",
      "RateImpact_Pct",
      "Material_5Pct_Threshold",
      "Notes",
    ]),
  ];

  for (const r of result.etrBridge) {
    const material =
      r.id !== "statutory_federal" &&
      Math.abs(r.rateBps) >= result.asu2023ThresholdBps;
    rows.push(
      toCsvLine([
        config.entityName,
        config.fiscalYear,
        r.id,
        r.category,
        r.asu2023Category,
        centsToDecimal(r.taxImpactCents),
        r.rateBps,
        formatPctFromBps(r.rateBps, r.id !== "statutory_federal"),
        r.id === "statutory_federal" ? "BASE" : material ? "YES" : "NO",
        r.notes,
      ])
    );
  }

  rows.push(
    toCsvLine([
      config.entityName,
      config.fiscalYear,
      "total",
      "Total Income Tax Provision / Effective Tax Rate",
      "Reconciled Total",
      centsToDecimal(result.etrBridgeSumCents),
      result.effectiveTaxRateBps,
      formatPctFromBps(result.effectiveTaxRateBps),
      "TOTAL",
      `Variance USD ${centsToDecimal(result.etrVarianceCents)}`,
    ])
  );

  return rows.join("\n");
}

export function formatDtaDtlCsv(config, result) {
  const rows = [
    toCsvLine([
      "Entity",
      "FiscalYear",
      "RowId",
      "Label",
      "Category",
      "IndefiniteLived",
      "OpeningBasis_USD",
      "CyActivity_USD",
      "PpaOrOciAdj_USD",
      "ClosingBasis_USD",
      "OpeningDeferred_USD",
      "RateChangeRemeasure_USD",
      "CyDeferredMovement_USD",
      "PpaDeferredMovement_USD",
      "ClosingDeferred_USD",
      "ClosingDTA_USD",
      "ClosingDTL_USD",
    ]),
  ];

  for (const r of result.tempRows) {
    rows.push(
      toCsvLine([
        config.entityName,
        config.fiscalYear,
        r.id,
        r.label,
        r.category,
        r.indefiniteLived ? "true" : "false",
        centsToDecimal(r.openingBasisDiffCents),
        centsToDecimal(r.cyActivityCents),
        centsToDecimal(r.ppaOrOciBasisAdjCents),
        centsToDecimal(r.closingBasisDiffCents),
        centsToDecimal(r.openingDeferredCents),
        centsToDecimal(r.rateChangeRemeasureCents),
        centsToDecimal(r.cyDeferredMovementCents),
        centsToDecimal(r.ppaDeferredMovementCents),
        centsToDecimal(r.closingDeferredCents),
        centsToDecimal(r.closingDtaCents),
        centsToDecimal(r.closingDtlCents),
      ])
    );
  }

  return rows.join("\n");
}

export function formatUtpCsv(config, result) {
  const rows = [
    toCsvLine([
      "Entity",
      "FiscalYear",
      "PositionId",
      "Label",
      "Jurisdiction",
      "GrossBenefit_USD",
      "MLTN_Passed",
      "RecognizedBenefit_USD",
      "OpeningUTB_USD",
      "TargetUTB_USD",
      "CyAddition_USD",
      "LapseOrSettlement_USD",
      "ClosingUTB_USD",
      "AccruedInterest_USD",
      "AccruedPenalty_USD",
      "TotalFin48Liability_USD",
      "CyPnlImpact_USD",
    ]),
  ];

  for (const r of result.utpRows) {
    rows.push(
      toCsvLine([
        config.entityName,
        config.fiscalYear,
        r.id,
        r.label,
        r.jurisdiction,
        centsToDecimal(r.grossBenefitCents),
        r.mltnPassed ? "true" : "false",
        centsToDecimal(r.recognizedBenefitCents),
        centsToDecimal(r.openingUtbCents),
        centsToDecimal(r.targetUtbCents),
        centsToDecimal(r.cyAdditionCents),
        centsToDecimal(r.lapseOrSettlementCents),
        centsToDecimal(r.closingUtbCents),
        centsToDecimal(r.accruedInterestCents),
        centsToDecimal(r.accruedPenaltyCents),
        centsToDecimal(r.totalFin48LiabilityCents),
        centsToDecimal(r.cyPnlImpactCents),
      ])
    );
  }

  return rows.join("\n");
}

export function formatGlJeCsv(config, result) {
  const rows = [
    toCsvLine([
      "Entity",
      "FiscalYear",
      "EntryNo",
      "EntryTitle",
      "AccountCode",
      "AccountName",
      "Debit_USD",
      "Credit_USD",
      "Memo",
    ]),
  ];

  for (const l of result.glEntries) {
    rows.push(
      toCsvLine([
        config.entityName,
        config.fiscalYear,
        l.entryNo,
        l.entryTitle,
        l.accountCode,
        l.accountName,
        centsToDecimal(l.debitCents),
        centsToDecimal(l.creditCents),
        l.memo,
      ])
    );
  }

  rows.push(
    toCsvLine([
      config.entityName,
      config.fiscalYear,
      "TOTAL",
      "Grand Total Proof",
      "",
      `Variance USD ${centsToDecimal(result.glOutOfBalanceCents)}`,
      centsToDecimal(result.glTotalDebitsCents),
      centsToDecimal(result.glTotalCreditsCents),
      result.glOutOfBalanceCents === 0 ? "BALANCED" : "OUT OF BALANCE",
    ])
  );

  return rows.join("\n");
}
