@echo off
rem Runs every test program and compares its output with tests\expected\*.out
setlocal enabledelayedexpansion
set pass=0
set fail=0
for %%f in (tests\*.ana) do (
    anaconda.exe %%f > tests\%%~nf.actual 2>&1
    fc tests\%%~nf.actual tests\expected\%%~nf.out > nul
    if errorlevel 1 (
        echo FAIL  %%~nf
        set /a fail+=1
    ) else (
        echo PASS  %%~nf
        set /a pass+=1
        del tests\%%~nf.actual
    )
)
echo.
echo !pass! passed, !fail! failed
