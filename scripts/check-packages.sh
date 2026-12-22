#!/usr/bin/env bash
set -euo pipefail
root="$PWD"
(cd dist && sha256sum --check SHA256SUMS.txt)
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
cd "$scratch"
npm install --ignore-scripts --offline --no-audit --no-fund "$root"/dist/*.tgz
node - <<'JS'
const om = require('@vikrampatel04/openmandi');
const rows = om.parse(require('node:fs').readFileSync('node_modules/@vikrampatel04/openmandi/examples/prices.csv','utf8')).rows;
if(rows.length !== 4 || om.bagValue(5000.11,50,2)!==5000.11)process.exit(1);
JS
python -m venv clean
clean/bin/python -m pip install --no-index --no-deps "$root"/dist/*.whl
clean/bin/python -I -c 'from openmandi import bag_value; assert bag_value(5000.11, 50, 2) == 5000.11'
clean/bin/openmandi "$root/dist/prices.csv" > out.json
clean/bin/python -c 'import json; data=json.load(open("out.json")); assert not data["issues"] and len(data["rows"])==4'
echo "Both offline installation checks passed"
