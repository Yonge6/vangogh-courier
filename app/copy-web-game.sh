#!/bin/sh
set -eu

root="${SRCROOT}/.."
destination="${TARGET_BUILD_DIR}/${UNLOCALIZED_RESOURCES_FOLDER_PATH}/WebGame"
# H5 v117 source on main. The generated gh-pages branch is replaced on each deploy.
revision=3d25b87b4d1facfcbe82ba66271dc308876e370d
archive=${DERIVED_FILE_DIR}/WebGame.tar

if ! git -C "$root" cat-file -e "$revision^{commit}"; then
    echo "error: Missing H5 v117 ($revision). Use a full clone or fetch the main branch history."
    exit 1
fi
mkdir -p "${DERIVED_FILE_DIR}"
trap 'rm -f "$archive"' EXIT
git -C "$root" archive -o "$archive" "$revision" \
    index.html style.css loader.js paintings.js shops.js game3d.js privacy.html support.html \
    vendor classic fonts assets

rm -rf "$destination"
mkdir -p "$destination"
tar -xf "$archive" -C "$destination"
mkdir -p "$destination/assets/paintings"
cp "$SRCROOT"/Paintings/*.jpg "$SRCROOT/Paintings/credits.json" "$destination/assets/paintings/"

# Backport Three.js #31438 so nullable WebGL info logs are safe to trim in the app.
/usr/bin/perl - "$destination/vendor/three.module.min.js" > "${DERIVED_FILE_DIR}/three.module.min.js" <<'PERL'
use strict;
use warnings;
local $/;
my $source = <>;
for my $call ('r.getProgramInfoLog(f)', 'r.getShaderInfoLog(M)', 'r.getShaderInfoLog(S)', 't.getShaderInfoLog(e)') {
    my $original = "$call.trim()";
    my $replacements = $source =~ s/\Q$original\E/($call||"").trim()/g;
    die "Expected one Three.js r170 match for $original\n" if $replacements != 1;
}
print $source;
PERL
mv "${DERIVED_FILE_DIR}/three.module.min.js" "$destination/vendor/three.module.min.js"
