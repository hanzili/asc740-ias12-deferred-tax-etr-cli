#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import {
  VALID_STANDARDS,
  VALID_VA_MODES,
  normalizeProvisionPayload,
  runAsc740Engine,
  verifyGlEntriesBalanced,
} from "../src/engine.mjs";
import {
  PRESET_IDS,
  PROVISION_PRESETS,
  clonePresetPayload,
  findPresetById,
} from "../src/presets.mjs";
import {
  formatDtaDtlCsv,
  formatDtaDtlMarkdown,
  formatEtrCsv,
  formatEtrMarkdown,
  formatFullReportMarkdown,
  formatGlJeCsv,
  formatJeMarkdown,
  formatReportCsv,
  formatUtpCsv,
  formatUtpMarkdown,
} from "../src/formatters.mjs";

const VERSION = "1.0.0";

function printHelp() {
  console.log(`asc740-tax v${VERSION}
Zero-dependency, 100% offline Node.js CLI & ESM library for ASC 740 (US GAAP) and
IAS 12 (IFRS) income tax provisions: Schedule M-1/M-3 permanent & temporary differences,
exact FBOS blended rate (Fed + State * (1 - Fed)), TCJA 80% NOL cap (IRC §172(a)(2)),
IRC §163(j) 30% ATI interest disallowance, DTA/DTL rollforward & enacted rate-change
remeasurement, ASC 805 PPA Goodwill DTL (JE-03), 4-sources Valuation Allowance with
3-year cumulative loss & 80% naked-credit cap, FIN 48 / ASC 740-10 UTP (MLTN >50% +
Step 2 settlement + interest/penalties + statute lapse JE-04), Return-to-Provision (RTP)
true-up (JE-05), ASU 2023-09 5% rate-reconciliation & Cash Taxes Paid disaggregation,
IAS 12 foreign statutory differential, and strictly $0.00-balanced ETR bridge & GL JEs.

USAGE:
  asc740-tax --demo [options]
  asc740-tax [report|etr|dtadtl|utp|je] --preset <id> [options]
  asc740-tax [report|etr|dtadtl|utp|je] -i <file.json|-> [options]
  asc740-tax presets [--json]
  asc740-tax sample [preset] [-o <path>]

SUBCOMMANDS:
  report                 Full ASC 740 / IAS 12 provision, M-1/M-3, DTA/DTL, ETR, UTP & GL JEs (default)
  etr                    ETR reconciliation bridge, ASU 2023-09 5% threshold & Cash Taxes Paid split
  dtadtl                 DTA/DTL rollforward, rate-change remeasurement, ASC 805 PPA & 4-sources VA
  utp                    FIN 48 (ASC 740-10) / IFRIC 23 uncertain tax position rollforward
  je                     Balanced $0.00 year-end provision GL journal entries (JE-01 through JE-05)
  presets                List built-in synthetic ASC 740 / IAS 12 presets
  sample [preset]        Emit synthetic preset JSON fixture to stdout or -o <path>

INPUT & MODEL OPTIONS:
  --demo                             Run built-in Manufacturing C-Corp demo (mfg_ccorp)
  --preset <id>                      Select built-in synthetic preset:
                                       mfg_ccorp           — Manufacturing C-Corp (MACRS DTL + R&D + Rate Change)
                                       saas_growth         — SaaS Growth (3-Yr Loss + §174 + TCJA 80% NOL + 4-Sources VA)
                                       multinational_ias12 — Multinational IAS 12 Group (US + Foreign Rate Diff)
                                       pe_ma_ppa           — PE M&A Purchase Accounting (ASC 805 PPA Goodwill DTL + §163(j))
  -i, --input <file.json|->          Load provision JSON payload from file (or "-" for stdin)
  --stdin                            Read provision JSON payload directly from stdin
  --standard <ASC_740|IAS_12>        Override accounting standard label
  --fed-rate <bps>                   Override current federal statutory rate in bps (e.g. 2100 = 21.00%)
  --state-rate <bps>                 Override current state apportioned rate in bps (e.g. 650 = 6.50%)
  --va-mode <manual_pct|four_sources> Override Valuation Allowance computation mode
  --tcja-80 / --no-tcja-80           Enable or disable TCJA 80% taxable income cap on NOL utilization

OUTPUT OPTIONS:
  --json                             Output complete structured JSON calculation result
  --csv                              Output CSV schedule for active subcommand (report/etr/dtadtl/utp/je)
  --je-csv                           Output balanced $0.00 GL Journal Entries CSV (JE-01..JE-05)
  -o, --output <path>                Write output to file instead of stdout

CI GUARDRAILS (exit code 2 on trigger):
  --fail-on-etr-variance             Exit 2 if ETR reconciliation bridge variance !== $0.00
  --fail-on-va-required              Exit 2 if closing Valuation Allowance > $0.00
  --fail-on-gl-imbalance             Exit 2 if grand total or any individual JE (JE-01..JE-05) !== $0.00

GENERAL OPTIONS:
  -h, --help                         Show help
  -v, --version                      Show version

EXAMPLES:
  asc740-tax --demo
  asc740-tax etr    --preset multinational_ias12
  asc740-tax dtadtl --preset saas_growth --fail-on-va-required
  asc740-tax utp    --preset mfg_ccorp --csv
  asc740-tax je     --preset pe_ma_ppa --je-csv -o out/asc740-provision-je.csv
  asc740-tax sample pe_ma_ppa | asc740-tax report --input - --json
  asc740-tax report -i samples/mfg_ccorp.json --fail-on-etr-variance --fail-on-gl-imbalance

Companion Browser Workbench (100% local): https://asc740.hanzilla.co
Offline B2B Finance Toolkit:              https://tools.hanzilla.co`);
}

