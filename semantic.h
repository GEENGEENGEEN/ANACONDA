/*
 * semantic.h - Semantic analyzer (Phase 3).
 */
#ifndef SEMANTIC_H
#define SEMANTIC_H

#include "ast.h"

extern int semantic_errors;

/* Check the whole program and fill in the symbol table.
   Returns the number of semantic errors found. */
int check_program(Node *program);

#endif
