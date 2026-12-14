/* Codebound Isles Java engine: a teaching interpreter for intro-level Java.
   JavaRT() returns { run(source, stdin, opts) } -> { out, err, kind }
   kind: "compile" | "runtime" | "timeout" | undefined */
function JavaRT() {
"use strict";
const KW = new Set("abstract boolean break byte case catch char class continue default do double else extends final finally float for if implements import instanceof int interface long new package private protected public return short static super switch this throw throws try void while true false null var".split(" "));
const OPS = [">>>=", "<<=", ">>=", ">>>", "...", "->", "::", "++", "--", "&&", "||", "==", "!=", "<=", ">=", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "<<", ">>"];
const PRIMS = new Set(["int", "double", "boolean", "char", "long", "float", "short", "byte"]);
const NUMRANK = { byte: 1, short: 2, char: 2, int: 3, long: 4, float: 5, double: 6 };
const WRAP = { Integer: "int", Double: "double", Character: "char", Boolean: "boolean", Long: "long", Float: "float", Short: "short", Byte: "byte" };
const BOX = { int: "Integer", double: "Double", char: "Character", boolean: "Boolean", long: "Long", float: "Float", short: "Short", byte: "Byte" };
const EXC = new Set(["Exception", "RuntimeException", "ArithmeticException", "ArrayIndexOutOfBoundsException", "IndexOutOfBoundsException", "StringIndexOutOfBoundsException", "NullPointerException", "IllegalArgumentException", "IllegalStateException", "NumberFormatException", "InputMismatchException", "NoSuchElementException", "UnsupportedOperationException", "Error", "StackOverflowError", "Throwable", "IOException", "FileNotFoundException", "ClassCastException", "NegativeArraySizeException", "IllegalFormatConversionException", "MissingFormatArgumentException", "UnknownFormatConversionException"]);
const EXC_PARENT = { Throwable: null, Exception: "Throwable", Error: "Throwable", StackOverflowError: "Error", RuntimeException: "Exception", IOException: "Exception", FileNotFoundException: "IOException", ArithmeticException: "RuntimeException", IndexOutOfBoundsException: "RuntimeException", ArrayIndexOutOfBoundsException: "IndexOutOfBoundsException", StringIndexOutOfBoundsException: "IndexOutOfBoundsException", NullPointerException: "RuntimeException", IllegalArgumentException: "RuntimeException", NumberFormatException: "IllegalArgumentException", IllegalStateException: "RuntimeException", NoSuchElementException: "RuntimeException", InputMismatchException: "NoSuchElementException", UnsupportedOperationException: "RuntimeException", ClassCastException: "RuntimeException", NegativeArraySizeException: "RuntimeException", IllegalFormatConversionException: "IllegalArgumentException", MissingFormatArgumentException: "IllegalArgumentException", UnknownFormatConversionException: "IllegalArgumentException" };
const EXC_PKG = n => (n === "InputMismatchException" || n === "NoSuchElementException") ? "java.util." : (n === "IOException" || n === "FileNotFoundException") ? "java.io." : (/Format/.test(n) ? "java.util." : "java.lang.");

class CompileError extends Error { constructor(line, msg) { super(msg); this.line = line; } }
class JThrow { constructor(type, msg, line, obj) { this.type = type; this.msg = msg; this.line = line; this.obj = obj; } }
class Timeout { }
const cerr = (line, msg) => { throw new CompileError(line, msg); };
const unsupported = (line, what) => cerr(line, "this Java feature isn't supported in the browser runner yet: " + what + "\n  (Try writing it a simpler way, or switch your answer language to Python or JavaScript.)");

/* ---------- tokenizer ---------- */
function tokenize(src) {
  const t = []; let i = 0, line = 1; const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === "\n") { line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === "/" && src[i + 1] === "/") { while (i < n && src[i] !== "\n") i++; continue; }
    if (c === "/" && src[i + 1] === "*") { i += 2; while (i < n && !(src[i] === "*" && src[i + 1] === "/")) { if (src[i] === "\n") line++; i++; } if (i >= n) cerr(line, "unclosed comment"); i += 2; continue; }
    if (/[A-Za-z_$]/.test(c)) { let j = i; while (j < n && /[\w$]/.test(src[j])) j++; const w = src.slice(i, j); t.push({ k: KW.has(w) ? "kw" : "id", v: w, line }); i = j; continue; }
    if (/\d/.test(c) || (c === "." && /\d/.test(src[i + 1]))) {
      const m = /^(0[xX][0-9a-fA-F_]+[lL]?|(\d[\d_]*\.?[\d_]*|\.\d[\d_]*)([eE][+-]?\d+)?[dDfFlL]?)/.exec(src.slice(i));
      let s = m[0]; i += s.length; s = s.replace(/_/g, "");
      let ty = "int", v;
      if (/^0[xX]/.test(s)) { const L = /[lL]$/.test(s); v = parseInt(s.replace(/[lL]$/, ""), 16); ty = L ? "long" : "int"; if (!L && v > 0x7fffffff) v = v | 0; }
      else if (/[lL]$/.test(s)) { ty = "long"; v = Number(s.slice(0, -1)); }
      else if (/[fF]$/.test(s)) { ty = "float"; v = Number(s.slice(0, -1)); }
      else if (/[dD]$/.test(s) || /[.eE]/.test(s)) { ty = "double"; v = Number(s.replace(/[dD]$/, "")); }
      else { v = Number(s); if (v > 2147483647) cerr(line, "integer number too large: " + s); }
      t.push({ k: "num", v, ty, line, raw: s }); continue;
    }
    if (c === '"') {
      if (src.slice(i, i + 3) === '"""') unsupported(line, "text blocks");
      let j = i + 1, s = "";
      while (j < n && src[j] !== '"') { if (src[j] === "\n") cerr(line, "unclosed string literal"); if (src[j] === "\\") { s += esc(src, j + 1, line); j += src[j + 1] === "u" ? 6 : 2; } else s += src[j++]; }
      if (j >= n) cerr(line, "unclosed string literal");
      t.push({ k: "str", v: s, line }); i = j + 1; continue;
    }
    if (c === "'") {
      let j = i + 1, s;
      if (src[j] === "\\") { s = esc(src, j + 1, line); j += src[j + 1] === "u" ? 6 : 2; } else s = src[j++];
      if (src[j] !== "'") cerr(line, "unclosed character literal");
      t.push({ k: "chr", v: s.charCodeAt(0), line }); i = j + 1; continue;
    }
    let op = OPS.find(o => src.startsWith(o, i));
    if (!op) { if ("{}()[];,.=<>!~?:+-*/&|^%@".includes(c)) op = c; else cerr(line, "illegal character: '" + c + "'"); }
    t.push({ k: "op", v: op, line }); i += op.length;
  }
  t.push({ k: "eof", v: "<end of file>", line });
  return t;
}
function esc(src, j, line) {
  const c = src[j];
  const m = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", "0": "\0", "\\": "\\", "'": "'", '"': '"', s: " " };
  if (c === "u") return String.fromCharCode(parseInt(src.slice(j + 1, j + 5), 16));
  if (c in m) return m[c];
  cerr(line, "illegal escape character in string literal");
}

