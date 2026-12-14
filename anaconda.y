/*
 * anaconda.y - Syntax analyzer (Phase 2) for the Anaconda interpreter.
 *
 * Checks that the tokens from the lexer follow Anaconda's grammar and
 * builds a syntax tree for semantic analysis and execution.
 *
 * Every rule here has the same name as a nonterminal in the final CFG
 * (CONTEXT FREE GRAMMAR V.1.0), so the paper and the code can be read
 * side by side.
 *
 * The arithmetic rules are the non-ambiguous grammar from the Yacc
 * Expression Solver: one rule per precedence level (arith_expr, term,
 * factor, power, primary), left recursion for left-to-right grouping,
 * right recursion for **. No %left / %right declarations are used.
 *
 * Build (Windows):  win_bison -d anaconda.y
 * Build (Linux):    bison -d anaconda.y
 */

%code requires {
#include "ast.h"
}

%{
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "ast.h"

int  yylex(void);
void yyerror(const char *msg);

Node *program_root  = NULL;   /* the whole program, set when parsing ends */
int   syntax_errors = 0;
%}

%define parse.error verbose
%define parse.lac full          /* exact "expecting ..." lists in error messages */
%locations

%union {
    int   ival;
    char *sval;
    Node *node;
    Type  type;
}

/* Tokens. The quoted names are used in error messages. */
%token          INT_TYPE     "int"
%token          CHAR_TYPE    "char"
%token          PRINT        "print"
%token <sval>   IDENT        "variable name"
%token <ival>   INT_LIT      "integer"
%token <ival>   CHAR_LIT     "character"
%token <sval>   STRING_LIT   "string"
%token          PLUS_ASSIGN  "+="
%token          MINUS_ASSIGN "-="
%token          FLOOR_DIV    "//"
%token          POW          "**"
%token          NEWLINE      "end of line"
%token          LEX_ERROR    "invalid token"

%type <node> statement_list statement declaration assignment print_stmt
%type <node> print_list print_items print_item
%type <node> arith_expr term factor power primary
%type <type> type
%type <ival> assign_op

/* Free names and subtrees that error recovery throws away. */
%destructor { free($$); }      <sval>
%destructor { free_tree($$); } <node>

%start program

%%

/* ---------- Production for the program ---------- */

program
    : statement_list                { program_root = $1; }
    ;

statement_list
    : statement_list statement      { $$ = append($1, $2); }
    | %empty                        { $$ = NULL; }
    ;

statement
    : declaration NEWLINE           { $$ = $1; }
    | assignment NEWLINE            { $$ = $1; }
    | print_stmt NEWLINE            { $$ = $1; }
    | error NEWLINE                 { $$ = NULL; yyerrok; }   /* error recovery: skip a bad line,
                                                                  keep checking the rest */
    ;

/* ---------- Production for data types ---------- */

type
    : INT_TYPE                      { $$ = T_INT; }
    | CHAR_TYPE                     { $$ = T_CHAR; }
    ;

/* ---------- Production for variable declaration ---------- */

declaration
    : IDENT ':' type '=' arith_expr { $$ = new_decl($1, $3, $5,   @1.first_line); }
    | IDENT ':' type                { $$ = new_decl($1, $3, NULL, @1.first_line); }
    ;

/* ---------- Production for variable assignment ---------- */

assignment
    : IDENT assign_op arith_expr    { $$ = new_assign($1, (char)$2, $3, @1.first_line); }
    ;

assign_op
    : '='                           { $$ = '='; }
    | PLUS_ASSIGN                   { $$ = '+'; }
    | MINUS_ASSIGN                  { $$ = '-'; }
    ;

/* ---------- Production for output ---------- */

print_stmt
    : PRINT '(' print_list ')'      { $$ = new_print($3, @1.first_line); }
    ;

print_list
    : print_items                   { $$ = $1; }
    | %empty                        { $$ = NULL; }
    ;

print_items
    : print_items ',' print_item    { $$ = append($1, $3); }
    | print_item                    { $$ = $1; }
    ;

print_item
    : arith_expr                    { $$ = $1; }
    | STRING_LIT                    { $$ = new_string($1, @1.first_line); }
    ;

/* ---------- Production for arithmetic expressions ---------- */
/*            (lowest precedence first)                        */

arith_expr
    : arith_expr '+' term           { $$ = new_binop('+', $1, $3, @2.first_line); }
    | arith_expr '-' term           { $$ = new_binop('-', $1, $3, @2.first_line); }
    | term                          { $$ = $1; }
    ;

term
    : term '*' factor               { $$ = new_binop('*', $1, $3, @2.first_line); }
    | term '/' factor               { $$ = new_binop('/', $1, $3, @2.first_line); }
    | term FLOOR_DIV factor         { $$ = new_binop(OP_FLOOR_DIV, $1, $3, @2.first_line); }
    | term '%' factor               { $$ = new_binop('%', $1, $3, @2.first_line); }
    | factor                        { $$ = $1; }
    ;

factor
    : '-' factor                    { $$ = new_neg($2, @1.first_line); }
    | power                         { $$ = $1; }
    ;

power
    : primary POW factor            { $$ = new_binop(OP_POW, $1, $3, @2.first_line); }
    | primary                       { $$ = $1; }
    ;

primary
    : INT_LIT                       { $$ = new_int($1,  @1.first_line); }
    | CHAR_LIT                      { $$ = new_char($1, @1.first_line); }
    | IDENT                         { $$ = new_var($1,  @1.first_line); }
    | '(' arith_expr ')'            { $$ = $2; }
    | INT_TYPE '(' arith_expr ')'   { $$ = new_cast(T_INT,  $3, @1.first_line); }
    | CHAR_TYPE '(' arith_expr ')'  { $$ = new_cast(T_CHAR, $3, @1.first_line); }
    ;

%%

void yyerror(const char *msg)
{
    const char *prefix = "syntax error, ";

    /* The lexer already reported this one; don't report it twice. */
    if (yychar == LEX_ERROR)
        return;

    if (strncmp(msg, prefix, strlen(prefix)) == 0)
        msg += strlen(prefix);
    fprintf(stderr, "Syntax error at line %d: %s\n", yylloc.first_line, msg);
    syntax_errors++;
}
