/* ============================================================
   🦅 Saqr Language — Main Entry
============================================================ */

const { tokenize, SaqrError, RESERVED, BUILTINS } = require('./lexer.js');
const { parse } = require('./parser.js');
const { execute } = require('./interpreter.js');

function runSaqr(code) {
  const tokens = tokenize(code);
  const ast = parse(tokens, SaqrError, RESERVED);
  const output = execute(ast, SaqrError);
  return output;
}

module.exports = { runSaqr, tokenize, parse, execute, SaqrError, RESERVED, BUILTINS };