/**
 * Built-in synthetic ASC 740 / IAS 12 provision presets.
 * Exact mirror of DeferredTaxASC740 (`sampleData.ts`).
 */

export const PROVISION_PRESETS = [
  {
    id: "mfg_ccorp",
    label: "Profitable Manufacturing C-Corp (MACRS DTL + R&D Credit)",
    shortLabel: "Manufacturing C-Corp",
    badge: "ASC 740 · US C-CORP",
    description:
      "$12.5M PBT profitable US manufacturer with MACRS accelerated depreciation DTL, §174 R&E capitalization DTA, §41 R&D credit, accrued bonus, ASC 842 lease gross-up, and FIN 48 R&D reserve.",
    config: {
      entityName: "Midwest Precision Components Corp.",
      fiscalYear: 2025,
      standard: "ASC_740",
      presetId: "mfg_ccorp",
      preTaxIncomeCents: 1_250_000_000, // $12,500,000
      foreignPreTaxIncomeCents: 0,
      foreignStatutoryRateBps: 0,
      federalRateBps: 2100, // 21.00%
      stateRateBps: 650, // 6.50%
      priorFederalRateBps: 2100,
      priorStateRateBps: 600, // 6.00% -> 6.50% enacted state rate change
      rdCreditSec41Cents: 42_000_000, // $420,000
      otherCreditsCents: 5_000_000, // $50,000
      openingNolCents: 0,
      applyTcja80PctNolCap: true,
      atiCents: 1_680_000_000, // $16.8M
      businessInterestExpenseCents: 210_000_000, // $2.1M (under 30% ATI)
      vaMode: "manual_pct",
      openingVaPctBps: 0,
      closingVaPctBps: 0,
      priorTwoYearsPbtCents: 2_180_000_000, // +$21.8M
      vaFutureTaxableIncomeCents: 1_500_000_000,
      vaCarrybackCapacityCents: 0,
      vaTaxPlanningStrategiesCents: 0,
      rtpCurrentTaxTrueUpCents: -4_500_000, // ($45,000) favorable RTP true-up
      rtpDeferredTaxTrueUpCents: 2_000_000, // $20,000 deferred RTP true-up
      cashTaxPaidFederalCents: 215_000_000,
      cashTaxPaidStateCents: 72_000_000,
      cashTaxPaidForeignCents: 0,
      estimatedTaxPaymentsMadeCents: 265_000_000, // $2.65M estimated paid
    },
    permDiffs: [
      {
        id: "perm_meals",
        label: "50% Meals & Entertainment Disallowance (§274(n))",
        code: "M-1 / M-3",
        amountCents: 14_000_000, // +$140,000
        category: "meals_50",
      },
      {
        id: "perm_penalties",
        label: "Nondeductible Regulatory Penalties & Fines (§162(f))",
        code: "M-1 / M-3",
        amountCents: 3_500_000, // +$35,000
        category: "penalties",
      },
      {
        id: "perm_muni",
        label: "Tax-Exempt Municipal Bond Interest (§103)",
        code: "M-1 / M-3",
        amountCents: -8_500_000, // -$85,000
        category: "muni_interest",
      },
      {
        id: "perm_officer_life",
        label: "Key-Person Officer Life Insurance Premiums (§264)",
        code: "M-1 / M-3",
        amountCents: 4_000_000, // +$40,000
        category: "officer_life",
      },
      {
        id: "perm_280c",
        label: "R&D Tax Credit §280C(c) Expense Addback",
        code: "Form 6765",
        amountCents: 42_000_000, // +$420,000
        category: "sec_280c",
      },
    ],
    tempDiffs: [
      {
        id: "temp_macrs",
        label: "Fixed Assets — MACRS vs Book SL Depreciation (DTL)",
        category: "fixed_assets",
        openingBasisDiffCents: -620_000_000, // -$6.2M opening taxable temp diff
        cyActivityCents: -145_000_000, // -$1.45M favorable tax depreciation
        ppaOrOciBasisAdjCents: 0,
        indefiniteLived: false,
      },
      {
        id: "temp_sec174",
        label: "IRC §174 R&E Capitalization & 5-Yr Amortization (DTA)",
        category: "sec174",
        openingBasisDiffCents: 240_000_000, // +$2.4M
        cyActivityCents: 95_000_000, // +$950K CY capitalization net of amort
        ppaOrOciBasisAdjCents: 0,
        indefiniteLived: false,
      },
      {
        id: "temp_bad_debt",
        label: "Allowance for Credit Losses / Bad Debt (CECL DTA)",
        category: "accruals",
        openingBasisDiffCents: 48_000_000,
        cyActivityCents: 12_000_000,
        ppaOrOciBasisAdjCents: 0,
        indefiniteLived: false,
      },
      {
        id: "temp_bonus",
        label: "Accrued Bonus > 2.5 Months (§404(a)(11) DTA)",
        category: "accruals",
        openingBasisDiffCents: 85_000_000,
        cyActivityCents: 18_000_000,
        ppaOrOciBasisAdjCents: 0,
        indefiniteLived: false,
      },
      {
        id: "temp_warranty",
        label: "Product Warranty Reserve (§461(h) Economic Perf. DTA)",
        category: "accruals",
        openingBasisDiffCents: 65_000_000,
        cyActivityCents: 10_000_000,
        ppaOrOciBasisAdjCents: 0,
        indefiniteLived: false,
      },
      {
        id: "temp_asc842_rou",
        label: "ASC 842 Operating Lease ROU Asset (Gross DTL)",
        category: "leases",
        openingBasisDiffCents: -310_000_000,
        cyActivityCents: 42_000_000,
        ppaOrOciBasisAdjCents: 0,
        indefiniteLived: false,
      },
      {
        id: "temp_asc842_liab",
        label: "ASC 842 Operating Lease Liability (Gross DTA)",
        category: "leases",
        openingBasisDiffCents: 335_000_000,
        cyActivityCents: -40_000_000,
        ppaOrOciBasisAdjCents: 0,
        indefiniteLived: false,
      },
    ],
    utpPositions: [
      {
        id: "utp_rd_credit",
        label: "IRC §41 R&D Credit Qualifying Activity Documentation",
        jurisdiction: "Federal",
        grossBenefitCents: 42_000_000, // $420K claimed
        openingUtbCents: 8_400_000, // $84K opening
        mltnProbabilityPct: 75,
        largestSettlementBenefitCents: 31_500_000, // 75% sustained -> $105K UTB
        lapseOrSettlementCents: 0,
        interestRateBps: 800, // 8.00% IRS underpayment rate
        penaltyRateBps: 0,
        yearsAccrued: 1.0,
      },
      {
        id: "utp_state_nexus",
        label: "Multi-State Sales Factor Throwback / Nexus Apportionment",
        jurisdiction: "State",
        grossBenefitCents: 12_000_000,
        openingUtbCents: 6_000_000,
        mltnProbabilityPct: 40, // Fails MLTN (>50%) -> 100% unrecognized
        largestSettlementBenefitCents: 0,
        lapseOrSettlementCents: 3_000_000, // $30K statute lapse
        interestRateBps: 700,
        penaltyRateBps: 1000,
        yearsAccrued: 1.5,
      },
    ],
  },
  {
    id: "saas_growth",
    label: "SaaS Growth Corp (NOL + §174 + Valuation Allowance)",
    shortLabel: "SaaS Growth (NOL + VA)",
    badge: "ASC 740 · FULL / PARTIAL VA",
    description:
      "Venture-backed B2B SaaS company with 3-year cumulative GAAP loss, heavy IRC §174 software R&E capitalization creating taxable income despite GAAP loss, TCJA 80% NOL cap, and 4-sources Valuation Allowance.",
    config: {
      entityName: "CloudPulse Analytics Inc.",
      fiscalYear: 2025,
      standard: "ASC_740",
      presetId: "saas_growth",
      preTaxIncomeCents: -420_000_000, // -$4.2M GAAP pre-tax loss
      foreignPreTaxIncomeCents: 0,
      foreignStatutoryRateBps: 0,
      federalRateBps: 2100,
      stateRateBps: 884, // 8.84% CA C-Corp
      priorFederalRateBps: 2100,
      priorStateRateBps: 884,
      rdCreditSec41Cents: 38_000_000, // $380K R&D credit carryforward
      otherCreditsCents: 0,
      openingNolCents: 1_850_000_000, // $18.5M opening federal/state NOL
      applyTcja80PctNolCap: true, // TCJA 80% cap triggers current tax even with huge NOL
      atiCents: -250_000_000,
      businessInterestExpenseCents: 45_000_000,
      vaMode: "four_sources",
      openingVaPctBps: 9200,
      closingVaPctBps: 10000,
      priorTwoYearsPbtCents: -1_140_000_000, // 3-year cumulative loss = -$15.6M
      vaFutureTaxableIncomeCents: 0, // Cannot rely on future income due to 3-yr cumulative loss
      vaCarrybackCapacityCents: 0,
      vaTaxPlanningStrategiesCents: 0,
      rtpCurrentTaxTrueUpCents: 0,
      rtpDeferredTaxTrueUpCents: 0,
      cashTaxPaidFederalCents: 9_800_000,
      cashTaxPaidStateCents: 4_200_000,
      cashTaxPaidForeignCents: 0,
      estimatedTaxPaymentsMadeCents: 14_000_000,
    },
    permDiffs: [
      {
        id: "saas_iso",
        label: "ASC 718 ISO Stock-Based Compensation Disallowed (§421)",
        code: "M-3",
        amountCents: 95_000_000, // +$950K
        category: "sbc_shortfall",
      },
      {
        id: "saas_meals",
        label: "50% Meals & Customer Events (§274(n))",
        code: "M-1",
        amountCents: 8_000_000,
        category: "meals_50",
      },
      {
        id: "saas_280c",
        label: "§280C(c) R&D Credit Addback",
        code: "Form 6765",
        amountCents: 38_000_000,
        category: "sec_280c",
      },
    ],
    tempDiffs: [
      {
        id: "saas_174",
        label: "IRC §174 Software R&E 5-Yr Capitalization (DTA)",
        category: "sec174",
        openingBasisDiffCents: 820_000_000, // $8.2M opening §174 DTA basis
        cyActivityCents: 540_000_000, // +$5.4M CY capitalization pushes TI positive
        ppaOrOciBasisAdjCents: 0,
        indefiniteLived: false,
      },
      {
        id: "saas_defrev",
        label: "Deferred SaaS Subscription Revenue (§451(c) DTA)",
        category: "accruals",
        openingBasisDiffCents: 180_000_000,
        cyActivityCents: 65_000_000,
        ppaOrOciBasisAdjCents: 0,
        indefiniteLived: false,
      },
      {
        id: "saas_163j",
        label: "IRC §163(j) 30% ATI Interest Disallowance Carryforward (DTA)",
        category: "sec163j",
        openingBasisDiffCents: 32_000_000,
        cyActivityCents: 45_000_000,
        ppaOrOciBasisAdjCents: 0,
        indefiniteLived: false,
      },
      {
        id: "saas_macrs",
        label: "Servers & Cloud Hardware — MACRS vs Book SL (DTL)",
        category: "fixed_assets",
        openingBasisDiffCents: -95_000_000,
        cyActivityCents: -25_000_000,
        ppaOrOciBasisAdjCents: 0,
        indefiniteLived: false,
      },
      {
        id: "saas_gw",
        label:
          "Tax-Deductible Goodwill Amortization (Indefinite-Lived Naked Credit DTL)",
        category: "intangibles_ppa",
        openingBasisDiffCents: -140_000_000,
        cyActivityCents: -20_000_000,
        ppaOrOciBasisAdjCents: 0,
        indefiniteLived: true,
      },
    ],
    utpPositions: [
      {
        id: "utp_saas_174",
        label: "Domestic vs Foreign §174 Contractor Sourcing (5-Yr vs 15-Yr)",
        jurisdiction: "Federal",
        grossBenefitCents: 24_000_000,
        openingUtbCents: 6_000_000,
        mltnProbabilityPct: 60,
        largestSettlementBenefitCents: 16_000_000,
        lapseOrSettlementCents: 0,
        interestRateBps: 800,
        penaltyRateBps: 0,
        yearsAccrued: 1.0,
      },
    ],
  },
  {
    id: "multinational_ias12",
    label: "Multinational IAS 12 Group (Multi-Jurisdiction Rate Bridge)",
    shortLabel: "Multinational IAS 12",
    badge: "IAS 12 · IFRS GROUP",
    description:
      "IFRS multinational group with US parent ($18M PBT at 21%+5%) and European/UK subsidiaries ($14M PBT at 25.0% substantively enacted rate), enacted tax rate remeasurement, and ASU 2023-09 / IAS 12 cross-border disaggregation.",
    config: {
      entityName: "EuroAtlantic Industrial Holdings PLC",
      fiscalYear: 2025,
      standard: "IAS_12",
      presetId: "multinational_ias12",
      preTaxIncomeCents: 1_800_000_000, // $18M Domestic PBT
      foreignPreTaxIncomeCents: 1_400_000_000, // $14M Foreign PBT
      foreignStatutoryRateBps: 2500, // 25.00% Foreign Statutory
      federalRateBps: 2100,
      stateRateBps: 500, // 5.00%
      priorFederalRateBps: 2100,
      priorStateRateBps: 550, // Enacted state rate reduction 5.50% -> 5.00%
      rdCreditSec41Cents: 28_000_000,
      otherCreditsCents: 18_000_000, // Foreign Tax Credits / Patent Box
      openingNolCents: 0,
      applyTcja80PctNolCap: true,
      atiCents: 2_400_000_000,
      businessInterestExpenseCents: 310_000_000,
      vaMode: "manual_pct",
      openingVaPctBps: 0,
      closingVaPctBps: 0,
      priorTwoYearsPbtCents: 5_800_000_000,
      vaFutureTaxableIncomeCents: 3_000_000_000,
      vaCarrybackCapacityCents: 0,
      vaTaxPlanningStrategiesCents: 0,
      rtpCurrentTaxTrueUpCents: 6_500_000,
      rtpDeferredTaxTrueUpCents: -3_500_000,
      cashTaxPaidFederalCents: 345_000_000,
      cashTaxPaidStateCents: 88_000_000,
      cashTaxPaidForeignCents: 340_000_000,
      estimatedTaxPaymentsMadeCents: 720_000_000,
    },
    permDiffs: [
      {
        id: "ias_162m",
        label: "Excess Executive Compensation Disallowance (§162(m))",
        code: "M-3",
        amountCents: 65_000_000, // +$650K
        category: "sec_162m",
      },
      {
        id: "ias_meals",
        label: "Nondeductible Entertainment & Hospitality",
        code: "IAS 12.81(c)",
        amountCents: 22_000_000,
        category: "meals_50",
      },
      {
        id: "ias_muni",
        label: "Participation Exemption / Nontaxable Dividend Income",
        code: "IAS 12.81(c)",
        amountCents: -45_000_000,
        category: "muni_interest",
      },
    ],
    tempDiffs: [
      {
        id: "ias_ppe",
        label: "PP&E Accelerated Tax Depreciation vs IFRS Carrying Value (DTL)",
        category: "fixed_assets",
        openingBasisDiffCents: -1_150_000_000,
        cyActivityCents: -185_000_000,
        ppaOrOciBasisAdjCents: 0,
        indefiniteLived: false,
      },
      {
        id: "ias_ifrs16_rou",
        label: "IFRS 16 / ASC 842 Right-of-Use Asset (Gross DTL — IAS 12.22A)",
        category: "leases",
        openingBasisDiffCents: -480_000_000,
        cyActivityCents: 60_000_000,
        ppaOrOciBasisAdjCents: 0,
        indefiniteLived: false,
      },
      {
        id: "ias_ifrs16_liab",
        label: "IFRS 16 / ASC 842 Lease Liability (Gross DTA — IAS 12.22A)",
        category: "leases",
        openingBasisDiffCents: 515_000_000,
        cyActivityCents: -55_000_000,
        ppaOrOciBasisAdjCents: 0,
        indefiniteLived: false,
      },
      {
        id: "ias_provisions",
        label: "IAS 37 Restructuring & Warranty Provisions (DTA)",
        category: "accruals",
        openingBasisDiffCents: 190_000_000,
        cyActivityCents: 45_000_000,
        ppaOrOciBasisAdjCents: 0,
        indefiniteLived: false,
      },
    ],
    utpPositions: [
      {
        id: "utp_tp_482",
        label: "Cross-Border Transfer Pricing Markup (§482 / IFRIC 23)",
        jurisdiction: "Foreign",
        grossBenefitCents: 90_000_000,
        openingUtbCents: 22_000_000,
        mltnProbabilityPct: 65,
        largestSettlementBenefitCents: 63_000_000, // $270K UTB
        lapseOrSettlementCents: 0,
        interestRateBps: 600,
        penaltyRateBps: 0,
        yearsAccrued: 1.0,
      },
    ],
  },
  {
    id: "pe_ma_ppa",
    label: "PE-Backed M&A Purchase Accounting (ASC 805 DTL on Intangibles)",
    shortLabel: "PE M&A (ASC 805 PPA)",
    badge: "ASC 805 · PPA GOODWILL DTL",
    description:
      "Post-LBO platform acquisition with $18M customer relationship & technology intangible step-up creating a non-P&L ASC 805 DTL grossed up to Goodwill, plus §163(j) 30% ATI interest limitation DTA.",
    config: {
      entityName: "Apex MedTech Holdings Corp. (PE Platform)",
      fiscalYear: 2025,
      standard: "ASC_740",
      presetId: "pe_ma_ppa",
      preTaxIncomeCents: 680_000_000, // $6.8M PBT post-LBO interest & amort
      foreignPreTaxIncomeCents: 0,
      foreignStatutoryRateBps: 0,
      federalRateBps: 2100,
      stateRateBps: 700, // 7.00%
      priorFederalRateBps: 2100,
      priorStateRateBps: 700,
      rdCreditSec41Cents: 15_000_000,
      otherCreditsCents: 0,
      openingNolCents: 220_000_000, // $2.2M acquired target NOL
      applyTcja80PctNolCap: true,
      atiCents: 1_450_000_000, // $14.5M ATI -> 30% limit = $4.35M
      businessInterestExpenseCents: 620_000_000, // $6.2M LBO debt interest -> $1.85M §163(j) disallowed
      vaMode: "manual_pct",
      openingVaPctBps: 0,
      closingVaPctBps: 0,
      priorTwoYearsPbtCents: 980_000_000,
      vaFutureTaxableIncomeCents: 1_200_000_000,
      vaCarrybackCapacityCents: 0,
      vaTaxPlanningStrategiesCents: 0,
      rtpCurrentTaxTrueUpCents: 0,
      rtpDeferredTaxTrueUpCents: 0,
      cashTaxPaidFederalCents: 118_000_000,
      cashTaxPaidStateCents: 46_000_000,
      cashTaxPaidForeignCents: 0,
      estimatedTaxPaymentsMadeCents: 160_000_000,
    },
    permDiffs: [
      {
        id: "pe_tx_costs",
        label: "Nondeductible M&A Facilitative Transaction Costs (Reg. §1.263(a)-5)",
        code: "M-3",
        amountCents: 115_000_000, // +$1.15M
        category: "other",
      },
      {
        id: "pe_meals",
        label: "50% Meals & Deal Diligence Dining (§274(n))",
        code: "M-1",
        amountCents: 6_000_000,
        category: "meals_50",
      },
    ],
    tempDiffs: [
      {
        id: "pe_ppa_intangibles",
        label:
          "ASC 805 Acquired Customer & Tech Intangibles Step-Up (DTL → Goodwill)",
        category: "intangibles_ppa",
        openingBasisDiffCents: 0,
        cyActivityCents: 180_000_000, // +$1.8M Yr-1 book amort reverses DTL
        ppaOrOciBasisAdjCents: -1_800_000_000, // -$18.0M Day-1 PPA step-up -> DTL to Goodwill
        indefiniteLived: false,
      },
      {
        id: "pe_ppa_trademark",
        label:
          "ASC 805 Indefinite-Lived Trade Name Step-Up (Indefinite DTL → Goodwill)",
        category: "intangibles_ppa",
        openingBasisDiffCents: 0,
        cyActivityCents: 0,
        ppaOrOciBasisAdjCents: -400_000_000, // -$4.0M indefinite-lived trade name
        indefiniteLived: true,
      },
      {
        id: "pe_163j",
        label: "IRC §163(j) 30% ATI LBO Interest Disallowance Carryforward (DTA)",
        category: "sec163j",
        openingBasisDiffCents: 60_000_000,
        cyActivityCents: 185_000_000, // +$1.85M CY disallowed interest
        ppaOrOciBasisAdjCents: 0,
        indefiniteLived: false,
      },
      {
        id: "pe_macrs",
        label: "MedTech Lab Equipment — MACRS vs Book SL (DTL)",
        category: "fixed_assets",
        openingBasisDiffCents: -190_000_000,
        cyActivityCents: -35_000_000,
        ppaOrOciBasisAdjCents: 0,
        indefiniteLived: false,
      },
      {
        id: "pe_accruals",
        label: "Accrued Management Bonus & Deferred Revenue (DTA)",
        category: "accruals",
        openingBasisDiffCents: 90_000_000,
        cyActivityCents: 25_000_000,
        ppaOrOciBasisAdjCents: 0,
        indefiniteLived: false,
      },
    ],
    utpPositions: [
      {
        id: "utp_pe_263a",
        label: "Success-Based M&A Advisory Fee 70% Safe Harbor (Rev. Proc. 2011-29)",
        jurisdiction: "Federal",
        grossBenefitCents: 32_000_000,
        openingUtbCents: 0,
        mltnProbabilityPct: 70,
        largestSettlementBenefitCents: 24_000_000,
        lapseOrSettlementCents: 0,
        interestRateBps: 800,
        penaltyRateBps: 0,
        yearsAccrued: 0.5,
      },
    ],
  },
];

export const PRESET_IDS = PROVISION_PRESETS.map((p) => p.id);

export function findPresetById(id) {
  if (!id) return null;
  const key = String(id).trim().toLowerCase();
  return PROVISION_PRESETS.find((p) => p.id === key) || null;
}

export function getPresetById(id) {
  return findPresetById(id) || PROVISION_PRESETS[0];
}

export function clonePresetPayload(preset) {
  return {
    preset: preset.id,
    label: preset.label,
    badge: preset.badge,
    description: preset.description,
    config: structuredClone(preset.config),
    permDiffs: structuredClone(preset.permDiffs),
    tempDiffs: structuredClone(preset.tempDiffs),
    utpPositions: structuredClone(preset.utpPositions),
  };
}
