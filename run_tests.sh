#!/usr/bin/env bash
# Run every unit test in the project. Needs python3 with the quickjs module.
set -u
cd "$(dirname "$0")"

fail=0
for f in test_app.py test_words.py test_age.py test_password.py test_token_cost.py; do
  printf '\n== %s\n' "$f"
  python3 "$f" | tail -3 || fail=1
  status=${PIPESTATUS[0]:-$?}
  if [ "$status" -ne 0 ]; then fail=1; fi
done

if [ "$fail" -eq 0 ]; then
  printf '\nAll test files passed.\n'
else
  printf '\nSome tests failed.\n'
fi
exit "$fail"
