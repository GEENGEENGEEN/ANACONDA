# Anaconda — Final Defense Presentation

> Slide-style outline mirroring the KiddieCode final defense structure, adapted for **Anaconda**.

---

## 01 / Title

**CSC 112 / FINAL PROJECT**

# ANACONDA

```
x: int = 15
c: char = 'A'
x += 2 * 3
print("x is", x, "and the next char is", char(c + 1))
```

**A small Python-style programming language**  
with `int` and `char` variables, arithmetic, and `print`

*Built with Flex · Bison · C*  
*Four phases: Lex → Parse → Semantic → Execute*

**[Your Name]**  
BS Computer Science • [Your Section]

---

## 02 / Language Structure — The overall structure

### Three keywords define the language

| Keyword | Role |
|---|---|
| `int` | Declare or cast an integer |
| `char` | Declare or cast a character (ASCII 0–127) |
| `print` | Display values and text |

### One simple rule

- **One statement per line**
- Statements may be: declaration, assignment, or `print`
- Comments start with `#` and run to the end of the line

### Minimal working example

```
x: int = 10
print(x)
```

**Expected output**

```
10
```

---

## 03 / Language Structure — Declarations

Use `name: type` to declare variables before using them.

### Declarations

| Form | Meaning |
|---|---|
| `apples: int = 10` | Initialized integer |
| `c: char = 'A'` | Initialized character |
| `total: int` | Declared without a value (must assign before use) |
| `letter: char` | Declared without a value |

```
apples: int = 10
candies: int = 2 + 3
total: int
c: char = 'A'
```

- Only **`int`** and **`char`** types, as defined in the grammar
- An uninitialized variable cannot be read until it is assigned

---

## 04 / Language Structure — Arithmetic

Assign or reassign values using familiar arithmetic operators.

### Assignment and expressions

```
apples: int = 10
candies: int = 5
total: int
bonus: int

apples = 10
total = 2 + 3 * 4
bonus = (apples + 4) * candies // 2
apples += 2
apples -= 1
```

### Operator precedence (high → low)

1. `( )`, `int(...)`, `char(...)`
2. `**` (power, right-associative)
3. Unary `-`
4. `* / // %`
5. `+ -`

| Operator | Meaning |
|---|---|
| `/` | Division toward zero (`-7 / 2` → `-3`) |
| `//` | Floor division (`-7 // 2` → `-4`) |
| `%` | Remainder |
| `**` | Power |
| `+=` `-=` | Add/subtract and assign |

With `candies = 5`: **`total = 14`**, **`bonus = 35`**

---

## 05 / Language Structure — Printing

The `print` keyword displays messages, integers, and characters.

### Three ways to print

| Code | Output |
|---|---|
| `print("Hello!")` | `Hello!` |
| `print(apples)` | `10` |
| `print("Bonus is", bonus)` | `Bonus is 35` |
| `print()` | *(blank line)* |

- Items are separated by spaces
- Integers print as numbers; chars print as characters
- Strings are allowed **only inside** `print(...)`

---

## 06 / Language Structure — A sample program

`tests/sample.ana` demonstrates the core features together.

### Input (`sample.ana`)

```
# Anaconda sample: declarations, assignment, arithmetic, print
x: int = 15
y: int = 4
c: char = 'A'

x = x - 1
x += 2 * (y % 3)
print(x + y * 2)
print(c)
print("x is", x, "and the next char is", char(c + 1))
```

### Program output

```
24
A
x is 16 and the next char is B
```

### How to run

```
anaconda.exe tests\sample.ana
```

### Interpreter pipeline

| Phase | What it does |
|---|---|
| 1. Lexical analysis | Text → tokens (`anaconda.l`) |
| 2. Syntax analysis | Tokens → syntax tree (`anaconda.y`) |
| 3. Semantic analysis | Type / declaration checks |
| 4. Execution | Run the checked tree |

---

## 07 / Comparisons with Python — Overall structure in Python

A minimal Python program can run statements at top level (or inside a function).

### Python / minimal program

```python
def main():
    return

if __name__ == "__main__":
    main()
```

- No required entry-point keyword like `wake` / `main` for simple scripts
- Indentation defines blocks
- Dynamic typing — types are not declared on variables

For this comparison, we focus on simple scripts, not the full Python language.

---

## 08 / Comparisons with Python — Anaconda structure

Anaconda keeps a flat, one-statement-per-line style with **explicit types**.

