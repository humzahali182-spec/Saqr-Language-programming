/* ============================================================
   🦅 Saqr Language — Lexer (Tokenize)
============================================================ */

const RESERVED = new Set([
  'عرف','اطبع','لو','وإلا','غير','كده','كرر','متغير','لحد','خطوة','دالة','رجع','أرجع',
  'طالما','كسر','استمر','حاول','التقط','صحيح','خطأ','لا','شئ','و','أو','أضف',
  'لكل','في','استورد','صدّر','مدى'
]);

const BUILTINS = new Set(['طول','نص','رقم','نوع','مدى']);

class SaqrError extends Error {
  constructor(msg, line) { super(msg); this.line = line; }
}

function tokenize(code) {
  const tokens = [];
  const lines = code.split('\n');
  let inBlockComment = false;

  lines.forEach((line, lineIndex) => {
    let cleanLine = '';
    let inString = false;
    let inTripleString = false;

    for (let i = 0; i < line.length; i++) {
      if (!inString && !inTripleString && !inBlockComment && line[i] === '/' && line[i+1] === '*') {
        inBlockComment = true; i++; continue;
      }
      if (inBlockComment) {
        if (line[i] === '*' && line[i+1] === '/') { inBlockComment = false; i++; }
        continue;
      }
      if (!inString && !inTripleString && line[i] === '"' && line[i+1] === '"' && line[i+2] === '"') {
        inTripleString = true; cleanLine += '""'; i += 2; continue;
      }
      if (inTripleString) {
        if (line[i] === '"' && line[i+1] === '"' && line[i+2] === '"') {
          inTripleString = false; cleanLine += '""'; i += 2; continue;
        }
        cleanLine += line[i]; continue;
      }
      if (line[i] === '"' && !inTripleString) inString = !inString;
      if (!inString && !inTripleString && line[i] === '/' && line[i+1] === '/') break;
      cleanLine += line[i];
    }

    if (cleanLine.trim() === '') return;

    const indent = cleanLine.match(/^\s*/)[0].length;
    const regex = /\s*("""[\s\S]*?"""|"[^"]*"|-?\d+([.,]\d+)?|،|[A-Za-z\u0621-\u063A\u0641-\u064A_][A-Za-z0-9\u0621-\u063A\u0641-\u064A_]*|\+=|-=|\*=|\/=|%=|==|!=|>=|<=|&&|\|\||[+\-*/%=<>!(),:\[\]{}])\s*/g;

    let match;
    const lineTokens = [];
    while ((match = regex.exec(cleanLine)) !== null) {
      let tok = match[1];
      if (/^-?\d+[,.]\d+$/.test(tok)) tok = tok.replace(',', '.');
      if (tok === '،') tok = ',';
      lineTokens.push(tok);
    }

    if (lineTokens.length > 0) {
      tokens.push({ line: lineIndex + 1, indent, tokens: lineTokens });
    }
  });

  return tokens;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { tokenize, SaqrError, RESERVED, BUILTINS };
}