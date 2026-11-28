# Analytics

## Run order

```bash
python -m venv .venv && source .venv/Scripts/activate   # Windows Git Bash
pip install -r analytics/requirements.txt
jupyter lab analytics/notebooks
```

Notebooks read from `data/raw/` and write to `analytics/outputs/`. Number them in run order (`01_validation.ipynb`, `02_eda.ipynb`, ...) and make sure each one runs top-to-bottom after "Restart & Run All".

## Outputs

Files in `analytics/outputs/` are the integration point with the app. Their columns must match `docs/metric_contract.md`; if a column needs to change, update the contract in the same PR.

All charts carry the footer: *Simulated scenario data — not observed real-world performance.*
