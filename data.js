/* Codebound Isles — game data.
   Question format: [question, code-or-null, [options], correctIndex, why]
   Tiers match enemies: sheep (basics), slime (decisions & strings), wolf (loops, arrays, methods), skeleton (classes & objects). */
const LANGS = {
  java: { name: "Java", file: "Main.java" },
  python: { name: "Python", file: "main.py" },
  javascript: { name: "JavaScript", file: "main.js" }
};

const QB = {
java: {
 sheep: [
  ["What does this print?", "System.out.println(7 / 2);", ["3.5", "3", "4", "3.0"], 1, "Both 7 and 2 are ints, so Java does integer division and drops the .5."],
  ["What does this print?", "System.out.println(\"A\" + 1 + 2);", ["A3", "A12", "3A", "Error"], 1, "Java reads + left to right. \"A\" + 1 is the String \"A1\", then + 2 joins again: \"A12\"."],
  ["What does this print?", "System.out.println(1 + 2 + \"A\");", ["12A", "3A", "A3", "Error"], 1, "Left to right: 1 + 2 is math (3) before any String shows up, then 3 + \"A\" joins: \"3A\"."],
  ["Which line stores a decimal number correctly?", null, ["int x = 2.5;", "double x = 2.5;", "String x = 2.5;", "char x = 2.5;"], 1, "double holds decimals. int x = 2.5 is a compile error: possible lossy conversion."],
  ["What is the value of (int) 9.99?", null, ["10", "9", "9.99", "Error"], 1, "Casting to int chops off the decimal part. It doesn't round."],
  ["What is x at the end?", "int x = 5;\nx += 3;\nx *= 2;", ["10", "16", "13", "11"], 1, "x += 3 makes 8, then x *= 2 makes 16."],
  ["What is 17 % 5?", null, ["3", "2", "3.4", "0"], 1, "% gives the remainder: 17 = 5 × 3 + 2."],
  ["Which type holds true or false?", null, ["int", "String", "boolean", "char"], 2, "boolean has exactly two values: true and false."],
  ["What does this print?", "char c = 'A';\nc++;\nSystem.out.println(c);", ["A", "B", "66", "A1"], 1, "A char is stored as a number. ++ moves 'A' (65) to 'B' (66), and println shows it as a char."],
  ["What does this print?", "System.out.println((double) 7 / 2);", ["3", "3.0", "3.5", "4.0"], 2, "The cast happens first: 7.0 / 2 is decimal division, so 3.5."],
  ["What prints?", "System.out.print(\"a\");\nSystem.out.println(\"b\");\nSystem.out.print(\"c\");", ["a b c on three lines", "ab, then c on the next line", "abc on one line", "a, then bc"], 1, "print stays on the same line; println ends the line after printing. So \"ab\" then a new line, then \"c\"."],
  ["Which variable name is NOT allowed in Java?", null, ["myScore", "_count", "2fast", "total2"], 2, "Names can't start with a digit."]
 ],
 slime: [
  ["How should you check if String s holds \"yes\"?", null, ["s == \"yes\"", "s.equals(\"yes\")", "s = \"yes\"", "equals(s, \"yes\")"], 1, ".equals compares the letters. == compares whether two references point to the same object."],
  ["What is the value?", "5 > 3 && 2 > 4", ["true", "false", "Error", "5"], 1, "&& needs both sides true. 2 > 4 is false, so the whole thing is false."],
  ["What is the value?", "!(true || false)", ["true", "false", "Error", "null"], 1, "true || false is true, and ! flips it to false."],
  ["score is 95. What prints?", "if (score >= 60) System.out.println(\"D\");\nelse if (score >= 90) System.out.println(\"A\");\nelse System.out.println(\"F\");", ["A", "D", "F", "D and A"], 1, "Java runs only the first true branch. 95 >= 60 is true, so it prints D and never checks the rest. Put the biggest cutoff first."],
  ["What does \"Java\".length() return?", null, ["3", "4", "5", "Error"], 1, "J, a, v, a: four characters."],
  ["What does \"Slime\".charAt(0) return?", null, ["'S'", "'l'", "\"S\"", "Error"], 0, "Indexes start at 0, and charAt returns a char."],
  ["What does \"hello\".substring(1, 3) return?", null, ["\"hel\"", "\"el\"", "\"ell\"", "\"e\""], 1, "substring(begin, end) includes begin but stops before end: indexes 1 and 2."],
  ["Which Scanner method reads a whole line, spaces included?", null, ["next()", "nextLine()", "nextInt()", "read()"], 1, "next() stops at a space; nextLine() reads to the end of the line."],
  ["x is 10. What prints?", "if (x > 5)\n    if (x > 20)\n        System.out.println(\"A\");\n    else\n        System.out.println(\"B\");", ["A", "B", "Nothing", "Error"], 1, "An else attaches to the nearest if without an else, which is the x > 20 check. 10 > 20 is false, so B prints."],
  ["What does this print?", "int n = 7;\nSystem.out.println(n % 2 == 0 ? \"even\" : \"odd\");", ["even", "odd", "true", "1"], 1, "7 % 2 is 1, so the condition is false and the ?: picks \"odd\"."],
  ["After nextInt(), why does the next nextLine() return \"\"?", null, ["nextInt skips the line", "the Enter key is still waiting to be read", "Scanner is broken", "nextLine only reads numbers"], 1, "nextInt reads the digits and leaves the newline behind. nextLine reads up to that newline: an empty String. Add an extra in.nextLine()."],
  ["What does \"code\".toUpperCase() return?", null, ["\"Code\"", "\"CODE\"", "\"code\"", "Error"], 1, "toUpperCase returns a new String with every letter capitalized."]
 ],
 wolf: [
  ["How many times does the body run?", "for (int i = 0; i < 5; i++) { ... }", ["4", "5", "6", "0"], 1, "i takes the values 0, 1, 2, 3, 4: five times."],
  ["What prints?", "for (int i = 1; i <= 10; i += 3)\n    System.out.print(i + \" \");", ["1 4 7 10", "1 4 7", "1 3 6 9", "3 6 9"], 0, "Start at 1, add 3 each time while i <= 10: 1, 4, 7, 10."],
  ["What is a.length?", "int[] a = {4, 8, 15};", ["2", "3", "15", "a.length()"], 1, "Three elements. For arrays, length is a field: no parentheses."],
  ["For an array of length n, what is the last valid index?", null, ["n", "n - 1", "n + 1", "0"], 1, "Indexes run from 0 to n - 1."],
  ["What happens?", "int[] a = {1, 2, 3};\nSystem.out.println(a[3]);", ["Prints 3", "Prints 0", "ArrayIndexOutOfBoundsException", "Prints null"], 2, "Index 3 doesn't exist in a length-3 array (0, 1, 2), so Java throws an exception."],
  ["What is a[1]?", "int[] a = new int[3];", ["null", "0", "1", "Error"], 1, "New int arrays are filled with 0."],
  ["Which return type means a method returns nothing?", null, ["null", "void", "empty", "int"], 1, "void methods do a job but don't hand a value back."],
  ["main calls hit(), and hit is declared void hit() without static. What happens?", null, ["It runs", "Compile error: non-static method cannot be referenced from a static context", "It runs but prints nothing", "Runtime crash"], 1, "main is static and has no object. Make hit static or call it on an object."],
  ["How many stars print?", "for (int r = 0; r < 3; r++)\n    for (int c = 0; c < 4; c++)\n        System.out.print(\"*\");", ["7", "12", "3", "4"], 1, "The inner loop runs 4 times for each of the 3 outer passes: 3 × 4 = 12."],
  ["How many times does the loop run?", "int n = 20;\nwhile (n > 1) {\n    n = n / 2;\n}", ["3", "4", "5", "10"], 1, "20 → 10 → 5 → 2 → 1. Four passes, then n > 1 is false."],
  ["What is sum after the loop?", "int sum = 0;\nfor (int i = 1; i <= 4; i++) sum += i;", ["4", "10", "6", "15"], 1, "1 + 2 + 3 + 4 = 10."],
  ["What does Arrays.toString(new int[]{1, 2}) return?", null, ["\"[1, 2]\"", "\"1 2\"", "\"[I@1b6d3586\"", "\"{1, 2}\""], 0, "Arrays.toString formats the values. Printing the array itself gives the type and hash instead."]
 ],
 skeleton: [
  ["When does Java give a class a default constructor?", null, ["Always", "Only when you write no constructors at all", "Only for static classes", "When fields are private"], 1, "Write any constructor and the hidden default one disappears."],
  ["Pet's only constructor is Pet(String name). What does new Pet() do?", null, ["Makes a Pet with name null", "Compile error", "Makes a Pet named \"\"", "Runtime crash"], 1, "No constructor takes zero arguments. Write a no-argument constructor if you need one."],
  ["In a constructor, what does this.name = name do?", null, ["Copies the parameter into the field", "Copies the field into the parameter", "Nothing", "Creates a new variable"], 0, "this.name is the object's field; plain name is the parameter."],
  ["Another class writes card.num and num is private. What happens?", null, ["It works", "Compile error: num has private access", "It returns 0", "Runtime crash"], 1, "Private members are only visible inside their own class. Use a getter."],
  ["A field is declared static int count. How many copies exist?", null, ["One per object", "One shared by the whole class", "None until main runs", "Two"], 1, "static means it belongs to the class, so every object shares it."],
  ["Where must this(...) go in a constructor?", null, ["Anywhere", "First line", "Last line", "Only in main"], 1, "A call to another constructor must come before anything else."],
  ["What prints?", "Card a = new Card(7, \"Clubs\");\nCard b = new Card(7, \"Clubs\");\nSystem.out.println(a == b);", ["true", "false", "7Clubs", "Error"], 1, "Two different objects. == on objects asks if they are the same object."],
  ["To override equals so ArrayList.contains uses it, the parameter must be:", null, ["Card other", "Object other", "String other", "int other"], 1, "Only equals(Object) overrides Object's version. equals(Card) is a different method."],
  ["What does super(name) do in a subclass constructor?", null, ["Calls the parent's constructor", "Creates a second object", "Calls toString", "Makes the class abstract"], 0, "It builds the parent part of the object first, and must be the first line."],
  ["When is your toString() called automatically?", null, ["Never", "When the object is printed or joined to a String", "Only from main", "When it's created"], 1, "println(obj) and \"\" + obj both call toString()."],
  ["What happens?", "Card c;\nc = null;\nSystem.out.println(c.toString());", ["Prints null", "Prints Card@...", "NullPointerException", "Compile error"], 2, "There's no object to call toString on."],
  ["Which can't you do with an abstract class Shape?", null, ["Shape s = new Circle();", "new Shape()", "Shape[] all = new Shape[3];", "Give it normal methods"], 1, "Abstract classes can't be instantiated, but you can use them as a type."]
 ]
},
python: {
 sheep: [
  ["What does print(7 // 2) show?", null, ["3.5", "3", "4", "3.0"], 1, "// is floor division: it drops the decimal."],
  ["What does print(7 / 2) show?", null, ["3", "3.5", "4", "Error"], 1, "In Python 3, / always gives a float."],
  ["What is \"ab\" * 3?", null, ["\"ababab\"", "\"ab3\"", "Error", "\"aaabbb\""], 0, "Multiplying a string repeats it."],
  ["What is type(3.0)?", null, ["int", "float", "str", "double"], 1, "Any number with a decimal point is a float."],
  ["What is int(\"5\") + 2?", null, ["\"52\"", "7", "Error", "\"7\""], 1, "int() converts the text to a number first."],
  ["What does \"A\" + 1 do?", null, ["\"A1\"", "TypeError", "66", "\"A 1\""], 1, "Python won't join str and int. Use \"A\" + str(1)."],
  ["What is 2 ** 3?", null, ["6", "8", "9", "5"], 1, "** is exponent: 2 × 2 × 2."],
  ["What does print(\"a\", \"b\") show?", null, ["ab", "a b", "a,b", "a\\nb"], 1, "print separates its arguments with a space by default."]
 ],
 slime: [
  ["What is \"py\" == \"py\"?", null, ["True", "False", "Error", "None"], 0, "In Python, == compares string values."],
  ["What is True and False?", null, ["True", "False", "None", "Error"], 1, "and needs both sides to be true."],
  ["What is \"slime\"[0]?", null, ["\"s\"", "\"e\"", "Error", "\"slime\""], 0, "Indexing starts at 0."],
  ["What is len(\"slime\")?", null, ["4", "5", "6", "Error"], 1, "Five characters."],
  ["What defines which lines are inside an if in Python?", null, ["Curly braces", "Indentation", "Semicolons", "The word end"], 1, "Python uses indentation to mark blocks."],
  ["What does input() return?", null, ["Always an int", "A str", "A float", "Whatever type was typed"], 1, "input() always returns text. Convert with int() or float()."],
  ["x = 15. What prints?", "if x > 10:\n    print(\"big\")\nelif x > 5:\n    print(\"medium\")\nelse:\n    print(\"small\")", ["big", "medium", "big and medium", "small"], 0, "Only the first true branch runs."],
  ["What is \"Hi\".upper()?", null, ["\"hi\"", "\"HI\"", "\"Hi\"", "Error"], 1, "upper() returns a new uppercase string."]
 ],
 wolf: [
  ["What values does range(5) give?", null, ["1 to 5", "0 to 4", "0 to 5", "1 to 4"], 1, "range stops before its end value."],
  ["What does list(range(1, 10, 3)) give?", null, ["[1, 4, 7]", "[1, 4, 7, 10]", "[3, 6, 9]", "[1, 3, 6, 9]"], 0, "Start at 1, step 3, stop before 10."],
  ["nums = [3, 6, 9]. What is nums[-1]?", null, ["3", "9", "Error", "-1"], 1, "Negative indexes count from the end."],
  ["How do you add 4 to the end of list a?", null, ["a.add(4)", "a.append(4)", "a.push(4)", "a + 4"], 1, "Lists use append."],
  ["A function has no return statement. What does it return?", null, ["0", "None", "\"\"", "Error"], 1, "Every function returns something; without return it's None."],
  ["What is sum([1, 2, 3])?", null, ["6", "123", "[6]", "Error"], 0, "sum adds up all the items."],
  ["How many times does print run?", "for i in range(3):\n    for j in range(2):\n        print(i, j)", ["5", "6", "3", "2"], 1, "3 × 2 = 6."],
  ["What does this print?", "total = 0\nfor n in [2, 4, 6]:\n    total += n\nprint(total)", ["6", "12", "246", "0"], 1, "2 + 4 + 6 = 12."]
 ],
 skeleton: [
  ["Which method runs when you create an object?", null, ["__str__", "__init__", "__new_object__", "create"], 1, "__init__ sets up a new object's attributes."],
  ["Inside a method, what is self?", null, ["The class", "The object the method was called on", "The parent class", "A keyword for static"], 1, "Python passes the object in as the first parameter."],
  ["Two separate Dog(\"Rex\") objects, no __eq__ written. What is a == b?", null, ["True", "False", "Error", "None"], 1, "Without __eq__, == compares identity, and these are different objects."],
  ["Which method decides what print(obj) shows?", null, ["__init__", "__str__", "__print__", "show"], 1, "__str__ returns the text version of an object."],
  ["How does a subclass call the parent's __init__?", null, ["parent()", "super().__init__(...)", "self.parent(...)", "base.__init__()"], 1, "super() reaches the parent class."],
  ["A variable defined directly in the class body (not on self) is:", null, ["Shared by all objects", "Private", "Copied into each object separately", "A method"], 0, "Class attributes are shared, like Java's static fields."],
  ["You forgot self in def bark(): and call d.bark(). What happens?", null, ["Works", "TypeError: takes 0 positional arguments but 1 was given", "Prints nothing", "SyntaxError"], 1, "Python passes d as the first argument, but bark accepts none."],
  ["What does isinstance(d, Animal) check?", null, ["d is exactly Animal", "d is an Animal or a subclass of Animal", "d has a name", "Animal is abstract"], 1, "isinstance includes subclasses."]
 ]
},
javascript: {
 sheep: [
  ["What is 7 / 2 in JavaScript?", null, ["3", "3.5", "4", "Error"], 1, "JavaScript has one number type, so division keeps decimals."],
  ["What is \"5\" + 2?", null, ["7", "\"52\"", "Error", "\"7\""], 1, "With a string, + joins."],
  ["What is \"5\" - 2?", null, ["3", "\"52\"", "NaN", "Error"], 0, "- only does math, so \"5\" becomes 5."],
  ["Which keyword makes a variable that can't be reassigned?", null, ["let", "var", "const", "static"], 2, "const locks the binding."],
  ["What is Math.floor(3.7)?", null, ["4", "3", "3.7", "3.5"], 1, "floor rounds down."],
  ["What does `Hi ${1 + 1}` produce?", null, ["\"Hi 2\"", "\"Hi 1 + 1\"", "\"Hi ${1 + 1}\"", "Error"], 0, "Template literals evaluate what's inside ${ }."],
  ["What is typeof 42?", null, ["\"int\"", "\"number\"", "\"Number\"", "\"integer\""], 1, "All numbers are type \"number\"."],
  ["Is 0.1 + 0.2 === 0.3?", null, ["true", "false", "Error", "undefined"], 1, "Floating-point rounding makes it 0.30000000000000004."]
 ],
 slime: [
  ["What is \"5\" === 5?", null, ["true", "false", "Error", "undefined"], 1, "=== checks type and value."],
  ["What is \"5\" == 5?", null, ["true", "false", "Error", "NaN"], 0, "== converts types first, which is why === is safer."],
  ["Which value is falsy?", null, ["\"0\"", "\"\"", "[]", "\"false\""], 1, "The empty string is falsy; non-empty strings are truthy."],
  ["What is \"abc\".length?", null, ["2", "3", "4", "Error"], 1, "length is a property on strings."],
  ["What is true && \"slime\"?", null, ["true", "\"slime\"", "false", "Error"], 1, "&& returns the second value when the first is truthy."],
  ["What does \"code\".toUpperCase() return?", null, ["\"Code\"", "\"CODE\"", "\"code\"", "Error"], 1, "It returns a new uppercase string."],
  ["x = 3. What prints?", "if (x > 5) console.log(\"big\");\nelse if (x > 2) console.log(\"mid\");\nelse console.log(\"small\");", ["big", "mid", "small", "mid small"], 1, "The first true branch is x > 2."],
  ["What is !!\"x\"?", null, ["\"x\"", "true", "false", "Error"], 1, "! twice converts any value to its boolean."]
 ],
 wolf: [
  ["How many times does the loop run?", "for (let i = 0; i < 4; i++) { ... }", ["3", "4", "5", "0"], 1, "i = 0, 1, 2, 3."],
  ["arr = [1, 2]; arr.push(3). What is arr.length?", null, ["2", "3", "4", "undefined"], 1, "push adds to the end."],
  ["What is the last item of arr?", null, ["arr[arr.length]", "arr[arr.length - 1]", "arr[-1]", "arr.last"], 1, "arr[-1] is undefined in JavaScript."],
  ["What does [1, 2, 3].map(x => x * 2) return?", null, ["[2, 4, 6]", "12", "[1, 2, 3]", "undefined"], 0, "map returns a new transformed array."],
  ["What does [1, 2, 3].filter(x => x > 1) return?", null, ["[2, 3]", "[1]", "true", "2"], 0, "filter keeps the items that pass."],
  ["A function has no return. What does a call return?", null, ["null", "undefined", "0", "\"\""], 1, "Without return, functions give undefined."],
  ["What is [1, 2, 3].reduce((s, x) => s + x, 0)?", null, ["6", "123", "[6]", "0"], 0, "reduce combines items into one value."],
  ["Which loop gives each value of an array directly?", null, ["for...in", "for...of", "while...each", "loop...of"], 1, "for...of gives values; for...in gives keys."]
 ],
 skeleton: [
  ["What runs when you call new Dog()?", null, ["init()", "constructor()", "Dog()", "create()"], 1, "A class's constructor sets up the new object."],
  ["In a subclass constructor, what must you call before using this?", null, ["parent()", "super()", "this.init()", "Nothing"], 1, "super() builds the parent part first."],
  ["Two separate objects with the same fields: a === b?", null, ["true", "false", "Error", "undefined"], 1, "Objects compare by reference."],
  ["A static method is called on:", null, ["An object", "The class itself", "this", "prototype only"], 1, "e.g. Math.max(); static belongs to the class."],
  ["What does a # in front of a field name (#hp) mean?", null, ["It's a comment", "It's private to the class", "It's static", "It's a number"], 1, "#fields can only be used inside the class body."],
  ["What does `${obj}` use to turn obj into text?", null, ["obj.text()", "obj.toString()", "JSON.stringify", "obj.name"], 1, "Template literals call toString()."],
  ["Inside a method, this refers to:", null, ["The class", "The object the method was called on", "The window", "The parent"], 1, "obj.method() sets this to obj."],
  ["class Cat extends Animal — what does extends give Cat?", null, ["Animal's methods", "A copy of each Animal", "Nothing", "Only static fields"], 0, "Cat inherits Animal's methods and can override them."]
 ]
}
};

