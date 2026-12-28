@echo off
rem Geographic DB data audit - double click to run
rem Site folder is two levels up from this file (geo_supabase_db).
rem Report and CSV are written to the out folder next to this file.
cd /d %~dp0
python data_audit.py
if errorlevel 1 (
  echo.
  echo Python was not found or the audit failed.
  echo Install Python from python.org, or run: py data_audit.py
  pause
  exit /b 1
)
echo.
echo Done. See the out folder for the report (geo_data_audit_YYYYMMDD.md)
pause
