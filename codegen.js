/* Turns one function-quest spec into Java, Python and JavaScript starters and hidden tests. */
const CG = {
  lit(v, t, lang) {
    if (t === "int") return String(v);
    if (t === "String") return JSON.stringify(v);
    if (t === "int[]") return lang === "java" ? "new int[]{" + v.join(", ") + "}" : "[" + v.join(", ") + "]";
    return String(v);
  },
  blank(q, lang) {
    const c = lang === "python" ? "#" : "//";
    if (q.cls) return c + " Write class " + q.name + " here, from scratch.\n";
    return c + " Write " + (lang === "java" ? "public class Main with the static method " : "the function ") + q.fn + " here, from scratch.\n";
  },
  starter(q, lang) {
    if (q.cls) return q.starter ? q.starter[lang] : lang === "python" ? "class " + q.name + ":\n    pass\n" : "class " + q.name + " {\n\n}\n";
    const blank = q.ret === "String" ? '""' : q.ret === "boolean" ? (lang === "python" ? "False" : "false") : "0";
    if (lang === "java") return "public class Main {\n\n    public static " + q.ret + " " + q.fn + "(" + q.p.map(([n, t]) => t + " " + n).join(", ") + ") {\n        // your code here\n        return " + blank + ";\n    }\n\n    public static void main(String[] args) {\n        // try it: System.out.println(" + q.fn + "(...));\n    }\n}\n";
    if (lang === "python") return "def " + q.fn + "(" + q.p.map(p => p[0]).join(", ") + "):\n    # your code here\n    return " + blank + "\n";
    return "function " + q.fn + "(" + q.p.map(p => p[0]).join(", ") + ") {\n  // your code here\n  return " + blank + ";\n}\n";
  },
  harness(q, lang) {
    if (q.cls) return q.harness[lang];
    const calls = q.tests.map(([args]) => q.fn + "(" + args.map((a, i) => CG.lit(a, q.p[i][1], lang)).join(", ") + ")");
    if (lang === "java") return "\nclass CheckMain {\n    public static void main(String[] a) {\n" + calls.map(c => "        System.out.println(Main." + c + ");").join("\n") + "\n    }\n}\n";
    if (lang === "python") return "\n\n" + calls.map(c => "print(" + c + ")").join("\n") + "\n";
    return "\n" + calls.map(c => "console.log(" + c + ");").join("\n") + "\n";
  },
  expected(q, lang) { return q.cls ? q.expected[lang] : q.tests.map(t => lang === "python" && q.ret === "boolean" ? (t[1] === "true" ? "True" : "False") : t[1]); },
  callText(q, i, lang) { const args = q.tests[i][0]; return q.fn + "(" + args.map((a, k) => CG.lit(a, q.p[k][1], lang)).join(", ") + ") → " + CG.expected(q, lang)[i]; }
};
if (typeof module !== "undefined") module.exports = CG;
