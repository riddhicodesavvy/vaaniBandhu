#!/bin/sh
set -eu
umask 077
mkdir -p /fixture-ca /db-tls /mock-tls
if [ -s /fixture-ca/ca.pem ] && openssl x509 -checkend 3600 -noout -in /fixture-ca/ca.pem && [ -s /db-tls/server.key ] && [ -s /mock-tls/server.key ]; then exit 0; fi
openssl req -x509 -newkey rsa:2048 -nodes -keyout /tmp/fixture-ca.key -out /fixture-ca/ca.pem -days 2 -subj '/CN=VaaniBandhu isolated Docker fixture CA' >/dev/null 2>&1
for service in db mock; do
 openssl req -newkey rsa:2048 -nodes -keyout /tmp/$service.key -out /tmp/$service.csr -subj /CN=$service >/dev/null 2>&1
 printf 'subjectAltName=DNS:%s\nextendedKeyUsage=serverAuth\n' "$service" > /tmp/$service.ext
 openssl x509 -req -in /tmp/$service.csr -CA /fixture-ca/ca.pem -CAkey /tmp/fixture-ca.key -CAcreateserial -out /tmp/$service.crt -days 2 -extfile /tmp/$service.ext >/dev/null 2>&1
 cp /tmp/$service.key /$service-tls/server.key
 cp /tmp/$service.crt /$service-tls/server.crt
done
chmod 644 /fixture-ca/ca.pem /db-tls/server.crt /mock-tls/server.crt
chmod 600 /db-tls/server.key /mock-tls/server.key
chown 999:999 /db-tls/server.key
chown -R 1000:1000 /mock-tls
echo 'Generated runtime-only fixture TLS material; no Windows trust changes.'
