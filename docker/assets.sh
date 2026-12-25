#!/bin/sh
set -eu
if ! cmp -s package-lock.json node_modules/.warung-lock; then
    npm ci --no-audit
    cp package-lock.json node_modules/.warung-lock
fi
npm run build
