"""Optional Chromium regression checks against a running static build. See README."""
import os
import sys
import unittest
from playwright.sync_api import sync_playwright, expect

BASE = (sys.argv.pop(1) if len(sys.argv)>1 else 'http://localhost:4321').rstrip('/')


class SiteTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()

    def setUp(self):
        self.errors = []
        self.page = self.browser.new_page(viewport={'width': 375, 'height': 812})
        self.page.on('pageerror', lambda e: self.errors.append(str(e)))
        self.page.on('console', lambda m: self.errors.append(m.text) if m.type == 'error' else None)
        self.page.on('response', lambda r: self.errors.append(r.url) if r.status >= 400 else None)

    def tearDown(self):
        self.page.close()
        self.assertEqual(self.errors, [])

    def open(self, path):
        self.page.goto(BASE+path, wait_until='networkidle')
        self.page.evaluate('document.fonts.ready')
        self.assertTrue(self.page.evaluate('document.documentElement.scrollWidth <= innerWidth'), path)

    def test_mobile_and_desktop(self):
        p = self.page
        for width in [375, 1400]:
            p.set_viewport_size({'width':width, 'height':812})
            for path in ['/', '/explorer', '/ledger', '/action', '/firewall', '/method', '/brand']:
                self.open(path)
                p.locator('#theme').click()
                self.assertTrue(p.evaluate('document.documentElement.scrollWidth <= innerWidth'), path)
            self.open('/')
            expect(p.locator('.hero a[href="/explorer"]')).to_be_in_viewport()
            if width == 375:
                p.locator('#menu').press('Enter')
                expect(p.locator('#navigation')).to_be_visible()
                p.keyboard.press('Escape')
                expect(p.locator('#menu')).to_be_focused()

    def test_copy_and_fallback(self):
        p = self.page
        # Capture the exact payload without touching the system clipboard.
        p.add_init_script("""Object.defineProperty(navigator, 'clipboard', {value:{
            async writeText(value) {
              if (window.deny) throw new Error('Permission denied');
              window.copied = value;
            }
        }});""")
        for path in ['/', '/explorer', '/firewall', '/action', '/method']:
            self.open(path)
            for button in p.locator('[data-copy]').all():
                status = button.get_by_role('status')
                code = button.locator('xpath=ancestor::figure').locator('pre code')
                field = button.locator('..').locator('input[readonly]')
                value = code.text_content() if code.count() else field.input_value()
                p.evaluate('window.deny = false')
                button.press('Enter')
                expect(status).to_have_text('Copied')
                self.assertEqual(p.evaluate('window.copied'), value)
                p.evaluate('window.deny = true')
                button.press('Space')
                expect(status).to_contain_text('Selected')
                if code.count():
                    self.assertEqual(p.evaluate('getSelection().toString()'), value)
                else:
                    expect(field).to_be_focused()
                    self.assertTrue(field.evaluate('f=>f.selectionStart===0 && f.selectionEnd===f.value.length'))

    def test_program_navigation_disclosure_and_mcp(self):
        p = self.page
        self.open('/explorer#programs')
        expect(p.locator('#program-title')).to_be_in_viewport()
        for width in [375, 1400]:
            p.set_viewport_size({'width':width, 'height':812})
            for field in ['energy_materials','fusion_plasma','superconductors']:
                row = p.locator('[data-field='+field+']')
                row.locator('summary').press('Enter')
                expect(row.locator('.context')).to_be_visible()
                expect(p.locator('#programs details[open]')).to_have_count(1)
                self.assertTrue(p.evaluate('document.documentElement.scrollWidth <= innerWidth'))
            p.locator('#theme').click()
        p.locator('#ledger').click()
        p.locator('.jump [href="#programs"]').click()
        expect(p.locator('#paper-pager')).to_be_visible()
        p.locator('#programs [href="/ledger#impact"]').click()
        expect(p.locator('#impact h2')).to_be_in_viewport()
        self.open('/method#mcp')
        expect(p.locator('#mcp h2')).to_be_in_viewport()
        expect(p.locator('#mcp [data-copy]')).to_have_count(3)

    def test_keyboard_and_receipts(self):
        p = self.page
        self.open('/explorer')
        expect(p.locator('#zoom-reset')).to_have_accessible_name(
            p.locator('#zoom-reset').inner_text()+' · Reset zoom and position')
        for control in ['.brick', 'g[data-wire]']:
            p.locator(control).first.press('Enter')
            expect(p.locator('#inspector')).to_be_visible()
            expect(p.locator('#inspect-body a[href="/ledger#corrections"]')).to_have_count(1)
            p.keyboard.press('Escape')
            expect(p.locator(control).first).to_be_focused()
        p.locator('#ledger').press('Enter')
        expect(p.locator('#paper-pager')).to_be_visible()
        p.locator('#paper-search').fill('Meyer')
        row = p.locator('tr[data-paper]').first
        expect(row).to_contain_text('Linked notice')
        row.locator('button').press('Enter')
        expect(p.locator('#inspect-body')).to_contain_text('An update alone does not establish a scientific error')
        p.keyboard.press('Escape')
        p.locator('#paper-search').fill('')
        p.locator('[data-lane="quarantined_machine_verified"]').press('Enter')
        row.locator('button').press('Enter')
        expect(p.locator('#inspect-body')).to_contain_text('Model flag · PDF check pending')
        expect(p.locator('#inspect-body a[href^="https:"]')).to_have_count(0)
        expect(p.locator('#inspect-body')).not_to_contain_text('· Confirmed ·')
        p.keyboard.press('Escape')
        for selector, first in [('#paper-pager','[data-paper] button'),('#pair-pager','[data-pair]')]:
            if selector == '#pair-pager':
                p.locator('#gate').press('Enter')
                expect(p.locator('#pair-pager')).to_be_visible()
            p.locator(selector+' [data-page="1"]').press('Enter')
            expect(p.locator(first).first).to_be_focused()


if __name__ == '__main__':
    unittest.main(verbosity=2)
