#!/usr/bin/env bash
# Runs a command and prints its time and the most memory the machine used meanwhile, above what it used before.
used() { awk '/^MemTotal/ { t = $2 } /^MemAvailable/ { a = $2 } END { print int((t - a) / 1024) }' /proc/meminfo; }
before=$(used)
file=$(mktemp)
(max=0; while :; do now=$(used); if [ "$now" -gt "$max" ]; then max=$now; echo "$max" > "$file"; fi; sleep 0.2; done) &
sampler=$!
start=$(date +%s.%N)
/usr/bin/time -f "PEAK one process %M KB" "$@"
code=$?
kill "$sampler"
echo "PEAK $* | seconds $(echo "$(date +%s.%N) - $start" | bc) | before $before MB | most $(cat "$file") MB | added $(($(cat "$file") - before)) MB | cores $(nproc) | $(awk '/^MemTotal/ { print int($2/1024) }' /proc/meminfo) MB in all"
exit $code