function parseFlags(argv) {
  const flags = {};
  const positionals = [];
  const booleanKeys = new Set([
    "help",
    "version",
    "demo",
    "stdin",
    "json",
    "csv",
    "je-csv",
    "tcja-80",
    "no-tcja-80",
    "fail-on-etr-variance",
    "fail-on-va-required",
    "fail-on-gl-imbalance",
  ]);

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "-h" || token === "--help") {
      flags.help = true;
    } else if (token === "-v" || token === "--version") {
      flags.version = true;
    } else if (token === "-o" || token === "--output") {
      const next = argv[++i];
      if (!next) throw new Error("Missing path after -o/--output.");
      flags.output = next;
    } else if (token === "-i" || token === "--input") {
      const next = argv[++i];
      if (!next) throw new Error("Missing path after -i/--input.");
      flags.input = next;
    } else if (token === "-") {
      positionals.push("-");
    } else if (token.startsWith("--")) {
      const eqIdx = token.indexOf("=");
      if (eqIdx !== -1) {
        const key = token.slice(2, eqIdx);
        const rawVal = token.slice(eqIdx + 1);
        flags[key] = booleanKeys.has(key)
          ? ["true", "1", "yes"].includes(rawVal.toLowerCase())
          : rawVal;
      } else {
        const key = token.slice(2);
        const next = argv[i + 1];
        if (booleanKeys.has(key)) {
          if (
            next !== undefined &&
            ["true", "false", "1", "0", "yes", "no"].includes(
              next.toLowerCase()
            )
          ) {
            flags[key] = ["true", "1", "yes"].includes(next.toLowerCase());
            i += 1;
          } else {
            flags[key] = true;
          }
        } else if (next === undefined || (next.startsWith("-") && next !== "-")) {
          flags[key] = true;
        } else {
          flags[key] = next;
          i += 1;
        }
      }
    } else {
      positionals.push(token);
    }
  }

  return { flags, positionals };
}

function readTextSource(fileArg) {
  if (fileArg === "-") {
    return fs.readFileSync(0, "utf8");
  }
  const abs = path.resolve(process.cwd(), fileArg);
  if (!fs.existsSync(abs)) {
    throw new Error(`Input file not found: ${fileArg}`);
  }
  return fs.readFileSync(abs, "utf8");
}

function emitOutput(content, outputPath) {
  const normalized = content.endsWith("\n") ? content : `${content}\n`;
  if (outputPath) {
    const abs = path.resolve(process.cwd(), outputPath);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, normalized, "utf8");
    console.error(`Wrote output to ${abs}`);
    return abs;
  }
  process.stdout.write(normalized);
  return null;
}

