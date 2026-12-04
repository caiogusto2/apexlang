#!/bin/bash

set -Eeuo pipefail

# Configuration
BACKUP_DIR="/home/opc"
VAULT_DIR="/home/opc/vaultwarden"
COMPOSE_FILE="${VAULT_DIR}/vaultwarden.yml"
COMPOSE_CMD="/usr/local/bin/docker-compose"

OCI_BUCKET="BUCKET-PRD"

# Email / OCI Email Delivery configuration
EMAIL_TO="caiogusto2@gmail.com"
EMAIL_FROM="noreply@investimentos.publicvm.com"
SMTP_HOST="smtp.email.sa-saopaulo-1.oci.oraclecloud.com"
SMTP_PORT="587"

OCI_SMTP_USERNAME="ocid1.user.oc1..aaaaaaaaeb46au5k7tzoxe2gspmcob3o372l6dtfsis42lg3rpr3gi3vbvra@ocid1.tenancy.oc1..aaaaaaaa6jqe3aqivgai4epjzv4h6inm75dnnnx4gwuijulig7qmbkgfdneq.dq.com"
OCI_SMTP_PASSWORD=""

TIMESTAMP="$(date '+%Y%m%d-%H%M%S')"
BACKUP_FILE="${BACKUP_DIR}/vaultwarden-backup-${TIMESTAMP}.tar.gz"
OCI_OBJECT="vaultwarden-bkp/vaultwarden-backup-${TIMESTAMP}.tar.gz"
SERVER_NAME="$(hostname -f 2>/dev/null || hostname)"

VAULTWARDEN_STOPPED=false

log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"
}

# Ensure Vaultwarden is restarted if the script exits unexpectedly.
cleanup() {
    if [[ "${VAULTWARDEN_STOPPED}" == "true" ]]; then
        log "Starting Vaultwarden..."
        "${COMPOSE_CMD}" -f "${COMPOSE_FILE}" start vaultwarden >/dev/null 2>&1 || true
    fi
}

send_success_email() {
    local backup_size
    backup_size="$(du -h "${BACKUP_FILE}" | awk '{print $1}')"

    curl --silent --show-error --fail \
        --url "smtp://${SMTP_HOST}:${SMTP_PORT}" \
        --ssl-reqd \
        --user "${OCI_SMTP_USERNAME}:${OCI_SMTP_PASSWORD}" \
        --mail-from "${EMAIL_FROM}" \
        --mail-rcpt "${EMAIL_TO}" \
        --connect-timeout 20 \
        --upload-file - <<EOF
From: Vaultwarden Backup <${EMAIL_FROM}>
To: ${EMAIL_TO}
Subject: SUCCESS: Vaultwarden backup completed - ${SERVER_NAME}
Content-Type: text/plain; charset=UTF-8

Vaultwarden backup completed successfully.

Server: ${SERVER_NAME}
Date: $(date '+%Y-%m-%d %H:%M:%S %Z')
Backup file: $(basename "${BACKUP_FILE}")
Backup size: ${backup_size}
OCI bucket: ${OCI_BUCKET}
OCI object: ${OCI_OBJECT}

The backup was uploaded successfully and the local backup file was removed.
EOF
}

trap cleanup EXIT

log "Starting Vaultwarden backup"

# Required commands
for command_name in tar oci docker curl; do
    command -v "${command_name}" >/dev/null 2>&1 || {
        log "ERROR: ${command_name} not found"
        exit 1
    }
done

# OCI SMTP credentials must be set outside this script.
if [[ -z "${OCI_SMTP_USERNAME:-}" || -z "${OCI_SMTP_PASSWORD:-}" ]]; then
    log "ERROR: OCI_SMTP_USERNAME and OCI_SMTP_PASSWORD must be set"
    exit 1
fi

# Check that Vaultwarden is running.
if ! docker ps --format '{{.Names}}' | grep -qx 'vaultwarden'; then
    log "ERROR: Vaultwarden container is not running"
    exit 1
fi

# Stop Vaultwarden for a consistent SQLite backup.
log "Stopping Vaultwarden..."
"${COMPOSE_CMD}" -f "${COMPOSE_FILE}" stop vaultwarden
VAULTWARDEN_STOPPED=true

# Create backup.
log "Creating backup: ${BACKUP_FILE}"
tar -czpf "${BACKUP_FILE}" \
    -C "${VAULT_DIR}" \
    vw-data

if [[ ! -s "${BACKUP_FILE}" ]]; then
    log "ERROR: Backup file was not created correctly"
    exit 1
fi

log "Backup created:"
ls -lh "${BACKUP_FILE}"

# Start Vaultwarden immediately after backup creation.
log "Starting Vaultwarden..."
"${COMPOSE_CMD}" -f "${COMPOSE_FILE}" start vaultwarden
VAULTWARDEN_STOPPED=false

sleep 5

if ! docker ps --format '{{.Names}}' | grep -qx 'vaultwarden'; then
    log "ERROR: Vaultwarden failed to start"
    exit 1
fi

log "Vaultwarden is running"

# Upload to OCI Object Storage.
log "Uploading backup to OCI Object Storage..."
oci os object put \
    --bucket-name "${OCI_BUCKET}" \
    --file "${BACKUP_FILE}" \
    --name "${OCI_OBJECT}"

log "Upload completed successfully"

# Notification failure does not invalidate a successful backup.
if send_success_email; then
    log "Success email sent to ${EMAIL_TO}"
else
    log "WARNING: Backup succeeded, but success email could not be sent"
fi

# Remove only after successful upload.
log "Removing local backup..."
rm -f "${BACKUP_FILE}"

log "Backup completed successfully"
