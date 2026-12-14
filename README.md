# Anaconda Interpreter

An interpreter for **Anaconda**, a small Python-style language with `int` and `char`
variables, arithmetic, and `print`. It is built with Flex (lexer), Bison (parser) and C.

```
x: int = 15
c: char = 'A'
x += 2 * 3
print("x is", x, "and the next char is", char(c + 1))
```
```
x is 21 and the next char is B
```

## Web playground

A YAP-style browser demo lives in `web/` (editor, Run, Tokens / Tree / Symbols):

```
cd web
python -m http.server 8765
```

Open http://127.0.0.1:8765/

Live on Vercel: https://anaconda-playground.vercel.app  
(Project root is set to `web`. Redeploy with `cd web && vercel --prod`, or push to GitHub after committing `web/`.)

## Build and run on Windows (WinFlexBison + GCC/MinGW)

```
build.bat
anaconda.exe tests\sample.ana
anaconda.exe --phases tests\sample.ana
run_tests.bat
```

`build.bat` runs these three commands:

```
win_bison -d anaconda.y
win_flex --wincompat anaconda.l
gcc -o anaconda.exe anaconda.tab.c lex.yy.c ast.c symtab.c semantic.c interp.c main.c
```

On Linux or WSL: `make`, then `./anaconda tests/sample.ana`, and `make test`.

## Options

| Command | What it shows |
|---|---|
| `anaconda program.ana` | Runs the program |
| `anaconda --tokens program.ana` | Phase 1: every token, then runs |
| `anaconda --tree program.ana` | Phase 2: the syntax tree, then runs |
| `anaconda --symbols program.ana` | Runs, then shows the symbol table with final values |
| `anaconda --phases program.ana` | All of the above, one phase after another |
| `anaconda` (no file) | Reads the program from the keyboard until Ctrl+Z, Enter |

## The four phases

| Phase | File | Input → output | Errors it catches |
|---|---|---|---|
| 1. Lexical analysis | `anaconda.l` (Flex) | text → tokens | `$`, `9lives`, `'AB'`, unclosed quotes, huge numbers |
| 2. Syntax analysis | `anaconda.y` (Bison) | tokens → syntax tree | `x: int 5`, `print x`, `(1 + 2` |
| 3. Semantic analysis | `semantic.c`, `symtab.c` | tree → checked tree + symbol table | undeclared or redeclared variables, no value yet, wrong type |
| 4. Execution | `interp.c` | checked tree → output | division by zero, overflow, negative exponent, `char(200)` |

A phase starts only if the phases before it found no errors, so a program with a
mistake never runs halfway. Phases 1–3 report every error they find, with its line,
before stopping. Phase 4 stops at the first runtime error.

## The language

**Statements**, one per line:

| Statement | Example |
|---|---|
| Declaration with a value | `x: int = 15` · `c: char = 'A'` |
| Declaration without a value | `total: int` (must be given a value before it is used) |
| Assignment | `x = x - 1` · `x += 2` · `x -= 3` |
| Print | `print(x)` · `print("x is", x)` · `print()` |

**Values:** integers (`15`, hex `0x41`), chars (`'A'`, `'\n'`), and strings in `print` (`"text"`).
Escapes: `\n \t \\ \' \" \0`. Comments start with `#`.

**Operators, highest precedence first:** `( )`, `int(...)`, `char(...)`; `**` (power, groups right to left); unary `-`; `* / // %`; `+ -`.
The others group left to right, so `10 - 3 - 2` is `5`. `/` rounds toward zero (`-7 / 2` is `-3`), `//` rounds down (`-7 // 2` is `-4`), and `-2 ** 2` is `-4`.

**Type rules**

- Arithmetic always gives an `int`. A char in arithmetic counts as its ASCII code: `'A' + 1` is `66`.
- An `int` variable accepts an `int` or a `char` (stored as its code).
- A `char` variable accepts only a `char`. Convert with `char(...)`: `c = char(c + 1)`.
- `int(x)` gives an int; `char(x)` gives a char and must be 0–127.
- `print` shows ints as numbers and chars as characters, with a space between items.

## Files

| File | Purpose |
|---|---|
| `anaconda.l` | Phase 1: Flex lexer |
| `anaconda.y` | Phase 2: Bison grammar; builds the syntax tree |
| `ast.h`, `ast.c` | Syntax tree nodes, tree printer |
| `symtab.h`, `symtab.c` | Symbol table |
| `semantic.h`, `semantic.c` | Phase 3: semantic checks |
| `interp.h`, `interp.c` | Phase 4: execution |
| `main.c` | Runs the phases in order; command-line options |
| `build.bat`, `Makefile` | Build scripts |
| `run_tests.bat`, `run_tests.sh` | Run every test and compare with `tests/expected/` |
| `tests/*.ana` | 13 test programs: 6 correct, 7 with errors |
