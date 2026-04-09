/**
 * clipboard-tester.js
 * CLI utility to parse share text from stdin, file input, or inline text.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { parseShareText } = require('./share-parser');

function parseArgs(argv) {
  const args = { file: null, text: null };

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '--file') {
      args.file = argv[index + 1] || null;
      index += 1;
    } else if (token === '--text') {
      args.text = argv[index + 1] || null;
      index += 1;
    } else if (token === '--help' || token === '-h') {
      args.help = true;
    }
  }

  return args;
}

function readStdin() {
  return new Promise((resolve, reject) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      data += chunk;
    });
    process.stdin.on('end', () => resolve(data));
    process.stdin.on('error', reject);
  });
}

async function resolveInput(args) {
  if (args.text) {
    return args.text;
  }

  if (args.file) {
    const filePath = path.resolve(process.cwd(), args.file);
    return fs.readFileSync(filePath, 'utf8');
  }

  if (!process.stdin.isTTY) {
    return readStdin();
  }

  return '';
}

function printHelp() {
  console.log('Usage: node clipboard-tester.js [--file path] [--text "share text"]');
  console.log('If neither option is provided, the script reads from stdin.');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help) {
    printHelp();
    process.exit(0);
  }

  try {
    const input = await resolveInput(args);
    const result = parseShareText(input);
    console.log(JSON.stringify(result, null, 2));
    process.exit(result.errors.length > 0 && !result.ok ? 1 : 0);
  } catch (error) {
    console.error(JSON.stringify({ ok: false, error: error.message }, null, 2));
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}