/* ---------- parser ---------- */
function parse(tokens) {
  let p = 0;
  const peek = (o = 0) => tokens[Math.min(p + o, tokens.length - 1)];
  const at = (v, o = 0) => { const t = peek(o); return (t.k === "op" || t.k === "kw") && t.v === v; };
  const next = () => tokens[p++];
  const line = () => peek().line;
  const expect = v => { if (!at(v)) { const t = peek(); const ln = (v === ";" || v === ")") && p > 0 ? tokens[p - 1].line : t.line; cerr(ln, "'" + v + "' expected" + (t.k !== "eof" ? " (found '" + t.v + "')" : "")); } return next(); };
  const ident = () => { const t = peek(); if (t.k !== "id") cerr(t.line, "<identifier> expected" + (t.k !== "eof" ? " (found '" + t.v + "')" : "")); return next().v; };
  const MODS = new Set(["public", "private", "protected", "static", "final", "abstract"]);
  function mods() { const m = {}; for (;;) { if (at("@")) { next(); ident(); if (at("(")) { let d = 0; do { if (at("(")) d++; if (at(")")) d--; next(); } while (d > 0); } continue; } const t = peek(); if (t.k === "kw" && MODS.has(t.v)) { m[t.v] = true; next(); continue; } break; } return m; }

  function isTypeStart(o = 0) { const t = peek(o); return (t.k === "kw" && (PRIMS.has(t.v) || t.v === "void" || t.v === "var")) || t.k === "id"; }
  function parseType() {
    const t = peek(); let name;
    if (t.k === "kw" && (PRIMS.has(t.v) || t.v === "void" || t.v === "var")) name = next().v;
    else { name = ident(); while (at(".") && peek(1).k === "id") { next(); name = ident(); } }
    if (name in WRAP) name = WRAP[name];
    if (at("<")) { next(); const args = []; if (!at(">") && !at(">>")) { do { if (at("?")) { next(); if (at("extends") || at("super")) { next(); args.push(parseType()); } else args.push("Object"); } else args.push(parseType()); } while (at(",") && next()); } closeAngle(); name = name + "<" + args.map(a => BOX[a] || a).join(",") + ">"; }
    while (at("[") && at("]", 1)) { next(); next(); name += "[]"; }
    return name;
  }
  function closeAngle() { const t = peek(); if (t.k === "op" && t.v === ">") { next(); return; } if (t.k === "op" && t.v === ">>") { t.v = ">"; return; } if (t.k === "op" && t.v === ">>>") { t.v = ">>"; return; } cerr(t.line, "'>' expected"); }
  // lookahead: does a local variable declaration start here?
  function looksLikeDecl() {
    const t = peek();
    if (t.k === "kw" && (PRIMS.has(t.v) || t.v === "var" || t.v === "final")) return true;
    if (t.k !== "id") return false;
    const save = p;
    try { parseType(); const ok = peek().k === "id" && (at("=", 1) || at(";", 1) || at(",", 1) || at(":", 1) || at("[", 1)); p = save; return ok; }
    catch (e) { p = save; return false; }
  }

  function compilationUnit() {
    const classes = [];
    if (at("package")) { while (!at(";")) next(); next(); }
    while (at("import")) { while (!at(";") && peek().k !== "eof") next(); expect(";"); }
    while (peek().k !== "eof") {
      if (at(";")) { next(); continue; }
      const m = mods();
      if (at("class") || at("interface")) classes.push(classDecl(m));
      else if (at("enum") || (peek().k === "id" && peek().v === "enum")) unsupported(line(), "enums");
      else if (at("record") || (peek().k === "id" && peek().v === "record")) unsupported(line(), "records");
      else { const t = peek(); if (isTypeStart() ) cerr(t.line, "methods and variables must be inside a class (found '" + t.v + "' outside any class)"); cerr(t.line, "class, interface, enum, or record expected"); }
    }
    return classes;
  }
  function classDecl(cm) {
    const isIface = next().v === "interface"; const ln = line();
    const name = ident();
    if (at("<")) unsupported(ln, "generic classes");
    let sup = null, impls = [];
    if (at("extends")) { next(); if (isIface) { impls.push(parseType()); while (at(",")) { next(); impls.push(parseType()); } } else sup = parseType(); }
    if (at("implements")) { next(); impls.push(parseType()); while (at(",")) { next(); impls.push(parseType()); } }
    expect("{");
    const fields = [], methods = [], ctors = [];
    while (!at("}")) {
      if (peek().k === "eof") cerr(line(), "reached end of file while parsing (a '}' is missing)");
      if (at(";")) { next(); continue; }
      const ml = line(); const m = mods();
      if (at("{")) unsupported(ml, "initializer blocks");
      if (at("class") || at("interface")) unsupported(ml, "classes inside other classes (put each class at the top level)");
      if (peek().k === "id" && peek().v === name && at("(", 1)) { next(); const params = paramList(); if (at("throws")) throwsList(); ctors.push({ name, params, body: block(), mods: m, line: ml }); continue; }
      if (peek().k === "id" && at("(", 1)) cerr(ml, "invalid method declaration; return type required");
      const type = parseType();
      const nm = ident();
      if (at("(")) {
        const params = paramList(); if (at("throws")) throwsList();
        let body = null;
        if (at(";")) { next(); if (!m.abstract && !isIface) cerr(ml, "missing method body, or declare abstract"); }
        else body = block();
        methods.push({ name: nm, ret: type, params, body, mods: isIface && !m.static ? Object.assign(m, { abstract: !body, public: true }) : m, line: ml });
      } else {
        let first = true; let n2 = nm;
        for (;;) {
          let ft = type; while (at("[")) { next(); expect("]"); ft += "[]"; }
          let init = null; if (at("=")) { next(); init = at("{") ? arrayInit() : expr(); }
          fields.push({ name: n2, type: ft, init, mods: m, line: ml });
          if (at(",")) { next(); n2 = ident(); continue; }
          break;
        }
        expect(";");
      }
    }
    expect("}");
    return { name, sup, impls, isIface, abstract: !!cm.abstract || isIface, fields, methods, ctors, line: ln, pub: !!cm.public };
  }
  function throwsList() { next(); parseType(); while (at(",")) { next(); parseType(); } }
  function paramList() {
    expect("("); const ps = [];
    if (!at(")")) do { mods(); let t = parseType(); if (at("...")) unsupported(line(), "varargs (...)"); const n = ident(); while (at("[")) { next(); expect("]"); t += "[]"; } ps.push({ type: t, name: n }); } while (at(",") && next());
    expect(")"); return ps;
  }
  function block() { const ln = line(); expect("{"); const body = []; while (!at("}")) { if (peek().k === "eof") cerr(line(), "reached end of file while parsing (a '}' is missing)"); body.push(stmt()); } next(); return { k: "block", body, line: ln }; }
  function arrayInit() { const ln = line(); expect("{"); const el = []; while (!at("}")) { el.push(at("{") ? arrayInit() : expr()); if (!at(",")) break; next(); } expect("}"); return { k: "arrinit", el, line: ln }; }
  function localDecl(noSemi) {
    const ln = line(); const m = mods(); const type = parseType(); const decls = [];
    do { const n = ident(); let t = type; while (at("[")) { next(); expect("]"); t += "[]"; } let init = null; if (at("=")) { next(); init = at("{") ? arrayInit() : expr(); } decls.push({ name: n, type: t, init, line: ln }); } while (at(",") && next());
    if (!noSemi) expect(";");
    return { k: "local", decls, final: !!m.final, line: ln };
  }
  function stmt() {
    const t = peek(), ln = t.line;
    if (at("{")) return block();
    if (at(";")) { next(); return { k: "empty", line: ln }; }
    if (t.k === "kw") switch (t.v) {
      case "if": { next(); expect("("); const c = expr(); expect(")"); const a = stmt(); let b = null; if (at("else")) { next(); b = stmt(); } return { k: "if", c, a, b, line: ln }; }
      case "while": { next(); expect("("); const c = expr(); expect(")"); return { k: "while", c, body: stmt(), line: ln }; }
      case "do": { next(); const body = stmt(); expect("while"); expect("("); const c = expr(); expect(")"); expect(";"); return { k: "do", c, body, line: ln }; }
      case "for": {
        next(); expect("(");
        if (looksLikeDecl()) {
          const save = p; mods(); const ty = parseType(); const nm = peek().k === "id" ? peek().v : null;
          if (nm && at(":", 1)) { next(); next(); const it = expr(); expect(")"); return { k: "foreach", type: ty, name: nm, it, body: stmt(), line: ln }; }
          p = save;
        }
        let init = [];
        if (!at(";")) { if (looksLikeDecl()) init = [localDecl(true)]; else { init.push({ k: "expr", e: expr(), line: ln }); while (at(",")) { next(); init.push({ k: "expr", e: expr(), line: ln }); } } }
        expect(";"); const c = at(";") ? null : expr(); expect(";");
        const upd = []; if (!at(")")) { upd.push(expr()); while (at(",")) { next(); upd.push(expr()); } }
        expect(")"); return { k: "for", init, c, upd, body: stmt(), line: ln };
      }
      case "return": { next(); let e = null; if (!at(";")) e = expr(); expect(";"); return { k: "return", e, line: ln }; }
      case "break": { next(); if (peek().k === "id") unsupported(ln, "labeled break"); expect(";"); return { k: "break", line: ln }; }
      case "continue": { next(); expect(";"); return { k: "continue", line: ln }; }
      case "throw": { next(); const e = expr(); expect(";"); return { k: "throw", e, line: ln }; }
      case "switch": return switchStmt();
      case "try": {
        next(); if (at("(")) unsupported(ln, "try-with-resources"); const body = block(); const catches = [];
        while (at("catch")) { const cl = line(); next(); expect("("); mods(); const types = [parseType()]; while (at("|")) { next(); types.push(parseType()); } const nm = ident(); expect(")"); catches.push({ types, name: nm, body: block(), line: cl }); }
        let fin = null; if (at("finally")) { next(); fin = block(); }
        if (!catches.length && !fin) cerr(ln, "'try' without 'catch' or 'finally'");
        return { k: "try", body, catches, fin, line: ln };
      }
      case "else": cerr(ln, "'else' without 'if' (check your braces and semicolons)");
      case "case": case "default": cerr(ln, "orphaned " + t.v);
      case "class": unsupported(ln, "classes declared inside methods");
    }
    if (t.k === "id" && at(":", 1)) unsupported(ln, "labels");
    if (looksLikeDecl()) return localDecl();
    const e = expr();
    if (!["assign", "call", "new", "inc", "ctorcall"].includes(e.k)) cerr(ln, "not a statement");
    expect(";");
    return { k: "expr", e, line: ln };
  }
  function switchStmt() {
    const ln = line(); next(); expect("("); const e = expr(); expect(")"); expect("{");
    const cases = []; let arrow = null;
    while (!at("}")) {
      const cl = line(); let labels = [];
      if (at("default")) { next(); labels = null; }
      else { expect("case"); labels.push(cond()); while (at(",")) { next(); labels.push(cond()); } }
      if (at("->")) { next(); arrow = true; let body; if (at("{")) body = [block()]; else if (at("throw")) body = [stmt()]; else { const ex = expr(); expect(";"); body = [{ k: "expr", e: ex, line: cl }]; } cases.push({ labels, body, line: cl }); continue; }
      expect(":"); arrow = false;
      const body = []; while (!at("case") && !at("default") && !at("}")) body.push(stmt());
      cases.push({ labels, body, line: cl });
    }
    next(); return { k: "switch", e, cases, arrow: !!arrow, line: ln };
  }
  // expressions
  const BIN = [["||"], ["&&"], ["|"], ["^"], ["&"], ["==", "!="], ["<", ">", "<=", ">=", "instanceof"], ["<<", ">>", ">>>"], ["+", "-"], ["*", "/", "%"]];
  function expr() { return assign(); }
  function assign() {
    const l = cond();
    const t = peek();
    if (t.k === "op" && ["=", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "<<=", ">>="].includes(t.v)) {
      next(); if (!["name", "field", "index"].includes(l.k)) cerr(t.line, "unexpected type\n  required: variable\n  found:    value");
      const r = at("{") ? cerr(t.line, "array initializer {...} only works in a declaration; use new int[]{...}") : assign();
      return { k: "assign", op: t.v, l, r, line: t.line };
    }
    if (t.k === "op" && t.v === "->") unsupported(t.line, "lambda expressions");
    return l;
  }
  function cond() { const c = bin(0); if (at("?")) { const ln = line(); next(); const a = assign(); expect(":"); const b = cond(); return { k: "cond", c, a, b, line: ln }; } return c; }
  function bin(lv) {
    if (lv >= BIN.length) return unary();
    let l = bin(lv + 1);
    for (;;) {
      const t = peek(); if (!((t.k === "op" || t.k === "kw") && BIN[lv].includes(t.v))) return l;
      next();
      if (t.v === "instanceof") { const ty = parseType(); if (peek().k === "id") unsupported(t.line, "pattern matching instanceof"); l = { k: "instanceof", e: l, type: ty, line: t.line }; continue; }
      l = { k: "bin", op: t.v, l, r: bin(lv + 1), line: t.line };
    }
  }
  function unary() {
    const t = peek();
    if (t.k === "op" && ["+", "-", "!", "~"].includes(t.v)) { next(); const e = unary(); if (t.v === "-" && e.k === "lit" && (e.ty === "int" || e.ty === "long" || e.ty === "double" || e.ty === "float")) return Object.assign(e, { v: -e.v, neg: true }); return { k: "unary", op: t.v, e, line: t.line }; }
    if (t.k === "op" && (t.v === "++" || t.v === "--")) { next(); const e = unary(); return { k: "inc", op: t.v, pre: true, e, line: t.line }; }
    if (t.k === "op" && t.v === "(") {
      // cast?
      const n1 = peek(1);
      if (n1.k === "kw" && PRIMS.has(n1.v)) { const save = p; next(); const ty = parseType(); if (at(")")) { next(); return { k: "cast", type: ty, e: unary(), line: t.line }; } p = save; }
      else if (n1.k === "id") {
        const save = p; next();
        try { const ty = parseType(); if (at(")")) { const a = peek(1); if (a.k === "id" || a.k === "str" || a.k === "num" || a.k === "chr" || (a.k === "kw" && ["this", "new", "true", "false", "null", "super"].includes(a.v)) || (a.k === "op" && (a.v === "(" || a.v === "!" || a.v === "~"))) { next(); return { k: "cast", type: ty, e: unary(), line: t.line }; } } } catch (e) { if (!(e instanceof CompileError)) throw e; }
        p = save;
      }
    }
    return postfix(primary());
  }
  function postfix(e) {
    for (;;) {
      const t = peek();
      if (at(".")) {
        next();
        if (at("new")) unsupported(t.line, "inner class creation");
        const nm = peek().k === "kw" && (peek().v === "class" || peek().v === "this") ? unsupported(t.line, "." + peek().v) : ident();
        if (at("(")) e = { k: "call", obj: e, name: nm, args: args(), line: t.line };
        else e = { k: "field", obj: e, name: nm, line: t.line };
        continue;
      }
      if (at("[")) { next(); const i = expr(); expect("]"); e = { k: "index", arr: e, i, line: t.line }; continue; }
      if (at("++") || at("--")) { next(); e = { k: "inc", op: t.v, pre: false, e, line: t.line }; continue; }
      if (at("::")) unsupported(t.line, "method references (::)");
      return e;
    }
  }
  function args() { expect("("); const a = []; if (!at(")")) { a.push(expr()); while (at(",")) { next(); a.push(expr()); } } expect(")"); return a; }
  function primary() {
    const t = peek(), ln = t.line;
    if (t.k === "num") { next(); return { k: "lit", v: t.v, ty: t.ty, line: ln }; }
    if (t.k === "str") { next(); return { k: "lit", v: t.v, ty: "String", line: ln }; }
    if (t.k === "chr") { next(); return { k: "lit", v: t.v, ty: "char", line: ln }; }
    if (t.k === "kw") {
      if (t.v === "true" || t.v === "false") { next(); return { k: "lit", v: t.v === "true", ty: "boolean", line: ln }; }
      if (t.v === "null") { next(); return { k: "lit", v: null, ty: "null", line: ln }; }
      if (t.v === "this") { next(); if (at("(")) return { k: "ctorcall", which: "this", args: args(), line: ln }; return { k: "this", line: ln }; }
      if (t.v === "super") { next(); if (at("(")) return { k: "ctorcall", which: "super", args: args(), line: ln }; expect("."); const nm = ident(); if (at("(")) return { k: "call", obj: { k: "super", line: ln }, name: nm, args: args(), line: ln }; return { k: "field", obj: { k: "this", line: ln }, name: nm, line: ln }; }
      if (t.v === "new") {
        next(); const tt = peek();
        let base;
        if (tt.k === "kw" && PRIMS.has(tt.v)) base = next().v;
        else { base = ident(); while (at(".") && peek(1).k === "id") { next(); base = ident(); } if (base in WRAP) base = WRAP[base]; if (at("<")) { next(); const ga = []; if (!at(">")) { ga.push(parseType()); while (at(",")) { next(); ga.push(parseType()); } } closeAngle(); base += "<" + ga.map(a => BOX[a] || a).join(",") + ">"; } }
        if (at("[")) {
          const dims = []; let extra = 0;
          while (at("[")) { next(); if (at("]")) { next(); extra++; continue; } if (extra) cerr(ln, "array dimension missing"); dims.push(expr()); expect("]"); }
          const type = base + "[]".repeat(dims.length + extra);
          if (!dims.length) { if (!at("{")) cerr(ln, "array dimension missing"); return { k: "newarr", type, dims, init: arrayInit(), line: ln }; }
          return { k: "newarr", type, dims, line: ln };
        }
        const a = args();
        if (at("{")) unsupported(ln, "anonymous classes");
        return { k: "new", type: base, args: a, line: ln };
      }
      if (PRIMS.has(t.v) && at(".", 1)) unsupported(ln, t.v + ".class");
    }
    if (t.k === "id") {
      next(); let id = t.v;
      if (id === "java" && at(".")) { while (at(".") && peek(1).k === "id" && /^[a-z]/.test(peek(1).v)) { next(); next(); } expect("."); id = ident(); }
      if (at("(")) return { k: "call", obj: null, name: id, args: args(), line: ln }; return { k: "name", id, line: ln };
    }
    if (at("(")) { next(); const e = expr(); expect(")"); return { k: "paren", e, line: ln }; }
    if (t.k === "eof") cerr(ln, "reached end of file while parsing");
    cerr(ln, "illegal start of expression (found '" + t.v + "')");
  }
  return compilationUnit();
}

/* ---------- types ---------- */
const isNum = t => t in NUMRANK;
const isIntegral = t => t === "int" || t === "long" || t === "short" || t === "byte" || t === "char";
const isArr = t => typeof t === "string" && t.endsWith("[]");
const elemOf = t => t.slice(0, -2);
const isRef = t => !PRIMS.has(t) && t !== "void";
const generic = t => { const m = /^(\w+)<(.*)>$/.exec(t); return m ? { base: m[1], args: splitArgs(m[2]).map(a => WRAP[a] || a) } : { base: t, args: [] }; };
function splitArgs(s) { const out = []; let d = 0, cur = ""; for (const c of s) { if (c === "<") d++; if (c === ">") d--; if (c === "," && !d) { out.push(cur); cur = ""; } else cur += c; } if (cur) out.push(cur); return out; }
function promote(a, b) { if (a === "double" || b === "double") return "double"; if (a === "float" || b === "float") return "float"; if (a === "long" || b === "long") return "long"; return "int"; }
const show = t => t === "null" ? "<null>" : t;

