#!/usr/bin/env bash
# Static GitHub Pages preview: API routes need a Node server (Hostinger),
# so they are set aside only for the export build and always restored.
set -e
cd "$(dirname "$0")/.."
restore(){ [ -d .api-aside ] && mv .api-aside app/api || true; }
trap restore EXIT
mv app/api .api-aside
rm -rf out
STATIC_EXPORT=1 NEXT_PUBLIC_BASE_PATH=/tenderpulse-pakistan npx next build
restore
trap - EXIT
echo "Static preview in out/ (demo mode; APIs run on Hostinger Node deploy)"
