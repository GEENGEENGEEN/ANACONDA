/**
 * Anaconda browser interpreter — mirrors the C Flex/Bison/C pipeline:
 * Phase 1 Lex → Phase 2 Parse → Phase 3 Semantic → Phase 4 Execute
 */
(function (global) {
  "use strict";

  const INT_MAX = 2147483647;
  const INT_MIN = -2147483648;
  const OP_FLOOR = "F";
  const OP_POW = "P";

  function escapeVal(c) {
    switch (c) {
      case "n": return 10;
      case "t": return 9;
      case "0": return 0;
      case "\\": return 92;
      case "'": return 39;
      case '"': return 34;
      default: return -1;
    }
  }

  function typeName(t) {
    return t === "int" ? "int" : t === "char" ? "char" : "?";
  }

  function opText(op) {
    if (op === OP_FLOOR) return "//";
    if (op === OP_POW) return "**";
    return String(op);
  }

  /* ---------- Phase 1: Lexer ---------- */
  function tokenize(src) {
    const tokens = [];
    const errors = [];
    let i = 0;
    let line = 1;
    let atLineStart = true;

    function push(type, value, lexeme) {
      tokens.push({ type, value, lexeme, line });
      atLineStart = false;
    }

    function err(msg) {
      errors.push({ line, message: msg });
      push("LEX_ERROR", null, "");
    }

    while (i < src.length) {
      const c = src[i];

      if (c === " " || c === "\t" || c === "\r") {
        i++;
        continue;
      }

      if (c === "#") {
        while (i < src.length && src[i] !== "\n") i++;
        continue;
      }

      if (c === "\n") {
        if (!atLineStart) {
          tokens.push({ type: "NEWLINE", value: null, lexeme: "\\n", line });
          atLineStart = true;
        }
        line++;
        i++;
        continue;
      }

      // hex
      if (c === "0" && i + 1 < src.length && (src[i + 1] === "x" || src[i + 1] === "X")) {
        let j = i + 2;
        if (j >= src.length || !/[0-9a-fA-F]/.test(src[j])) {
          err("hex number needs digits after 0x");
          i = j;
          continue;
        }
        while (j < src.length && /[0-9a-fA-F]/.test(src[j])) j++;
        const text = src.slice(i + 2, j);
        const n = parseInt(text, 16);
        if (!Number.isFinite(n) || n > INT_MAX) {
          err("integer is too large");
        } else {
          push("INT_LIT", n | 0, src.slice(i, j));
        }
        i = j;
        continue;
      }

      // digit then letter = bad ident
      if (/[0-9]/.test(c)) {
        let j = i;
        while (j < src.length && /[0-9]/.test(src[j])) j++;
        if (j < src.length && /[A-Za-z_]/.test(src[j])) {
          while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
          err("a name cannot start with a digit");
          i = j;
          continue;
        }
        const text = src.slice(i, j);
        const n = Number(text);
        if (!Number.isFinite(n) || n > INT_MAX) {
          err("integer is too large");
        } else {
          push("INT_LIT", n | 0, text);
        }
        i = j;
        continue;
      }

      // ident / keyword
      if (/[A-Za-z_]/.test(c)) {
        let j = i + 1;
        while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
        const text = src.slice(i, j);
        if (text === "int") push("INT_TYPE", null, text);
        else if (text === "char") push("CHAR_TYPE", null, text);
        else if (text === "print") push("PRINT", null, text);
        else push("IDENT", text, text);
        i = j;
        continue;
      }

      // char literal
      if (c === "'") {
        if (i + 1 < src.length && src[i + 1] === "'") {
          err("empty char literal ''");
          i += 2;
          continue;
        }
        if (i + 1 >= src.length || src[i + 1] === "\n") {
          err("char literal is missing its closing '");
          i++;
          continue;
        }
        let val;
        let j;
        if (src[i + 1] === "\\") {
          if (i + 3 >= src.length || src[i + 3] !== "'") {
            // multi or unclosed
            let k = i + 1;
            while (k < src.length && src[k] !== "'" && src[k] !== "\n") k++;
            if (k < src.length && src[k] === "'") {
              err("a char literal holds exactly one character (use \" \" for text)");
              i = k + 1;
            } else {
              err("char literal is missing its closing '");
              i = k;
            }
            continue;
          }
          val = escapeVal(src[i + 2]);
          if (val < 0) {
            err("unknown escape sequence in char literal");
            i += 4;
            continue;
          }
          j = i + 4;
        } else {
          // one char then '
          if (i + 2 >= src.length || src[i + 2] !== "'") {
            let k = i + 1;
            while (k < src.length && src[k] !== "'" && src[k] !== "\n") k++;
            if (k < src.length && src[k] === "'") {
              err("a char literal holds exactly one character (use \" \" for text)");
              i = k + 1;
            } else {
              err("char literal is missing its closing '");
              i = k;
            }
            continue;
          }
          val = src.charCodeAt(i + 1);
          if (val > 127) {
            err("a char must be an ASCII character");
            i += 3;
            continue;
          }
          j = i + 3;
        }
        push("CHAR_LIT", val, src.slice(i, j));
        i = j;
        continue;
      }

      // string
      if (c === '"') {
        let j = i + 1;
        let out = "";
        let bad = false;
        while (j < src.length && src[j] !== '"' && src[j] !== "\n") {
          if (src[j] === "\\") {
            j++;
            if (j >= src.length) break;
            const v = escapeVal(src[j]);
            if (v < 0) {
              err("unknown escape sequence in string");
              bad = true;
              break;
            }
            out += String.fromCharCode(v);
            j++;
          } else {
            out += src[j++];
          }
        }
        if (bad) {
          while (j < src.length && src[j] !== "\n" && src[j] !== '"') j++;
          if (src[j] === '"') j++;
          i = j;
          continue;
        }
        if (j >= src.length || src[j] !== '"') {
          err('string is missing its closing "');
          i = j;
          continue;
        }
        push("STRING_LIT", out, src.slice(i, j + 1));
        i = j + 1;
        continue;
      }

      // two-char ops
      if (src.startsWith("+=", i)) { push("PLUS_ASSIGN", null, "+="); i += 2; continue; }
      if (src.startsWith("-=", i)) { push("MINUS_ASSIGN", null, "-="); i += 2; continue; }
      if (src.startsWith("//", i)) { push("FLOOR_DIV", null, "//"); i += 2; continue; }
      if (src.startsWith("**", i)) { push("POW", null, "**"); i += 2; continue; }

      if ("-+*/%=():,".includes(c)) {
        const map = {
          "+": "PLUS", "-": "MINUS", "*": "TIMES", "/": "DIVIDE",
          "%": "MOD", "=": "ASSIGN", "(": "LPAREN", ")": "RPAREN",
          ":": "COLON", ",": "COMMA"
        };
        push(map[c], c, c);
        i++;
        continue;
      }

      err(`unexpected character '${c}'`);
      i++;
    }

    if (!atLineStart) {
      tokens.push({ type: "NEWLINE", value: null, lexeme: "\\n", line });
    }

    return { tokens, errors };
  }

  function tokenDisplayName(t) {
    return t.type;
  }

  function formatTokenRow(t) {
    let val = "";
    switch (t.type) {
      case "IDENT": val = t.value; break;
      case "INT_LIT": val = String(t.value); break;
      case "CHAR_LIT":
        if (t.value >= 32 && t.value < 127)
          val = `'${String.fromCharCode(t.value)}'  (ASCII ${t.value})`;
        else val = `(ASCII ${t.value})`;
        break;
      case "STRING_LIT": val = `"${t.value}"`; break;
      case "NEWLINE":
      case "LEX_ERROR":
        val = "";
        break;
      default:
        val = t.lexeme || "";
    }
    return { line: t.line, token: tokenDisplayName(t), value: val };
  }

  /* ---------- Phase 2: Parser ---------- */
  function parse(tokens, lexErrors) {
    const errors = [];
    let pos = 0;

    function peek() {
      return tokens[pos] || { type: "EOF", line: tokens.length ? tokens[tokens.length - 1].line : 1 };
    }
    function at(type) {
      return peek().type === type;
    }
    function advance() {
      return tokens[pos++] || { type: "EOF" };
    }
    function expect(type, msg) {
      if (at(type)) return advance();
      const t = peek();
      errors.push({ line: t.line, message: msg || `expected ${type}` });
      return null;
    }
    function syncNewline() {
      while (pos < tokens.length && tokens[pos].type !== "NEWLINE") pos++;
      if (at("NEWLINE")) advance();
    }

    function node(kind, line, extra) {
      return Object.assign({ kind, line, type: null, left: null, right: null, next: null }, extra || {});
    }

    function append(list, n) {
      if (!n) return list;
      if (!list) return n;
      let p = list;
      while (p.next) p = p.next;
      p.next = n;
      return list;
    }

    function primary() {
      const t = peek();
      if (at("INT_LIT")) {
        const tok = advance();
        return node("N_INT_LIT", tok.line, { ival: tok.value });
      }
      if (at("CHAR_LIT")) {
        const tok = advance();
        return node("N_CHAR_LIT", tok.line, { ival: tok.value });
      }
      if (at("IDENT")) {
        const tok = advance();
        return node("N_VAR", tok.line, { name: tok.value });
      }
      if (at("LPAREN")) {
        advance();
        const e = arithExpr();
        expect("RPAREN", "expected ')'");
        return e;
      }
      if (at("INT_TYPE") || at("CHAR_TYPE")) {
        const castTok = advance();
        const vtype = castTok.type === "INT_TYPE" ? "int" : "char";
        expect("LPAREN", "expected '(' after cast");
        const e = arithExpr();
        expect("RPAREN", "expected ')'");
        return node("N_CAST", castTok.line, { vtype, left: e });
      }
      errors.push({ line: t.line, message: "expected expression" });
      return node("N_INT_LIT", t.line, { ival: 0, type: "error" });
    }

    function power() {
      const left = primary();
      if (at("POW")) {
        const tok = advance();
        // right-assoc: primary ** factor  (factor includes unary - and power)
        const right = factor();
        return node("N_BINOP", tok.line, { op: OP_POW, left, right });
      }
      return left;
    }

    function factor() {
      if (at("MINUS")) {
        const tok = advance();
        return node("N_NEG", tok.line, { left: factor() });
      }
      return power();
    }

    function term() {
      let left = factor();
      while (at("TIMES") || at("DIVIDE") || at("FLOOR_DIV") || at("MOD")) {
        const tok = advance();
        let op = tok.lexeme;
        if (tok.type === "FLOOR_DIV") op = OP_FLOOR;
        const right = factor();
        left = node("N_BINOP", tok.line, { op, left, right });
      }
      return left;
    }

    function arithExpr() {
      let left = term();
      while (at("PLUS") || at("MINUS")) {
        const tok = advance();
        const right = term();
        left = node("N_BINOP", tok.line, { op: tok.lexeme, left, right });
      }
      return left;
    }

    function declaration() {
      const nameTok = expect("IDENT", "expected variable name");
      if (!nameTok) { syncNewline(); return null; }
      expect("COLON", "expected ':'");
      let vtype = "int";
      if (at("INT_TYPE")) { advance(); vtype = "int"; }
      else if (at("CHAR_TYPE")) { advance(); vtype = "char"; }
      else {
        errors.push({ line: peek().line, message: "expected type 'int' or 'char'" });
        syncNewline();
        return null;
      }
      let init = null;
      if (at("ASSIGN")) {
        advance();
        init = arithExpr();
      }
      return node("N_DECL", nameTok.line, { name: nameTok.value, vtype, left: init });
    }

    function assignment() {
      const nameTok = expect("IDENT");
      let op = "=";
      if (at("ASSIGN")) { advance(); op = "="; }
      else if (at("PLUS_ASSIGN")) { advance(); op = "+"; }
      else if (at("MINUS_ASSIGN")) { advance(); op = "-"; }
      else {
        errors.push({ line: peek().line, message: "expected '=', '+=' or '-='" });
        syncNewline();
        return null;
      }
      const value = arithExpr();
      return node("N_ASSIGN", nameTok.line, { name: nameTok.value, op, left: value });
    }

    function printStmt() {
      const pTok = expect("PRINT");
      expect("LPAREN", "expected '(' after print");
      let items = null;
      if (!at("RPAREN")) {
        do {
          if (at("COMMA")) advance();
          let item;
          if (at("STRING_LIT")) {
            const s = advance();
            item = node("N_STRING", s.line, { name: s.value });
          } else {
            item = arithExpr();
          }
          items = append(items, item);
        } while (at("COMMA"));
      }
      expect("RPAREN", "expected ')'");
      return node("N_PRINT", pTok.line, { left: items });
    }

    function statement() {
      if (at("NEWLINE") || at("EOF")) return null;
      // look ahead: IDENT :  => decl; IDENT =/+=/-= => assign; PRINT => print
      if (at("PRINT")) return printStmt();
      if (at("IDENT")) {
        const next = tokens[pos + 1];
        if (next && next.type === "COLON") return declaration();
        if (next && (next.type === "ASSIGN" || next.type === "PLUS_ASSIGN" || next.type === "MINUS_ASSIGN"))
          return assignment();
      }
      errors.push({ line: peek().line, message: "expected declaration, assignment, or print" });
      syncNewline();
      return null;
    }

    let program = null;
    while (pos < tokens.length) {
      if (at("NEWLINE")) { advance(); continue; }
      if (at("EOF")) break;
      const before = pos;
      try {
        const s = statement();
        if (s) program = append(program, s);
        if (!at("NEWLINE") && pos < tokens.length && peek().type !== "EOF") {
          // tolerate missing newline at end
          if (peek().type !== "NEWLINE") {
            // if we didn't consume, skip line
            if (pos === before) syncNewline();
            else if (!at("NEWLINE") && pos < tokens.length) {
              // statement should end with newline
              if (!at("EOF")) expect("NEWLINE", "expected end of line");
            }
          }
        }
        if (at("NEWLINE")) advance();
        if (pos === before) syncNewline(); // avoid infinite loop
      } catch (e) {
        errors.push({ line: peek().line, message: String(e.message || e) });
        syncNewline();
      }
    }

    // If lexer already failed, still return tree attempt
    return { program, errors: errors.concat((lexErrors || []).map(e => ({ line: e.line, message: e.message, phase: "lex" }))) };
  }

  /* ---------- Tree printer ---------- */
  function formatChar(c) {
    if (c === 10) return "'\\n'";
    if (c === 9) return "'\\t'";
    if (c === 0) return "'\\0'";
    if (c >= 32 && c < 127) return `'${String.fromCharCode(c)}'`;
    return `(ASCII ${c})`;
  }

  function label(n) {
    switch (n.kind) {
      case "N_INT_LIT": return `Int ${n.ival}`;
      case "N_CHAR_LIT": return `Char ${formatChar(n.ival)}`;
      case "N_VAR": return `Variable ${n.name}`;
      case "N_BINOP": return `Operator ${opText(n.op)}`;
      case "N_NEG": return "Negate -";
      case "N_CAST": return `Convert to ${typeName(n.vtype)}`;
      case "N_STRING": return `String "${n.name}"`;
      case "N_DECL": return `Declaration ${n.name} : ${typeName(n.vtype)}   [line ${n.line}]`;
      case "N_ASSIGN":
        return n.op === "="
          ? `Assignment ${n.name} =   [line ${n.line}]`
          : `Assignment ${n.name} ${n.op}=   [line ${n.line}]`;
      case "N_PRINT": return `Print   [line ${n.line}]`;
      default: return n.kind;
    }
  }

  function childrenOf(n) {
    const kids = [];
    if (n.kind === "N_BINOP") { kids.push(n.left, n.right); }
    else if (n.kind === "N_NEG" || n.kind === "N_CAST" || n.kind === "N_ASSIGN") kids.push(n.left);
    else if (n.kind === "N_DECL" && n.left) kids.push(n.left);
    else if (n.kind === "N_PRINT") {
      for (let p = n.left; p; p = p.next) kids.push(p);
    }
    return kids.filter(Boolean);
  }

  function printSubtree(n, prefix, isLast, lines) {
    lines.push(prefix + (isLast ? "+-- " : "+-- ") + label(n));
    // Use simpler ASCII like C version
    const kids = childrenOf(n);
    const nextPrefix = prefix + (isLast ? "    " : "|   ");
    kids.forEach((k, i) => printSubtree(k, nextPrefix, i === kids.length - 1, lines));
  }

  function printTree(program) {
    const lines = ["Program"];
    const stmts = [];
    for (let s = program; s; s = s.next) stmts.push(s);
    stmts.forEach((s, i) => printSubtree(s, "", i === stmts.length - 1, lines));
    return lines.join("\n");
  }

  /* ---------- Phase 3: Semantic ---------- */
  function checkProgram(program) {
    const errors = [];
    const table = [];

    function lookup(name) {
      return table.find(s => s.name === name) || null;
    }

    function canStore(varType, valueType) {
      return varType === valueType || (varType === "int" && valueType === "char");
    }

    function checkExpr(e) {
      if (!e) return "error";
      switch (e.kind) {
        case "N_INT_LIT":
          e.type = "int";
          break;
        case "N_CHAR_LIT":
          e.type = "char";
          break;
        case "N_VAR": {
          const s = lookup(e.name);
          if (!s) {
            errors.push({ line: e.line, message: `variable '${e.name}' is not declared` });
            e.type = "error";
          } else {
            if (!s.assigned)
              errors.push({ line: e.line, message: `variable '${e.name}' is used before it is given a value` });
            e.type = s.type;
          }
          break;
        }
        case "N_BINOP": {
          const l = checkExpr(e.left);
          const r = checkExpr(e.right);
          e.type = (l === "error" || r === "error") ? "error" : "int";
          break;
        }
        case "N_NEG": {
          const l = checkExpr(e.left);
          e.type = l === "error" ? "error" : "int";
          break;
        }
        case "N_CAST": {
          const l = checkExpr(e.left);
          e.type = l === "error" ? "error" : e.vtype;
          break;
        }
        default:
          e.type = "error";
      }
      return e.type;
    }

    for (let s = program; s; s = s.next) {
      if (s.kind === "N_DECL") {
        let t = "error";
        if (s.left) t = checkExpr(s.left);
        const old = lookup(s.name);
        if (old) {
          errors.push({ line: s.line, message: `variable '${s.name}' is already declared at line ${old.declLine}` });
          continue;
        }
        if (s.left && t !== "error" && !canStore(s.vtype, t)) {
          errors.push({
            line: s.line,
            message: `cannot store an ${typeName(t)} value in ${typeName(s.vtype)} variable '${s.name}' (convert it with ${typeName(s.vtype)}(...))`
          });
        }
        table.push({ name: s.name, type: s.vtype, declLine: s.line, assigned: !!s.left, hasValue: false, value: 0 });
      } else if (s.kind === "N_ASSIGN") {
        const sym = lookup(s.name);
        const t = checkExpr(s.left);
        if (!sym) {
          errors.push({ line: s.line, message: `variable '${s.name}' is not declared` });
          continue;
        }
        if (s.op === "=") {
          if (t !== "error" && !canStore(sym.type, t)) {
            errors.push({
              line: s.line,
              message: `cannot store an ${typeName(t)} value in ${typeName(sym.type)} variable '${s.name}' (convert it with ${typeName(sym.type)}(...))`
            });
          }
        } else {
          if (!sym.assigned)
            errors.push({ line: s.line, message: `variable '${s.name}' is used before it is given a value` });
          if (sym.type === "char") {
            errors.push({
              line: s.line,
              message: `'${s.name} ${s.op}=' gives an int, which cannot be stored in char variable '${s.name}' (write ${s.name} = char(${s.name} ${s.op} ...))`
            });
          }
        }
        sym.assigned = true;
      } else if (s.kind === "N_PRINT") {
        for (let item = s.left; item; item = item.next) {
          if (item.kind !== "N_STRING") checkExpr(item);
        }
      }
    }

    return { errors, symbols: table };
  }

  /* ---------- Phase 4: Execute ---------- */
  function runProgram(program, symbols) {
    const output = [];
    let runtimeError = null;
    const sym = symbols.map(s => ({ ...s, hasValue: false, value: 0 }));

    function lookup(name) {
      return sym.find(s => s.name === name);
    }

    function fitInt(v, line) {
      if (v < INT_MIN || v > INT_MAX) {
        throw { line, message: "integer overflow (result does not fit in an int)" };
      }
      return v | 0;
    }

    function power(base, exp, line) {
      if (exp < 0) throw { line, message: "negative exponent (the result would not be a whole number)" };
      if (base === 0) return exp === 0 ? 1 : 0;
      if (base === 1) return 1;
      if (base === -1) return (exp % 2 === 0) ? 1 : -1;
      let result = 1;
      let e = exp;
      while (e-- > 0) result = fitInt(result * base, line);
      return result;
    }

    function evalExpr(e) {
      switch (e.kind) {
        case "N_INT_LIT":
        case "N_CHAR_LIT":
          return e.ival;
        case "N_VAR":
          return lookup(e.name).value;
        case "N_NEG":
          return fitInt(-evalExpr(e.left), e.line);
        case "N_CAST": {
          const a = evalExpr(e.left);
          if (e.vtype === "char" && (a < 0 || a > 127)) {
            throw { line: e.line, message: `char(${a}) is out of range (a char must be 0 to 127)` };
          }
          return a | 0;
        }
        case "N_BINOP": {
          const a = evalExpr(e.left);
          const b = evalExpr(e.right);
          switch (e.op) {
            case "+": return fitInt(a + b, e.line);
            case "-": return fitInt(a - b, e.line);
            case "*": return fitInt(a * b, e.line);
            case "/":
              if (b === 0) throw { line: e.line, message: "division by zero" };
              return fitInt((a / b) | 0, e.line); // toward zero
            case OP_FLOOR: {
              if (b === 0) throw { line: e.line, message: "division by zero" };
              let q = (a / b) | 0;
              if (a % b !== 0 && ((a < 0) !== (b < 0))) q--;
              return fitInt(q, e.line);
            }
            case "%":
              if (b === 0) throw { line: e.line, message: "modulo by zero" };
              return fitInt(a % b, e.line);
            case OP_POW:
              return power(a, b, e.line);
            default:
              return 0;
          }
        }
        default:
          return 0;
      }
    }

    function printValue(value, type) {
      if (type === "char") return String.fromCharCode(value);
      return String(value);
    }

    try {
      for (let s = program; s; s = s.next) {
        if (s.kind === "N_DECL") {
          const sy = lookup(s.name);
          if (s.left) {
            sy.value = evalExpr(s.left);
            sy.hasValue = true;
          }
        } else if (s.kind === "N_ASSIGN") {
          const sy = lookup(s.name);
          let v = evalExpr(s.left);
          if (s.op === "+") v = fitInt(sy.value + v, s.line);
          else if (s.op === "-") v = fitInt(sy.value - v, s.line);
          sy.value = v;
          sy.hasValue = true;
        } else if (s.kind === "N_PRINT") {
          const parts = [];
          const vals = [];
          for (let item = s.left; item; item = item.next) {
            if (item.kind !== "N_STRING") vals.push(evalExpr(item));
            else vals.push(null);
          }
          let i = 0;
          for (let item = s.left; item; item = item.next, i++) {
            if (i > 0) parts.push(" ");
            if (item.kind === "N_STRING") parts.push(item.name);
            else parts.push(printValue(vals[i], item.type));
          }
          output.push(parts.join(""));
        }
      }
    } catch (e) {
      runtimeError = e;
    }

    return { output, runtimeError, symbols: sym };
  }

  /* ---------- Public API ---------- */
  function run(source) {
    const lex = tokenize(source);
    const tokenRows = lex.tokens.map(formatTokenRow);

    if (lex.errors.length) {
      return {
        ok: false,
        phase: 1,
        tokens: tokenRows,
        tokenCount: lex.tokens.length,
        tree: null,
        symbols: [],
        output: [],
        errors: lex.errors.map(e => `Lexical error at line ${e.line}: ${e.message}`)
      };
    }

    const parsed = parse(lex.tokens, []);
    // Filter pure syntax errors (parse already may include)
    const syntaxErrors = parsed.errors.filter(e => !e.phase || e.phase !== "lex");
    if (syntaxErrors.length) {
      return {
        ok: false,
        phase: 2,
        tokens: tokenRows,
        tokenCount: lex.tokens.length,
        tree: parsed.program ? printTree(parsed.program) : null,
        symbols: [],
        output: [],
        errors: syntaxErrors.map(e => `Syntax error at line ${e.line}: ${e.message}`)
      };
    }

    const sem = checkProgram(parsed.program);
    if (sem.errors.length) {
      return {
        ok: false,
        phase: 3,
        tokens: tokenRows,
        tokenCount: lex.tokens.length,
        tree: printTree(parsed.program),
        symbols: sem.symbols,
        output: [],
        errors: sem.errors.map(e => `Semantic error at line ${e.line}: ${e.message}`)
      };
    }

    const exec = runProgram(parsed.program, sem.symbols);
    const errors = [];
    if (exec.runtimeError) {
      errors.push(`Runtime error at line ${exec.runtimeError.line}: ${exec.runtimeError.message}`);
    }

    let mips = null;
    if (typeof global.AnacondaMips !== "undefined" && global.AnacondaMips.generate) {
      try {
        mips = global.AnacondaMips.generate(parsed.program, exec.symbols);
      } catch (e) {
        mips = null;
      }
    }

    return {
      ok: !exec.runtimeError,
      phase: 4,
      tokens: tokenRows,
      tokenCount: lex.tokens.length,
      tree: printTree(parsed.program),
      symbols: exec.symbols,
      output: exec.output,
      errors,
      semanticOk: true,
      mips
    };
  }

  global.Anaconda = { run, tokenize, parse };
})(typeof window !== "undefined" ? window : globalThis);