/* ---------- program ---------- */
function compile(src, opts) {
  const classesAst = parse(tokenize(src));
  const C = {};
  const order = [];
  for (const c of classesAst) {
    if (C[c.name]) cerr(c.line, "duplicate class: " + c.name);
    if (EXC.has(c.name) || ["String", "Math", "Scanner", "System", "Object", "ArrayList", "Arrays", "Random", "Integer", "Double"].includes(c.name)) cerr(c.line, "please choose a different class name; " + c.name + " is already a built-in Java class");
    const info = { name: c.name, ast: c, sup: c.sup, impls: c.impls, isIface: c.isIface, abstract: c.abstract, fields: new Map(), methods: new Map(), ctors: [], statics: {} };
    for (const f of c.fields) { if (info.fields.has(f.name)) cerr(f.line, "variable " + f.name + " is already defined in class " + c.name); info.fields.set(f.name, { name: f.name, type: f.type, static: !!f.mods.static || c.isIface, priv: !!f.mods.private, final: !!f.mods.final, init: f.init, cls: c.name, line: f.line }); }
    for (const m of c.methods) { const arr = info.methods.get(m.name) || []; const sig = m.params.map(x => x.type).join(","); if (arr.some(o => o.sig === sig)) cerr(m.line, "method " + m.name + "(" + sig + ") is already defined in class " + c.name); arr.push({ name: m.name, ret: m.ret, params: m.params, sig, static: !!m.mods.static, priv: !!m.mods.private, abstract: !m.body, body: m.body, cls: c.name, line: m.line }); info.methods.set(m.name, arr); }
    for (const k of c.ctors) info.ctors.push({ params: k.params, body: k.body, priv: !!k.mods.private, cls: c.name, line: k.line });
    C[c.name] = info; order.push(info);
  }
  for (const c of order) {
    if (c.sup) { if (c.sup === "Object") c.sup = null; else if (EXC.has(c.sup)) c.excBase = c.sup; else if (!C[c.sup]) cerr(c.ast.line, "cannot find symbol\n  symbol: class " + c.sup); }
    let s = c.sup, guard = 0; while (s && C[s]) { if (s === c.name || guard++ > 50) cerr(c.ast.line, "cyclic inheritance involving " + c.name); if (C[s].excBase) c.excBase = c.excBase || C[s].excBase; s = C[s].sup; }
  }
  const knownType = t => { if (isArr(t)) return knownType(elemOf(t)); const g = generic(t); return PRIMS.has(g.base) || g.base === "void" || g.base === "var" || C[g.base] || EXC.has(g.base) || ["String", "Object", "Scanner", "Random", "ArrayList", "List", "Math", "PrintStream", "StringBuilder"].includes(g.base); };
  const checkType = (t, line) => { if (!knownType(t)) cerr(line, "cannot find symbol\n  symbol: class " + generic(t.replace(/\[\]/g, "")).base); if (/^(ArrayList|List)$/.test(t)) cerr(line, "say what the list holds, for example ArrayList<Integer> or ArrayList<String>"); };

  const superOf = n => C[n] ? (C[n].sup || C[n].excBase || "Object") : (EXC_PARENT[n] !== undefined ? (EXC_PARENT[n] || "Object") : "Object");
  function isSub(a, b) { // a is subtype of b (class names)
    if (a === b || b === "Object") return true;
    let x = a, g = 0;
    while (x && x !== "Object" && g++ < 60) { if (x === b) return true; const ci = C[x]; if (ci) { for (const i of ci.impls) if (isSub(i, b)) return true; } x = superOf(x); }
    return false;
  }
  function assignable(to, from, node) {
    if (to === from) return true;
    if (from === "null") return isRef(to);
    if (isNum(to) && isNum(from)) {
      if (NUMRANK[to] >= NUMRANK[from] && !(to === "char" && from !== "char") && !(from === "char" && (to === "short" || to === "byte"))) return true;
      if (node && node.k === "lit" && from === "int" && (to === "char" || to === "byte" || to === "short") && Number.isInteger(node.v)) return true;
      return false;
    }
    if (to === "Object") return from !== "void";
    if (isArr(to) || isArr(from)) return to === from || (isArr(to) && isArr(from) && isRef(elemOf(to)) && assignable(elemOf(to), elemOf(from)));
    const gt = generic(to), gf = generic(from);
    if ((gt.base === "List" || gt.base === "ArrayList") && gf.base === "ArrayList") return gt.args.join() === gf.args.join() || !gf.args.length;
    if (isRef(to) && isRef(from)) return isSub(gf.base, gt.base);
    return false;
  }
  function convMsg(to, from) {
    if (isNum(to) && isNum(from)) return "incompatible types: possible lossy conversion from " + from + " to " + to;
    return "incompatible types: " + show(from) + " cannot be converted to " + to;
  }
  function needAssign(to, from, node, line) { if (!assignable(to, from, node)) cerr(line, convMsg(to, from)); if (node && node.k === "new" && /<>$/.test(from)) node.ty = to; }

  // ---- member lookup ----
  function findField(cls, name) { let x = cls, g = 0; while (x && C[x] && g++ < 60) { const f = C[x].fields.get(name); if (f) return f; for (const i of C[x].impls) { const fi = findField(i, name); if (fi) return fi; } x = C[x].sup; } return null; }
  function methodsNamed(cls, name) { const out = []; const seen = new Set(); const visit = (x, g) => { if (!x || !C[x] || g > 60) return; for (const m of (C[x].methods.get(name) || [])) if (!seen.has(m.sig)) { seen.add(m.sig); out.push(m); } visit(C[x].sup, g + 1); for (const i of C[x].impls) visit(i, g + 1); }; visit(cls, 0); return out; }
  function pickOverload(cands, argTypes, argNodes, line, what, owner) {
    const ok = cands.filter(m => m.params.length === argTypes.length && m.params.every((p, i) => assignable(p.type, argTypes[i], argNodes[i])));
    if (ok.length) { const exact = ok.find(m => m.params.every((p, i) => p.type === argTypes[i])); return exact || ok[0]; }
    if (!cands.length) return null;
    const c = cands[0];
    cerr(line, (what === "<init>" ? "constructor " + owner + " in class " + owner : "method " + what + " in class " + c.cls) + " cannot be applied to given types;\n  required: " + (c.params.map(p => p.type).join(",") || "no arguments") + "\n  found:    " + (argTypes.map(show).join(",") || "no arguments"));
  }

  // ---- compile methods ----
  let ctx;
  function scopeLookup(name) { for (let i = ctx.scopes.length - 1; i >= 0; i--) { const v = ctx.scopes[i].get(name); if (v) return v; } return null; }
  function declare(name, type, line, final, assigned) {
    if (scopeLookup(name)) cerr(line, "variable " + name + " is already defined in method " + ctx.mname);
    const v = { slot: ctx.nslots++, type, final, assigned, name };
    ctx.scopes[ctx.scopes.length - 1].set(name, v); return v;
  }
  function compileBody(cls, m, isCtor) {
    ctx = { cls: cls.name, static: !!m.static, ret: isCtor ? "void" : m.ret, scopes: [new Map()], nslots: 0, mname: isCtor ? cls.name : m.name, loops: 0, sw: 0 };
    for (const p of m.params) { checkType(p.type, m.line); declare(p.name, p.type, m.line, false, true); }
    const body = m.body.body;
    if (isCtor && body.length && body[0].k === "expr" && body[0].e.k === "ctorcall") m.explicit = body[0].e;
    for (const s of body) cStmt(s);
    m.nslots = ctx.nslots;
    if (!isCtor && m.ret !== "void" && canComplete(m.body)) cerr(lastLine(m.body), "missing return statement\n  (every path through " + m.name + "() must end with a return of type " + m.ret + ")");
  }
  function lastLine(b) { let l = b.line; const walk = n => { if (n && typeof n === "object") { if (n.line > l) l = n.line; for (const k in n) if (k !== "line") { const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") walk(v); } } }; walk(b); return l; }
  function canComplete(s) {
    if (!s) return true;
    switch (s.k) {
      case "return": case "throw": return false;
      case "block": { for (const x of s.body) if (!canComplete(x)) return false; return true; }
      case "if": return !s.b || canComplete(s.a) || canComplete(s.b);
      case "while": return !(s.c.k === "lit" && s.c.v === true) || hasBreak(s.body);
      case "do": return !(s.c.k === "lit" && s.c.v === true) ? (canComplete(s.body) || true) : hasBreak(s.body);
      case "for": return !(s.c === null || (s.c.k === "lit" && s.c.v === true)) || hasBreak(s.body);
      case "try": { if (s.fin && !canComplete(s.fin)) return false; if (canComplete(s.body)) return true; return s.catches.some(c => canComplete(c.body)); }
      case "switch": { if (!s.cases.some(c => c.labels === null)) return true; if (s.arrow) return s.cases.some(c => c.body.every(canComplete)); const last = s.cases[s.cases.length - 1]; if (s.cases.some(c => c.body.some(hasBreakDirect))) return true; return !last || last.body.every(canComplete); }
      default: return true;
    }
  }
  function hasBreakDirect(s) { if (!s) return false; if (s.k === "break") return true; if (s.k === "block") return s.body.some(hasBreakDirect); if (s.k === "if") return hasBreakDirect(s.a) || hasBreakDirect(s.b); if (s.k === "try") return hasBreakDirect(s.body) || s.catches.some(c => hasBreakDirect(c.body)); return false; }
  const hasBreak = hasBreakDirect;

  function pushScope() { ctx.scopes.push(new Map()); }
  function popScope() { ctx.scopes.pop(); }
  function cStmt(s) {
    switch (s.k) {
      case "block": pushScope(); s.body.forEach(cStmt); popScope(); break;
      case "empty": break;
      case "local":
        for (const d of s.decls) {
          let t = d.type;
          if (t === "var") { if (!d.init) cerr(d.line, "cannot infer type for local variable " + d.name); if (d.init.k === "arrinit") cerr(d.line, "cannot infer type: array initializer needs an explicit target-type"); t = cExpr(d.init); if (t === "null") cerr(d.line, "cannot infer type: variable initializer is 'null'"); }
          else { checkType(t, d.line); if (d.init) { if (d.init.k === "arrinit") cArrInit(d.init, t); else { const it = cExpr(d.init); needAssign(t, it, d.init, d.line); } } }
          d.v = declare(d.name, t, d.line, s.final, !!d.init); d.ty = t;
        }
        break;
      case "expr":
        if (s.e.k === "ctorcall") { if (!ctx.isCtor || ctx.ctorFirst !== s) cerr(s.line, "call to " + s.e.which + " must be first statement in constructor"); cCtorCall(s.e); }
        else cExpr(s.e);
        break;
      case "if": condBool(s.c); pushScope(); cStmt(s.a); popScope(); if (s.b) { pushScope(); cStmt(s.b); popScope(); } break;
      case "while": condBool(s.c); ctx.loops++; pushScope(); cStmt(s.body); popScope(); ctx.loops--; break;
      case "do": ctx.loops++; pushScope(); cStmt(s.body); popScope(); ctx.loops--; condBool(s.c); break;
      case "for": pushScope(); s.init.forEach(cStmt); if (s.c) condBool(s.c); s.upd.forEach(cExpr); ctx.loops++; pushScope(); cStmt(s.body); popScope(); ctx.loops--; popScope(); break;
      case "foreach": {
        const it = cExpr(s.it); let et;
        if (isArr(it)) et = elemOf(it); else { const g = generic(it); if (g.base === "ArrayList" || g.base === "List") et = g.args[0] || "Object"; else cerr(s.line, "for-each not applicable to expression type\n  required: array or java.lang.Iterable\n  found:    " + it); }
        pushScope(); let t = s.type === "var" ? et : s.type; checkType(t, s.line); needAssign(t, et, null, s.line); s.v = declare(s.name, t, s.line, false, true); s.et = et;
        ctx.loops++; pushScope(); cStmt(s.body); popScope(); ctx.loops--; popScope(); break;
      }
      case "return":
        if (ctx.ret === "void") { if (s.e) { if (ctx.isCtor) cerr(s.line, "incompatible types: unexpected return value"); cerr(s.line, "incompatible types: unexpected return value\n  (" + ctx.mname + " is declared void, so it can't return a value)"); } }
        else { if (!s.e) cerr(s.line, "missing return value"); const t = cExpr(s.e); needAssign(ctx.ret, t, s.e, s.line); s.ty = ctx.ret; s.ety = t; }
        break;
      case "break": if (!ctx.loops && !ctx.sw) cerr(s.line, "break outside switch or loop"); break;
      case "continue": if (!ctx.loops) cerr(s.line, "continue outside of loop"); break;
      case "throw": { const t = cExpr(s.e); if (!isThrowable(t)) cerr(s.line, "incompatible types: " + show(t) + " cannot be converted to Throwable"); break; }
      case "switch": {
        const t = cExpr(s.e); if (!(t === "int" || t === "char" || t === "String" || t === "short" || t === "byte")) cerr(s.line, "patterns in switch statements are a preview feature; switch on an int, char, or String");
        s.ty = t; let def = 0; ctx.sw++;
        pushScope();
        for (const c of s.cases) {
          if (c.labels === null) { if (def++) cerr(c.line, "duplicate default label"); }
          else for (const l of c.labels) { const lt = cExpr(l); if (l.k !== "lit" && !(l.k === "name" && l.ref && (l.ref.final || (l.ref.v && l.ref.v.final)))) cerr(c.line, "constant expression required"); needAssign(t === "char" ? "char" : t, lt, l, c.line); }
          if (s.arrow) { pushScope(); c.body.forEach(cStmt); popScope(); } else c.body.forEach(cStmt);
        }
        popScope(); ctx.sw--; break;
      }
      case "try": {
        pushScope(); cStmt(s.body); popScope();
        for (const c of s.catches) { for (const ty of c.types) if (!isThrowable(ty)) cerr(c.line, "incompatible types: " + ty + " cannot be converted to Throwable"); pushScope(); c.v = declare(c.name, c.types.length > 1 ? "Exception" : c.types[0], c.line, false, true); cStmt(c.body); popScope(); }
        if (s.fin) { pushScope(); cStmt(s.fin); popScope(); }
        break;
      }
      default: cerr(s.line, "unsupported statement");
    }
  }
  function isThrowable(t) { return EXC.has(t) || (C[t] && !!C[t].excBase); }
  function condBool(e) { const t = cExpr(e); if (t !== "boolean") { if (e.k === "assign" && e.op === "=") cerr(e.line, "incompatible types: " + show(t) + " cannot be converted to boolean\n  (did you mean == instead of = ?)"); cerr(e.line, "incompatible types: " + show(t) + " cannot be converted to boolean"); } }
  function cArrInit(n, t) {
    if (!isArr(t)) cerr(n.line, "illegal initializer for " + t);
    const et = elemOf(t); n.ty = t;
    for (const e of n.el) { if (e.k === "arrinit") cArrInit(e, et); else { const x = cExpr(e); needAssign(et, x, e, e.line); } }
  }
  function cCtorCall(e) {
    const argT = e.args.map(cExpr); const cls = C[ctx.cls];
    if (e.which === "this") { e.target = pickOverload(cls.ctors.map(k => Object.assign(k, { cls: cls.name })), argT, e.args, e.line, "<init>", cls.name); if (!e.target) cerr(e.line, "constructor " + cls.name + " cannot be applied to given types"); }
    else {
      if (cls.sup && C[cls.sup]) { const sc = C[cls.sup]; if (sc.ctors.length) { e.target = pickOverload(sc.ctors.map(k => Object.assign(k, { cls: sc.name })), argT, e.args, e.line, "<init>", sc.name); } else if (argT.length) cerr(e.line, "constructor " + sc.name + " in class " + sc.name + " cannot be applied to given types"); e.supCls = sc.name; }
      else if (cls.excBase) { if (argT.length > 1) cerr(e.line, "too many arguments to super()"); e.exc = true; }
      else if (argT.length) cerr(e.line, "constructor Object in class Object cannot be applied to given types");
    }
  }

  const STR_M = { length: [[], "int"], charAt: [["int"], "char"], substring: [["int"], "String", ["int", "int"], "String"], indexOf: [["String"], "int", ["char"], "int", ["String", "int"], "int", ["char", "int"], "int"], lastIndexOf: [["String"], "int", ["char"], "int"], equals: [["Object"], "boolean"], equalsIgnoreCase: [["String"], "boolean"], toUpperCase: [[], "String"], toLowerCase: [[], "String"], trim: [[], "String"], strip: [[], "String"], isEmpty: [[], "boolean"], isBlank: [[], "boolean"], contains: [["String"], "boolean"], startsWith: [["String"], "boolean"], endsWith: [["String"], "boolean"], compareTo: [["String"], "int"], compareToIgnoreCase: [["String"], "int"], replace: [["String", "String"], "String", ["char", "char"], "String"], split: [["String"], "String[]"], toCharArray: [[], "char[]"], repeat: [["int"], "String"], concat: [["String"], "String"], hashCode: [[], "int"], toString: [[], "String"], matches: [["String"], "boolean"], replaceAll: [["String", "String"], "String"] };
  const LIST_M = el => ({ add: [[el], "boolean", ["int", el], "void"], get: [["int"], el], set: [["int", el], el], size: [[], "int"], isEmpty: [[], "boolean"], contains: [["Object"], "boolean"], indexOf: [["Object"], "int"], clear: [[], "void"], remove: el === "int" ? [["int"], "int"] : [["int"], el, ["Object"], "boolean"], toString: [[], "String"], addAll: [["ArrayList<" + (BOX[el] || el) + ">"], "boolean"] });
  const SCAN_M = { nextInt: [[], "int"], nextDouble: [[], "double"], next: [[], "String"], nextLine: [[], "String"], nextBoolean: [[], "boolean"], nextLong: [[], "long"], hasNext: [[], "boolean"], hasNextInt: [[], "boolean"], hasNextDouble: [[], "boolean"], hasNextLine: [[], "boolean"], close: [[], "void"] };
  const RAND_M = { nextInt: [["int"], "int", [], "int", ["int", "int"], "int"], nextDouble: [[], "double"], nextBoolean: [[], "boolean"] };
  const SB_M = { append: [["Object"], "StringBuilder"], toString: [[], "String"], length: [[], "int"], reverse: [[], "StringBuilder"], charAt: [["int"], "char"], insert: [["int", "Object"], "StringBuilder"], setCharAt: [["int", "char"], "void"], deleteCharAt: [["int"], "StringBuilder"] };
  const EXC_M = { getMessage: [[], "String"], toString: [[], "String"], printStackTrace: [[], "void"] };
  const STATIC_M = {
    Math: { random: [[], "double"], sqrt: [["double"], "double"], pow: [["double", "double"], "double"], abs: [["int"], "int", ["double"], "double", ["long"], "long"], max: [["int", "int"], "int", ["long", "long"], "long", ["double", "double"], "double"], min: [["int", "int"], "int", ["long", "long"], "long", ["double", "double"], "double"], round: [["double"], "long"], floor: [["double"], "double"], ceil: [["double"], "double"], cbrt: [["double"], "double"], hypot: [["double", "double"], "double"], log: [["double"], "double"], log10: [["double"], "double"], exp: [["double"], "double"], sin: [["double"], "double"], cos: [["double"], "double"], tan: [["double"], "double"], toRadians: [["double"], "double"], toDegrees: [["double"], "double"], floorDiv: [["int", "int"], "int"], floorMod: [["int", "int"], "int"], signum: [["double"], "double"] },
    Integer: { parseInt: [["String"], "int"], valueOf: [["String"], "int", ["int"], "int"], toString: [["int"], "String"], max: [["int", "int"], "int"], min: [["int", "int"], "int"], toBinaryString: [["int"], "String"], compare: [["int", "int"], "int"], sum: [["int", "int"], "int"] },
    Double: { parseDouble: [["String"], "double"], valueOf: [["String"], "double", ["double"], "double"], toString: [["double"], "String"], compare: [["double", "double"], "int"], isNaN: [["double"], "boolean"] },
    Boolean: { parseBoolean: [["String"], "boolean"] },
    Long: { parseLong: [["String"], "long"] },
    Character: { isDigit: [["char"], "boolean"], isLetter: [["char"], "boolean"], isLetterOrDigit: [["char"], "boolean"], isUpperCase: [["char"], "boolean"], isLowerCase: [["char"], "boolean"], isWhitespace: [["char"], "boolean"], toUpperCase: [["char"], "char"], toLowerCase: [["char"], "char"], getNumericValue: [["char"], "int"], toString: [["char"], "String"] },
    String: { valueOf: [["Object"], "String", ["char[]"], "String"], format: null, join: [["String", "String[]"], "String"] },
    Arrays: { toString: [["Object"], "String"], sort: [["Object"], "void"], fill: [["Object", "Object"], "void"], copyOf: [["Object", "int"], "@0"], equals: [["Object", "Object"], "boolean"], deepToString: [["Object"], "String"], asList: null },
    System: { currentTimeMillis: [[], "long"], nanoTime: [[], "long"], exit: [["int"], "void"], lineSeparator: [[], "String"] },
    Thread: { sleep: [["long"], "void"] }
  };
  const STATIC_F = { Math: { PI: "double", E: "double" }, Integer: { MAX_VALUE: "int", MIN_VALUE: "int" }, Double: { MAX_VALUE: "double", MIN_VALUE: "double", POSITIVE_INFINITY: "double", NEGATIVE_INFINITY: "double", NaN: "double" }, Long: { MAX_VALUE: "long", MIN_VALUE: "long" }, System: { out: "PrintStream", err: "PrintStream", in: "InputStream" } };

  function matchTable(tbl, name, argT, argN, line, owner) {
    const spec = tbl[name];
    if (!spec) return undefined;
    for (let i = 0; i < spec.length; i += 2) {
      const ps = spec[i];
      if (ps.length === argT.length && ps.every((p, j) => p === "Object" ? argT[j] !== "void" : assignable(p, argT[j], argN[j]))) return { ret: spec[i + 1], ps };
    }
    // char/int leniency for indexOf etc
    cerr(line, "method " + name + " in class " + owner + " cannot be applied to given types;\n  required: " + (spec[0].join(",") || "no arguments") + "\n  found:    " + (argT.map(show).join(",") || "no arguments"));
  }
  function staticOwner(n) { return n.k === "name" && !scopeLookup(n.id) && !findField(ctx.cls, n.id) && (C[n.id] || STATIC_M[n.id] || STATIC_F[n.id]) ? n.id : null; }

  function cExpr(e) { const t = cExpr0(e); e.ty = t; return t; }
  function cExpr0(e) {
    switch (e.k) {
      case "lit": return e.ty;
      case "paren": return cExpr(e.e);
      case "this": if (ctx.static) cerr(e.line, "non-static variable this cannot be referenced from a static context"); return ctx.cls;
      case "name": {
        const v = scopeLookup(e.id);
        if (v) { if (!v.assigned && !ctx.assigning) cerr(e.line, "variable " + e.id + " might not have been initialized"); e.ref = { k: "local", slot: v.slot, v }; return v.type; }
        const f = findField(ctx.cls, e.id);
        if (f) { if (f.priv && f.cls !== ctx.cls) cerr(e.line, e.id + " has private access in " + f.cls + "\n  (private fields aren't visible in subclasses. Use a getter from " + f.cls + ", like get" + e.id[0].toUpperCase() + e.id.slice(1) + "().)"); if (!f.static && ctx.static) cerr(e.line, "non-static variable " + e.id + " cannot be referenced from a static context\n  (" + e.id + " belongs to each object. Use an object, like obj." + e.id + ", or make it static.)"); e.ref = { k: f.static ? "sfield" : "ifield", f, cls: f.cls }; if (f.final) e.ref.final = true; return f.type; }
        if (C[e.id] || STATIC_M[e.id] || STATIC_F[e.id]) cerr(e.line, "cannot find symbol\n  symbol: variable " + e.id + "\n  (" + e.id + " is a class name; did you mean to call one of its methods?)");
        cerr(e.line, "cannot find symbol\n  symbol:   variable " + e.id + "\n  location: class " + ctx.cls);
      }
      case "field": {
        const own = staticOwner(e.obj);
        if (own) {
          if (STATIC_F[own] && STATIC_F[own][e.name]) { e.sref = own + "." + e.name; return STATIC_F[own][e.name]; }
          if (C[own]) { const f = findField(own, e.name); if (!f) cerr(e.line, "cannot find symbol\n  symbol:   variable " + e.name + "\n  location: class " + own); if (!f.static) cerr(e.line, "non-static variable " + e.name + " cannot be referenced from a static context"); if (f.priv && f.cls !== ctx.cls) cerr(e.line, e.name + " has private access in " + f.cls); e.ref = { k: "sfield", f, cls: f.cls }; return f.type; }
          cerr(e.line, "cannot find symbol\n  symbol:   variable " + e.name + "\n  location: class " + own);
        }
        const ot = cExpr(e.obj);
        if (isArr(ot)) { if (e.name === "length") { e.arrlen = true; return "int"; } cerr(e.line, "cannot find symbol\n  symbol: variable " + e.name + "\n  (arrays only have .length)"); }
        if (ot === "String" && e.name === "length") cerr(e.line, "cannot find symbol\n  symbol:   variable length\n  location: class String\n  (for a String, length is a method: use .length())");
        if (PRIMS.has(ot)) cerr(e.line, ot + " cannot be dereferenced\n  (" + ot + " is a primitive type, so it has no fields or methods)");
        if (C[ot]) { const f = findField(ot, e.name); if (!f) cerr(e.line, "cannot find symbol\n  symbol:   variable " + e.name + "\n  location: class " + ot); if (f.priv && f.cls !== ctx.cls) cerr(e.line, e.name + " has private access in " + f.cls + "\n  (private fields can only be used inside the " + f.cls + " class. Add a getter method like get" + e.name[0].toUpperCase() + e.name.slice(1) + "().)"); e.ref = { k: f.static ? "sfield" : "ofield", f, cls: f.cls }; return f.type; }
        cerr(e.line, "cannot find symbol\n  symbol: variable " + e.name + "\n  location: " + show(ot));
      }
      case "index": { const at = cExpr(e.arr); if (!isArr(at)) cerr(e.line, "array required, but " + show(at) + " found"); const it = cExpr(e.i); if (!assignable("int", it, e.i)) cerr(e.line, convMsg("int", it)); return elemOf(at); }
      case "call": return cCall(e);
      case "new": {
        const t = e.type; const g = generic(t); const argT = e.args.map(cExpr);
        if (g.base === "Scanner") { if (!(argT.length === 1 && e.args[0].sref === "System.in")) { if (argT.length === 1 && argT[0] === "String") { e.strScanner = true; return "Scanner"; } unsupported(e.line, "reading files with Scanner (in the browser, use new Scanner(System.in))"); } return "Scanner"; }
        if (g.base === "Random") { if (argT.length > 1 || (argT.length === 1 && !isIntegral(argT[0]))) cerr(e.line, "no suitable constructor found for Random"); return "Random"; }
        if (g.base === "ArrayList") { if (t === "ArrayList") cerr(e.line, "say what the list holds: new ArrayList<Integer>() or new ArrayList<>()"); e.copyFrom = argT.length === 1 && /^ArrayList/.test(argT[0]); return t; }
        if (g.base === "StringBuilder") return "StringBuilder";
        if (g.base === "String") { if (argT.length && argT[0] !== "String" && argT[0] !== "char[]") cerr(e.line, "no suitable constructor found for String"); return "String"; }
        if (g.base === "Object") return "Object";
        if (EXC.has(g.base)) { if (argT.length > 1 || (argT.length === 1 && argT[0] !== "String")) cerr(e.line, "no suitable constructor found for " + g.base); return g.base; }
        const ci = C[g.base]; if (!ci) cerr(e.line, "cannot find symbol\n  symbol:   class " + g.base + "\n  location: class " + ctx.cls);
        if (ci.abstract) cerr(e.line, ci.name + " is abstract; cannot be instantiated");
        if (ci.ctors.length) { const k = pickOverload(ci.ctors.map(x => Object.assign(x, { cls: ci.name })), argT, e.args, e.line, "<init>", ci.name); if (k.priv && ci.name !== ctx.cls) cerr(e.line, ci.name + "(" + k.params.map(p => p.type) + ") has private access in " + ci.name); e.ctor = k; }
        else if (argT.length) cerr(e.line, "constructor " + ci.name + " in class " + ci.name + " cannot be applied to given types;\n  required: no arguments\n  found:    " + argT.join(",") + "\n  (" + ci.name + " has no constructor that takes arguments yet)");
        return ci.name;
      }
      case "newarr": {
        e.dims.forEach(d => { const t = cExpr(d); if (!assignable("int", t, d)) cerr(d.line, convMsg("int", t)); });
        checkType(e.type, e.line);
        if (e.init) cArrInit(e.init, e.type);
        return e.type;
      }
      case "unary": {
        const t = cExpr(e.e);
        if (e.op === "!") { if (t !== "boolean") cerr(e.line, "bad operand type " + show(t) + " for unary operator '!'"); return "boolean"; }
        if (!isNum(t)) cerr(e.line, "bad operand type " + show(t) + " for unary operator '" + e.op + "'");
        if (e.op === "~" && !isIntegral(t)) cerr(e.line, "bad operand type " + t + " for unary operator '~'");
        return t === "double" || t === "float" || t === "long" ? t : "int";
      }
      case "inc": { lvalue(e.e); const t = cExpr(e.e); if (!isNum(t)) cerr(e.line, "bad operand type " + show(t) + " for unary operator '" + e.op + "'"); return t; }
      case "cast": {
        const t = cExpr(e.e); const to = e.type; checkType(to, e.line);
        if (isNum(to) && isNum(t)) return to;
        if (to === t) return to;
        if (isNum(to) !== isNum(t) || to === "boolean" || t === "boolean") cerr(e.line, "incompatible types: " + show(t) + " cannot be converted to " + to + (t === "String" && isNum(to) ? "\n  (to turn a String into a number, use Integer.parseInt(...) or Double.parseDouble(...))" : ""));
        if (isRef(to) && isRef(t) && !(isSub(generic(t).base, generic(to).base) || isSub(generic(to).base, generic(t).base))) cerr(e.line, "incompatible types: " + t + " cannot be converted to " + to);
        return to;
      }
      case "instanceof": { const t = cExpr(e.e); if (PRIMS.has(t)) cerr(e.line, "unexpected type\n  required: reference\n  found:    " + t); return "boolean"; }
      case "cond": { condBool(e.c); const a = cExpr(e.a), b = cExpr(e.b); if (isNum(a) && isNum(b)) return a === b ? a : promote(a, b); if (a === b) return a; if (a === "null") return b; if (b === "null") return a; if (a === "String" || b === "String") return "String"; return "Object"; }
      case "bin": {
        const l = cExpr(e.l), r = cExpr(e.r), op = e.op;
        if (l === "void" || r === "void") cerr(e.line, "'void' type not allowed here");
        if (op === "+" && (l === "String" || r === "String")) return "String";
        if (["+", "-", "*", "/", "%"].includes(op)) { if (!isNum(l) || !isNum(r)) cerr(e.line, "bad operand types for binary operator '" + op + "'\n  first type:  " + show(l) + "\n  second type: " + show(r)); return promote(l, r); }
        if (["<", ">", "<=", ">="].includes(op)) { if (!isNum(l) || !isNum(r)) cerr(e.line, "bad operand types for binary operator '" + op + "'\n  first type:  " + show(l) + "\n  second type: " + show(r) + (l === "String" && r === "String" ? "\n  (compare Strings with .compareTo(), not " + op + ")" : "")); return "boolean"; }
        if (op === "==" || op === "!=") {
          const ok = (isNum(l) && isNum(r)) || (l === "boolean" && r === "boolean") || (isRef(l) && isRef(r) && (l === "null" || r === "null" || assignable(l, r) || assignable(r, l)));
          if (!ok) cerr(e.line, (isRef(l) !== isRef(r) ? "bad operand types for binary operator '" + op + "'" : "incomparable types: " + show(l) + " and " + show(r)) + "\n  first type:  " + show(l) + "\n  second type: " + show(r));
          if (l === "String" && r === "String") e.strEq = true;
          return "boolean";
        }
        if (op === "&&" || op === "||") { if (l !== "boolean" || r !== "boolean") cerr(e.line, "bad operand types for binary operator '" + op + "'\n  first type:  " + show(l) + "\n  second type: " + show(r)); return "boolean"; }
        if (["&", "|", "^"].includes(op)) { if (l === "boolean" && r === "boolean") return "boolean"; if (isIntegral(l) && isIntegral(r)) return promote(l, r); cerr(e.line, "bad operand types for binary operator '" + op + "'"); }
        if (["<<", ">>", ">>>"].includes(op)) { if (!isIntegral(l) || !isIntegral(r)) cerr(e.line, "bad operand types for binary operator '" + op + "'"); return l === "long" ? "long" : "int"; }
        cerr(e.line, "unsupported operator " + op);
      }
      case "assign": {
        lvalue(e.l);
        if (e.l.k === "name") { const v = scopeLookup(e.l.id); if (v && e.op === "=") { ctx.assigning = true; } }
        const lt = cExpr(e.l); ctx.assigning = false;
        if (e.l.k === "name" && e.l.ref.k === "local") e.l.ref.v.assigned = true;
        const rt = cExpr(e.r);
        if (e.op === "=") needAssign(lt, rt, e.r, e.line);
        else if (e.op === "+=" && lt === "String") { }
        else { if (!isNum(lt) || !isNum(rt)) { if (!(lt === "boolean" && rt === "boolean" && ["&=", "|=", "^="].includes(e.op))) cerr(e.line, "bad operand types for binary operator '" + e.op.slice(0, -1) + "'\n  first type:  " + show(lt) + "\n  second type: " + show(rt)); } }
        return lt;
      }
      case "ctorcall": cerr(e.line, "call to " + e.which + " must be first statement in constructor");
      case "super": return C[ctx.cls].sup || "Object";
      default: cerr(e.line, "unsupported expression");
    }
  }
  function lvalue(n) {
    if (n.k === "paren") return lvalue(n.e);
    if (!["name", "field", "index"].includes(n.k)) cerr(n.line, "unexpected type\n  required: variable\n  found:    value");
    if (n.k === "name") { const v = scopeLookup(n.id); if (v && v.final && v.assigned) cerr(n.line, "cannot assign a value to final variable " + n.id); if (!v) { const f = findField(ctx.cls, n.id); if (f && f.final && !(ctx.isCtor && !f.init && !f.static)) cerr(n.line, "cannot assign a value to final variable " + n.id); } }
    if (n.k === "field") { if (n.obj.k === "name" && staticOwner(n.obj) && STATIC_F[n.obj.id]) cerr(n.line, "cannot assign a value to final variable " + n.name); }
  }
  function cCall(e) {
    const argT = e.args.map(cExpr);
    if (argT.includes("void")) cerr(e.line, "'void' type not allowed here");
    if (!e.obj) {
      const cands = methodsNamed(ctx.cls, e.name);
      if (!cands.length) cerr(e.line, "cannot find symbol\n  symbol:   method " + e.name + "(" + argT.map(show).join(",") + ")\n  location: class " + ctx.cls);
      const m = pickOverload(cands, argT, e.args, e.line, e.name);
      if (m.priv && m.cls !== ctx.cls) cerr(e.line, e.name + "(" + m.params.map(p => p.type).join(",") + ") has private access in " + m.cls);
      if (!m.static && ctx.static) cerr(e.line, "non-static method " + e.name + "(" + m.params.map(p => p.type).join(",") + ") cannot be referenced from a static context\n  (main is static, so it can only call other static methods directly. Make " + e.name + " static, or call it on an object.)");
      e.m = m; e.mode = m.static ? "static" : "virtual-this"; return m.ret;
    }
    if (e.obj.k === "super") { const sc = C[ctx.cls].sup; const cands = sc ? methodsNamed(sc, e.name) : []; if (!cands.length) { if (e.name === "toString" && !argT.length) { e.mode = "objToString"; return "String"; } cerr(e.line, "cannot find symbol\n  symbol: method " + e.name); } const m = pickOverload(cands, argT, e.args, e.line, e.name); e.m = m; e.mode = "super"; return m.ret; }
    const own = staticOwner(e.obj);
    if (own) {
      if (C[own]) {
        const cands = methodsNamed(own, e.name);
        if (!cands.length) cerr(e.line, "cannot find symbol\n  symbol:   method " + e.name + "(" + argT.map(show).join(",") + ")\n  location: class " + own);
        const m = pickOverload(cands, argT, e.args, e.line, e.name);
        if (!m.static) cerr(e.line, "non-static method " + e.name + "(" + m.params.map(p => p.type).join(",") + ") cannot be referenced from a static context\n  (call it on an object, like myObject." + e.name + "(...), not on the class name " + own + ")");
        if (m.priv && m.cls !== ctx.cls) cerr(e.line, e.name + "(" + m.params.map(p => p.type).join(",") + ") has private access in " + m.cls);
        e.m = m; e.mode = "static"; return m.ret;
      }
      if (own === "String" && e.name === "format") { if (!argT.length || argT[0] !== "String") cerr(e.line, "String.format needs a format string first"); e.mode = "builtin"; e.bi = "String.format"; return "String"; }
      if (own === "Arrays" && e.name === "asList") unsupported(e.line, "Arrays.asList");
      const tbl = STATIC_M[own]; if (!tbl || !tbl[e.name]) cerr(e.line, "cannot find symbol\n  symbol:   method " + e.name + "(" + argT.map(show).join(",") + ")\n  location: class " + own);
      const r = matchTable(tbl, e.name, argT, e.args, e.line, own);
      e.mode = "builtin"; e.bi = own + "." + e.name;
      if (own === "Arrays") { if (!isArr(argT[0])) cerr(e.line, "Arrays." + e.name + " needs an array"); if (e.name === "copyOf") return argT[0]; }
      if (own === "Math" && ["abs", "max", "min"].includes(e.name)) { const pt = argT.reduce((a, b) => promote(a, b), "int"); return pt; }
      return r.ret;
    }
    const ot = cExpr(e.obj);
    if (ot === "PrintStream") {
      if (e.name === "println" || e.name === "print") { if (argT.length > 1) cerr(e.line, "no suitable method found for " + e.name + "(" + argT.join(",") + ")\n  (print takes one value; join values with +)"); if (e.name === "print" && !argT.length) cerr(e.line, "no suitable method found for print(no arguments)"); e.mode = "print"; return "void"; }
      if (e.name === "printf" || e.name === "format") { if (!argT.length || argT[0] !== "String") cerr(e.line, "printf needs a format String first"); e.mode = "printf"; return "PrintStream"; }
      cerr(e.line, "cannot find symbol\n  symbol: method " + e.name);
    }
    if (PRIMS.has(ot)) cerr(e.line, ot + " cannot be dereferenced\n  (" + ot + " is a primitive type, so it has no methods" + (ot === "char" ? "; use Character." + e.name + "(c) instead" : "") + ")");
    if (isArr(ot)) { if (e.name === "length") cerr(e.line, "cannot find symbol\n  symbol: method length()\n  (for an array, length is a field: use .length without parentheses)"); if (e.name === "clone" && !argT.length) { e.mode = "clone"; return ot; } cerr(e.line, "cannot find symbol\n  symbol: method " + e.name + "\n  (arrays have no methods; try the Arrays class, like Arrays.toString(arr))"); }
    const g = generic(ot);
    const bt = { String: STR_M, Scanner: SCAN_M, Random: RAND_M, StringBuilder: SB_M }[g.base] || ((g.base === "ArrayList" || g.base === "List") ? LIST_M(g.args[0] || "Object") : null) || (isThrowable(ot) && !C[ot] ? EXC_M : null);
    if (bt) {
      if (g.base === "ArrayList" && e.name === "length") cerr(e.line, "cannot find symbol\n  symbol: method length()\n  (for an ArrayList, use .size())");
      if (!bt[e.name]) cerr(e.line, "cannot find symbol\n  symbol:   method " + e.name + "(" + argT.map(show).join(",") + ")\n  location: " + (g.base === "String" ? "class String" : "variable of type " + ot));
      const r = matchTable(bt, e.name, argT, e.args, e.line, g.base);
      e.mode = "builtin-inst"; e.bt = (g.base === "List" ? "ArrayList" : (bt === EXC_M ? "Exc" : g.base)); e.ps = r.ps; return r.ret;
    }
    if (C[ot] || isThrowable(ot) || ot === "Object") {
      const cands = C[ot] ? methodsNamed(ot, e.name) : [];
      if (!cands.length) {
        if (e.name === "toString" && !argT.length) { e.mode = "objToString"; return "String"; }
        if (e.name === "equals" && argT.length === 1) { e.mode = "objEquals"; return "boolean"; }
        if (e.name === "hashCode" && !argT.length) { e.mode = "objHash"; return "int"; }
        if (e.name === "getClass") unsupported(e.line, "getClass()");
        if (isThrowable(ot) && EXC_M[e.name]) { e.mode = "builtin-inst"; e.bt = "Exc"; return EXC_M[e.name][1]; }
        cerr(e.line, "cannot find symbol\n  symbol:   method " + e.name + "(" + argT.map(show).join(",") + ")\n  location: variable of type " + ot);
      }
      const m = pickOverload(cands, argT, e.args, e.line, e.name);
      if (m.priv && m.cls !== ctx.cls) cerr(e.line, e.name + "(" + m.params.map(p => p.type).join(",") + ") has private access in " + m.cls);
      e.m = m; e.mode = m.static ? "static-on-obj" : "virtual"; return m.ret;
    }
    cerr(e.line, "cannot find symbol\n  symbol: method " + e.name + "\n  location: " + show(ot));
  }

  // compile everything
  for (const c of order) {
    for (const f of c.fields.values()) {
      checkType(f.type, f.line);
      if (f.init) { ctx = { cls: c.name, static: f.static, ret: "void", scopes: [new Map()], nslots: 0, mname: c.name, loops: 0, sw: 0 }; if (f.init.k === "arrinit") cArrInit(f.init, f.type); else { const t = cExpr(f.init); needAssign(f.type, t, f.init, f.line); } f.nslots = ctx.nslots; }
    }
    for (const arr of c.methods.values()) for (const m of arr) {
      checkType(m.ret, m.line);
      if (m.body) compileBody(c, m, false);
      if (m.name === "main" && m.static && m.ret === "void") c.hasMain = true;
    }
    for (const k of c.ctors) { ctx = null; compileCtor(c, k); }
    if (!c.abstract) { const missing = abstractLeft(c); if (missing) cerr(c.ast.line, c.name + " is not abstract and does not override abstract method " + missing.name + "(" + missing.params.map(p => p.type) + ") in " + missing.cls); }
    // toString override must be public String toString()
    const ts = (c.methods.get("toString") || []).find(m => !m.params.length); if (ts && ts.ret !== "String") cerr(ts.line, "toString() in " + c.name + " cannot override toString() in Object\n  return type " + ts.ret + " is not compatible with String");
    if (ts && ts.priv) cerr(ts.line, "toString() in " + c.name + " cannot override toString() in Object\n  attempting to assign weaker access privileges; was public");
  }
  function compileCtor(c, k) {
    ctx = { cls: c.name, static: false, ret: "void", scopes: [new Map()], nslots: 0, mname: c.name, loops: 0, sw: 0, isCtor: true, ctorFirst: k.body.body[0] };
    for (const p of k.params) { checkType(p.type, k.line); declare(p.name, p.type, k.line, false, true); }
    for (const s of k.body.body) cStmt(s);
    const first = k.body.body[0]; k.explicit = first && first.k === "expr" && first.e.k === "ctorcall" ? first.e : null;
    if (!k.explicit && c.sup && C[c.sup] && C[c.sup].ctors.length && !C[c.sup].ctors.some(x => !x.params.length)) cerr(k.line, "constructor " + c.sup + " in class " + c.sup + " cannot be applied to given types\n  (call super(...) with the right arguments as the first line)");
    k.nslots = ctx.nslots;
  }
  function abstractLeft(c) {
    const chain = []; let x = c.name; while (x && C[x]) { chain.push(C[x]); x = C[x].sup; }
    const ifaces = []; const addI = n => { if (C[n]) { ifaces.push(C[n]); C[n].impls.forEach(addI); } }; chain.forEach(cc => cc.impls.forEach(addI));
    for (const cc of [...chain, ...ifaces]) for (const arr of cc.methods.values()) for (const m of arr) if (m.abstract) { const impl = chain.some(k => (k.methods.get(m.name) || []).some(mm => mm.sig === m.sig && !mm.abstract)); if (!impl) return m; }
    return null;
  }
  const entryName = opts.entry || (order.find(c => c.hasMain && c.ast.pub) || order.find(c => c.hasMain) || {}).name;
  if (!entryName || !C[entryName] || !C[entryName].hasMain) {
    if (opts.noMainOk) return { C, order, entry: null };
    const cand = order.find(c => c.methods.get("main"));
    cerr(cand ? cand.methods.get("main")[0].line : 1, cand ? "main must be written as: public static void main(String[] args)" : "no main method found. Add:\n  public static void main(String[] args) { ... }");
  }
  return { C, order, entry: entryName };
}

/* ---------- runtime ---------- */
function makeRuntime(prog, stdin, limits) {
  const { C } = prog;
  let out = ""; let steps = 0; let depth = 0; let idc = 0x1b6d3586;
  const MAXSTEPS = limits.steps || 5e6, MAXOUT = 200000;
  const tick = () => { if (++steps > MAXSTEPS) throw new Timeout(); };
  const write = s => { out += s; if (out.length > MAXOUT) throw new Timeout(); };
  const thrw = (type, msg, line) => { throw new JThrow(type, msg, line); };
  const S = s => new String(s); // runtime-created string (not interned)
  const sv = v => v == null ? v : v.valueOf();

  // ----- formatting -----
  function fmtDouble(x) {
    if (Number.isNaN(x)) return "NaN";
    if (x === Infinity) return "Infinity"; if (x === -Infinity) return "-Infinity";
    if (x === 0) return 1 / x < 0 ? "-0.0" : "0.0";
    const a = Math.abs(x);
    if (a >= 1e-3 && a < 1e7) { let s = String(x); if (s.includes("e")) s = x.toFixed(20).replace(/0+$/, ""); if (!s.includes(".")) s += ".0"; return s; }
    let [m, ex] = x.toExponential().split("e"); if (!m.includes(".")) m += ".0"; return m + "E" + (ex[0] === "+" ? ex.slice(1) : ex);
  }
  function hashHex(o) { if (!o.__h) o.__h = (idc = (idc * 1103515245 + 12345) >>> 0) & 0x7fffffff; return o.__h.toString(16); }
  function str(v, t) {
    if (v === null || v === undefined) return "null";
    if (t === "char") return String.fromCharCode(v);
    if (t === "double" || t === "float") return fmtDouble(v);
    if (t === "boolean") return v ? "true" : "false";
    if (typeof v === "number") { if (t && isNum(t)) return String(v); return Number.isInteger(v) && !(v instanceof Object) ? String(v) : fmtDouble(v); }
    if (typeof v === "boolean") return String(v);
    if (typeof v === "string" || v instanceof String) return v.valueOf();
    if (v.__arr) { const code = { int: "I", double: "D", char: "C", boolean: "Z", long: "J", float: "F", byte: "B", short: "S" }[v.et] || (isArr(v.et) ? "[" + (({ int: "I", double: "D" })[elemOf(v.et)] || "L" + elemOf(v.et) + ";") : "L" + (v.et === "String" ? "java.lang.String" : v.et) + ";"); return "[" + code + "@" + hashHex(v); }
    if (v.__list) return "[" + v.a.map(x => str(x, v.et)).join(", ") + "]";
    if (v.__sb) return v.s;
    if (v.__exc) return EXC_PKG(v.type) + v.type + (v.msg != null ? ": " + sv(v.msg) : "");
    if (v.__obj) { const m = findVirtual(v.__cls, "toString", ""); if (m) return sv(invoke(m, v, [], 0)) ?? "null"; if (v.__exc0) return excStr(v); return v.__cls + "@" + hashHex(v); }
    if (v.__scan) return "java.util.Scanner";
    if (v.__rand) return "java.util.Random@" + hashHex(v);
    return String(v);
  }
  function excStr(o) { const base = o.__excBase; return o.__cls + (o.__msg != null ? ": " + sv(o.__msg) : ""); }
  function roundHalfUp(x, prec) {
    let s = String(Math.abs(x)); if (s.includes("e")) s = Math.abs(x).toFixed(Math.min(100, prec + 25));
    let [ip, fp = ""] = s.split("."); if (fp.length <= prec) return (x < 0 && Number(ip + fp) !== 0 ? "-" : (x < 0 ? "-" : "")) + ip + (prec ? "." + fp.padEnd(prec, "0") : "");
    const digits = (ip + fp.slice(0, prec)).split("").map(Number); const roundUp = Number(fp[prec]) >= 5;
    if (roundUp) { let i = digits.length - 1; while (i >= 0) { if (digits[i] === 9) { digits[i] = 0; i--; } else { digits[i]++; break; } } if (i < 0) digits.unshift(1); }
    const ilen = digits.length - prec; const r = digits.slice(0, ilen).join("") + (prec ? "." + digits.slice(ilen).join("") : "");
    return (x < 0 && /[1-9]/.test(r) ? "-" : (x < 0 && Object.is(x, -0) ? "-" : (x < 0 ? "-" : ""))) + r;
  }
  function format(fmt, vals, tys, line) {
    let i = 0; fmt = sv(fmt);
    const res = fmt.replace(/%([-#+ 0,(]*)(\d+)?(\.\d+)?([a-zA-Z%])/g, (m, flags, width, prec, conv) => {
      let s;
      if (conv === "n") return "\n"; if (conv === "%") return "%";
      if (i >= vals.length) thrw("MissingFormatArgumentException", "Format specifier '" + m + "'", line);
      const v = vals[i], t = tys[i]; i++;
      const p = prec ? Number(prec.slice(1)) : null;
      switch (conv) {
        case "d": if (!(isIntegral(t) && t !== "char") && !(t === "Object" && Number.isInteger(v))) thrw("IllegalFormatConversionException", "d != " + javaTypeName(t), line); s = String(Math.abs(v)); if (flags.includes(",")) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ","); if (v < 0) s = "-" + s; else if (flags.includes("+")) s = "+" + s; break;
        case "f": if (!(t === "double" || t === "float" || t === "Object")) thrw("IllegalFormatConversionException", "f != " + javaTypeName(t), line); { s = roundHalfUp(v, p === null ? 6 : p); if (flags.includes(",")) { const [a, b] = s.split("."); s = a.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (b !== undefined ? "." + b : ""); } if (flags.includes("+") && v >= 0) s = "+" + s; } break;
        case "e": case "E": s = Number(v).toExponential(p === null ? 6 : p).replace(/e([+-])(\d)$/, "e$10$2"); if (conv === "E") s = s.toUpperCase(); break;
        case "s": case "S": s = str(v, t); if (p !== null) s = s.slice(0, p); if (conv === "S") s = s.toUpperCase(); break;
        case "c": if (!(t === "char" || t === "int")) thrw("IllegalFormatConversionException", "c != " + javaTypeName(t), line); s = String.fromCharCode(v); break;
        case "b": case "B": s = t === "boolean" ? String(v) : String(v != null); break;
        case "x": case "X": s = (v >>> 0).toString(16); if (conv === "X") s = s.toUpperCase(); break;
        default: thrw("UnknownFormatConversionException", "Conversion = '" + conv + "'", line);
      }
      if (width) { const w = Number(width); if (s.length < w) s = flags.includes("-") ? s.padEnd(w) : (flags.includes("0") && /[df]/.test(conv) ? (s[0] === "-" ? "-" + s.slice(1).padStart(w - 1, "0") : s.padStart(w, "0")) : s.padStart(w)); }
      return s;
    });
    return res;
  }
  const javaTypeName = t => ({ int: "java.lang.Integer", double: "java.lang.Double", String: "java.lang.String", char: "java.lang.Character", boolean: "java.lang.Boolean", long: "java.lang.Long", float: "java.lang.Float" })[t] || t;

  // ----- scanner -----
  const scan = { s: stdin || "", p: 0 };
  function skipWs(sc) { while (sc.p < sc.s.length && /\s/.test(sc.s[sc.p])) sc.p++; }
  function peekTok(sc) { let q = sc.p; while (q < sc.s.length && /\s/.test(sc.s[q])) q++; let r = q; while (r < sc.s.length && !/\s/.test(sc.s[r])) r++; return q < sc.s.length ? sc.s.slice(q, r) : null; }
  function nextTok(sc, line) { skipWs(sc); if (sc.p >= sc.s.length) thrw("NoSuchElementException", null, line); let r = sc.p; while (r < sc.s.length && !/\s/.test(sc.s[r])) r++; const t = sc.s.slice(sc.p, r); sc.p = r; return t; }
  function scanCall(sc, name, line) {
    switch (name) {
      case "next": return S(nextTok(sc, line));
      case "nextInt": case "nextLong": { const t = peekTok(sc); if (t === null) thrw("NoSuchElementException", null, line); if (!/^[+-]?\d+$/.test(t) || (name === "nextInt" && Math.abs(Number(t)) > 2147483648)) thrw("InputMismatchException", "For input string: \"" + t + "\"", line); nextTok(sc, line); return Number(t); }
      case "nextDouble": { const t = peekTok(sc); if (t === null) thrw("NoSuchElementException", null, line); if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t)) thrw("InputMismatchException", "For input string: \"" + t + "\"", line); nextTok(sc, line); return Number(t); }
      case "nextBoolean": { const t = peekTok(sc); if (t === null) thrw("NoSuchElementException", null, line); if (!/^(true|false)$/i.test(t)) thrw("InputMismatchException", "For input string: \"" + t + "\"", line); nextTok(sc, line); return t.toLowerCase() === "true"; }
      case "nextLine": { if (sc.p >= sc.s.length) thrw("NoSuchElementException", "No line found", line); let r = sc.s.indexOf("\n", sc.p); if (r < 0) r = sc.s.length; const t = sc.s.slice(sc.p, r).replace(/\r$/, ""); sc.p = r + 1; return S(t); }
      case "hasNext": return peekTok(sc) !== null;
      case "hasNextInt": { const t = peekTok(sc); return t !== null && /^[+-]?\d+$/.test(t); }
      case "hasNextDouble": { const t = peekTok(sc); return t !== null && /^[+-]?(\d+\.?\d*|\.\d+)$/.test(t); }
      case "hasNextLine": return sc.p < sc.s.length;
      case "close": return;
    }
  }
  // ----- java.util.Random (exact LCG) -----
  const MASK = (1n << 48n) - 1n;
  function newRandom(seed) { const r = { __rand: true }; r.seed = seed === undefined ? BigInt(Math.floor(Math.random() * 2 ** 48)) ^ 0x5DEECE66Dn : (BigInt(seed) ^ 0x5DEECE66Dn) & MASK; return r; }
  function rnext(r, bits) { r.seed = (r.seed * 0x5DEECE66Dn + 0xBn) & MASK; let v = Number(r.seed >> BigInt(48 - bits)); if (bits === 32 && v >= 2 ** 31) v -= 2 ** 32; return v; }
  function rNextInt(r, bound, line) {
    if (bound === undefined) return rnext(r, 32);
    if (bound <= 0) thrw("IllegalArgumentException", "bound must be positive", line);
    if ((bound & -bound) === bound) return Number((BigInt(bound) * BigInt(rnext(r, 31))) >> 31n);
    let bits, val; do { bits = rnext(r, 31); val = bits % bound; } while (bits - val + (bound - 1) >= 2 ** 31); return val;
  }

  // ----- objects -----
  function defaultVal(t) { if (t === "boolean") return false; if (isNum(t)) return 0; return null; }
  function newArray(t, dims, line) {
    const n = dims[0]; if (n < 0) thrw("NegativeArraySizeException", String(n), line);
    const et = elemOf(t); const a = new Array(n);
    for (let i = 0; i < n; i++) a[i] = dims.length > 1 ? newArray(et, dims.slice(1), line) : defaultVal(et);
    return { __arr: true, et, a };
  }
  function chainOf(cls) { const ch = []; let x = cls; while (x && C[x]) { ch.unshift(C[x]); x = C[x].sup; } return ch; }
  function findVirtual(cls, name, sig) { let x = cls; while (x && C[x]) { const m = (C[x].methods.get(name) || []).find(mm => mm.sig === sig && mm.body); if (m) return m; x = C[x].sup; } return null; }
  function instOf(v, t) {
    if (v == null) return false; const g = generic(t).base;
    if (g === "Object") return true;
    if (typeof v === "string" || v instanceof String) return g === "String";
    if (v.__obj) { let x = v.__cls; while (x) { if (x === g) return true; if (C[x] && C[x].impls.some(i => isSubI(i, g))) return true; x = C[x] ? (C[x].sup || C[x].excBase) : EXC_PARENT[x]; } return false; }
    if (v.__exc) { let x = v.type; while (x) { if (x === g) return true; x = EXC_PARENT[x]; } return false; }
    if (v.__list) return g === "ArrayList" || g === "List";
    if (v.__arr) return t === "Object" || (isArr(t));
    return false;
  }
  function isSubI(a, b) { if (a === b) return true; return C[a] ? C[a].impls.some(i => isSubI(i, b)) : false; }
  function construct(ci, args, ctor, line) {
    const o = { __obj: true, __cls: ci.name };
    for (const c of chainOf(ci.name)) for (const f of c.fields.values()) if (!f.static) o[f.name] = defaultVal(f.type);
    if (ci.excBase) { o.__exc0 = true; o.__excBase = ci.excBase; o.__msg = null; }
    runCtor(ci, o, args, ctor, line);
    return o;
  }
  function runCtor(ci, o, args, ctor, line) {
    if (++depth > 2500) { depth = 0; thrw("StackOverflowError", null, line); }
    const frame = ctor ? new Array(ctor.nslots) : [];
    if (ctor) ctor.params.forEach((p, i) => frame[i] = args[i]);
    const k = ctor && ctor.explicit;
    if (k && k.which === "this") { const a = k.args.map(x => ev(x, frame, o)); runCtor(ci, o, a, k.target, k.line); }
    else {
      if (ci.sup && C[ci.sup]) { const sc = C[ci.sup]; if (k) { const a = k.args.map(x => ev(x, frame, o)); runCtor(sc, o, a, k.target, k.line); } else runCtor(sc, o, [], sc.ctors.find(x => !x.params.length), line); }
      else if (ci.excBase && k && k.exc && k.args.length) o.__msg = ev(k.args[0], frame, o);
      for (const f of ci.fields.values()) if (!f.static && f.init) o[f.name] = f.init.k === "arrinit" ? arrInit(f.init, [], o) : coerce(ev(f.init, [], o), f.init.ty, f.type);
    }
    if (ctor) { const body = ctor.body.body; for (let i = k ? 1 : 0; i < body.length; i++) { const r = ex(body[i], frame, o); if (r) { if (r.k === "return") break; } } }
    depth--;
  }
  function coerce(v, from, to) {
    if (from === to || v == null) return v;
    if (to === "double" || to === "float") return typeof v === "number" ? v : v;
    if (to === "long" || to === "int" || to === "short" || to === "byte" || to === "char") return v;
    return v;
  }
  function castNum(v, to) {
    switch (to) {
      case "int": if (Number.isNaN(v)) return 0; if (v >= 2147483647) return 2147483647; if (v <= -2147483648) return -2147483648; return Math.trunc(v) | 0;
      case "long": if (Number.isNaN(v)) return 0; return Math.trunc(v);
      case "short": return (Math.trunc(v) << 16) >> 16;
      case "byte": return (Math.trunc(v) << 24) >> 24;
      case "char": return Math.trunc(v) & 0xffff;
      case "float": return Math.fround(v);
      default: return v;
    }
  }
  function arith(op, a, b, t, line) {
    if (t === "int") {
      switch (op) { case "+": return (a + b) | 0; case "-": return (a - b) | 0; case "*": return Math.imul(a, b); case "/": if (b === 0) thrw("ArithmeticException", "/ by zero", line); return (a / b) | 0; case "%": if (b === 0) thrw("ArithmeticException", "/ by zero", line); return (a % b) | 0;
        case "&": return a & b; case "|": return a | b; case "^": return a ^ b; case "<<": return a << b; case ">>": return a >> b; case ">>>": return (a >>> b) | 0; }
    }
    if (t === "long") {
      switch (op) { case "+": return a + b; case "-": return a - b; case "*": return a * b; case "/": if (b === 0) thrw("ArithmeticException", "/ by zero", line); return Math.trunc(a / b); case "%": if (b === 0) thrw("ArithmeticException", "/ by zero", line); return a % b; default: return Number(BigInt.asIntN(64, eval0(op, BigInt(a), BigInt(b)))); }
    }
    switch (op) { case "+": return a + b; case "-": return a - b; case "*": return a * b; case "/": return a / b; case "%": return a % b; }
  }
  function eval0(op, a, b) { switch (op) { case "&": return a & b; case "|": return a | b; case "^": return a ^ b; case "<<": return a << b; case ">>": return a >> b; } return 0n; }

  // ----- statics -----
  for (const c of prog.order) for (const f of c.fields.values()) if (f.static) c.statics[f.name] = defaultVal(f.type);
  function initStatics() { for (const c of prog.order) for (const f of c.fields.values()) if (f.static && f.init) c.statics[f.name] = f.init.k === "arrinit" ? arrInit(f.init, [], null) : ev(f.init, [], null); }

  function arrInit(n, frame, self) { return { __arr: true, et: elemOf(n.ty), a: n.el.map(x => x.k === "arrinit" ? arrInit(x, frame, self) : numFix(ev(x, frame, self), x.ty, elemOf(n.ty))) }; }
  const numFix = (v, from, to) => (from === "char" && to !== "char" && isNum(to)) ? v : v;

  function invoke(m, self, args, line) {
    tick();
    if (++depth > 2500) { depth = 0; thrw("StackOverflowError", null, line); }
    const frame = new Array(m.nslots);
    for (let i = 0; i < args.length; i++) frame[i] = args[i];
    let rv;
    const body = m.body.body;
    for (let i = 0; i < body.length; i++) { const r = ex(body[i], frame, self); if (r) { if (r.k === "return") { rv = r.v; break; } } }
    depth--;
    return rv;
  }

  // ----- statements -----
  const BRK = { k: "break" }, CONT = { k: "continue" };
  function ex(s, f, self) {
    switch (s.k) {
      case "block": for (const x of s.body) { const r = ex(x, f, self); if (r) return r; } return;
      case "empty": return;
      case "local": for (const d of s.decls) { if (d.init) f[d.v.slot] = d.init.k === "arrinit" ? arrInit(d.init, f, self) : conv(ev(d.init, f, self), d.init.ty, d.ty); else f[d.v.slot] = undefined; } return;
      case "expr": ev(s.e, f, self); return;
      case "if": if (ev(s.c, f, self)) return ex(s.a, f, self); else if (s.b) return ex(s.b, f, self); return;
      case "while": while (ev(s.c, f, self)) { tick(); const r = ex(s.body, f, self); if (r) { if (r === BRK) break; if (r === CONT) continue; return r; } } return;
      case "do": do { tick(); const r = ex(s.body, f, self); if (r) { if (r === BRK) break; if (r === CONT) continue; return r; } } while (ev(s.c, f, self)); return;
      case "for": for (const i of s.init) ex(i, f, self); for (; !s.c || ev(s.c, f, self); s.upd.forEach(u => ev(u, f, self))) { tick(); const r = ex(s.body, f, self); if (r) { if (r === BRK) break; if (r === CONT) continue; return r; } } return;
      case "foreach": { const it = ev(s.it, f, self); if (it == null) thrw("NullPointerException", null, s.line); const arr = it.__arr ? it.a : it.a; const snap = it.__list ? it.a.slice() : arr; const n0 = it.__list ? it.a.length : 0; for (let i = 0; i < snap.length; i++) { tick(); if (it.__list && it.a.length !== n0) thrw("ConcurrentModificationException", null, s.line); f[s.v.slot] = it.__arr ? arr[i] : snap[i]; const r = ex(s.body, f, self); if (r) { if (r === BRK) break; if (r === CONT) continue; return r; } } return; }
      case "return": return { k: "return", v: s.e ? conv(ev(s.e, f, self), s.ety, s.ty) : undefined };
      case "break": return BRK;
      case "continue": return CONT;
      case "throw": { const v = ev(s.e, f, self); if (v == null) thrw("NullPointerException", null, s.line); if (v.__exc) throw new JThrow(v.type, v.msg, s.line, v); throw new JThrow(v.__cls, v.__msg, s.line, v); }
      case "switch": {
        let v = ev(s.e, f, self); if (v == null) thrw("NullPointerException", null, s.line); if (s.ty === "String") v = sv(v);
        let idx = s.cases.findIndex(c => c.labels && c.labels.some(l => { const lv = ev(l, f, self); return (s.ty === "String" ? sv(lv) : lv) === v; }));
        if (idx < 0) idx = s.cases.findIndex(c => c.labels === null);
        if (idx < 0) return;
        for (let i = idx; i < s.cases.length; i++) { for (const st of s.cases[i].body) { const r = ex(st, f, self); if (r) { if (r === BRK) return; return r; } } if (s.arrow) return; }
        return;
      }
      case "try": {
        let res;
        try { res = ex(s.body, f, self); }
        catch (e) {
          if (!(e instanceof JThrow)) throw e;
          const c = s.catches.find(c => c.types.some(t => excMatches(e, t)));
          if (!c) { if (s.fin) { const r2 = ex(s.fin, f, self); if (r2) return r2; } throw e; }
          f[c.v.slot] = e.obj || { __exc: true, type: e.type, msg: e.msg };
          try { res = ex(c.body, f, self); }
          catch (e2) { if (s.fin) { const r2 = ex(s.fin, f, self); if (r2) return r2; } throw e2; }
        }
        if (s.fin) { const r2 = ex(s.fin, f, self); if (r2) return r2; }
        return res;
      }
    }
  }
  function excMatches(e, t) { if (t === "Throwable") return true; let x = e.type; while (x) { if (x === t) return true; x = C[x] ? (C[x].sup || C[x].excBase) : EXC_PARENT[x]; } return false; }
  function conv(v, from, to) {
    if (v == null || from === to) return v;
    if ((to === "double" || to === "float") && from === "char") return v;
    if (to === "float") return Math.fround(v);
    return v;
  }

  // ----- expressions -----
  function ev(e, f, self) {
    switch (e.k) {
      case "lit": return e.v;
      case "paren": return ev(e.e, f, self);
      case "this": return self;
      case "name": { const r = e.ref; if (r.k === "local") return f[r.slot]; if (r.k === "sfield") return C[r.cls].statics[r.f.name]; return self[r.f.name]; }
      case "field": {
        if (e.sref) { const [o, n] = e.sref.split("."); if (o === "Math") return n === "PI" ? Math.PI : Math.E; if (o === "Integer") return n === "MAX_VALUE" ? 2147483647 : -2147483648; if (o === "Long") return n === "MAX_VALUE" ? 9223372036854775807 : -9223372036854775808; if (o === "Double") return ({ MAX_VALUE: Number.MAX_VALUE, MIN_VALUE: Number.MIN_VALUE, POSITIVE_INFINITY: Infinity, NEGATIVE_INFINITY: -Infinity, NaN: NaN })[n]; if (o === "System") return n === "in" ? { __in: true } : { __ps: n }; }
        if (e.ref && e.ref.k === "sfield") { if (e.obj.k !== "name" || e.obj.ref) ev(e.obj, f, self); return C[e.ref.cls].statics[e.ref.f.name]; }
        const o = ev(e.obj, f, self); if (o == null) thrw("NullPointerException", "Cannot read field \"" + e.name + "\" because \"" + srcName(e.obj) + "\" is null", e.line);
        if (e.arrlen) return o.a.length;
        return o[e.name];
      }
      case "index": { const a = ev(e.arr, f, self); const i = ev(e.i, f, self); if (a == null) thrw("NullPointerException", "Cannot load from " + elemOf(e.arr.ty) + " array because \"" + srcName(e.arr) + "\" is null", e.line); if (i < 0 || i >= a.a.length) thrw("ArrayIndexOutOfBoundsException", "Index " + i + " out of bounds for length " + a.a.length, e.line); return a.a[i]; }
      case "call": return evCall(e, f, self);
      case "new": return evNew(e, f, self);
      case "newarr": { if (e.init) return arrInit(e.init, f, self); const dims = e.dims.map(d => ev(d, f, self)); return newArray(e.type, dims, e.line); }
      case "unary": { const v = ev(e.e, f, self); if (e.op === "!") return !v; if (e.op === "-") return e.ty === "int" ? (-v) | 0 : -v; if (e.op === "~") return ~v; return v; }
      case "inc": {
        const old = ev(e.e, f, self); let nv = e.op === "++" ? old + 1 : old - 1;
        if (e.ty === "int") nv |= 0; else if (e.ty === "char") nv &= 0xffff; else if (e.ty === "short" || e.ty === "byte") nv = castNum(nv, e.ty);
        store(e.e, nv, f, self); return e.pre ? nv : old;
      }
      case "cast": { const v = ev(e.e, f, self); if (isNum(e.type)) return castNum(v, e.type); if (v != null && !instOf(v, e.type) && e.type !== e.e.ty) thrw("ClassCastException", "class " + (v.__cls || "?") + " cannot be cast to class " + e.type, e.line); return v; }
      case "instanceof": return instOf(ev(e.e, f, self), e.type);
      case "cond": { const v = ev(e.c, f, self) ? ev(e.a, f, self) : ev(e.b, f, self); return v; }
      case "bin": {
        const op = e.op;
        if (op === "&&") return ev(e.l, f, self) && ev(e.r, f, self);
        if (op === "||") return ev(e.l, f, self) || ev(e.r, f, self);
        const a = ev(e.l, f, self), b = ev(e.r, f, self);
        if (op === "+" && e.ty === "String") return S(str(a, e.l.ty) + str(b, e.r.ty));
        if (op === "==") return e.strEq || (isRef(e.l.ty) && isRef(e.r.ty)) ? a === b : a == b;
        if (op === "!=") return e.strEq || (isRef(e.l.ty) && isRef(e.r.ty)) ? a !== b : a != b;
        if (op === "<") return a < b; if (op === ">") return a > b; if (op === "<=") return a <= b; if (op === ">=") return a >= b;
        if (e.ty === "boolean") { if (op === "&") return a && b; if (op === "|") return a || b; if (op === "^") return a !== b; }
        return arith(op, a, b, e.ty === "char" ? "int" : e.ty, e.line);
      }
      case "assign": {
        let v;
        if (e.op === "=") v = conv(ev(e.r, f, self), e.r.ty, e.l.ty);
        else {
          const old = ev(e.l, f, self), r = ev(e.r, f, self); const op = e.op.slice(0, -1);
          if (e.l.ty === "String") v = S(str(old, "String") + str(r, e.r.ty));
          else if (e.l.ty === "boolean") v = op === "&" ? old && r : op === "|" ? old || r : old !== r;
          else { const pt = promote(e.l.ty, e.r.ty); v = arith(op, old, r, pt, e.line); if (e.l.ty !== pt) v = castNum(v, e.l.ty); }
        }
        store(e.l, v, f, self); return v;
      }
      case "super": return self;
    }
    throw new Error("eval: " + e.k);
  }
  function srcName(n) { if (n.k === "name") return n.id; if (n.k === "field") return srcName(n.obj) + "." + n.name; if (n.k === "index") return srcName(n.arr) + "[...]"; if (n.k === "call") return srcName(n.obj || { k: "this" }) + "." + n.name + "()"; if (n.k === "this") return "this"; return "<value>"; }
  function store(n, v, f, self) {
    if (n.k === "paren") return store(n.e, v, f, self);
    if (n.k === "name") { const r = n.ref; if (r.k === "local") f[r.slot] = v; else if (r.k === "sfield") C[r.cls].statics[r.f.name] = v; else self[r.f.name] = v; return; }
    if (n.k === "field") { if (n.ref && n.ref.k === "sfield") { C[n.ref.cls].statics[n.ref.f.name] = v; return; } const o = ev(n.obj, f, self); if (o == null) thrw("NullPointerException", "Cannot assign field \"" + n.name + "\" because \"" + srcName(n.obj) + "\" is null", n.line); o[n.name] = v; return; }
    if (n.k === "index") { const a = ev(n.arr, f, self), i = ev(n.i, f, self); if (a == null) thrw("NullPointerException", "Cannot store to array because \"" + srcName(n.arr) + "\" is null", n.line); if (i < 0 || i >= a.a.length) thrw("ArrayIndexOutOfBoundsException", "Index " + i + " out of bounds for length " + a.a.length, n.line); a.a[i] = v; }
  }
  function evNew(e, f, self) {
    const args = e.args.map(a => ev(a, f, self)); const g = generic(e.type).base;
    switch (g) {
      case "Scanner": return e.strScanner ? { __scan: true, s: sv(args[0]), p: 0 } : { __scan: true, std: true };
      case "Random": return newRandom(args[0]);
      case "ArrayList": return { __list: true, et: generic(e.ty === "ArrayList<>" ? "x" : e.ty).args[0] || "Object", a: e.copyFrom && args[0] ? args[0].a.slice() : [] };
      case "StringBuilder": return { __sb: true, s: args.length ? str(args[0], e.args[0].ty) : "" };
      case "String": return S(args.length ? (args[0].__arr ? args[0].a.map(c => String.fromCharCode(c)).join("") : sv(args[0])) : "");
      case "Object": return { __obj: true, __cls: "Object" };
    }
    if (EXC.has(g)) return { __exc: true, type: g, msg: args.length ? args[0] : null };
    return construct(C[g], args, e.ctor, e.line);
  }
  function listElemFix(lst, v, t) { return v; }
  function evCall(e, f, self) {
    switch (e.mode) {
      case "print": {
        const ps = ev(e.obj, f, self); let s = "";
        if (e.args.length) { const v = ev(e.args[0], f, self); s = (e.args[0].ty === "char[]" && v) ? v.a.map(c => String.fromCharCode(c)).join("") : str(v, e.args[0].ty); }
        const txt = e.name === "println" ? s + "\n" : s;
        if (ps.__ps === "err") write(txt); else write(txt);
        return;
      }
      case "printf": { const vals = e.args.map(a => ev(a, f, self)); write(format(vals[0], vals.slice(1), e.args.slice(1).map(a => a.ty), e.line)); return { __ps: "out" }; }
      case "static": { const args = e.args.map((a, i) => conv(ev(a, f, self), a.ty, e.m.params[i].type)); return invoke(e.m, null, args, e.line); }
      case "static-on-obj": { ev(e.obj, f, self); const args = e.args.map(a => ev(a, f, self)); return invoke(e.m, null, args, e.line); }
      case "virtual-this": case "virtual": case "super": {
        const o = e.mode === "virtual" ? ev(e.obj, f, self) : self;
        if (o == null) thrw("NullPointerException", "Cannot invoke \"" + e.m.cls + "." + e.name + "()\" because \"" + srcName(e.obj) + "\" is null", e.line);
        const args = e.args.map((a, i) => conv(ev(a, f, self), a.ty, e.m.params[i].type));
        const m = e.mode === "super" ? e.m : (findVirtual(o.__cls, e.name, e.m.sig) || e.m);
        if (!m.body) thrw("AbstractMethodError", e.name, e.line);
        return invoke(m, o, args, e.line);
      }
      case "objToString": { const o = e.obj ? ev(e.obj, f, self) : self; if (o == null) thrw("NullPointerException", null, e.line); if (e.obj && e.obj.k === "super") return S(o.__cls + "@" + hashHex(o)); return S(str(o, e.obj ? e.obj.ty : null)); }
      case "objEquals": { const o = ev(e.obj, f, self); if (o == null) thrw("NullPointerException", null, e.line); return o === ev(e.args[0], f, self); }
      case "objHash": { const o = ev(e.obj, f, self); return parseInt(hashHex(o), 16); }
      case "clone": { const o = ev(e.obj, f, self); return { __arr: true, et: o.et, a: o.a.slice() }; }
      case "builtin": return builtin(e, e.args.map(a => ev(a, f, self)), f, self);
      case "builtin-inst": { const o = ev(e.obj, f, self); if (o == null) thrw("NullPointerException", "Cannot invoke \"" + (e.bt === "Exc" ? "Throwable" : e.bt) + "." + e.name + "()\" because \"" + srcName(e.obj) + "\" is null", e.line); return inst(e, o, e.args.map(a => ev(a, f, self))); }
    }
  }
  function strArg(v, t) { return t === "char" ? String.fromCharCode(v) : sv(v); }
  function inst(e, o, a) {
    const L = e.line, n = e.name, ty = e.args.map(x => x.ty);
    if (e.bt === "String") {
      const s = sv(o);
      switch (n) {
        case "length": return s.length;
        case "charAt": if (a[0] < 0 || a[0] >= s.length) thrw("StringIndexOutOfBoundsException", "Index " + a[0] + " out of bounds for length " + s.length, L); return s.charCodeAt(a[0]);
        case "substring": { const b = a[0], en = a.length > 1 ? a[1] : s.length; if (b < 0 || en > s.length || b > en) thrw("StringIndexOutOfBoundsException", "begin " + b + ", end " + en + ", length " + s.length, L); return S(s.slice(b, en)); }
        case "indexOf": return s.indexOf(strArg(a[0], ty[0]), a[1] || 0);
        case "lastIndexOf": return s.lastIndexOf(strArg(a[0], ty[0]));
        case "equals": return a[0] != null && (typeof a[0] === "string" || a[0] instanceof String) && s === sv(a[0]);
        case "equalsIgnoreCase": return a[0] != null && s.toLowerCase() === sv(a[0]).toLowerCase();
        case "toUpperCase": return S(s.toUpperCase()); case "toLowerCase": return S(s.toLowerCase());
        case "trim": return S(s.replace(/^[\x00-\x20]+|[\x00-\x20]+$/g, "")); case "strip": return S(s.trim());
        case "isEmpty": return s.length === 0; case "isBlank": return s.trim().length === 0;
        case "contains": if (a[0] == null) thrw("NullPointerException", null, L); return s.includes(sv(a[0]));
        case "startsWith": return s.startsWith(sv(a[0])); case "endsWith": return s.endsWith(sv(a[0]));
        case "compareTo": case "compareToIgnoreCase": { let x = s, y = sv(a[0]); if (n === "compareToIgnoreCase") { x = x.toLowerCase(); y = y.toLowerCase(); } const m = Math.min(x.length, y.length); for (let i = 0; i < m; i++) if (x[i] !== y[i]) return x.charCodeAt(i) - y.charCodeAt(i); return x.length - y.length; }
        case "replace": return S(s.split(strArg(a[0], ty[0])).join(strArg(a[1], ty[1])));
        case "replaceAll": return S(s.replace(new RegExp(sv(a[0]), "g"), sv(a[1]).replace(/\$(\d)/g, "$$$1")));
        case "matches": return new RegExp("^(?:" + sv(a[0]) + ")$").test(s);
        case "split": { let parts = s.split(new RegExp(sv(a[0]))); if (parts.length > 1 && parts[0] === "" && s.length && new RegExp("^(?:" + sv(a[0]) + ")").test(s) && sv(a[0]) !== "") { const m0 = new RegExp(sv(a[0])).exec(s); if (m0 && m0.index === 0 && m0[0].length > 0) parts.shift(); } while (parts.length > 1 && parts[parts.length - 1] === "") parts.pop(); if (s === "") parts = [""]; return { __arr: true, et: "String", a: parts.map(S) }; }
        case "toCharArray": return { __arr: true, et: "char", a: [...s].map(c => c.charCodeAt(0)) };
        case "repeat": return S(s.repeat(a[0])); case "concat": return S(s + sv(a[0]));
        case "hashCode": { let h = 0; for (const c of s) h = (Math.imul(31, h) + c.charCodeAt(0)) | 0; return h; }
        case "toString": return o;
      }
    }
    if (e.bt === "ArrayList") {
      const A = o.a, chk = (i, sz) => { if (i < 0 || i >= sz) thrw("IndexOutOfBoundsException", "Index " + i + " out of bounds for length " + sz, L); };
      const eq = (x, y) => (x === y) || (x != null && y != null && (typeof sv(x) === "string" ? sv(x) === sv(y) : (x.__obj ? callEquals(x, y) : x === y)));
      switch (n) {
        case "add": if (a.length === 1) { A.push(a[0]); return true; } if (a[0] < 0 || a[0] > A.length) chk(a[0], A.length); A.splice(a[0], 0, a[1]); return;
        case "get": chk(a[0], A.length); return A[a[0]];
        case "set": { chk(a[0], A.length); const old = A[a[0]]; A[a[0]] = a[1]; return old; }
        case "size": return A.length; case "isEmpty": return !A.length; case "clear": A.length = 0; return;
        case "contains": return A.some(x => eq(x, a[0])); case "indexOf": return A.findIndex(x => eq(x, a[0]));
        case "remove": if (e.ps[0] === "int") { chk(a[0], A.length); return A.splice(a[0], 1)[0]; } { const i = A.findIndex(x => eq(x, a[0])); if (i >= 0) { A.splice(i, 1); return true; } return false; }
        case "toString": return S(str(o));
        case "addAll": A.push(...a[0].a); return true;
      }
    }
    if (e.bt === "Scanner") return scanCall(o.std ? scan : o, n, L);
    if (e.bt === "Random") { if (n === "nextInt") { if (a.length === 2) { if (a[0] >= a[1]) thrw("IllegalArgumentException", "bound must be greater than origin", L); return a[0] + rNextInt(o, a[1] - a[0], L); } return rNextInt(o, a[0], L); } if (n === "nextDouble") return (rnext(o, 26) * 134217728 + rnext(o, 27)) * 2 ** -53; if (n === "nextBoolean") return rnext(o, 1) !== 0; }
    if (e.bt === "StringBuilder") {
      switch (n) { case "append": o.s += str(a[0], e.args[0].ty); return o; case "toString": return S(o.s); case "length": return o.s.length; case "reverse": o.s = [...o.s].reverse().join(""); return o; case "charAt": if (a[0] < 0 || a[0] >= o.s.length) thrw("StringIndexOutOfBoundsException", "index " + a[0] + ",length " + o.s.length, L); return o.s.charCodeAt(a[0]); case "insert": o.s = o.s.slice(0, a[0]) + str(a[1], e.args[1].ty) + o.s.slice(a[0]); return o; case "setCharAt": o.s = o.s.slice(0, a[0]) + String.fromCharCode(a[1]) + o.s.slice(a[0] + 1); return; case "deleteCharAt": o.s = o.s.slice(0, a[0]) + o.s.slice(a[0] + 1); return o; }
    }
    if (e.bt === "Exc") { const msg = o.__exc ? o.msg : o.__msg; if (n === "getMessage") return msg; if (n === "toString") return S(str(o)); if (n === "printStackTrace") { write(str(o) + "\n"); return; } }
    thrw("UnsupportedOperationException", n, L);
  }
  function callEquals(x, y) { const m = findVirtual(x.__cls, "equals", "Object"); return m ? invoke(m, x, [y], 0) : x === y; }
  function builtin(e, a, f, self) {
    const L = e.line, ty = e.args.map(x => x.ty);
    switch (e.bi) {
      case "Math.random": return Math.random();
      case "Math.sqrt": return Math.sqrt(a[0]); case "Math.pow": return Math.pow(a[0], a[1]); case "Math.cbrt": return Math.cbrt(a[0]); case "Math.hypot": return Math.hypot(a[0], a[1]);
      case "Math.abs": return e.ty === "int" ? Math.abs(a[0]) | 0 : Math.abs(a[0]);
      case "Math.max": return Math.max(a[0], a[1]); case "Math.min": return Math.min(a[0], a[1]);
      case "Math.round": return Math.floor(a[0] + 0.5); case "Math.floor": return Math.floor(a[0]); case "Math.ceil": return Math.ceil(a[0]);
      case "Math.log": return Math.log(a[0]); case "Math.log10": return Math.log10(a[0]); case "Math.exp": return Math.exp(a[0]);
      case "Math.sin": return Math.sin(a[0]); case "Math.cos": return Math.cos(a[0]); case "Math.tan": return Math.tan(a[0]);
      case "Math.toRadians": return a[0] * Math.PI / 180; case "Math.toDegrees": return a[0] * 180 / Math.PI; case "Math.signum": return Math.sign(a[0]);
      case "Math.floorDiv": if (a[1] === 0) thrw("ArithmeticException", "/ by zero", L); return Math.floor(a[0] / a[1]); case "Math.floorMod": if (a[1] === 0) thrw("ArithmeticException", "/ by zero", L); return ((a[0] % a[1]) + a[1]) % a[1];
      case "Integer.parseInt": case "Integer.valueOf": { if (ty[0] !== "String") return a[0]; const s = a[0] == null ? null : sv(a[0]); if (s === null || !/^[+-]?\d+$/.test(s) || Math.abs(Number(s)) > 2147483648 || Number(s) === 2147483648) thrw("NumberFormatException", s === null ? "Cannot parse null string: null" : "For input string: \"" + s + "\"", L); return Number(s) | 0; }
      case "Long.parseLong": { const s = sv(a[0]); if (!/^[+-]?\d+$/.test(s)) thrw("NumberFormatException", "For input string: \"" + s + "\"", L); return Number(s); }
      case "Integer.toString": return S(String(a[0])); case "Integer.max": return Math.max(a[0], a[1]); case "Integer.min": return Math.min(a[0], a[1]); case "Integer.compare": return a[0] < a[1] ? -1 : a[0] > a[1] ? 1 : 0; case "Integer.sum": return (a[0] + a[1]) | 0; case "Integer.toBinaryString": return S((a[0] >>> 0).toString(2));
      case "Double.parseDouble": case "Double.valueOf": { if (ty[0] !== "String") return a[0]; const s = sv(a[0]).trim(); if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?[dDfF]?$/.test(s) && !/^[+-]?(Infinity|NaN)$/.test(s)) thrw("NumberFormatException", s === "" ? "empty String" : "For input string: \"" + sv(a[0]) + "\"", L); return Number(s.replace(/[dDfF]$/, "")); }
      case "Double.toString": return S(fmtDouble(a[0])); case "Double.compare": return a[0] < a[1] ? -1 : a[0] > a[1] ? 1 : 0; case "Double.isNaN": return Number.isNaN(a[0]);
      case "Boolean.parseBoolean": return a[0] != null && sv(a[0]).toLowerCase() === "true";
      case "Character.isDigit": return /\d/.test(String.fromCharCode(a[0])); case "Character.isLetter": return /\p{L}/u.test(String.fromCharCode(a[0])); case "Character.isLetterOrDigit": return /[\p{L}\d]/u.test(String.fromCharCode(a[0]));
      case "Character.isUpperCase": { const c = String.fromCharCode(a[0]); return c !== c.toLowerCase(); } case "Character.isLowerCase": { const c = String.fromCharCode(a[0]); return c !== c.toUpperCase(); }
      case "Character.isWhitespace": return /\s/.test(String.fromCharCode(a[0]));
      case "Character.toUpperCase": return String.fromCharCode(a[0]).toUpperCase().charCodeAt(0); case "Character.toLowerCase": return String.fromCharCode(a[0]).toLowerCase().charCodeAt(0);
      case "Character.getNumericValue": { const c = String.fromCharCode(a[0]); return /\d/.test(c) ? Number(c) : /[a-z]/i.test(c) ? c.toLowerCase().charCodeAt(0) - 87 : -1; }
      case "Character.toString": return S(String.fromCharCode(a[0]));
      case "String.valueOf": return S(ty[0] === "char[]" ? a[0].a.map(c => String.fromCharCode(c)).join("") : str(a[0], ty[0]));
      case "String.format": return S(format(a[0], a.slice(1), ty.slice(1), L));
      case "String.join": return S(a[1].a.map(sv).join(sv(a[0])));
      case "Arrays.toString": { const arr = a[0]; if (arr == null) return S("null"); return S("[" + arr.a.map(x => str(x, arr.et)).join(", ") + "]"); }
      case "Arrays.deepToString": { const d = arr => arr == null ? "null" : "[" + arr.a.map(x => x && x.__arr ? d(x) : str(x, arr.et)).join(", ") + "]"; return S(d(a[0])); }
      case "Arrays.sort": { const arr = a[0]; if (arr.et === "String") arr.a.sort((x, y) => { x = sv(x); y = sv(y); return x < y ? -1 : x > y ? 1 : 0; }); else if (isNum(arr.et)) arr.a.sort((x, y) => x - y); else { const m = arr.a[0] && arr.a[0].__obj && findVirtual(arr.a[0].__cls, "compareTo", arr.et); if (!m) thrw("ClassCastException", "class " + arr.et + " cannot be cast to class java.lang.Comparable", L); arr.a.sort((x, y) => invoke(m, x, [y], L)); } return; }
      case "Arrays.fill": a[0].a.fill(a[1]); return;
      case "Arrays.copyOf": { const arr = a[0]; const out = newArray(arr.et + "[]", [a[1]], L); for (let i = 0; i < Math.min(a[1], arr.a.length); i++) out.a[i] = arr.a[i]; return out; }
      case "Arrays.equals": { const x = a[0], y = a[1]; if (x === y) return true; if (!x || !y || x.a.length !== y.a.length) return false; return x.a.every((v, i) => v === y.a[i] || (v != null && y.a[i] != null && sv(v) === sv(y.a[i]))); }
      case "System.currentTimeMillis": return Date.now(); case "System.nanoTime": return Math.floor(performance.now() * 1e6); case "System.lineSeparator": return S("\n");
      case "System.exit": throw { exit: a[0] };
      case "Thread.sleep": return;
    }
    thrw("UnsupportedOperationException", e.bi, L);
  }
  return {
    run() {
      initStatics();
      const main = C[prog.entry].methods.get("main").find(m => m.static);
      const args = { __arr: true, et: "String", a: [] };
      invoke(main, null, main.params.length ? [args] : [], 0);
      return out;
    },
    output: () => out
  };
}

function run(src, stdin, opts = {}) {
  let prog;
  try { prog = compile(src, opts); }
  catch (e) {
    if (e instanceof CompileError) return { out: "", err: "Line " + e.line + ": error: " + e.message, kind: "compile", line: e.line };
    return { out: "", err: "Internal error while compiling: " + e.message, kind: "compile" };
  }
  const rt = makeRuntime(prog, stdin, opts);
  try { rt.run(); return { out: rt.output() }; }
  catch (e) {
    const out = rt.output();
    if (e instanceof JThrow) return { out, err: "Exception in thread \"main\" " + (EXC.has(e.type) || EXC_PARENT[e.type] !== undefined ? EXC_PKG(e.type) : "") + e.type + (e.msg != null ? ": " + (e.msg.valueOf ? e.msg.valueOf() : e.msg) : "") + (e.line ? "\n    at line " + e.line : ""), kind: "runtime", exc: e.type, line: e.line };
    if (e instanceof Timeout) return { out, err: "Stopped: the program ran too long or printed too much. Is there a loop that never ends?", kind: "timeout" };
    if (e && e.exit !== undefined) return { out };
    if (e instanceof RangeError) return { out, err: "Exception in thread \"main\" java.lang.StackOverflowError\n  (a method keeps calling itself without stopping)", kind: "runtime", exc: "StackOverflowError" };
    return { out, err: "Internal error: " + (e && e.message), kind: "runtime" };
  }
}
return { run };
}
if (typeof module !== "undefined") module.exports = JavaRT;
