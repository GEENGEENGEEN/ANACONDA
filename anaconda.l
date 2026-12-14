/*
 * anaconda.l - Lexical analyzer (Phase 1) for the Anaconda interpreter.
 *
 * Reads Anaconda source text and turns it into tokens for the parser.
 *
 *   Keywords      int  char  print
 *   Identifiers   letter or _ , then letters, digits or _
 *   Literals      123   0x41   'A'   "text"   (escapes: \n \t \\ \' \" \0)
 *   Operators     + - * / // % **  =  +=  -=  ( ) : ,
 *   Statements    end with NEWLINE (blank lines are skipped)
 *   Comments      # to the end of the line (skipped)
 *
 * Build (Windows):  win_flex --wincompat anaconda.l
 * Build (Linux):    flex anaconda.l
 */

%option noyywrap
%option yylineno
%option nounput
%option noinput

%{
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <errno.h>
#include <limits.h>
#include "anaconda.tab.h"     /* token codes, made by: bison -d anaconda.y */

int tok_line   = 1;   /* line of the token just returned (for messages) */
int lex_errors = 0;   /* number of lexical errors found                 */

static int at_line_start = 1;  /* 1 = no token yet on this line; used to
                                  skip blank lines and avoid empty
                                  statements                            */

/* Record where a token is, for the parser's error messages. */
static void set_line(int line)
{
    tok_line = line;
    yylloc.first_line = yylloc.last_line = line;
}

/* Return a token and remember that this line now has content. */
#define RET(tok) do { set_line(yylineno); at_line_start = 0; return (tok); } while (0)

static void lex_error(const char *msg)
{
    fprintf(stderr, "Lexical error at line %d: %s\n", yylineno, msg);
    lex_errors++;
}

/* Value of one escape sequence such as \n, given the character after '\'.
   Returns -1 if the escape is not supported. */
static int escape_value(char c)
{
    switch (c) {
        case 'n':  return '\n';
        case 't':  return '\t';
        case '0':  return '\0';
        case '\\': return '\\';
        case '\'': return '\'';
        case '"':  return '"';
        default:   return -1;
    }
}

/* Copy the text between the quotes of a string literal, decoding escapes.
   Returns NULL (after reporting) if an escape is invalid. */
static char *decode_string(const char *text, int len)
{
    char *out = malloc(len + 1);
    int i, j = 0;
    for (i = 1; i < len - 1; i++) {          /* skip the two quotes */
        if (text[i] == '\\') {
            int v = escape_value(text[++i]);
            if (v < 0) {
                lex_error("unknown escape sequence in string");
                free(out);
                return NULL;
            }
            out[j++] = (char)v;
        } else {
            out[j++] = text[i];
        }
    }
    out[j] = '\0';
    return out;
}

/* Convert decimal or hex digits to an int. Returns 0 if it is too large. */
static int to_int(const char *text, int base, int *value)
{
    long long v;
    errno = 0;
    v = strtoll(text, NULL, base);
    if (errno == ERANGE || v > INT_MAX) return 0;
    *value = (int)v;
    return 1;
}
%}

DIGIT    [0-9]
HEX      [0-9a-fA-F]
LETTER   [A-Za-z_]
IDENT    {LETTER}({LETTER}|{DIGIT})*

%%

[ \t\r]+                 { /* skip spaces and tabs */ }
"#"[^\n]*                { /* skip comments */ }

\n                       {
                             /* A statement ends at a line break, but only
                                if the line had a token on it. */
                             if (!at_line_start) {
                                 at_line_start = 1;
                                 set_line(yylineno - 1);
                                 return NEWLINE;
                             }
                         }

"int"                    { RET(INT_TYPE); }
"char"                   { RET(CHAR_TYPE); }
"print"                  { RET(PRINT); }

0[xX]{HEX}+              {
                             if (!to_int(yytext + 2, 16, &yylval.ival)) {
                                 lex_error("integer is too large");
                                 RET(LEX_ERROR);
                             }
                             RET(INT_LIT);
                         }

0[xX]                    { lex_error("hex number needs digits after 0x"); RET(LEX_ERROR); }

{DIGIT}+{LETTER}+({LETTER}|{DIGIT})* {
                             lex_error("a name cannot start with a digit");
                             RET(LEX_ERROR);
                         }

{IDENT}                  {
                             yylval.sval = strdup(yytext);
                             RET(IDENT);
                         }

{DIGIT}+                 {
                             if (!to_int(yytext, 10, &yylval.ival)) {
                                 lex_error("integer is too large");
                                 RET(LEX_ERROR);
                             }
                             RET(INT_LIT);
                         }

'([^'\\\n]|\\.)'         {
                             /* one character, or one escape, in quotes */
                             if (yytext[1] == '\\') {
                                 int v = escape_value(yytext[2]);
                                 if (v < 0) {
                                     lex_error("unknown escape sequence in char literal");
                                     RET(LEX_ERROR);
                                 }
                                 yylval.ival = v;
                             } else {
                                 yylval.ival = (unsigned char)yytext[1];
                                 if (yylval.ival > 127) {
                                     lex_error("a char must be an ASCII character");
                                     RET(LEX_ERROR);
                                 }
                             }
                             RET(CHAR_LIT);
                         }

''                       { lex_error("empty char literal ''"); RET(LEX_ERROR); }
'[^'\n]*'                { lex_error("a char literal holds exactly one character (use \" \" for text)"); RET(LEX_ERROR); }
'[^'\n]*                 { lex_error("char literal is missing its closing '"); RET(LEX_ERROR); }

\"([^"\\\n]|\\.)*\"      {
                             char *s = decode_string(yytext, yyleng);
                             if (s == NULL) RET(LEX_ERROR);
                             yylval.sval = s;
                             RET(STRING_LIT);
                         }

\"([^"\\\n]|\\.)*        { lex_error("string is missing its closing \""); RET(LEX_ERROR); }

"+="                     { RET(PLUS_ASSIGN); }
"//"                     { RET(FLOOR_DIV); }
"**"                     { RET(POW); }
"-="                     { RET(MINUS_ASSIGN); }
[-+*/%=():,]             { RET(yytext[0]); }

.                        {
                             char msg[64];
                             snprintf(msg, sizeof msg, "unexpected character '%s'", yytext);
                             lex_error(msg);
                             RET(LEX_ERROR);
                         }

<<EOF>>                  {
                             /* If the last line has no line break, end its
                                statement anyway. */
                             if (!at_line_start) {
                                 at_line_start = 1;
                                 set_line(yylineno);
                                 return NEWLINE;
                             }
                             return 0;
                         }

%%

/* Start reading a file from the beginning again (used by --tokens, which
   shows the tokens first and then parses the same file). */
void lex_reset(FILE *f)
{
    yyin = f;
    yyrestart(f);
    yylineno = 1;
    at_line_start = 1;
    tok_line = 1;
    lex_errors = 0;
}
