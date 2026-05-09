# db-snapshots

Local-dev DB snapshot for moving dummy data between machines.

- `fjraidb.dump` — `pg_dump -Fc` of the `fjraidb` database (no owner/acl).
- `dump-db.ps1` — refresh the dump on Windows.
- `restore-db.sh` — restore the dump on macOS/Linux.

## Refresh on Windows

```powershell
.\db-snapshots\dump-db.ps1
git add db-snapshots/fjraidb.dump
git commit -m "refresh db snapshot"
git push
```

## Restore on the new Mac

```bash
brew install postgresql@16
brew services start postgresql@16

git clone <this-repo>
cd fjr-patients-back
chmod +x db-snapshots/restore-db.sh
./db-snapshots/restore-db.sh
```

The script creates a `postgres` role (Homebrew installs Postgres under your mac user
by default) and drops + recreates `fjraidb` before restoring.

Override defaults with env vars if needed: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`.

## Lab files

`lab_files/` at the repo root holds the dummy lab result files referenced by the DB.
They're committed to git, so cloning the repo is all you need on the new machine.
