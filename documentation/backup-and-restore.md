# PostgreSQL Backup & Restore Runbook — Arba Minch De/Me/Medhanealem Cathedral Mahbere Estifanos (አርባምንጭ ደ/መ/መድኃኔዓለም ካቴድራል ማኅበረ እስጢፋኖስ)

## Prerequisites
- PostgreSQL 19 client tools (`pg_dump`, `pg_restore`, `psql`) installed and available on `PATH` (on Windows: `C:\Program Files\PostgreSQL\19\bin`).
- Dedicated non-superuser database role (`mahbere_admin`) and database (`saint_stephen_mahbere`).

## 1. Create a Logical Backup (`pg_dump`)

Using PostgreSQL custom archive format (compressed, supports selective restore):

```powershell
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$env:PGPASSWORD = "<mahbere_admin_password>"
pg_dump -h localhost -p 5432 -U mahbere_admin -d saint_stephen_mahbere -F c -b -v -f "backup_saint_stephen_${timestamp}.dump"
Remove-Item Env:PGPASSWORD
```

Plain SQL backup alternative:

```powershell
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$env:PGPASSWORD = "<mahbere_admin_password>"
pg_dump -h localhost -p 5432 -U mahbere_admin -d saint_stephen_mahbere -F p --no-owner --no-acl -f "backup_saint_stephen_${timestamp}.sql"
Remove-Item Env:PGPASSWORD
```

## 2. Restore From a Backup (`pg_restore` / `psql`)

### Restore into a fresh target database (Custom format `.dump`)

```powershell
$env:PGPASSWORD = "<mahbere_admin_password>"
pg_restore -h localhost -p 5432 -U mahbere_admin -d saint_stephen_mahbere --clean --if-exists --no-owner --no-acl -v "backup_saint_stephen_YYYYMMDD_HHMMSS.dump"
Remove-Item Env:PGPASSWORD
```

### Restore from Plain SQL (`.sql`)

```powershell
$env:PGPASSWORD = "<mahbere_admin_password>"
psql -h localhost -p 5432 -U mahbere_admin -d saint_stephen_mahbere -v ON_ERROR_STOP=1 -f "backup_saint_stephen_YYYYMMDD_HHMMSS.sql"
Remove-Item Env:PGPASSWORD
```

## 3. Operational Best Practices
- **Never commit** `.dump` or `.sql` backup files to Git (`.gitignore` excludes `*.sql` and `*.dump`).
- Store off-site encrypted backups before running `prisma migrate deploy` in production.
- Periodically test restores against a temporary verification database (`saint_stephen_restore_test`) to confirm integrity.
