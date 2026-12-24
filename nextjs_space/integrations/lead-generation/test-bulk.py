import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location('bulk', Path(__file__).with_name('bulk-filter.py'))
bulk = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bulk)

for slot in range(1, 16):
    assert bulk.eligible({'Entity Type Code': '1', f'Healthcare Provider Taxonomy Code_{slot}': '363LP0808X'})
assert bulk.eligible({'Entity Type Code': '2', 'Healthcare Provider Taxonomy Code_1': '363LP0808X'})
assert not bulk.eligible({'Entity Type Code': '1', 'Healthcare Provider Taxonomy Code_1': '2084P0800X'})
assert not bulk.eligible({'Entity Type Code': '', 'Healthcare Provider Taxonomy Code_1': '363LP0808X'})
base = {'Entity Type Code': '1', 'Healthcare Provider Taxonomy Code_1': '363LP0808X', 'NPI Deactivation Date': '02/01/2025'}
assert not bulk.eligible(base)
assert bulk.eligible({**base, 'NPI Reactivation Date': '01/01/2026'})
assert not bulk.eligible({**base, 'NPI Reactivation Date': '01/01/2024'})
html = '<a href="NPPES_Data_Dissemination_September_2026_V2.zip">old</a><a href="NPPES_Data_Dissemination_October_2026_V2.zip">new</a><a href="https://bad.example/NPPES_Data_Dissemination_December_2026_V2.zip">bad</a>'
assert bulk.snapshot_url(html) == 'https://download.cms.gov/nppes/NPPES_Data_Dissemination_October_2026_V2.zip'
try:
    bulk.snapshot_url('<html>No files</html>')
    raise AssertionError('Must reject missing official files')
except ValueError:
    pass
print('Bulk filter: 23 assertions passed (including all 15 taxonomy slots).')
