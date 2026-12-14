/*
 * main.c - The Anaconda interpreter: runs the four phases in order.
 *
 *   Phase 1  Lexical analysis   anaconda.l   text   -> tokens
 *   Phase 2  Syntax analysis    anaconda.y   tokens -> syntax tree
 *   Phase 3  Semantic analysis  semantic.c   tree   -> checked tree + symbol table
 *   Phase 4  Execution          interp.c     checked tree -> output
 *
 * A phase only starts if the phases before it found no errors, so a
 * program with a mistake anywhere never runs halfway.
 *
 * Usage:  anaconda [options] program.ana
 *   (no options)   run the program
 *   --tokens       also show the token stream (phase 1)
 *   --tree         also show the syntax tree (phase 2)
 *   --symbols      also show the symbol table (phases 3 and 4)
 *   --phases       show all of the above
 * With no file, the program is read from the keyboard until end of file
 * (Ctrl+Z then Enter on Windows, Ctrl+D on Linux).
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "ast.h"
#include "anaconda.tab.h"
#include "symtab.h"
#include "semantic.h"
#include "interp.h"

/* from the lexer (anaconda.l) */
extern FILE *yyin;
extern char *yytext;
extern int   tok_line;
extern int   lex_errors;
int  yylex(void);
void lex_reset(FILE *f);

/* from the parser (anaconda.y) */
extern Node *program_root;
extern int   syntax_errors;

static FILE *src = NULL;

/* Free everything and close the input before leaving. */
static int finish(int code)
{
    free_tree(program_root);
    program_root = NULL;
    sym_free();
    if (src != NULL && src != stdin) fclose(src);
    return code;
}

static void heading(const char *title)
{
    printf("\n=== %s ===\n", title);
}

static const char *token_name(int tok)
{
    static char other[16];
    switch (tok) {
        case INT_TYPE:     return "INT_TYPE";
        case CHAR_TYPE:    return "CHAR_TYPE";
        case PRINT:        return "PRINT";
        case IDENT:        return "IDENT";
        case INT_LIT:      return "INT_LIT";
        case CHAR_LIT:     return "CHAR_LIT";
        case STRING_LIT:   return "STRING_LIT";
        case PLUS_ASSIGN:  return "PLUS_ASSIGN";
        case MINUS_ASSIGN: return "MINUS_ASSIGN";
        case FLOOR_DIV:    return "FLOOR_DIV";
        case POW:          return "POW";
        case NEWLINE:      return "NEWLINE";
        case LEX_ERROR:    return "LEX_ERROR";
        case '+': return "PLUS";
        case '-': return "MINUS";
        case '*': return "TIMES";
        case '/': return "DIVIDE";
        case '%': return "MOD";
        case '=': return "ASSIGN";
        case '(': return "LPAREN";
        case ')': return "RPAREN";
        case ':': return "COLON";
        case ',': return "COMMA";
    }
    snprintf(other, sizeof other, "'%c'", tok);
    return other;
}

/* Phase 1 on its own: print every token. Returns the number of tokens. */
static int dump_tokens(void)
{
    int tok, count = 0;

    printf("%-6s %-14s %s\n", "LINE", "TOKEN", "LEXEME / VALUE");
    printf("%-6s %-14s %s\n", "----", "-----", "--------------");
    while ((tok = yylex()) != 0) {
        count++;
        printf("%-6d %-14s ", tok_line, token_name(tok));
        switch (tok) {
            case IDENT:
                printf("%s", yylval.sval);
                free(yylval.sval);
                break;
            case INT_LIT:
                printf("%d", yylval.ival);
                break;
            case CHAR_LIT:
                if (yylval.ival >= 32 && yylval.ival < 127)
                    printf("'%c'  (ASCII %d)", yylval.ival, yylval.ival);
                else
                    printf("(ASCII %d)", yylval.ival);
                break;
            case STRING_LIT:
                printf("\"%s\"", yylval.sval);
                free(yylval.sval);
                break;
            case NEWLINE:
            case LEX_ERROR:
                break;
            default:
                printf("%s", yytext);
        }
        printf("\n");
    }
    printf("(%d tokens)\n", count);
    return count;
}

static void usage(const char *prog)
{
    fprintf(stderr,
        "Usage: %s [options] [program.ana]\n"
        "  (no options)   run the program\n"
        "  --tokens       also show the token stream      (phase 1)\n"
        "  --tree         also show the syntax tree       (phase 2)\n"
        "  --symbols      also show the symbol table      (phases 3 and 4)\n"
        "  --phases       show all of the above\n"
        "With no file, the program is read from the keyboard until end of file.\n",
        prog);
}

int main(int argc, char *argv[])
{
    int show_tokens = 0, show_tree = 0, show_symbols = 0;
    const char *path = NULL;
    int i, failed;

    src = stdin;

    for (i = 1; i < argc; i++) {
        if      (strcmp(argv[i], "--tokens")  == 0) show_tokens = 1;
        else if (strcmp(argv[i], "--tree")    == 0) show_tree = 1;
        else if (strcmp(argv[i], "--symbols") == 0) show_symbols = 1;
        else if (strcmp(argv[i], "--phases")  == 0) show_tokens = show_tree = show_symbols = 1;
        else if (strcmp(argv[i], "--help") == 0 || strcmp(argv[i], "-h") == 0) {
            usage(argv[0]);
            return 0;
        }
        else if (argv[i][0] == '-') {
            fprintf(stderr, "Unknown option: %s\n", argv[i]);
            usage(argv[0]);
            return 1;
        }
        else if (path == NULL) path = argv[i];
        else {
            usage(argv[0]);
            return 1;
        }
    }

    if (path != NULL) {
        src = fopen(path, "r");
        if (src == NULL) {
            perror(path);
            return 1;
        }
    } else if (show_tokens) {
        fprintf(stderr, "--tokens and --phases need a file name\n");
        return 1;
    }
    yyin = src;

    /* ---------- Phase 1: Lexical analysis (shown on its own) ---------- */
    if (show_tokens) {
        heading("Phase 1: Lexical analysis (tokens)");
        dump_tokens();
        fflush(stdout);
        if (lex_errors > 0) {
            fprintf(stderr, "%d lexical error(s). The program was not run.\n", lex_errors);
            return finish(1);
        }
        rewind(src);
        lex_reset(src);      /* read the file again, this time for the parser */
    }

    /* ---------- Phase 2: Syntax analysis (the parser calls the lexer) ---------- */
    yyparse();
    if (lex_errors + syntax_errors > 0) {
        fprintf(stderr, "%d error(s). The program was not run.\n", lex_errors + syntax_errors);
        return finish(1);
    }
    if (show_tree) {
        heading("Phase 2: Syntax analysis (syntax tree)");
        print_tree(stdout, program_root);
    }

    /* ---------- Phase 3: Semantic analysis ---------- */
    if (show_tokens || show_tree || show_symbols)
        heading("Phase 3: Semantic analysis");
    fflush(stdout);
    if (check_program(program_root) > 0) {
        fprintf(stderr, "%d error(s). The program was not run.\n", semantic_errors);
        return finish(1);
    }
    if (show_tokens || show_tree || show_symbols)
        printf("No errors: every variable is declared, has a value, and has the right type.\n");

    /* ---------- Phase 4: Execution ---------- */
    if (show_tokens || show_tree || show_symbols)
        heading("Phase 4: Execution (program output)");
    fflush(stdout);
    failed = run_program(program_root);

    if (show_symbols) {
        heading("Symbol table (after execution)");
        sym_print(stdout);
    }

    return finish(failed ? 1 : 0);
}
