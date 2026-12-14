/*
 * interp.c - Execution (Phase 4) for the Anaconda interpreter.
 *
 * Walks the checked syntax tree statement by statement and runs it.
 * Values are computed in long long and then checked, so a result that
 * does not fit in an int is reported instead of silently wrapping.
 *
 * Errors that can only be found while running (division by zero,
 * overflow, char(...) out of range) stop the program with the line number.
 */
#include <stdio.h>
#include <stdlib.h>
#include <limits.h>
#include <setjmp.h>
#include "interp.h"
#include "symtab.h"

static jmp_buf on_error;   /* where to jump back to after a runtime error */

static void runtime_error(int line, const char *msg)
{
    fflush(stdout);
    fprintf(stderr, "Runtime error at line %d: %s\n", line, msg);
    longjmp(on_error, 1);
}

static int fit_int(long long v, int line)
{
    if (v < INT_MIN || v > INT_MAX)
        runtime_error(line, "integer overflow (result does not fit in an int)");
    return (int)v;
}

/* base ** exp for whole numbers, with overflow and negative-exponent checks. */
static int power(long long base, long long exp, int line)
{
    long long result = 1;

    if (exp < 0)
        runtime_error(line, "negative exponent (the result would not be a whole number)");
    if (base == 0)  return exp == 0 ? 1 : 0;
    if (base == 1)  return 1;
    if (base == -1) return (exp % 2 == 0) ? 1 : -1;

    /* |base| >= 2, so an overflow is reached within 32 steps at most */
    while (exp-- > 0)
        result = fit_int(result * base, line);
    return (int)result;
}

/* Compute the value of an expression. */
static int eval(Node *e)
{
    long long a, b;

    switch (e->kind) {
        case N_INT_LIT:
        case N_CHAR_LIT:
            return e->ival;

        case N_VAR:
            return sym_lookup(e->name)->value;   /* checked in phase 3 */

        case N_NEG:
            return fit_int(-(long long)eval(e->left), e->line);

        case N_CAST:
            a = eval(e->left);
            if (e->vtype == T_CHAR && (a < 0 || a > 127)) {
                char msg[80];
                snprintf(msg, sizeof msg,
                         "char(%d) is out of range (a char must be 0 to 127)", (int)a);
                runtime_error(e->line, msg);
            }
            return (int)a;

        case N_BINOP:
            a = eval(e->left);
            b = eval(e->right);
            switch (e->op) {
                case '+': return fit_int(a + b, e->line);
                case '-': return fit_int(a - b, e->line);
                case '*': return fit_int(a * b, e->line);
                case '/':
                    if (b == 0) runtime_error(e->line, "division by zero");
                    return fit_int(a / b, e->line);     /* rounds toward zero */
                case OP_FLOOR_DIV: {                    /* rounds down */
                    long long q;
                    if (b == 0) runtime_error(e->line, "division by zero");
                    q = a / b;
                    if (a % b != 0 && ((a < 0) != (b < 0)))
                        q--;
                    return fit_int(q, e->line);
                }
                case '%':                               /* sign follows the left side */
                    if (b == 0) runtime_error(e->line, "modulo by zero");
                    return fit_int(a % b, e->line);
                case OP_POW:
                    return power(a, b, e->line);
            }
            break;

        default:
            break;
    }
    return 0;
}

static void print_value(int value, Type type)
{
    if (type == T_CHAR) putchar(value);   /* a char prints as its character */
    else                printf("%d", value);
}

static void exec_print(Node *p)
{
    int values[256];
    Node *item;
    int i = 0;

    /* Evaluate every item first, so an error prints nothing for this line. */
    for (item = p->left; item != NULL && i < 256; item = item->next, i++)
        if (item->kind != N_STRING)
            values[i] = eval(item);

    i = 0;
    for (item = p->left; item != NULL && i < 256; item = item->next, i++) {
        if (i > 0) putchar(' ');          /* items are separated by a space */
        if (item->kind == N_STRING) fputs(item->name, stdout);
        else                        print_value(values[i], item->type);
    }
    putchar('\n');
}

static void exec_stmt(Node *s)
{
    Symbol *sym;
    int v;

    switch (s->kind) {
        case N_DECL:
            sym = sym_lookup(s->name);
            if (s->left != NULL) {
                sym->value = eval(s->left);
                sym->has_value = 1;
            }
            break;

        case N_ASSIGN:
            sym = sym_lookup(s->name);
            v = eval(s->left);
            if (s->op == '+')      v = fit_int((long long)sym->value + v, s->line);
            else if (s->op == '-') v = fit_int((long long)sym->value - v, s->line);
            sym->value = v;
            sym->has_value = 1;
            break;

        case N_PRINT:
            exec_print(s);
            break;

        default:
            break;
    }
}

int run_program(Node *program)
{
    Node *s;

    sym_reset_values();
    if (setjmp(on_error) != 0)
        return 1;                          /* a runtime error happened */

    for (s = program; s != NULL; s = s->next)
        exec_stmt(s);
    fflush(stdout);
    return 0;
}