/* Code quests. Function quests are written once and turned into Java, Python and JavaScript automatically.
   p: [name, type]; tests: [[args...], expected output]. Types: int, String, int[]. */
const CODE_QUESTS = {
 forge: { npc: "smith", title: "Forge the Iron Sword", fn: "swordDamage", p: [["level", "int"]], ret: "int",
   story: "My forge runs on numbers, adventurer. A blade's damage is 2 plus 3 for every level of the smith who made it, but no sword may ever go above 20, or it shatters.",
   task: "Write <code>swordDamage(level)</code>: return <code>2 + 3 * level</code>, but never more than <code>20</code>.",
   hint: "Compute the damage first, then check it with an if. Math.min(a, b) (min(a, b) in Python) also works.",
   tests: [[[0], "2"], [[1], "5"], [[4], "14"], [[6], "20"], [[10], "20"]],
   reward: { item: "iron", xp: 40, coins: 10, text: "You earned the Iron Sword (+25% coins and XP from monsters)." } },
 potions: { npc: "herbalist", title: "Sort the Potions", fn: "potionColor", p: [["hp", "int"]], ret: "String",
   story: "My potion shelf is a mess. Hurt travelers need red, scraped-up ones need yellow, and healthy ones get green for the road.",
   task: "Write <code>potionColor(hp)</code>: return <code>\"red\"</code> if hp is 2 or less, <code>\"yellow\"</code> if hp is 4 or less, otherwise <code>\"green\"</code>.",
   hint: "Check the smallest cutoff first: if hp <= 2, then else if hp <= 4, then else.",
   tests: [[[1], "red"], [[2], "red"], [[3], "yellow"], [[4], "yellow"], [[5], "green"], [[0], "red"]],
   reward: { potions: 2, xp: 40, coins: 10, text: "You earned 2 healing potions." } },
 wool: { npc: "shepherd", title: "Count the Wool", fn: "totalWool", p: [["bags", "int[]"]], ret: "int",
   story: "Each sheep gave me some bags of wool, but my ledger has smudges. A negative number is a smudge and counts as zero.",
   task: "Write <code>totalWool(bags)</code>: add up the array, treating any negative value as 0.",
   hint: "Start a total at 0. Loop over every value; only add it if it's greater than 0.",
   tests: [[[[3, 1, 4]], "8"], [[[5, -2, 5]], "10"], [[[]], "0"], [[[-1, -1]], "0"], [[[10]], "10"]],
   reward: { xp: 50, coins: 40, text: "The shepherd pays you 40 coins." } },
 runes: { npc: "scholar", title: "Read the Mirror Runes", fn: "reverseWord", p: [["w", "String"]], ret: "String",
   story: "The ruins are carved in mirror script. Reverse each word and the skeletons' secrets read plainly.",
   task: "Write <code>reverseWord(w)</code> that returns the word backwards. <code>\"bone\"</code> → <code>\"enob\"</code>.",
   hint: "Loop from the last index down to 0 and build a new string one character at a time.",
   tests: [[["bone"], "enob"], [["a"], "a"], [[""], ""], [["Java"], "avaJ"], [["level"], "level"]],
   reward: { xp: 70, coins: 20, text: "The scholar opens the Spellbook's last chapter, and you earn 70 XP." } },
 monster: { npc: "captain", title: "Write the Monster Class", cls: true,
   story: "To fight skeletons we must think like them. Every monster has hit points that can't drop below zero.",
   task: { java: "Write a class <code>Monster</code> with a private <code>int hp</code>, a constructor <code>Monster(int hp)</code>, <code>takeHit(int dmg)</code> (hp never goes below 0), <code>getHp()</code> and <code>isDefeated()</code> (true when hp is 0).",
           python: "Write a class <code>Monster</code> with <code>__init__(self, hp)</code>, <code>takeHit(self, dmg)</code> (hp never goes below 0), <code>getHp(self)</code> and <code>isDefeated(self)</code> (True when hp is 0).",
           javascript: "Write a class <code>Monster</code> with a <code>constructor(hp)</code>, <code>takeHit(dmg)</code> (hp never goes below 0), <code>getHp()</code> and <code>isDefeated()</code> (true when hp is 0)." },
   hint: "takeHit subtracts dmg, then if hp < 0 sets it back to 0. isDefeated returns hp == 0 (=== in JavaScript).",
   starter: { java: "class Monster {\n    private int hp;\n\n}\n", python: "class Monster:\n    def __init__(self, hp):\n        self.hp = hp\n", javascript: "class Monster {\n  constructor(hp) {\n    this.hp = hp;\n  }\n}\n" },
   harness: { java: "\nclass CheckMain {\n    public static void main(String[] a) {\n        Monster m = new Monster(10);\n        m.takeHit(3);\n        System.out.println(m.getHp());\n        System.out.println(m.isDefeated());\n        m.takeHit(20);\n        System.out.println(m.getHp());\n        System.out.println(m.isDefeated());\n        System.out.println(new Monster(5).getHp());\n    }\n}\n",
     python: "\nm = Monster(10)\nm.takeHit(3)\nprint(m.getHp())\nprint(m.isDefeated())\nm.takeHit(20)\nprint(m.getHp())\nprint(m.isDefeated())\nprint(Monster(5).getHp())\n",
     javascript: "\nconst m = new Monster(10);\nm.takeHit(3);\nconsole.log(m.getHp());\nconsole.log(m.isDefeated());\nm.takeHit(20);\nconsole.log(m.getHp());\nconsole.log(m.isDefeated());\nconsole.log(new Monster(5).getHp());\n" },
   expected: { java: ["7", "false", "0", "true", "5"], python: ["7", "False", "0", "True", "5"], javascript: ["7", "false", "0", "true", "5"] },
   reward: { item: "shield", xp: 80, coins: 25, text: "You earned the Steel Shield: +2 max hearts." } }
};