function parseIntFlag(raw, name) {
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`Invalid numeric value for --${name}: "${raw}".`);
  }
  return Math.round(n);
}

function loadProvisionInputs(inputPath, flags) {
  let payload;
  let sourceLabel;

  if (inputPath) {
    const rawText = readTextSource(inputPath).trim();
    if (!rawText) {
      throw new Error("Input JSON payload is empty.");
    }
    const parsed = JSON.parse(rawText);
    const basePreset = parsed?.preset ? findPresetById(parsed.preset) : null;
    payload = normalizeProvisionPayload(
      parsed,
      basePreset ? clonePresetPayload(basePreset) : null
    );
    sourceLabel = inputPath === "-" ? "stdin" : inputPath;
  } else {
    const presetKey = flags.preset || "mfg_ccorp";
    const preset = findPresetById(presetKey);
    if (!preset) {
      throw new Error(
        `Unknown preset "${presetKey}". Valid presets: ${PRESET_IDS.join(", ")}.`
      );
    }
    payload = normalizeProvisionPayload(clonePresetPayload(preset));
    sourceLabel = `preset:${preset.id}`;
  }

  const { config } = payload;

  if (flags.standard !== undefined) {
    const std = String(flags.standard).trim().toUpperCase();
    if (!VALID_STANDARDS.includes(std)) {
      throw new Error(
        `Invalid --standard "${flags.standard}". Expected one of: ${VALID_STANDARDS.join(", ")}.`
      );
    }
    config.standard = std;
  }

  if (flags["fed-rate"] !== undefined) {
    config.federalRateBps = parseIntFlag(flags["fed-rate"], "fed-rate");
  }

  if (flags["state-rate"] !== undefined) {
    config.stateRateBps = parseIntFlag(flags["state-rate"], "state-rate");
  }

  if (flags["va-mode"] !== undefined) {
    const vm = String(flags["va-mode"]).trim().toLowerCase();
    if (!VALID_VA_MODES.includes(vm)) {
      throw new Error(
        `Invalid --va-mode "${flags["va-mode"]}". Expected one of: ${VALID_VA_MODES.join(", ")}.`
      );
    }
    config.vaMode = vm;
  }

  if (flags["tcja-80"]) config.applyTcja80PctNolCap = true;
  if (flags["no-tcja-80"]) config.applyTcja80PctNolCap = false;

  return { ...payload, sourceLabel };
}

function applyGuardrails(result, flags) {
  let exitCode = 0;
  if (flags["fail-on-etr-variance"] && result.etrVarianceCents !== 0) {
    exitCode = 2;
  }
  if (flags["fail-on-va-required"] && result.closingVaCents > 0) {
    exitCode = 2;
  }
  if (flags["fail-on-gl-imbalance"]) {
    const glCheck = verifyGlEntriesBalanced(result.glEntries);
    if (result.glOutOfBalanceCents !== 0 || !glCheck.allBalanced) {
      exitCode = 2;
    }
  }
  if (exitCode !== 0) {
    process.exitCode = exitCode;
  }
}

