#!/bin/sh
set -eu

# Inspect the stored modes before extraction can change them via umask.
listing=$(tar -tvzf "$1")
printf '%s\n' "$listing" | awk '
  $1 != "-rw-r--r--" && $1 != "drwxr-xr-x" {
    print "Unexpected package permissions:", $0
    failed = 1
  }
  END { exit failed || !NR }
'
