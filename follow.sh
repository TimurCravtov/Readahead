#!/bin/bash
# follow.sh LOG OUT TAKE...: takes a picture for each SHOT the app says, until DONE.
log=$1; out=$2; shift 2; mkdir -p "$out"; n=0
for _ in $(seq 400); do
  total=$(grep -acE 'CI (SHOT|PRESS|DONE)' "$log" 2>/dev/null || true)
  while [ "$n" -lt "${total:-0}" ]; do
    n=$((n + 1)); line=$(grep -aE 'CI (SHOT|PRESS|DONE)' "$log" | sed -n "${n}p" | tr -d '\r')
    case "$line" in
      *SHOT*) name=${line##*SHOT }; sleep 0.8; "$@" "$out/$name.png" || true ;;
      *'PRESS full'*) osascript -e 'tell application "System Events" to key code 3 using {control down, command down}' || true ;;
      *'PRESS find'*) osascript -e 'tell application "System Events" to key code 3 using {command down}' || true ;;
      *DONE*) exit 0 ;;
    esac
  done
  sleep 0.5
done
echo "::error::never done"; exit 1
