#!/usr/bin/env bash
# Vendor KaTeX so the tool works fully offline (e.g. classrooms without internet).
set -euo pipefail
V=0.16.11
D="$(dirname "$0")/../frontend/vendor"
mkdir -p "$D" && cd "$D"
curl -fsSL "https://registry.npmjs.org/katex/-/katex-$V.tgz" | tar xz
rm -rf katex && mv package/dist katex && rmdir package 2>/dev/null || rm -rf package
echo "KaTeX $V vendored in $D/katex"
