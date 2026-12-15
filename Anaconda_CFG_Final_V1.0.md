# Anaconda — Context-Free Grammar (Final)

**Version:** V.1.0  
**Language:** Anaconda  
**Course:** CSC 112 — Programming Languages  
**Implementation:** Flex (`anaconda.l`) · Bison (`anaconda.y`)

This CFG defines the syntax of Anaconda. Nonterminal names match the rules in `anaconda.y` so the grammar and the parser can be read side by side.

---

## 1. Alphabet

### 1.1 Terminals (tokens)

| Terminal | Lexeme / form |
|---|---|
| `int` | keyword |
| `char` | keyword |
| `print` | keyword |
| *id* | identifier: letter or `_`, then letters, digits, or `_` |
| *intlit* | decimal integer, or hexadecimal `0x`… / `0X`… |
| *charlit* | `'c'` or escape (`\n` `\t` `\\` `\'` `\"` `\0`) |
| *stringlit* | `"…"` (used only inside `print`) |
| `+=` `-=` | compound assignment |
| `//` | floor division |
| `**` | exponentiation |
| `+` `-` `*` `/` `%` | arithmetic |
| `=` | assignment |
| `(` `)` | grouping / `print` / casts |
| `:` | declaration separator |
| `,` | print-item separator |
| *newline* | end of a statement |

Comments (`#` to end of line) and spaces/tabs are discarded by the lexer and are not terminals of this CFG.

### 1.2 Nonterminals

```
⟨program⟩ ⟨statement_list⟩ ⟨statement⟩
⟨type⟩ ⟨declaration⟩ ⟨assignment⟩ ⟨assign_op⟩
⟨print_stmt⟩ ⟨print_list⟩ ⟨print_items⟩ ⟨print_item⟩
⟨arith_expr⟩ ⟨term⟩ ⟨factor⟩ ⟨power⟩ ⟨primary⟩
```

**Start symbol:** `⟨program⟩`

---

## 2. Productions

Notation: `ε` means the empty string. One statement occupies one source line and ends with *newline*.

### 2.1 Program

```
⟨program⟩         →  ⟨statement_list⟩

⟨statement_list⟩  →  ⟨statement_list⟩ ⟨statement⟩
                  |  ε

⟨statement⟩       →  ⟨declaration⟩ *newline*
                  |  ⟨assignment⟩  *newline*
                  |  ⟨print_stmt⟩  *newline*
```

### 2.2 Types

```
⟨type⟩  →  int
        |  char
```

### 2.3 Declaration

```
⟨declaration⟩  →  *id* : ⟨type⟩ = ⟨arith_expr⟩
               |  *id* : ⟨type⟩
```

### 2.4 Assignment

```
⟨assignment⟩  →  *id* ⟨assign_op⟩ ⟨arith_expr⟩

⟨assign_op⟩   →  =
              |  +=
              |  -=
```

### 2.5 Print

```
⟨print_stmt⟩   →  print ( ⟨print_list⟩ )

⟨print_list⟩   →  ⟨print_items⟩
               |  ε

⟨print_items⟩  →  ⟨print_items⟩ , ⟨print_item⟩
               |  ⟨print_item⟩

⟨print_item⟩   →  ⟨arith_expr⟩
               |  *stringlit*
```

### 2.6 Arithmetic expressions

Precedence is built into the nonterminals (no ambiguous overlapping operators).  
`⟨arith_expr⟩` is lowest precedence; `⟨primary⟩` is highest.  
`+` and `-` (binary), and `*` `/` `//` `%`, are **left-associative** (left recursion).  
`**` is **right-associative** (`⟨power⟩ → ⟨primary⟩ ** ⟨factor⟩`).

```
⟨arith_expr⟩  →  ⟨arith_expr⟩ + ⟨term⟩
              |  ⟨arith_expr⟩ - ⟨term⟩
              |  ⟨term⟩

⟨term⟩        →  ⟨term⟩ * ⟨factor⟩
              |  ⟨term⟩ / ⟨factor⟩
              |  ⟨term⟩ // ⟨factor⟩
              |  ⟨term⟩ % ⟨factor⟩
              |  ⟨factor⟩

⟨factor⟩      →  - ⟨factor⟩
              |  ⟨power⟩

⟨power⟩       →  ⟨primary⟩ ** ⟨factor⟩
              |  ⟨primary⟩

⟨primary⟩     →  *intlit*
              |  *charlit*
              |  *id*
              |  ( ⟨arith_expr⟩ )
              |  int  ( ⟨arith_expr⟩ )
              |  char ( ⟨arith_expr⟩ )
```

---

## 3. Operator precedence (summary)

| Level | Operators | Associativity | Nonterminal |
|---|---|---|---|
| Highest | `( )` · `int(…)` · `char(…)` | — | `⟨primary⟩` |
| | `**` | right | `⟨power⟩` |
| | unary `-` | right | `⟨factor⟩` |
| | `*` `/` `//` `%` | left | `⟨term⟩` |
| Lowest | `+` `-` | left | `⟨arith_expr⟩` |

Examples implied by the CFG:

- `10 - 3 - 2` → `(10 - 3) - 2`
- `2 ** 3 ** 2` → `2 ** (3 ** 2)`
- `-2 ** 2` → `-(2 ** 2)`

---

## 4. Semantic notes (not part of the CFG)

The CFG only constrains **syntax**. These rules are enforced later (semantic analysis / execution):

- Variables must be declared before use; types are `int` or `char` only.
- An expression used before its variable has a value is an error.
- Arithmetic yields `int`; a `char` in arithmetic uses its ASCII code.
- `char` variables accept only `char` values (use `char(…)` to convert).
- `char(…)` at run time must be in `0…127`.
- `/` truncates toward zero; `//` floors; `%` follows the dividend’s sign.
- Strings appear only as `print` arguments.

---

## 5. Sample program (accepted by this CFG)

```
x: int = 15
c: char = 'A'
x += 2 * 3
print("x is", x, "and the next char is", char(c + 1))
```

---

## 6. Correspondence with the implementation

| CFG nonterminal | Bison rule in `anaconda.y` |
|---|---|
| `⟨program⟩` | `program` |
| `⟨statement_list⟩` | `statement_list` |
| `⟨statement⟩` | `statement` |
| `⟨type⟩` | `type` |
| `⟨declaration⟩` | `declaration` |
| `⟨assignment⟩` | `assignment` |
| `⟨assign_op⟩` | `assign_op` |
| `⟨print_stmt⟩` | `print_stmt` |
| `⟨print_list⟩` | `print_list` |
| `⟨print_items⟩` | `print_items` |
| `⟨print_item⟩` | `print_item` |
| `⟨arith_expr⟩` | `arith_expr` |
| `⟨term⟩` | `term` |
| `⟨factor⟩` | `factor` |
| `⟨power⟩` | `power` |
| `⟨primary⟩` | `primary` |

The parser also includes an error-recovery production (`error` *newline*) that is **not** part of the language CFG; it only helps report multiple syntax errors.

---

**End of Context-Free Grammar V.1.0**
