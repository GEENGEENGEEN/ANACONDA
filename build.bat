@echo off
rem Builds anaconda.exe with WinFlexBison and GCC (MinGW).
rem Run from this folder:  build.bat

echo [1/3] Bison: anaconda.y -^> anaconda.tab.c, anaconda.tab.h
win_bison -d anaconda.y || goto :error

echo [2/3] Flex: anaconda.l -^> lex.yy.c
win_flex --wincompat anaconda.l || goto :error

echo [3/3] GCC: compiling anaconda.exe
gcc -o anaconda.exe anaconda.tab.c lex.yy.c ast.c symtab.c semantic.c interp.c main.c || goto :error

echo.
echo Done. Try:  anaconda.exe tests\sample.ana
echo        or:  anaconda.exe --phases tests\sample.ana
goto :eof

:error
echo.
echo Build failed. Check that win_bison, win_flex and gcc are on your PATH.
exit /b 1