/* The dragon is only hurt by working code. Each phase is one function challenge. */
const DRAGON_PHASES = [
 { title: "Survive the fire breath", fn: "fireDamage", p: [["armor", "int"]], ret: "int",
   task: "The dragon's breath does <code>30 - 2 * armor</code> damage, but always at least <code>5</code>. Write <code>fireDamage(armor)</code>.",
   hint: "Compute 30 - 2 * armor, then if it's below 5, return 5.",
   tests: [[[0], "30"], [[5], "20"], [[12], "6"], [[13], "5"], [[40], "5"]] },
 { title: "Count the hoard", fn: "countGems", p: [["hoard", "String"]], ret: "int",
   task: "The hoard is a String like <code>\"*a**b*\"</code>, where each <code>*</code> is a gem. Write <code>countGems(hoard)</code> that returns how many gems there are.",
   hint: "Loop over every character. In Java compare with charAt(i) == '*'; in Python and JavaScript, compare the character to \"*\".",
   tests: [[["*a**b*"], "4"], [[""], "0"], [["gold"], "0"], [["***"], "3"]] },
 { title: "Find the safe stone", fn: "safeStep", p: [["path", "int[]"]], ret: "int",
   task: "The lava path is an array where <code>0</code> is a cool stone. Write <code>safeStep(path)</code> that returns the <strong>index</strong> of the first 0, or <code>-1</code> if there isn't one.",
   hint: "Loop with an index. As soon as path[i] is 0, return i. After the loop, return -1.",
   tests: [[[[3, 0, 0]], "1"], [[[0, 5]], "0"], [[[4, 4, 4]], "-1"], [[[]], "-1"], [[[9, 9, 9, 0]], "3"]] }
];

