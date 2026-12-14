/*
 * semantic.c - Semantic analyzer (Phase 3) for the Anaconda interpreter.
 *
 * A program can follow the grammar and still make no sense, for example
 * using a variable that was never declared. This phase walks the syntax
 * tree in order, builds the symbol table, works out the type of every
 * expression, and reports every mistake it finds before anything runs.
 *
 * Type rules
 *   'A' is a char, 15 and 0x41 are ints.
 *   Arithmetic (+ - * / // % ** and unary -) always gives an int. A char used
 *   in arithmetic counts as its ASCII code, so 'A' + 1 is 66.
 *   An int variable accepts an int or a char (the char's ASCII code).
 *   A char variable accepts only a char. To turn an int into a char,
 *   convert it with char(...), e.g.  c = char(c + 1).
 *   int(x) gives an int; char(x) gives a char (checked to be 0-127 when
 *   the program runs).
 */
#include <stdarg.h>
#include "semantic.h"
#include "symtab.h"

int semantic_errors = 0;

static void sem_error(int line, const char *fmt, ...)
{
    va_list args;
    fprintf(stderr, "Semantic error at line %d: ", line);
    va_start(args, fmt);
    vfprintf(stderr, fmt, args);
    va_end(args);
    fprintf(stderr, "\n");
    semantic_errors++;
}

/* Can a value of type 'value' be stored in a variable of type 'var'? */
static int can_store(Type var, Type value)
{
    return var == value || (var == T_INT && value == T_CHAR);
}

/* Work out (and record) the type of an expression. */
static Type check_expr(Node *e)
{
    Symbol *s;
    Type l, r;

    switch (e->kind) {
        case N_INT_LIT:
            e->type = T_INT;
            break;

        case N_CHAR_LIT:
            e->type = T_CHAR;
            break;

        case N_VAR:
            s = sym_lookup(e->name);
            if (s == NULL) {
                sem_error(e->line, "variable '%s' is not declared", e->name);
                e->type = T_ERROR;
            } else {
                if (!s->assigned)
                    sem_error(e->line, "variable '%s' is used before it is given a value",
                              e->name);
                e->type = s->type;
            }
            break;

        case N_BINOP:
            l = check_expr(e->left);
            r = check_expr(e->right);
            e->type = (l == T_ERROR || r == T_ERROR) ? T_ERROR : T_INT;
            break;

        case N_NEG:
            l = check_expr(e->left);
            e->type = (l == T_ERROR) ? T_ERROR : T_INT;
            break;

        case N_CAST:
            l = check_expr(e->left);
            e->type = (l == T_ERROR) ? T_ERROR : e->vtype;
            break;

        default:
            e->type = T_ERROR;
    }
    return e->type;
}

static void check_decl(Node *d)
{
    Symbol *old = sym_lookup(d->name);
    Type t = T_ERROR;

    /* Check the value first, so  x: int = x + 1  reports x as undeclared. */
    if (d->left != NULL)
        t = check_expr(d->left);

    if (old != NULL) {
        sem_error(d->line, "variable '%s' is already declared at line %d",
                  d->name, old->decl_line);
        return;
    }

    if (d->left != NULL && t != T_ERROR && !can_store(d->vtype, t))
        sem_error(d->line, "cannot store an %s value in %s variable '%s' (convert it with %s(...))",
                  type_name(t), type_name(d->vtype), d->name, type_name(d->vtype));

    sym_insert(d->name, d->vtype, d->line)->assigned = (d->left != NULL);
}

static void check_assign(Node *a)
{
    Symbol *s = sym_lookup(a->name);
    Type t = check_expr(a->left);

    if (s == NULL) {
        sem_error(a->line, "variable '%s' is not declared", a->name);
        return;
    }

    if (a->op == '=') {
        if (t != T_ERROR && !can_store(s->type, t))
            sem_error(a->line, "cannot store an %s value in %s variable '%s' (convert it with %s(...))",
                      type_name(t), type_name(s->type), a->name, type_name(s->type));
    } else {
        /* x += e  means  x = x + e : x needs a value, and the result is an int */
        if (!s->assigned)
            sem_error(a->line, "variable '%s' is used before it is given a value", a->name);
        if (s->type == T_CHAR)
            sem_error(a->line, "'%s %c=' gives an int, which cannot be stored in char variable '%s' "
                      "(write %s = char(%s %c ...))",
                      a->name, a->op, a->name, a->name, a->name, a->op);
    }
    s->assigned = 1;
}

static void check_print(Node *p)
{
    Node *item;
    for (item = p->left; item != NULL; item = item->next)
        if (item->kind != N_STRING)
            check_expr(item);
}

int check_program(Node *program)
{
    Node *s;
    for (s = program; s != NULL; s = s->next) {
        switch (s->kind) {
            case N_DECL:   check_decl(s);   break;
            case N_ASSIGN: check_assign(s); break;
            case N_PRINT:  check_print(s);  break;
            default:       break;
        }
    }
    return semantic_errors;
}
