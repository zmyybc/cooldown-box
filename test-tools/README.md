# Test Tools for Mobile Interception

Share-card parsing and clipboard-monitoring validation utilities for the "省钱任意门" mini-program project. The toolkit is intentionally self-contained inside [`/mnt/bn/bangchen/app/test-tools`](/mnt/bn/bangchen/app/test-tools).

## Files

- [`share-parser.js`](/mnt/bn/bangchen/app/test-tools/share-parser.js): Core parser that works in Node.js and in a browser page.
- [`test-cases.json`](/mnt/bn/bangchen/app/test-tools/test-cases.json): Structured fixtures grouped by platform and edge-case type.
- [`test-runner.js`](/mnt/bn/bangchen/app/test-tools/test-runner.js): CI-friendly test harness. Exits `0` on full pass, `1` on any failure.
- [`clipboard-tester.js`](/mnt/bn/bangchen/app/test-tools/clipboard-tester.js): CLI parser for stdin, files, or inline text.
- [`mock-share-server.js`](/mnt/bn/bangchen/app/test-tools/mock-share-server.js): Minimal HTTP backend simulator on port `3456`.
- [`share-parser-test.html`](/mnt/bn/bangchen/app/test-tools/share-parser-test.html): Mobile-friendly manual test page.

## How To Run

Run the full automated suite:

```bash
cd /mnt/bn/bangchen/app/test-tools
node test-runner.js
```

Test one clipboard payload inline:

```bash
node clipboard-tester.js --text "京东商品推荐：无线降噪耳机，到手价￥399.00 https://item.jd.com/100012043978.html"
```

Test from a file:

```bash
node clipboard-tester.js --file ./sample-share.txt
```

Test from stdin:

```bash
echo "拼多多好货：家用收纳箱 只要39.9元 https://mobile.yangkeduo.com/goods.html?goods_id=55667788" | node clipboard-tester.js
```

Run the mock backend:

```bash
node mock-share-server.js
```

Example request:

```bash
curl -X POST http://127.0.0.1:3456/parse \
  -H 'Content-Type: application/json' \
  -d '{"text":"小红书种草：便携咖啡杯 ☕ xhslink.com/a/AbCDefgH 到手价¥49"}'
```

Open the manual browser page directly:

```bash
xdg-open /mnt/bn/bangchen/app/test-tools/share-parser-test.html
```

## Test Case Format

Each case has:

- `name`: Stable test identifier.
- `input`: Raw share text copied from a mobile app, clipboard, or chat.
- `expected`: Assertions used by the runner.

Supported expected fields:

- `platform`
- `url`
- `price`
- `title`
- `titleIncludes`
- `ok`
- `minConfidence`
- `maxConfidence`
- `errorIncludes`

To add a new case, place it in the correct array in [`test-cases.json`](/mnt/bn/bangchen/app/test-tools/test-cases.json). If a format is ambiguous, keep the expectation loose with `titleIncludes`, `minConfidence`, or `errorIncludes` instead of exact-title matching.

## Interpreting Results

- `ok`: The parser found enough useful structure to treat the payload as actionable.
- `confidence`: A heuristic score from `0` to `1`.
- `errors`: Missing or malformed fields detected during parsing.
- `url`: The first normalized URL extracted from the input.
- `urls`: All normalized URLs extracted from the input.

Typical confidence guidance:

- `0.80` to `1.00`: Strong parse, suitable for automated interception flows.
- `0.50` to `0.79`: Partial parse, likely needs fallback UX or confirmation.
- `0.00` to `0.49`: Weak parse, likely malformed or unsupported input.

## Linux Testing Limitations

- Node.js scripts cannot read the system clipboard directly without adding platform-specific dependencies. `clipboard-tester.js` therefore uses `--file`, `--text`, or stdin instead.
- The HTML page loads `share-parser.js` locally. Some hardened browser/file-security settings may block local file execution; use a lightweight local server if needed.
- The mock server simulates a mini-program backend contract only. It does not emulate WeChat runtime APIs, app lifecycle hooks, or native clipboard permission prompts.
- This toolkit focuses only on Taobao, JD, PDD, and Xiaohongshu inputs by design.