const WEAPONS = {
 wood: { name: "Wooden Sword", dmg: 1, bonus: 1, price: 0 },
 iron: { name: "Iron Sword", dmg: 2, bonus: 1.25, price: 0 },
 flame: { name: "Flame Blade", dmg: 3, bonus: 1.5, price: 150 }
};

const ENEMIES = {
 sheep: { name: "Sheep", hp: 1, atk: 1, xp: 8, coins: [1, 3], tier: "sheep", passive: true },
 slime: { name: "Slime", hp: 2, atk: 1, xp: 14, coins: [2, 5], tier: "slime", passive: true },
 wolf: { name: "Wolf", hp: 3, atk: 1, xp: 22, coins: [4, 8], tier: "wolf", passive: false },
 skeleton: { name: "Skeleton", hp: 4, atk: 2, xp: 35, coins: [6, 12], tier: "skeleton", passive: false },
 dragon: { name: "Null the Dragon", hp: 3, atk: 2, xp: 300, coins: [150, 150], tier: "dragon", passive: false }
};

/* Main quest steps from Elder Ada */
const MAIN = [
 { id: "talk", text: "Talk to Elder Ada in the village", kind: "talk" },
 { id: "sheep", text: "Defeat 3 sheep in the eastern meadow", kind: "kill", enemy: "sheep", n: 3, lines: ["The sheep of the meadow have learned to read error messages, and now they won't stop bleating them. Calm three of them.", "Each sheep is a tiny program to write from scratch. Pass its hidden tests and it calms down. Fail and you get graded with how to fix it."] },
 { id: "slime", text: "Clear 3 slimes from the southern swamp", kind: "kill", enemy: "slime", n: 3, lines: ["Well fought. Now slimes are oozing out of the southern swamp. They're made of tangled if-statements.", "Their programs need if-statements and Strings. Remember: compare Strings with .equals in Java."] },
 { id: "wolf", text: "Drive off 3 wolves in the western forest", kind: "kill", enemy: "wolf", n: 3, lines: ["The wolves of the forest hunt in loops. They'll come at you, so be ready.", "The Smith and the Shepherd could help you prepare."] },
 { id: "skeleton", text: "Defeat 3 skeletons in the northwest ruins", kind: "kill", enemy: "skeleton", n: 3, lines: ["The ruins are full of skeletons built from classes and objects. Defeat three.", "Captain Turing knows how they're put together."] },
 { id: "dragon", text: "Slay Null the Dragon on the volcano", kind: "kill", enemy: "dragon", n: 1, lines: ["The barrier on the volcano path is down. Null the Dragon waits at the top.", "It takes three working programs to bring it down, and every failed strike burns you. Good luck, coder."] },
 { id: "done", text: "Return to Elder Ada", kind: "talk", lines: ["You did it. Null is gone and the island is safe. You're a true coder now.", "The monsters will keep coming back for practice, and you can always try another language."] }
];