function handleRunCommand(mode, args, flags) {
  const inputPath = flags.stdin ? "-" : flags.input || args[0] || null;
  if (!inputPath && !flags.demo && !flags.preset && mode === "default") {
    printHelp();
    return;
  }

  const effectiveFlags = { ...flags };
  if (!inputPath && !effectiveFlags.preset) {
    effectiveFlags.preset = "mfg_ccorp";
  }

  const { config, permDiffs, tempDiffs, utpPositions, sourceLabel } =
    loadProvisionInputs(inputPath, effectiveFlags);
  const result = runAsc740Engine(config, permDiffs, tempDiffs, utpPositions);

  if (effectiveFlags["je-csv"]) {
    emitOutput(formatGlJeCsv(config, result), effectiveFlags.output);
  } else if (effectiveFlags.json) {
    let payload;
    if (mode === "etr") {
      payload = {
        source: sourceLabel,
        entityName: config.entityName,
        fiscalYear: config.fiscalYear,
        standard: config.standard,
        consolidatedPbtCents: result.consolidatedPbtCents,
        blendedRateBps: result.blendedRateBps,
        stateNetOfFedBps: result.stateNetOfFedBps,
        totalCurrentTaxExpenseCents: result.totalCurrentTaxExpenseCents,
        totalDeferredTaxExpenseCents: result.totalDeferredTaxExpenseCents,
        totalIncomeTaxExpenseCents: result.totalIncomeTaxExpenseCents,
        effectiveTaxRateBps: result.effectiveTaxRateBps,
        etrBridge: result.etrBridge,
        etrBridgeSumCents: result.etrBridgeSumCents,
        etrVarianceCents: result.etrVarianceCents,
        asu2023ThresholdBps: result.asu2023ThresholdBps,
        asu2023MaterialItems: result.asu2023MaterialItems,
        totalCashTaxesPaidCents: result.totalCashTaxesPaidCents,
        cashTaxFederalPctBps: result.cashTaxFederalPctBps,
        cashTaxStatePctBps: result.cashTaxStatePctBps,
        cashTaxForeignPctBps: result.cashTaxForeignPctBps,
      };
    } else if (mode === "dtadtl") {
      payload = {
        source: sourceLabel,
        entityName: config.entityName,
        fiscalYear: config.fiscalYear,
        standard: config.standard,
        priorBlendedRateBps: result.priorBlendedRateBps,
        blendedRateBps: result.blendedRateBps,
        threeYearCumulativePbtCents: result.threeYearCumulativePbtCents,
        hasThreeYearCumulativeLoss: result.hasThreeYearCumulativeLoss,
        tempRows: result.tempRows,
        openingGrossDtaCents: result.openingGrossDtaCents,
        openingGrossDtlCents: result.openingGrossDtlCents,
        closingGrossDtaCents: result.closingGrossDtaCents,
        closingGrossDtlCents: result.closingGrossDtlCents,
        closingFiniteDtlCents: result.closingFiniteDtlCents,
        closingIndefiniteDtlCents: result.closingIndefiniteDtlCents,
        totalRateChangePnlImpactCents: result.totalRateChangePnlImpactCents,
        totalPpaGoodwillDtlCents: result.totalPpaGoodwillDtlCents,
        openingVaCents: result.openingVaCents,
        closingVaCents: result.closingVaCents,
        vaChangePnlExpenseCents: result.vaChangePnlExpenseCents,
        vaFourSourcesSupportCents: result.vaFourSourcesSupportCents,
        vaFourSourcesBreakdown: result.vaFourSourcesBreakdown,
        openingNetDtaOrDtlCents: result.openingNetDtaOrDtlCents,
        closingNetDtaOrDtlCents: result.closingNetDtaOrDtlCents,
        totalDeferredTaxExpenseCents: result.totalDeferredTaxExpenseCents,
      };
    } else if (mode === "utp") {
      payload = {
        source: sourceLabel,
        entityName: config.entityName,
        fiscalYear: config.fiscalYear,
        standard: config.standard,
        utpRows: result.utpRows,
        totalOpeningUtbCents: result.totalOpeningUtbCents,
        totalClosingUtbCents: result.totalClosingUtbCents,
        totalUtpInterestCents: result.totalUtpInterestCents,
        totalUtpPenaltyCents: result.totalUtpPenaltyCents,
        totalFin48LiabilityCents: result.totalFin48LiabilityCents,
        totalFin48PnlExpenseCents: result.totalFin48PnlExpenseCents,
      };
    } else if (mode === "je") {
      payload = {
        source: sourceLabel,
        entityName: config.entityName,
        fiscalYear: config.fiscalYear,
        standard: config.standard,
        glEntries: result.glEntries,
        glTotalDebitsCents: result.glTotalDebitsCents,
        glTotalCreditsCents: result.glTotalCreditsCents,
        glOutOfBalanceCents: result.glOutOfBalanceCents,
        glBalanceVerification: verifyGlEntriesBalanced(result.glEntries),
      };
    } else {
      payload = {
        source: sourceLabel,
        config,
        ...result,
      };
    }
    emitOutput(JSON.stringify(payload, null, 2), effectiveFlags.output);
  } else if (effectiveFlags.csv) {
    if (mode === "etr") {
      emitOutput(formatEtrCsv(config, result), effectiveFlags.output);
    } else if (mode === "dtadtl") {
      emitOutput(formatDtaDtlCsv(config, result), effectiveFlags.output);
    } else if (mode === "utp") {
      emitOutput(formatUtpCsv(config, result), effectiveFlags.output);
    } else if (mode === "je") {
      emitOutput(formatGlJeCsv(config, result), effectiveFlags.output);
    } else {
      emitOutput(formatReportCsv(config, result), effectiveFlags.output);
    }
  } else if (mode === "etr") {
    emitOutput(formatEtrMarkdown(config, result), effectiveFlags.output);
  } else if (mode === "dtadtl") {
    emitOutput(formatDtaDtlMarkdown(config, result), effectiveFlags.output);
  } else if (mode === "utp") {
    emitOutput(formatUtpMarkdown(config, result), effectiveFlags.output);
  } else if (mode === "je") {
    emitOutput(formatJeMarkdown(config, result), effectiveFlags.output);
  } else {
    emitOutput(
      formatFullReportMarkdown(config, permDiffs, result),
      effectiveFlags.output
    );
  }

  applyGuardrails(result, effectiveFlags);
}

