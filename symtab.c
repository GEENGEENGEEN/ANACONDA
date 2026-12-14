/*
 * symtab.c - Symbol table, kept as a growable array in declaration order.
 *
 * Programs are short, so a linear search is fast enough and keeps the
 * table easy to print and explain.
 */
#include <stdlib.h>
#include <string.h>
#include "symtab.h"

static Symbol *table    = NULL;
static int     count    = 0;
static int     capacity = 0;

Symbol *sym_lookup(const char *name)
{
    int i;
    for (i = 0; i < count; i++)
        if (strcmp(table[i].name, name) == 0)
            return &table[i];
    return NULL;
}

Symbol *sym_insert(const char *name, Type type, int line)
{
    Symbol *s;
    if (count == capacity) {
        capacity = capacity ? capacity * 2 : 16;
        table = realloc(table, capacity * sizeof(Symbol));
        if (table == NULL) {
            fprintf(stderr, "Out of memory\n");
            exit(1);
        }
    }
    s = &table[count++];
    s->name      = strdup(name);
    s->type      = type;
    s->decl_line = line;
    s->assigned  = 0;
    s->has_value = 0;
    s->value     = 0;
    return s;
}

void sym_reset_values(void)
{
    int i;
    for (i = 0; i < count; i++) {
        table[i].has_value = 0;
        table[i].value = 0;
    }
}

static void print_value(FILE *out, Symbol *s)
{
    if (!s->has_value) {
        fprintf(out, "(no value)");
    } else if (s->type == T_CHAR) {
        if (s->value >= 32 && s->value < 127)
            fprintf(out, "'%c' (ASCII %d)", s->value, s->value);
        else
            fprintf(out, "(ASCII %d)", s->value);
    } else {
        fprintf(out, "%d", s->value);
    }
}

void sym_print(FILE *out)
{
    int i;
    fprintf(out, "%-16s %-6s %-9s %s\n", "NAME", "TYPE", "DECLARED", "VALUE");
    fprintf(out, "%-16s %-6s %-9s %s\n", "----", "----", "--------", "-----");
    for (i = 0; i < count; i++) {
        char line[16];
        snprintf(line, sizeof line, "line %d", table[i].decl_line);
        fprintf(out, "%-16s %-6s %-9s ", table[i].name, type_name(table[i].type), line);
        print_value(out, &table[i]);
        fprintf(out, "\n");
    }
    if (count == 0)
        fprintf(out, "(no variables)\n");
}

void sym_free(void)
{
    int i;
    for (i = 0; i < count; i++)
        free(table[i].name);
    free(table);
    table = NULL;
    count = capacity = 0;
}
