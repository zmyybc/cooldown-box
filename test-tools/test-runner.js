/**
 * test-runner.js
 * Automated parser test runner with CI-friendly exit codes.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { parseShareText } = require('./share-parser');

const CASES_PATH = path.join(__dirname, 'test-cases.json');

function loadCases() {
  return JSON.parse(fs.readFileSync(CASES_PATH, 'utf8'));
}

function compareCase(testCase) {
  const actual = parseShareText(testCase.input);
  const expected = testCase.expected || {};
  const failures = [];

  if (Object.prototype.hasOwnProperty.call(expected, 'platform') && actual.platform !== expected.platform) {
    failures.push(`platform expected ${JSON.stringify(expected.platform)} got ${JSON.stringify(actual.platform)}`);
  }
  if (Object.prototype.hasOwnProperty.call(expected, 'url') && actual.url !== expected.url) {
    failures.push(`url expected ${JSON.stringify(expected.url)} got ${JSON.stringify(actual.url)}`);
  }
  if (Object.prototype.hasOwnProperty.call(expected, 'price') && actual.price !== expected.price) {
    failures.push(`price expected ${JSON.stringify(expected.price)} got ${JSON.stringify(actual.price)}`);
  }
  if (Object.prototype.hasOwnProperty.call(expected, 'title') && actual.title !== expected.title) {
    failures.push(`title expected ${JSON.stringify(expected.title)} got ${JSON.stringify(actual.title)}`);
  }
  if (expected.titleIncludes && (!actual.title || !actual.title.includes(expected.titleIncludes))) {
    failures.push(`title expected to include ${JSON.stringify(expected.titleIncludes)} got ${JSON.stringify(actual.title)}`);
  }
  if (Object.prototype.hasOwnProperty.call(expected, 'ok') && actual.ok !== expected.ok) {
    failures.push(`ok expected ${JSON.stringify(expected.ok)} got ${JSON.stringify(actual.ok)}`);
  }
  if (Object.prototype.hasOwnProperty.call(expected, 'minConfidence') && actual.confidence < expected.minConfidence) {
    failures.push(`confidence expected >= ${expected.minConfidence} got ${actual.confidence}`);
  }
  if (Object.prototype.hasOwnProperty.call(expected, 'maxConfidence') && actual.confidence > expected.maxConfidence) {
    failures.push(`confidence expected <= ${expected.maxConfidence} got ${actual.confidence}`);
  }
  if (expected.errorIncludes && !actual.errors.some((item) => item.includes(expected.errorIncludes))) {
    failures.push(`errors expected to include ${JSON.stringify(expected.errorIncludes)} got ${JSON.stringify(actual.errors)}`);
  }

  return {
    name: testCase.name,
    actual,
    failures,
    passed: failures.length === 0
  };
}

function main() {
  const groups = loadCases();
  const groupNames = Object.keys(groups);
  let passCount = 0;
  let failCount = 0;

  console.log('Share Parser Test Report');
  console.log('========================');

  groupNames.forEach((groupName) => {
    console.log(`\n[${groupName}]`);
    groups[groupName].forEach((testCase) => {
      const result = compareCase(testCase);
      if (result.passed) {
        passCount += 1;
        console.log(`PASS ${result.name}`);
      } else {
        failCount += 1;
        console.log(`FAIL ${result.name}`);
        result.failures.forEach((failure) => {
          console.log(`  - ${failure}`);
        });
        console.log(`  actual: ${JSON.stringify(result.actual)}`);
      }
    });
  });

  console.log('\nSummary');
  console.log('-------');
  console.log(`Passed: ${passCount}`);
  console.log(`Failed: ${failCount}`);
  console.log(`Total: ${passCount + failCount}`);

  process.exitCode = failCount === 0 ? 0 : 1;
}

if (require.main === module) {
  main();
}
