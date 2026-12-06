#!/bin/sh
set -eu
test ! -f /app/.env
test "${VB_DOCKER_FIXTURE:-}" = true
if [ "${NODE_TLS_REJECT_UNAUTHORIZED:-1}" != 1 ]; then echo 'TLS verification must remain enabled' >&2; exit 1; fi
mkdir -p /tmp/vaani-trust
cat /fixture-ca/ca.pem > /tmp/vaani-trust/combined.pem
if [ -s /tmp/keploy-tls/keploy-ca.crt ]; then cat /tmp/keploy-tls/keploy-ca.crt >> /tmp/vaani-trust/combined.pem; fi
export NODE_EXTRA_CA_CERTS=/tmp/vaani-trust/combined.pem
export SUPABASE_SSL_ROOT_CERT=/tmp/vaani-trust/combined.pem
exec node --import tsx tests/docker/app.ts
