/* ============================================================
   🦅 Saqr Language — Parser (AST)
============================================================ */

function parse(tokens, SaqrError, RESERVED) {
  let pos = 0;
  function advance() { return tokens[pos++]; }
  function peek() { return tokens[pos]; }

  function parseBlock(parentIndent) {
    const statements = [];
    while (pos < tokens.length) {
      const current = tokens[pos];
      if (current.indent <= parentIndent) break;
      const first = current.tokens[0];
      if (first === 'غير' || first === 'وإلا' || first === 'نهاية') break;
      statements.push(parseStatement(current.indent));
    }
    return statements;
  }

  function parseStatement(currentIndent = 0) {
    const t = advance();
    const first = t.tokens[0];
    if (first === 'عرف') return parseVariableDeclaration(t);
    if (first === 'اطبع') return parsePrint(t);
    if (first === 'لو') return parseIf(t, currentIndent);
    if (first === 'وإلا') throw new SaqrError("'وإلا' بدون 'لو'", t.line);
    if (first === 'كرر') return parseLoop(t, currentIndent);
    if (first === 'طالما') return parseWhile(t, currentIndent);
    if (first === 'لكل') return parseForEach(t, currentIndent);
    if (first === 'دالة') return parseFunction(t, currentIndent);
    if (first === 'رجع' || first === 'أرجع') return parseReturn(t);
    if (first === 'كسر') return { type: 'Break', line: t.line };
    if (first === 'استمر') return { type: 'Continue', line: t.line };
    if (first === 'حاول') return parseTry(t, currentIndent);
    if (first === 'أضف') return parseAppend(t);
    if (first === 'استورد') return parseImport(t);
    if (first === 'صدّر') return parseExport(t);
    return parseAssignment(t);
  }

  function parseVariableDeclaration(t) {
    const name = t.tokens[1];
    if (!name) throw new SaqrError('نسيت اسم المتغير', t.line);
    if (RESERVED.has(name)) throw new SaqrError('كلمة محجوزة: ' + name, t.line);
    const rest = t.tokens.slice(2);
    let expr = null;
    const eqIdx = rest.indexOf('=');
    if (eqIdx !== -1) expr = parseExpression(rest.slice(eqIdx + 1));
    return { type: 'VariableDecl', name, expr, line: t.line };
  }

  function parsePrint(t) {
    return { type: 'Print', expr: parseExpression(t.tokens.slice(1)), line: t.line };
  }

  function parseIf(t, currentIndent) {
    const condTokens = t.tokens.slice(1).filter(x => x !== ':');
    const condition = parseExpression(condTokens);
    const body = parseBlock(currentIndent);

    const elseIfs = [];
    while (pos < tokens.length &&
           tokens[pos].tokens[0] === 'وإلا' &&
           tokens[pos].tokens[1] === 'لو') {
      const et = tokens[pos];
      advance();
      const cTokens = et.tokens.slice(2).filter(x => x !== ':');
      const cond = parseExpression(cTokens);
      const b = parseBlock(et.indent);
      elseIfs.push({ condition: cond, body: b, line: et.line });
    }

    let elseBody = [];
    if (pos < tokens.length && tokens[pos].tokens[0] === 'غير') {
      const elseIndent = tokens[pos].indent;
      advance();
      elseBody = parseBlock(elseIndent);
    }

    return { type: 'If', condition, body, elseIfs, elseBody, line: t.line };
  }

  function parseReturn(t) {
    const rest = t.tokens.slice(1);
    if (rest.length === 0) return { type: 'Return', exprs: [], line: t.line };
    const parts = [];
    let current = [];
    for (const tok of rest) {
      if (tok === ',') { parts.push(current); current = []; }
      else current.push(tok);
    }
    parts.push(current);
    const exprs = parts.filter(p => p.length > 0).map(p => parseExpression(p));
    return { type: 'Return', exprs, line: t.line };
  }

  function parseLoop(t, currentIndent) {
    const tk = t.tokens;
    const fromIdx = tk.indexOf('متغير');
    const toIdx = tk.indexOf('لحد');
    if (fromIdx === -1 || toIdx === -1) throw new SaqrError("صيغة 'كرر' غير صحيحة", t.line);
    const varName = tk[fromIdx + 1];
    if (!varName || RESERVED.has(varName)) throw new SaqrError('اسم متغير غير صالح', t.line);
    const eqIdx = tk.indexOf('=', fromIdx);
    if (eqIdx === -1) throw new SaqrError("نسيت '=' في 'كرر'", t.line);
    const startTokens = tk.slice(eqIdx + 1, toIdx);
    const stepIdx = tk.indexOf('خطوة');
    let endTokens, stepTokens;
    if (stepIdx !== -1) {
      endTokens = tk.slice(toIdx + 1, stepIdx);
      stepTokens = tk.slice(stepIdx + 1).filter(x => x !== ':');
    } else {
      endTokens = tk.slice(toIdx + 1).filter(x => x !== ':');
      stepTokens = ['1'];
    }
    const body = parseBlock(currentIndent);
    return {
      type: 'Loop', varName,
      start: parseExpression(startTokens),
      end: parseExpression(endTokens),
      step: parseExpression(stepTokens),
      body, line: t.line
    };
  }

  function parseWhile(t, currentIndent) {
    const condTokens = t.tokens.slice(1).filter(x => x !== ':');
    const condition = parseExpression(condTokens);
    const body = parseBlock(currentIndent);
    return { type: 'While', condition, body, line: t.line };
  }

  function parseForEach(t, currentIndent) {
    const tk = t.tokens;
    const varName = tk[1];
    const fiIdx = tk.indexOf('في');
    if (!varName || fiIdx === -1) throw new SaqrError("صيغة 'لكل' غير صحيحة", t.line);
    const arrayTokens = tk.slice(fiIdx + 1).filter(x => x !== ':');
    const arrayExpr = parseExpression(arrayTokens);
    const body = parseBlock(currentIndent);
    return { type: 'ForEach', varName, array: arrayExpr, body, line: t.line };
  }

  function parseFunction(t, currentIndent) {
    const name = t.tokens[1];
    if (!name) throw new SaqrError('نسيت اسم الدالة', t.line);
    if (RESERVED.has(name)) throw new SaqrError('كلمة محجوزة: ' + name, t.line);
    const openIdx = t.tokens.indexOf('(');
    const closeIdx = t.tokens.indexOf(')');
    if (openIdx === -1 || closeIdx === -1) throw new SaqrError('صيغة الدالة غير صحيحة', t.line);
    const params = t.tokens.slice(openIdx + 1, closeIdx).filter(x => x !== ',');
    const body = parseBlock(currentIndent);
    return { type: 'FunctionDecl', name, params, body, line: t.line };
  }

  function parseTry(t, currentIndent) {
    const tryBody = parseBlock(currentIndent);
    let catchBody = [];
    if (pos < tokens.length && tokens[pos].tokens[0] === 'التقط') {
      const catchIndent = tokens[pos].indent;
      advance();
      catchBody = parseBlock(catchIndent);
    } else {
      throw new SaqrError("'حاول' بدون 'التقط'", t.line);
    }
    return { type: 'Try', tryBody, catchBody, line: t.line };
  }

  function parseAppend(t) {
    const name = t.tokens[1];
    if (!name) throw new SaqrError('نسيت اسم المصفوفة بعد أضف', t.line);
    const expr = parseExpression(t.tokens.slice(2));
    return { type: 'Append', name, expr, line: t.line };
  }

  function parseImport(t) {
    const name = t.tokens[1];
    if (!name) throw new SaqrError('نسيت اسم الوحدة', t.line);
    return { type: 'Import', name, line: t.line };
  }

  function parseExport(t) {
    const rest = t.tokens.slice(1);
    if (rest.length === 0) throw new SaqrError('صدّر بدون شيء', t.line);
    return { type: 'Export', inner: parseStatement(0), line: t.line };
  }

  function parseAssignment(t) {
    const name = t.tokens[0];
    if (RESERVED.has(name)) throw new SaqrError('كلمة محجوزة: ' + name, t.line);
    const opIdx = t.tokens.findIndex(x => ['=','+=','-=','*=','/=','%='].includes(x));
    if (opIdx === -1) throw new SaqrError('جملة غير مفهومة: ' + t.tokens.join(' '), t.line);
    const op = t.tokens[opIdx];
    const expr = parseExpression(t.tokens.slice(opIdx + 1));
    if (op === '=') return { type: 'Assign', name, expr, line: t.line };
    const baseOp = op[0];
    return { type: 'Assign', name, expr: { type: 'Binary', op: baseOp, left: { type: 'Var', name }, right: expr }, line: t.line };
  }

  function parseExpression(tokens) {
    if (!tokens || tokens.length === 0) return { type: 'Literal', value: null };
    let i = 0;
    const peekE = () => tokens[i];
    const advE = () => tokens[i++];

    function parseOr() {
      let left = parseAnd();
      while (peekE() === 'أو' || peekE() === '||') {
        advE(); const right = parseAnd();
        left = { type: 'Binary', op: '||', left, right };
      }
      return left;
    }
    function parseAnd() {
      let left = parseComparison();
      while (peekE() === 'و' || peekE() === '&&') {
        advE(); const right = parseComparison();
        left = { type: 'Binary', op: '&&', left, right };
      }
      return left;
    }
    function parseComparison() {
      let left = parseAdd();
      while (['==','!=','>','<','>=','<='].includes(peekE())) {
        const op = advE(); const right = parseAdd();
        left = { type: 'Binary', op, left, right };
      }
      return left;
    }
    function parseAdd() {
      let left = parseMul();
      while (peekE() === '+' || peekE() === '-') {
        const op = advE(); const right = parseMul();
        left = { type: 'Binary', op, left, right };
      }
      return left;
    }
    function parseMul() {
      let left = parsePrimary();
      while (peekE() === '*' || peekE() === '/' || peekE() === '%') {
        const op = advE(); const right = parsePrimary();
        left = { type: 'Binary', op, left, right };
      }
      return left;
    }
    function parsePrimary() {
      const tk = advE();
      if (tk === undefined) return { type: 'Literal', value: null };
      if (/^-?\d+(\.\d+)?$/.test(tk)) return { type: 'Literal', value: parseFloat(tk) };
      if (tk.startsWith('"""') && tk.endsWith('"""')) {
        return { type: 'Literal', value: tk.slice(3, -3) };
      }
      if (tk.startsWith('"') && tk.endsWith('"')) return { type: 'Literal', value: tk.slice(1, -1) };
      if (tk === 'صحيح' || tk === 'true') return { type: 'Literal', value: true };
      if (tk === 'خطأ' || tk === 'false') return { type: 'Literal', value: false };
      if (tk === 'لا' && peekE() === 'شئ') { advE(); return { type: 'Literal', value: null }; }
      if (tk === '(') { const expr = parseOr(); if (peekE() === ')') advE(); return expr; }
      if (tk === '[') {
        const elements = [];
        while (peekE() !== ']' && i < tokens.length) {
          elements.push(parseOr());
          if (peekE() === ',') advE();
        }
        if (peekE() === ']') advE();
        return { type: 'Array', elements };
      }
      if (peekE() === '(') {
        advE();
        const args = [];
        while (peekE() !== ')' && i < tokens.length) {
          args.push(parseOr());
          if (peekE() === ',') advE();
        }
        if (peekE() === ')') advE();
        return { type: 'Call', name: tk, args };
      }
      if (peekE() === '[') {
        advE();
        const index = parseOr();
        if (peekE() === ']') advE();
        return { type: 'Index', name: tk, index };
      }
      return { type: 'Var', name: tk };
    }
    return parseOr();
  }

  const ast = [];
  while (pos < tokens.length) {
    const t = tokens[pos];
    if (t.indent > 0) throw new SaqrError('مسافة بادئة غير متوقعة', t.line);
    ast.push(parseStatement(0));
  }
  return ast;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { parse };
}