function handleSample(args, flags) {
  const presetKey = args[0] || flags.preset || "mfg_ccorp";
  const preset = findPresetById(presetKey);
  if (!preset) {
    throw new Error(
      `Unknown preset "${presetKey}". Valid presets: ${PRESET_IDS.join(", ")}.`
    );
  }
  emitOutput(JSON.stringify(clonePresetPayload(preset), null, 2), flags.output);
}

function handlePresets(flags) {
  if (flags.json) {
    emitOutput(
      JSON.stringify(
        PROVISION_PRESETS.map((p) => ({
          id: p.id,
          label: p.label,
          shortLabel: p.shortLabel,
          badge: p.badge,
          entityName: p.config.entityName,
          fiscalYear: p.config.fiscalYear,
          standard: p.config.standard,
          description: p.description,
        })),
        null,
        2
      ),
      flags.output
    );
    return;
  }
  const lines = PROVISION_PRESETS.map(
    (p) =>
      `- \`${p.id}\`: **${p.label}** (${p.config.entityName}, ${p.badge}) — ${p.description}`
  );
  emitOutput(lines.join("\n"), flags.output);
}

function main() {
  const { flags, positionals } = parseFlags(process.argv.slice(2));

  if (flags.version) {
    console.log(VERSION);
    return;
  }
  if (
    flags.help ||
    (positionals.length === 0 && Object.keys(flags).length === 0)
  ) {
    printHelp();
    return;
  }

  const cmd = positionals[0];
  if (cmd === "sample") {
    handleSample(positionals.slice(1), flags);
  } else if (cmd === "presets") {
    handlePresets(flags);
  } else if (cmd === "report") {
    handleRunCommand("report", positionals.slice(1), flags);
  } else if (cmd === "etr") {
    handleRunCommand("etr", positionals.slice(1), flags);
  } else if (cmd === "dtadtl") {
    handleRunCommand("dtadtl", positionals.slice(1), flags);
  } else if (cmd === "utp") {
    handleRunCommand("utp", positionals.slice(1), flags);
  } else if (cmd === "je") {
    handleRunCommand("je", positionals.slice(1), flags);
  } else {
    if (cmd && !cmd.startsWith("-") && PRESET_IDS.includes(cmd)) {
      throw new Error(
        `Unknown subcommand "${cmd}". Did you mean: asc740-tax --preset ${cmd}`
      );
    }
    if (cmd && !cmd.startsWith("-") && cmd !== "-" && !fs.existsSync(cmd)) {
      throw new Error(
        `Unknown subcommand "${cmd}". Run "asc740-tax --help" for usage.`
      );
    }
    handleRunCommand("default", positionals, flags);
  }
}

try {
  main();
} catch (err) {
  console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
}
