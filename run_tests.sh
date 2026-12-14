#!/bin/sh
# Runs every test program and compares its output with tests/expected/*.out
pass=0; fail=0
for f in tests/*.ana; do
    n=$(basename "$f" .ana)
    if ./anaconda "$f" 2>&1 | diff --strip-trailing-cr -q - "tests/expected/$n.out" >/dev/null; then
        echo "PASS  $n"; pass=$((pass+1))
    else
        echo "FAIL  $n"; fail=$((fail+1))
    fi
done
echo; echo "$pass passed, $fail failed"
[ "$fail" -eq 0 ]
