#!/bin/bash
# build/顧客管理.app を作る
set -euo pipefail
cd "$(dirname "$0")/.."

swift build -c release --product CustomerApp
app="build/顧客管理.app"
rm -rf "$app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources/ja.lproj"
cp "$(swift build -c release --show-bin-path)/CustomerApp" "$app/Contents/MacOS/CustomerApp"
cat > "$app/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleExecutable</key><string>CustomerApp</string>
    <key>CFBundleIdentifier</key><string>local.customer-management</string>
    <key>CFBundleName</key><string>顧客管理</string>
    <key>CFBundlePackageType</key><string>APPL</string>
    <key>CFBundleShortVersionString</key><string>0.1.0</string>
    <key>CFBundleVersion</key><string>1</string>
    <key>CFBundleDevelopmentRegion</key><string>ja</string>
    <key>LSMinimumSystemVersion</key><string>14.0</string>
    <key>NSHighResolutionCapable</key><true/>
</dict>
</plist>
PLIST
codesign --force --sign - "$app"
echo "作成しました: $app"
