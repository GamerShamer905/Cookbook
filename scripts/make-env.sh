#!/usr/bin/env sh
# Make .env with random secrets. Run once, on the server, next to compose.yaml.
set -eu
cd "$(dirname "$0")/.."
if [ -e .env ]; then echo ".env already exists; not touching it." >&2; exit 1; fi
rand() { python3 -c "import secrets; print(secrets.token_urlsafe($1))"; }
ADMIN="$(rand 12)"
sed -e "s|^ADMIN_PASSWORD=.*|ADMIN_PASSWORD=$ADMIN|" \
    -e "s|^API_TOKEN=.*|API_TOKEN=$(rand 32)|" \
    -e "s|^SECRET_KEY=.*|SECRET_KEY=$(rand 48)|" \
    .env.example > .env
chmod 600 .env
echo "Made .env. Admin password: $ADMIN  (change it in .env if you like)"
