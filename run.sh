#!/bin/sh
# Builds all three parts, then serves the calculator at http://localhost:8080
# Needs GnuCOBOL, Java 21, Maven and Node.js 22.
set -e
cd "$(dirname "$0")"
cobol/build.sh
(cd web && npm ci && npm run build)
cd backend
mvn -q package
exec java -jar target/payroll.jar
