/*
 * symtab.h - Symbol table: every declared variable's name, type and value.
 *
 * Phase 3 (semantic analysis) adds each variable when it is declared.
 * Phase 4 (execution) stores and reads values here.
 */
#ifndef SYMTAB_H
#define SYMTAB_H

#include <stdio.h>
#include "ast.h"

typedef struct {
    char *name;
    Type  type;
    int   decl_line;    /* line of the declaration                     */
    int   assigned;     /* semantic analysis: has a value been given?  */
    int   has_value;    /* execution: does value hold a real value?    */
    int   value;        /* current value (a char holds its ASCII code) */
} Symbol;

Symbol *sym_lookup(const char *name);                    /* NULL if absent */
Symbol *sym_insert(const char *name, Type type, int line);
void    sym_reset_values(void);   /* clear values before execution */
void    sym_print(FILE *out);
void    sym_free(void);

#endif
