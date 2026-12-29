/* ============================================================
   🦅 Saqr Language — Interpreter (Execute)
============================================================ */

function execute(ast, SaqrError) {
  const globalEnv = {};
  const functions = {};
  const modules = {};
  let outputLines = [];
  let inFunction = false;

  const builtins = {
    'طول': (args) => {
      const v = args[0];
      if (typeof v === 'string' || Array.isArray(v)) return v.length;
      throw new SaqrError("'طول' تعمل على نص أو مصفوفة فقط، وليس: " + typeof v, 0);
    },
    'نص': (args) => String(args[0]),
    'رقم': (args) => { const n = parseFloat(args[0]); return isNaN(n) ? 0 : n; },
    'نوع': (args) => {
      const v = args[0];
      if (v === null || v === undefined) return 'لا شئ';
      if (Array.isArray(v)) return 'مصفوفة';
      if (typeof v === 'number') return 'رقم';
      if (typeof v === 'string') return 'نص';
      if (typeof v === 'boolean') return 'منطقي';
      return typeof v;
    },
    'مدى': (args) => {
      const a = args[0] || 0, b = args[1] || 0;
      const arr = [];
      for (let i = a; i < b; i++) arr.push(i);
      return arr;
    }
  };

  function evalExpr(expr, localEnv = globalEnv) {
    if (!expr) return null;
    if (expr.type === 'Literal') return expr.value;
    if (expr.type === 'Array') return expr.elements.map(e => evalExpr(e, localEnv));
    if (expr.type === 'Var') {
      if (expr.name in localEnv) return localEnv[expr.name];
      if (expr.name in globalEnv) return globalEnv[expr.name];
      throw new Error('متغير غير معرف: ' + expr.name);
    }
    if (expr.type === 'Index') {
      const arr = localEnv[expr.name] ?? globalEnv[expr.name];
      if (!Array.isArray(arr)) throw new Error('ليس مصفوفة: ' + expr.name);
      const idx = evalExpr(expr.index, localEnv);
      return arr[idx];
    }
    if (expr.type === 'Binary') {
      const left = evalExpr(expr.left, localEnv);
      const right = evalExpr(expr.right, localEnv);
      switch (expr.op) {
        case '+': return left + right;
        case '-': return left - right;
        case '*': return left * right;
        case '/': return left / right;
        case '%': return left % right;
        case '==': return left === right;
        case '!=': return left !== right;
        case '>': return left > right;
        case '<': return left < right;
        case '>=': return left >= right;
        case '<=': return left <= right;
        case '&&': return left && right;
        case '||': return left || right;
      }
    }
    if (expr.type === 'Call') {
      if (expr.name in builtins) {
        const args = expr.args.map(a => evalExpr(a, localEnv));
        return builtins[expr.name](args);
      }
      if (!(expr.name in functions)) throw new Error('دالة غير معرفة: ' + expr.name);
      const fn = functions[expr.name];
      const args = expr.args.map(a => evalExpr(a, localEnv));
      const fnEnv = {};
      fn.params.forEach((p, idx) => fnEnv[p] = args[idx]);
      const savedInFunc = inFunction;
      inFunction = true;
      try {
        for (const stmt of fn.body) {
          const r = execStmt(stmt, fnEnv);
          if (r && r.type === 'return') return r.value;
        }
        return null;
      } finally {
        inFunction = savedInFunc;
      }
    }
    return null;
  }

  function execStmt(stmt, localEnv = globalEnv) {
    if (stmt.type === 'VariableDecl') {
      localEnv[stmt.name] = stmt.expr ? evalExpr(stmt.expr, localEnv) : null;
      return null;
    }
    if (stmt.type === 'Assign') {
      const val = evalExpr(stmt.expr, localEnv);
      if (stmt.name in localEnv) localEnv[stmt.name] = val;
      else if (stmt.name in globalEnv) globalEnv[stmt.name] = val;
      else localEnv[stmt.name] = val;
      return null;
    }
    if (stmt.type === 'Print') {
      const val = evalExpr(stmt.expr, localEnv);
      outputLines.push(String(val));
      return null;
    }
    if (stmt.type === 'Return') {
      if (!inFunction) throw new SaqrError('رجع يمكن استخدامه داخل دالة فقط', stmt.line);
      if (stmt.exprs.length === 0) return { type: 'return', value: null };
      if (stmt.exprs.length === 1) {
        return { type: 'return', value: evalExpr(stmt.exprs[0], localEnv) };
      }
      return { type: 'return', value: stmt.exprs.map(e => evalExpr(e, localEnv)) };
    }
    if (stmt.type === 'Break') return { type: 'break' };
    if (stmt.type === 'Continue') return { type: 'continue' };
    if (stmt.type === 'If') {
      const cond = evalExpr(stmt.condition, localEnv);
      if (cond) {
        for (const s of stmt.body) {
          const r = execStmt(s, localEnv);
          if (r) return r;
        }
      } else if (stmt.elseIfs && stmt.elseIfs.length > 0) {
        for (const ei of stmt.elseIfs) {
          const c = evalExpr(ei.condition, localEnv);
          if (c) {
            for (const s of ei.body) {
              const r = execStmt(s, localEnv);
              if (r) return r;
            }
            return null;
          }
        }
        if (stmt.elseBody && stmt.elseBody.length > 0) {
          for (const s of stmt.elseBody) {
            const r = execStmt(s, localEnv);
            if (r) return r;
          }
        }
      } else if (stmt.elseBody && stmt.elseBody.length > 0) {
        for (const s of stmt.elseBody) {
          const r = execStmt(s, localEnv);
          if (r) return r;
        }
      }
      return null;
    }
    if (stmt.type === 'Loop') {
      const start = evalExpr(stmt.start, localEnv);
      const end = evalExpr(stmt.end, localEnv);
      const step = evalExpr(stmt.step, localEnv);
      if (step === 0) throw new Error('خطوة لا يمكن أن تكون صفراً');
      const dir = step > 0 ? 1 : -1;
      for (let i = start; dir > 0 ? i <= end : i >= end; i += step) {
        localEnv[stmt.varName] = i;
        for (const s of stmt.body) {
          const r = execStmt(s, localEnv);
          if (r && r.type === 'return') return r;
          if (r && r.type === 'break') return null;
          if (r && r.type === 'continue') break;
        }
      }
      return null;
    }
    if (stmt.type === 'While') {
      let safety = 0;
      while (evalExpr(stmt.condition, localEnv)) {
        if (++safety > 100000) throw new Error('حلقة لا نهائية محتملة');
        for (const s of stmt.body) {
          const r = execStmt(s, localEnv);
          if (r && r.type === 'return') return r;
          if (r && r.type === 'break') return null;
          if (r && r.type === 'continue') break;
        }
      }
      return null;
    }
    if (stmt.type === 'ForEach') {
      const arr = evalExpr(stmt.array, localEnv);
      if (!Array.isArray(arr)) throw new Error("'لكل' تحتاج مصفوفة");
      for (const item of arr) {
        localEnv[stmt.varName] = item;
        for (const s of stmt.body) {
          const r = execStmt(s, localEnv);
          if (r && r.type === 'return') return r;
          if (r && r.type === 'break') return null;
          if (r && r.type === 'continue') break;
        }
      }
      return null;
    }
    if (stmt.type === 'FunctionDecl') {
      functions[stmt.name] = { params: stmt.params, body: stmt.body };
      return null;
    }
    if (stmt.type === 'Try') {
      try {
        for (const s of stmt.tryBody) {
          const r = execStmt(s, localEnv);
          if (r) return r;
        }
      } catch (e) {
        for (const s of stmt.catchBody) {
          const r = execStmt(s, localEnv);
          if (r) return r;
        }
      }
      return null;
    }
    if (stmt.type === 'Append') {
      if (!(stmt.name in localEnv) && !(stmt.name in globalEnv)) {
        throw new SaqrError("لا يمكن استخدام 'أضف' على متغير غير موجود: " + stmt.name, stmt.line);
      }
      let arr = localEnv[stmt.name] ?? globalEnv[stmt.name];
      if (!Array.isArray(arr)) {
        throw new SaqrError("المتغير ليس مصفوفة: " + stmt.name, stmt.line);
      }
      arr.push(evalExpr(stmt.expr, localEnv));
      return null;
    }
    if (stmt.type === 'Import') {
      if (!(stmt.name in modules)) {
        throw new SaqrError('وحدة غير معرفة: ' + stmt.name, stmt.line);
      }
      const mod = modules[stmt.name];
      for (const key in mod.exports) {
        globalEnv[key] = mod.exports[key];
      }
      return null;
    }
    if (stmt.type === 'Export') {
      const inner = stmt.inner;
      if (inner.type === 'FunctionDecl') {
        functions[inner.name] = { params: inner.params, body: inner.body };
        if (!modules._current) modules._current = { exports: {} };
        modules._current.exports[inner.name] = { type: 'function', name: inner.name };
      } else if (inner.type === 'VariableDecl') {
        const val = inner.expr ? evalExpr(inner.expr, localEnv) : null;
        localEnv[inner.name] = val;
        if (!modules._current) modules._current = { exports: {} };
        modules._current.exports[inner.name] = val;
      }
      return null;
    }
    throw new Error('نوع جملة غير معروف: ' + stmt.type);
  }

  for (const stmt of ast) {
    const r = execStmt(stmt);
    if (r && r.type === 'return') break;
  }
  return outputLines;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { execute };
}