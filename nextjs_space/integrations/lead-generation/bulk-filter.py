"""Download an official monthly V2 snapshot and stream-filter all taxonomy columns.
Runs only on the dedicated worker, not in the app hosting runtime.
"""
import csv
import io
import json
import re
import shutil
import sys
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path
from datetime import datetime

TAXONOMY = '363LP0808X'

def eligible(row):
    if row.get('Entity Type Code') not in ('1', '2'):
        return False
    if not any(row.get(f'Healthcare Provider Taxonomy Code_{i}') == TAXONOMY for i in range(1, 16)):
        return False
    inactive = row.get('NPI Deactivation Date', '')
    active = row.get('NPI Reactivation Date', '')
    if inactive:
        if not active:
            return False
        if datetime.strptime(active, '%m/%d/%Y') <= datetime.strptime(inactive, '%m/%d/%Y'):
            return False
    return True

def snapshot_url(html):
    matches = re.findall(r'href=[\"\']([^\"\']*NPPES_Data_Dissemination_([A-Za-z]+)_(\d{4})_V2\.zip)[\"\']', html, re.I)
    valid = []
    for href, month, year in matches:
        url = urllib.parse.urljoin('https://download.cms.gov/nppes/NPI_Files.html', href)
        parsed = urllib.parse.urlparse(url)
        if parsed.scheme == 'https' and parsed.hostname == 'download.cms.gov':
            valid.append((datetime.strptime(f'{month} {year}', '%B %Y'), url))
    if not valid:
        raise ValueError('No official monthly V2 snapshot link was found; refusing to invent a download URL.')
    return max(valid)[1]

def main():
    work = Path(sys.argv[1])
    work.mkdir(parents=True, exist_ok=True)
    if shutil.disk_usage(work).free < 25 * 1024**3:
        raise RuntimeError('Bulk import needs at least 25 GiB of free worker disk space.')
    with urllib.request.urlopen('https://download.cms.gov/nppes/NPI_Files.html', timeout=45) as response:
        url = snapshot_url(response.read(2_000_000).decode('utf-8'))
    archive = work / 'official.zip'
    with urllib.request.urlopen(url, timeout=120) as response, archive.open('wb') as output:
        if urllib.parse.urlparse(response.url).hostname != 'download.cms.gov':
            raise ValueError('Unexpected download redirect.')
        total = 0
        while chunk := response.read(1024 * 1024):
            total += len(chunk)
            if total > 20 * 1024**3:
                raise ValueError('Archive exceeds 20 GiB safety limit.')
            output.write(chunk)
    scanned = kept = 0
    with zipfile.ZipFile(archive) as z:
        files = [n for n in z.namelist() if re.fullmatch(r'npidata_pfile_\d{8}-\d{8}\.csv', Path(n).name)]
        if len(files) != 1:
            raise ValueError('Expected exactly one main provider CSV in the snapshot.')
        with z.open(files[0]) as stream, (work / 'pmhnp.csv').open('w', newline='') as out:
            reader = csv.DictReader(io.TextIOWrapper(stream, encoding='utf-8-sig', newline=''))
            required = {'NPI', 'Entity Type Code', 'Healthcare Provider Taxonomy Code_1', 'Healthcare Provider Taxonomy Code_15', 'NPI Deactivation Date', 'NPI Reactivation Date'}
            if not required.issubset(reader.fieldnames or []):
                raise ValueError('Official CSV schema changed; import stopped rather than silently dropping records.')
            writer = csv.DictWriter(out, fieldnames=reader.fieldnames)
            writer.writeheader()
            for row in reader:
                scanned += 1
                if eligible(row):
                    writer.writerow(row)
                    kept += 1
    (work / 'snapshot.json').write_text(json.dumps({'url': url, 'scanned': scanned, 'taxonomyMatches': kept, 'scope': 'active records in this monthly snapshot; all 15 taxonomy slots'}))
    archive.unlink()
    print(json.dumps({'scanned': scanned, 'taxonomyMatches': kept}))

if __name__ == '__main__':
    main()
