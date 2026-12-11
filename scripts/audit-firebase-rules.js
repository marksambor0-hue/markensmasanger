#!/usr/bin/env node
"use strict";

// Static guard for Realtime Database rules. This is deliberately fail-closed:
// any public read or write grant without an auth.uid check is reported.
// It does not replace the Firebase Emulator Rules Unit Testing suite.

const fs = require("node:fs");
const path = require("node:path");

const rulesPath = path.join(__dirname, "..", "database.rules.json");
const document = JSON.parse(fs.readFileSync(rulesPath, "utf8"));
const root = document && document.rules;
if (!root || typeof root !== "object") {
  console.error("[FAIL] database.rules.json has no rules object");
  process.exit(2);
}

const findings = [];
const isGranted = (value) => value === true || value === "true";
const hasAuthUidCheck = (value) =>
  typeof value === "string" && /auth\\.uid/.test(value);
const isUnconditionalWrite = (value) =>
  isGranted(value) ||
  (typeof value === "string" &&
    /newData\\.exists\\(\\)\\s*\\|\\|\\s*!newData\\.exists\\(\\)/.test(value));

function visit(node, segments = []) {
  if (!node || typeof node !== "object" || Array.isArray(node)) return;
  const location = "/" + segments.join("/");
  if (isGranted(node[".read"])) {
    findings.push({ path: location, rule: ".read", value: node[".read"], reason: "public read" });
  }
  if (isUnconditionalWrite(node[".write"]) || (
    node[".write"] !== undefined &&
    node[".write"] !== false &&
    !hasAuthUidCheck(node[".write"])
  )) {
    findings.push({
      path: location,
      rule: ".write",
      value: node[".write"],
      reason: "write grant has no auth.uid ownership check"
    });
  }
  for (const [key, child] of Object.entries(node)) {
    if (key.startsWith(".")) continue;
    visit(child, [...segments, key]);
  }
}

visit(root);

if (findings.length) {
  console.error(`[FAIL] Found ${findings.length} Firebase Rules issue(s):`);
  for (const finding of findings) {
    console.error(`- ${finding.path || "/"} ${finding.rule}: ${finding.reason} (value: ${JSON.stringify(finding.value)})`);
  }
  console.error("\\nDo not deploy replacement rules until Firebase Auth migration and emulator tests are complete.");
  process.exit(1);
}

console.log("[PASS] No public reads or unauthenticated write grants detected by the static guard.");
