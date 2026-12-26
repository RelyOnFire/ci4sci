"""Exercise the CLI against synthetic records only, without private fixtures."""
import json
from pathlib import Path
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / 'scripts/export_site_data.py'
VERTICALS = ('energy_materials', 'fusion_plasma', 'superconductors')
SECRET = 'never-export@example.invalid'
DDL = """
CREATE TABLE paper(node INTEGER PRIMARY KEY, title TEXT, first_author TEXT, arxiv TEXT);
CREATE TABLE paper_ext(node INTEGER PRIMARY KEY, source_kind TEXT, source_path TEXT);
CREATE TABLE audit(node INTEGER, level TEXT, summary TEXT);
CREATE TABLE error(id INTEGER PRIMARY KEY, node INTEGER, severity TEXT, tier TEXT,
 verdict TEXT, counted INTEGER, hand_checked INTEGER, statement TEXT, authors TEXT);
"""


class ExportTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.output = self.root / 'out.json'
        self.registry = self.root / 'registry.json'
        self.registry.write_text('{}')
        self.db = self.root / VERTICALS[0] / 'audit.sqlite'
        self.db.parent.mkdir()
        with sqlite3.connect(self.db) as db:
            db.executescript(DDL)
            for i, kind in enumerate(['latex','pdf_only','latex','error','missing'], 1):
                db.execute("INSERT INTO paper VALUES(?,?,?,?)", (i, SECRET, SECRET, '0000.00000'))
                db.execute("INSERT INTO paper_ext VALUES(?,?,?)", (i, kind, SECRET))
            for i, level in [(1,'recompute'),(1,'recompute'),(2,'recompute'),
                             (1,'verify'),(1,'verify'),(3,'screen')]:
                db.execute('INSERT INTO audit VALUES(?,?,?)', (i, level, SECRET))
            for i, sev, tier, verdict in [(1,'major','A','CONFIRMED'),(1,'moderate','A','PARTLY'),
                (2,'minor','A','CONFIRMED'), (2,'major','B','CONFIRMED'),
                (1,'major','A','REJECTED'),(1,'other','A','PARTLY')]:
                db.execute('INSERT INTO error VALUES(NULL,?,?,?,?,0,0,?,?)',
                           (i, sev, tier, verdict, SECRET, SECRET))
        db.close()
        for field in VERTICALS[1:]:
            path = self.root / field / 'audit.sqlite'
            path.parent.mkdir()
            shutil.copyfile(self.db, path)

    def cli(self, *args, fail=False):
        result = subprocess.run([sys.executable, '-I', SCRIPT, '--as-of', '2026-12-22',
                                 '--data-dir', self.root, '--registry', self.registry,
                                 '--output', self.output, *args], capture_output=True, text=True)
        self.assertNotIn(SECRET, result.stderr + result.stdout)
        self.assertEqual(result.returncode == 0, not fail, result.stderr)

    def test_exact_status_rules_distinct_runs_and_read_only(self):
        before = self.db.read_bytes()
        self.cli()
        raw = self.output.read_bytes()
        data = json.loads(raw)
        self.assertEqual(data['verticals'], {field: dict(audited=2, rechecked=1,
            tier_a_findings=3, papers_with_tier_a=2, fetched=3) for field in VERTICALS})
        self.assertEqual(data['source'], 'sqlite')
        self.assertEqual(data['dossiers'], [])
        self.assertNotIn(SECRET.encode(), raw)
        self.assertNotIn(b'0000.00000', raw)
        self.cli()
        self.assertEqual(raw, self.output.read_bytes())
        self.assertEqual(self.db.read_bytes(), before)
        self.cli('--check')
        self.output.write_text('{}')
        self.cli('--check', fail=True)
        self.assertEqual(self.output.read_text(), '{}')

    def test_private_statuses_omitted_and_revocation(self):
        ledger = {'dose-label': {'disclosure_status':'confirmed_anonymous'},
                  'version-check': {'disclosure_status':'pending_print_check'},
                  '0000.00000': {'disclosure_status':'private_notified_embargoed'}}
        self.registry.write_text(json.dumps(ledger))
        self.cli()
        payload = self.output.read_text()
        self.assertEqual([x['case'] for x in json.loads(payload)['dossiers']], ['dose-label'])
        for key in ['version-check','0000.00000','pending_print_check','embargoed']:
            self.assertNotIn(key, payload)
        ledger['dose-label']['disclosure_status'] = 'private_notified_embargoed'
        self.registry.write_text(json.dumps(ledger))
        self.cli()
        self.assertEqual(json.loads(self.output.read_text())['dossiers'], [])

    def test_unknown_releases_mismatches_and_extra_fields_fail_closed(self):
        self.output.write_text('prior')
        for reg in [{'0000.00000':{'disclosure_status':'confirmed_anonymous'}},
                    {'version-check':{'disclosure_status':'confirmed_anonymous'}},
                    {'dose-label':{'disclosure_status':'confirmed_anonymous','email':SECRET}},
                    {'dose-label':{'disclosure_status':'auto'}}]:
            self.registry.write_text(json.dumps(reg))
            self.cli(fail=True)
            self.assertEqual(self.output.read_text(),'prior')

    def test_missing_database_no_partial_export_or_creation(self):
        path = self.root / VERTICALS[-1] / 'audit.sqlite'
        path.unlink()
        self.cli(fail=True)
        self.assertFalse(path.exists())
        self.assertFalse(self.output.exists())

    def test_invalid_orphan_or_schema_rejected(self):
        for sql in ["UPDATE error SET node=100", "DROP TABLE paper_ext"]:
            with sqlite3.connect(self.db) as db:
                db.execute(sql)
            db.close()
            self.cli(fail=True)
            self.assertFalse(self.output.exists())

    def test_reported_snapshot_and_no_registry(self):
        script = self.root / 'scripts/export_site_data.py'
        script.parent.mkdir()
        shutil.copyfile(SCRIPT, script)
        (self.root / 'data').mkdir()
        shutil.copyfile(ROOT / 'data/december-2026.json', self.root / 'data/december-2026.json')
        subprocess.run([sys.executable,'-I',script,'--snapshot','--output',self.output],check=True)
        data = json.loads(self.output.read_text())
        self.assertEqual(data['dossiers'],[])
        self.assertEqual(data['source'],'reported_snapshot')
        self.assertEqual(data['verticals'],json.loads((ROOT/'data/december-2026.json').read_text())['verticals'])


if __name__ == '__main__':
    unittest.main()
