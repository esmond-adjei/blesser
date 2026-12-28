#!/usr/bin/env bash
# Pages that forward the old GitHub Pages address to the same page on the live site.
#   ops/pages/build.sh <out dir> <live site origin>
set -euo pipefail
OUT="$1"
SITE="${2%/}"

page() { # <file> <path on the live site>
  mkdir -p "$(dirname "$OUT/$1")"
  cat > "$OUT/$1" <<HTML
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Blesser has moved</title>
<link rel="canonical" href="$SITE$2">
<script>
  const path = location.pathname.replace(/^\/blesser(?=\/|$)/, "").replace(/\/+$/, "") || "/"
  location.replace("$SITE" + path + location.search + location.hash)
</script>
<noscript><meta http-equiv="refresh" content="0; url=$SITE$2"></noscript>
<style>body { font: 1.125rem/1.6 system-ui, sans-serif; margin: 20vh auto; max-width: 32rem; padding: 0 1.5rem }</style>
<h1>Blesser has moved.</h1>
<p>Find it at <a href="$SITE$2">${SITE#https://}</a>.</p>
</html>
HTML
}

page index.html /
page 404.html /
for path in opportunities about privacy terms startups researchers students grants scholarships fellowships accelerators \
  calls-for-proposals competitions conferences incubators internships jobs training; do
  page "$path/index.html" "/$path"
done
