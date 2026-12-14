# Builds the Anaconda interpreter on Linux / WSL / macOS.
#   make         build ./anaconda
#   make test    build and run every test program
#   make clean   remove generated files

CC      = gcc
CFLAGS  = -Wall -Wextra
SOURCES = anaconda.tab.c lex.yy.c ast.c symtab.c semantic.c interp.c main.c

anaconda: $(SOURCES) ast.h symtab.h semantic.h interp.h
	$(CC) $(CFLAGS) -o $@ $(SOURCES)

anaconda.tab.c anaconda.tab.h: anaconda.y
	bison -d anaconda.y

lex.yy.c: anaconda.l anaconda.tab.h
	flex anaconda.l

test: anaconda
	./run_tests.sh

clean:
	rm -f anaconda anaconda.exe anaconda.tab.c anaconda.tab.h lex.yy.c tests/*.actual

.PHONY: test clean