| Python | Anaconda |
|---|---|
| `x = 10` | `x: int = 10` |
| `x = x + 5` | `x = x + 5` |
| `print(x)` | `print(x)` |

```
# Anaconda
x: int = 10
x = x + 5
print(x)
```

```python
# Python
x = 10
x = x + 5
print(x)
```

Python can combine many statement kinds freely; Anaconda supports only declaration, assignment, and `print`.

---

## 09 / Comparisons with Python — Variable declarations

Both can store integers and characters; Anaconda requires an explicit type.

| Python | Anaconda |
|---|---|
| `apples = 10` | `apples: int = 10` |
| `candies = 2 + 3` | `candies: int = 2 + 3` |
| `total = 0` | `total: int` then `total = 0` |
| `c = "A"` *(string)* | `c: char = 'A'` |

| Python | Anaconda |
|---|---|
| Variables are created by assignment; types can change | Variables must be declared; types are fixed (`int` or `char`) |
| No separate `char` type | Real `char` type (ASCII 0–127) plus `char(...)` / `int(...)` casts |

---

## 10 / Comparisons with Python — Arithmetic operations

Supported expressions use familiar precedence; Anaconda stays in whole numbers.

| Python | Anaconda |
|---|---|
| `total = 2 + 3 * 4` | `total = 2 + 3 * 4` |
| `bonus = (apples + 4) * candies // 2` | `bonus = (apples + 4) * candies // 2` |
| `2 ** 8` | `2 ** 8` |

**Same results** (with `apples = 10`, `candies = 5`): `total = 14`, `bonus = 35`

| Difference | Detail |
|---|---|
| `/` in Python 3 | Yields a float |
| `/` in Anaconda | Integer division toward zero |
| `//` | Floor division in both |
| Overflow | Python has big ints; Anaconda reports overflow |

---

## 11 / Comparisons with Python — Display and output

Anaconda uses `print` with comma-separated items instead of f-strings / format specs.

| Python | Anaconda |
|---|---|
| `print("Hello!")` | `print("Hello!")` |
| `print(apples)` | `print(apples)` |
| `print(f"Bonus is {bonus}")` | `print("Bonus is", bonus)` |
| `print("x is", x, "and", c)` | `print("x is", x, "and", c)` |

**Same displayed idea:** `Hello!` / `10` / `Bonus is 35`

- Python: strings are first-class values
- Anaconda: strings appear only as `print` arguments

---

## 12 / Survey Evaluation — Readability survey results

*Preliminary snapshot — fill in after collecting responses*

### Response distribution

| Item | Easy (1) | Somewhat Easy (2) | Not Easy (3) |
|---|---|---|---|
| R1 | — | — | — |
| R2 | — | — | — |
| R3 | — | — | — |
| R4 | — | — | — |

### Mean & standard deviation

- **Overall mean:** —  
- **Scale:** 1 = Easy · 2 = Somewhat Easy · 3 = Not Easy  
- Lower mean = easier to read

---

## 13 / Survey Evaluation — Writability survey results

*Preliminary snapshot — fill in after collecting responses*

### Response distribution

| Item | Easy (1) | Somewhat Easy (2) | Not Easy (3) |
|---|---|---|---|
| W1 | — | — | — |
| W2 | — | — | — |
| W3 | — | — | — |
| W4 | — | — | — |

### Mean & standard deviation

- **Overall mean:** —  
- **Scale:** 1 = Easy · 2 = Somewhat Easy · 3 = Not Easy  
- Lower mean = easier to write

---

## 14 / Closing

# ANACONDA

**Presentation concluded.**

### Thank you!

Live demonstration / Questions

```
lex → parse → check → run
```

```
print("Hello, World!")
```

**[Your Name]** · CSC 112

---

## Appendix — Quick reference (speaker notes)

### Keywords

| Keyword | Meaning |
|---|---|
| `int` | Integer type / cast |
| `char` | Character type / cast |
| `print` | Output |

### Statement forms

| Syntax | Meaning |
|---|---|
| `name: int = expr` | Declare `int` with value |
| `name: char = expr` | Declare `char` with value |
| `name: int` / `name: char` | Declare without value |
| `name = expr` | Assign |
| `name += expr` / `name -= expr` | Add/subtract assign |
| `print(...)` | Print |

### Run commands (Windows)

```
build.bat
anaconda.exe tests\sample.ana
anaconda.exe --phases tests\sample.ana
run_tests.bat
```
