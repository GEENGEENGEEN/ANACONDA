/*
 * interp.h - Execution (Phase 4).
 */
#ifndef INTERP_H
#define INTERP_H

#include "ast.h"

/* Run a checked program. Returns 0 on success, 1 after a runtime error. */
int run_program(Node *program);

#endif
