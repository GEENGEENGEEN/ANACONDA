/*
 * ast.h - Syntax tree for the Anaconda interpreter.
 *
 * Phase 2 (the parser) builds one Node per statement and per piece of an
 * expression. Phase 3 (semantic analysis) fills in each expression's type.
 * Phase 4 (execution) walks the tree and runs it.
 */
#ifndef AST_H
#define AST_H

#include <stdio.h>

typedef enum {
    T_INT,              /* whole number                                   */
    T_CHAR,             /* single ASCII character, stored as its code     */
    T_ERROR             /* type of an expression that has a semantic error */
} Type;

/* Operator codes for N_BINOP. One-character operators use the character
   itself ('+', '-', '*', '/', '%'); the two-character ones use these. */
#define OP_FLOOR_DIV 'F'    /* //  */
#define OP_POW       'P'    /* **  */

typedef enum {
    /* expressions */
    N_INT_LIT,          /* 15, 0x41                     ival             */
    N_CHAR_LIT,         /* 'A'                          ival (ASCII code)*/
    N_VAR,              /* x                            name             */
    N_BINOP,            /* a + b  (+ - * / // % **)     op, left, right  */
    N_NEG,              /* -a                           left             */
    N_CAST,             /* int(a), char(a)              vtype, left      */
    /* statements */
    N_DECL,             /* x: int = expr                name, vtype, left (may be NULL) */
    N_ASSIGN,           /* x = expr, x += e, x -= e     name, op ('=' '+' '-'), left    */
    N_PRINT,            /* print(item, item, ...)       left = first item               */
    /* print item */
    N_STRING            /* "text"                       name = the text  */
} NodeKind;

typedef struct Node {
    NodeKind     kind;
    int          line;      /* source line, for error messages          */
    Type         type;      /* expression type, set by semantic analysis */
    Type         vtype;     /* declared type (N_DECL) or target (N_CAST) */
    int          ival;      /* literal value                             */
    char         op;        /* operator                                  */
    char        *name;      /* variable name, or string text             */
    struct Node *left;      /* first child                               */
    struct Node *right;     /* second child (N_BINOP only)               */
    struct Node *next;      /* next statement, or next print item        */
} Node;

/* Constructors, used by the parser's actions */
Node *new_int(int value, int line);
Node *new_char(int value, int line);
Node *new_var(char *name, int line);
Node *new_binop(char op, Node *left, Node *right, int line);
Node *new_neg(Node *operand, int line);
Node *new_cast(Type target, Node *operand, int line);
Node *new_decl(char *name, Type type, Node *init, int line);
Node *new_assign(char *name, char op, Node *value, int line);
Node *new_print(Node *items, int line);
Node *new_string(char *text, int line);

/* Add node to the end of a list linked by next. Either may be NULL. */
Node *append(Node *list, Node *node);

const char *type_name(Type t);
const char *op_text(char op);        /* "+", "//", "**", ... */
void print_tree(FILE *out, Node *program);
void free_tree(Node *node);

#endif
