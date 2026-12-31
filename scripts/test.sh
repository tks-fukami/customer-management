#!/bin/bash
# テストを実行する。Xcodeがなく Command Line Tools だけの環境では、Testing の場所を明示する
set -euo pipefail
cd "$(dirname "$0")/.."

dev="$(xcode-select -p)/Library/Developer"
flags=()
if [ -d "$dev/Frameworks/Testing.framework" ]; then
    flags=(-Xswiftc -F -Xswiftc "$dev/Frameworks" -Xlinker -F -Xlinker "$dev/Frameworks"
           -Xlinker -rpath -Xlinker "$dev/Frameworks" -Xlinker -rpath -Xlinker "$dev/usr/lib")
fi
swift test ${flags[@]+"${flags[@]}"} "$@"
