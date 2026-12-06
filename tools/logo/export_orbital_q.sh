#!/bin/sh
# Export the website's Orbital Q logo (Qumanity_DPG/static/images) as the app's PNGs.
#
#   sh export_orbital_q.sh [path to Qumanity_DPG/static/images]
#
# Needs rsvg-convert (brew install librsvg). The lockup's "umanity.in" lettering is SVG text in
# "Segoe UI, Inter, system-ui"; it is drawn here with the Inter Bold the app already ships, so the
# PNG looks the same on every machine that runs this.
set -eu

HERE=$(cd "$(dirname "$0")" && pwd)
SRC=${1:-"$HERE/../../../Qumanity_DPG/static/images"}
MOBILE="$HERE/../../mobile"
OUT="$MOBILE/assets"
BG="#0a0a1a" # the website's --qm-bg-deep
INTER="$MOBILE/node_modules/@expo-google-fonts/inter/700Bold"

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
cat > "$TMP/fonts.conf" <<EOF
<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig><dir>$INTER</dir><cachedir>$TMP/cache</cachedir></fontconfig>
EOF
export FONTCONFIG_FILE="$TMP/fonts.conf"

MARK="$SRC/logo-qumanity.svg"             # cream mark, for dark backgrounds (240 x 240)
LOCKUP="$SRC/logo-qumanity-lockup-dark.svg" # cream mark + "umanity.in", for dark backgrounds (660 x 240)

# The mark with a margin of PAD (in its own 240-unit space) and an optional background colour.
padded() { # padded <pad> <fill or "none"> <out.svg>
  pad=$1; fill=$2; size=$((240 + 2 * pad))
  rect=""
  [ "$fill" != none ] && rect="<rect x=\"-$pad\" y=\"-$pad\" width=\"$size\" height=\"$size\" fill=\"$fill\"/>"
  sed -e "s|viewBox=\"0 0 240 240\" width=\"240\" height=\"240\"|viewBox=\"-$pad -$pad $size $size\" width=\"$size\" height=\"$size\"|" \
      -e "s|<title>Qumanity</title>|<title>Qumanity</title>$rect|" "$MARK" > "$3"
}

# App icon (iOS and the store): the mark on the background, 80% of the square.
padded 30 "$BG" "$TMP/icon.svg"
rsvg-convert -w 1024 -h 1024 "$TMP/icon.svg" -o "$OUT/icon.png"
# Android adaptive icon: launchers crop to a circle or squircle of about the middle 66%, so the
# mark is drawn at 58% on a transparent layer over a plain background layer.
padded 87 none "$TMP/fg.svg"
rsvg-convert -w 1024 -h 1024 "$TMP/fg.svg" -o "$OUT/android-icon-foreground.png"
printf '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" fill="%s"/></svg>' "$BG" > "$TMP/bg.svg"
rsvg-convert -w 1024 -h 1024 "$TMP/bg.svg" -o "$OUT/android-icon-background.png"
# Splash: the mark alone; app.json sets the background colour and the width.
padded 8 none "$TMP/splash.svg"
rsvg-convert -w 512 -h 512 "$TMP/splash.svg" -o "$OUT/splash-icon.png"
rsvg-convert -w 48 -h 48 "$TMP/icon.svg" -o "$OUT/favicon.png"

# In the app: React Native picks @2x / @3x by screen density. Base sizes are the largest each is
# shown at (mark 120 pt square, lockup 264 x 96 pt).
mkdir -p "$OUT/brand"
for s in 1 2 3; do
  suffix=$([ $s = 1 ] && echo "" || echo "@${s}x")
  rsvg-convert -w $((120 * s)) -h $((120 * s)) "$MARK" -o "$OUT/brand/logo-mark$suffix.png"
  rsvg-convert -w $((264 * s)) -h $((96 * s)) "$LOCKUP" -o "$OUT/brand/logo-lockup$suffix.png"
done
echo "Wrote the icon, adaptive icon, splash, favicon and assets/brand/logo-{mark,lockup}{,@2x,@3x}.png"