const NPCS = [
 { id: "elder", name: "Elder Ada", color: 0x7b4fb3, pos: [0, 4], quest: "main" },
 { id: "smith", name: "Smith Grace", color: 0xb5542e, pos: [9, -6], quest: "forge", shop: true },
 { id: "herbalist", name: "Herbalist Linus", color: 0x3f8f4f, pos: [-9, -5], quest: "potions" },
 { id: "shepherd", name: "Shepherd Bo", color: 0xc9a25a, pos: [26, 6], quest: "wool" },
 { id: "scholar", name: "Scholar Hopper", color: 0x2f6fa8, pos: [-30, -22], quest: "runes" },
 { id: "captain", name: "Captain Turing", color: 0x52606d, pos: [-8, 10], quest: "monster" }
];

/* Spellbook: quick reference per language */
const SPELLBOOK = {
 java: [
  ["Program skeleton", "public class Main {\n    public static void main(String[] args) {\n        System.out.println(\"Hi\");\n    }\n}"],
  ["Variables and casting", "int a = 7;\ndouble b = 2.5;\nString s = \"Ty\";\nboolean ok = true;\nchar c = 'A';\ndouble avg = (double) a / 2;   // 3.5, not 3"],
  ["Decisions", "if (x > 10) { ... }\nelse if (x > 5) { ... }\nelse { ... }\n\nif (s.equals(\"yes\")) { ... }   // never == for Strings"],
  ["Loops", "for (int i = 0; i < n; i++) { ... }\nwhile (hp > 0) { ... }\nfor (int v : arr) { ... }"],
  ["Methods", "public static int square(int x) {\n    return x * x;\n}\n// void = returns nothing"],
  ["Arrays", "int[] a = {4, 8, 15};\nint[] b = new int[5];   // all 0\na.length                // field, no ()\nArrays.toString(a)      // \"[4, 8, 15]\""],
  ["Classes", "class Card {\n    private int num;\n    public Card() { this(2); }\n    public Card(int num) { this.num = num; }\n    public int getNum() { return num; }\n    public String toString() { return \"\" + num; }\n}"],
  ["Inheritance", "class Dog extends Animal {\n    Dog(String n) { super(n); }\n    @Override\n    String speak() { return \"Woof\"; }\n}"]
 ],
 python: [
  ["Basics", "name = \"Ty\"\nage = 20\nprint(f\"{name} is {age}\")\nprint(7 // 2, 7 / 2)   # 3 3.5"],
  ["Decisions", "if x > 10:\n    ...\nelif x > 5:\n    ...\nelse:\n    ..."],
  ["Loops", "for i in range(5):     # 0..4\n    ...\nwhile hp > 0:\n    ...\nfor v in nums:\n    ..."],
  ["Functions", "def square(x):\n    return x * x"],
  ["Lists", "nums = [4, 8, 15]\nnums.append(16)\nlen(nums)\nnums[-1]"],
  ["Classes", "class Card:\n    def __init__(self, num):\n        self.num = num\n    def __str__(self):\n        return str(self.num)"]
 ],
 javascript: [
  ["Basics", "const name = \"Ty\";\nlet age = 20;\nconsole.log(`${name} is ${age}`);"],
  ["Decisions", "if (x > 10) { ... }\nelse if (x > 5) { ... }\nelse { ... }\n// use === not =="],
  ["Loops", "for (let i = 0; i < n; i++) { ... }\nfor (const v of arr) { ... }"],
  ["Functions", "function square(x) {\n  return x * x;\n}\nconst sq = x => x * x;"],
  ["Arrays", "const a = [4, 8, 15];\na.push(16);\na.length\na.map(x => x * 2)"],
  ["Classes", "class Card {\n  #num;\n  constructor(num) { this.#num = num; }\n  toString() { return `${this.#num}`; }\n}"]
 ]
};
