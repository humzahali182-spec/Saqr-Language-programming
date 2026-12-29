#!/usr/bin/env node
/* ============================================================
   🦅 Saqr Language CLI v0.5
   الاستخدام:
     saqr script.saqr   ← تشغيل ملف
     saqr repl          ← REPL تفاعلي
     saqr --version     ← الإصدار
     saqr --help        ← المساعدة
============================================================ */

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { runSaqr, tokenize, parse, execute, SaqrError, RESERVED } = require('./src/index.js');

const VERSION = '0.5.0';

const args = process.argv.slice(2);
if (args.length === 0) {
  console.log('🦅 Saqr Language v' + VERSION);
  console.log('الاستخدام:');
  console.log('  saqr script.saqr   ← تشغيل ملف');
  console.log('  saqr repl          ← REPL تفاعلي');
  console.log('  saqr --version     ← الإصدار');
  console.log('  saqr --help        ← المساعدة');
  process.exit(0);
}

if (args[0] === '--version' || args[0] === '-v') {
  console.log('Saqr Language v' + VERSION);
  process.exit(0);
}

if (args[0] === '--help' || args[0] === '-h') {
  console.log(`
🦅 Saqr Language v${VERSION}

الاستخدام:
  saqr <file.saqr>     تشغيل ملف صقر
  saqr repl            REPL تفاعلي
  saqr --version       الإصدار
  saqr --help          المساعدة

أمثلة:
  saqr hello.saqr      يشغل hello.saqr
  saqr repl            يدخل REPL
`);
  process.exit(0);
}

if (args[0] === 'repl') {
  startREPL();
  process.exit(0);
}

// تشغيل ملف
const filePath = path.resolve(args[0]);
if (!fs.existsSync(filePath)) {
  console.error('❌ الملف غير موجود: ' + filePath);
  process.exit(1);
}
const code = fs.readFileSync(filePath, 'utf8');

try {
  console.log(`🦅 تشغيل: ${path.basename(filePath)}`);
  const results = runSaqr(code);
  if (results.length === 0) {
    console.log('✅ الكود اشتغل بنجاح (مفيش مخرجات طباعة)');
  } else {
    results.forEach(line => console.log(line));
  }
} catch (e) {
  console.error('❌ خطأ: ' + e.message + (e.line ? ' (سطر ' + e.line + ')' : ''));
  process.exit(1);
}

// ============================================================
// REPL
// ============================================================
function startREPL() {
  console.log(`🦅 Saqr Language v${VERSION} — REPL`);
  console.log('اكتب كود صقر ثم Enter (اكتب "خروج" للإنهاء)\n');

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: '>>> '
  });

  rl.prompt();
  rl.on('line', (line) => {
    const code = line.trim();
    if (code === 'خروج' || code === 'exit' || code === '.exit') {
      console.log('👋 مع السلامة');
      process.exit(0);
    }
    if (code === '') { rl.prompt(); return; }
    try {
      const results = runSaqr(code);
      results.forEach(l => console.log(l));
    } catch (e) {
      console.error('❌ ' + e.message + (e.line ? ' (سطر ' + e.line + ')' : ''));
    }
    rl.prompt();
  });
}