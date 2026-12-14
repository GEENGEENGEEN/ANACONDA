/*
 * ast.c - Building, printing and freeing the syntax tree.
 */
#include <stdlib.h>
#include <string.h>
#include "ast.h"

static Node *new_node(NodeKind kind, int line)
{
    Node *n = calloc(1, sizeof(Node));
    if (n == NULL) {
        fprintf(stderr, "Out of memory\n");
        exit(1);
    }
    n->kind = kind;
    n->line = line;
    n->type = T_ERROR;          /* unknown until semantic analysis */
    return n;
}

Node *new_int(int value, int line)
{
    Node *n = new_node(N_INT_LIT, line);
    n->ival = value;
    return n;
}

Node *new_char(int value, int line)
{
    Node *n = new_node(N_CHAR_LIT, line);
    n->ival = value;
    return n;
}

Node *new_var(char *name, int line)
{
    Node *n = new_node(N_VAR, line);
    n->name = name;
    return n;
}

Node *new_binop(char op, Node *left, Node *right, int line)
{
    Node *n = new_node(N_BINOP, line);
    n->op = op;
    n->left = left;
    n->right = right;
    return n;
}

Node *new_neg(Node *operand, int line)
{
    Node *n = new_node(N_NEG, line);
    n->left = operand;
    return n;
}

Node *new_cast(Type target, Node *operand, int line)
{
    Node *n = new_node(N_CAST, line);
    n->vtype = target;
    n->left = operand;
    return n;
}

Node *new_decl(char *name, Type type, Node *init, int line)
{
    Node *n = new_node(N_DECL, line);
    n->name = name;
    n->vtype = type;
    n->left = init;
    return n;
}

Node *new_assign(char *name, char op, Node *value, int line)
{
    Node *n = new_node(N_ASSIGN, line);
    n->name = name;
    n->op = op;
    n->left = value;
    return n;
}

Node *new_print(Node *items, int line)
{
    Node *n = new_node(N_PRINT, line);
    n->left = items;
    return n;
}

Node *new_string(char *text, int line)
{
    Node *n = new_node(N_STRING, line);
    n->name = text;
    return n;
}

Node *append(Node *list, Node *node)
{
    Node *p;
    if (node == NULL) return list;
    if (list == NULL) return node;
    for (p = list; p->next != NULL; p = p->next)
        ;
    p->next = node;
    return list;
}

const char *type_name(Type t)
{
    switch (t) {
        case T_INT:  return "int";
        case T_CHAR: return "char";
        default:     return "?";
    }
}

const char *op_text(char op)
{
    static char one[2];
    switch (op) {
        case OP_FLOOR_DIV: return "//";
        case OP_POW:       return "**";
    }
    one[0] = op;
    one[1] = '\0';
    return one;
}

/* ---------- Printing the tree (used by --tree) ---------- */

static void print_char(FILE *out, int c)
{
    switch (c) {
        case '\n': fprintf(out, "'\\n'"); break;
        case '\t': fprintf(out, "'\\t'"); break;
        case '\0': fprintf(out, "'\\0'"); break;
        default:
            if (c >= 32 && c < 127) fprintf(out, "'%c'", c);
            else                    fprintf(out, "(ASCII %d)", c);
    }
}

/* Print one node's label, without its children. */
static void print_label(FILE *out, Node *n)
{
    switch (n->kind) {
        case N_INT_LIT:  fprintf(out, "Int %d", n->ival); break;
        case N_CHAR_LIT: fprintf(out, "Char "); print_char(out, n->ival); break;
        case N_VAR:      fprintf(out, "Variable %s", n->name); break;
        case N_BINOP:    fprintf(out, "Operator %s", op_text(n->op)); break;
        case N_NEG:      fprintf(out, "Negate -"); break;
        case N_CAST:     fprintf(out, "Convert to %s", type_name(n->vtype)); break;
        case N_STRING:   fprintf(out, "String \"%s\"", n->name); break;
        case N_DECL:
            fprintf(out, "Declaration %s : %s", n->name, type_name(n->vtype));
            break;
        case N_ASSIGN:
            if (n->op == '=') fprintf(out, "Assignment %s =", n->name);
            else              fprintf(out, "Assignment %s %c=", n->name, n->op);
            break;
        case N_PRINT:    fprintf(out, "Print"); break;
    }
    if (n->kind == N_DECL || n->kind == N_ASSIGN || n->kind == N_PRINT)
        fprintf(out, "   [line %d]", n->line);
    fprintf(out, "\n");
}

/* Collect a node's children into kids[], return how many. */
static int children(Node *n, Node *kids[], int max)
{
    int k = 0;
    Node *p;
    switch (n->kind) {
        case N_BINOP:
            kids[k++] = n->left;
            kids[k++] = n->right;
            break;
        case N_NEG: case N_CAST: case N_ASSIGN:
            kids[k++] = n->left;
            break;
        case N_DECL:
            if (n->left) kids[k++] = n->left;
            break;
        case N_PRINT:
            for (p = n->left; p != NULL && k < max; p = p->next)
                kids[k++] = p;
            break;
        default:
            break;
    }
    return k;
}

/* Draw the tree with plain ASCII so it shows correctly in any console:
 *   +-- child
 *   |   `-- grandchild
 *   `-- last child                                                     */
static void print_subtree(FILE *out, Node *n, const char *prefix, int last)
{
    Node *kids[64];
    char next_prefix[512];
    int i, k;

    fprintf(out, "%s%s", prefix, last ? "`-- " : "+-- ");
    print_label(out, n);

    snprintf(next_prefix, sizeof next_prefix, "%s%s", prefix, last ? "    " : "|   ");
    k = children(n, kids, 64);
    for (i = 0; i < k; i++)
        print_subtree(out, kids[i], next_prefix, i == k - 1);
}

void print_tree(FILE *out, Node *program)
{
    Node *s;
    fprintf(out, "Program\n");
    for (s = program; s != NULL; s = s->next)
        print_subtree(out, s, "", s->next == NULL);
}

void free_tree(Node *n)
{
    while (n != NULL) {
        Node *next = n->next;
        free_tree(n->left);
        free_tree(n->right);
        free(n->name);
        free(n);
        n = next;
    }
}
