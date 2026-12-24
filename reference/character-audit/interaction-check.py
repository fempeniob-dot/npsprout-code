import asyncio, json
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.connect_over_cdp('http://localhost:9222')
        page = next(p for c in browser.contexts for p in c.pages if p.url == 'http://localhost:3000/workspace')
        await page.bring_to_front()
        async def visible():
            return await page.locator('[data-agent-window]:not([hidden])').evaluate_all('(es)=>es.map(e=>e.dataset.agentWindow)')
        async def point(id):
            b = await page.locator(f'[data-agent-bubble="{id}"]').bounding_box()
            return b['x']+b['width']/2, b['y']+b['height']/2
        report = {}
        report['before'] = await visible()
        x,y = await point('revi')
        await page.mouse.move(x,y)
        await page.mouse.down()
        await page.wait_for_timeout(450)
        report['early_hold_ring'] = await page.locator('svg[aria-label="Adding Revi"]').count()
        await page.mouse.up()
        await page.wait_for_timeout(1000)
        report['early_release_panels'] = await visible()
        # Drag the same character past the threshold, then keep holding.
        x,y = await point('revi')
        await page.mouse.move(x,y)
        await page.mouse.down()
        await page.mouse.move(x+30,y-25,steps=5)
        await page.wait_for_timeout(1400)
        report['drag_cancels_ring'] = await page.locator('svg[aria-label="Adding Revi"]').count() == 0
        await page.mouse.up()
        await page.wait_for_timeout(800)
        report['drag_panels'] = await visible()
        # Holding an already-open agent must not duplicate it.
        x,y = await point('maildred')
        await page.mouse.move(x,y)
        await page.mouse.down()
        await page.wait_for_timeout(1400)
        await page.mouse.up()
        report['after_repeat_hold'] = await visible()
        report['maildred_instances'] = await page.locator('[data-agent-window="maildred"]').count()
        await page.mouse.move(700,110)
        await page.evaluate('''() => {
            window.__characterDraws = {};
            const original = CanvasRenderingContext2D.prototype.drawImage;
            window.__restoreCharacterDraws = () => { CanvasRenderingContext2D.prototype.drawImage = original; };
            CanvasRenderingContext2D.prototype.drawImage = function(...args) {
                const h = this.canvas.closest('[data-agent-character]');
                if (h) { const key = (h.closest('[data-agent-rail]') ? 'rail:' : 'panel:') + h.dataset.agentCharacter; window.__characterDraws[key]=(window.__characterDraws[key]||0)+1; }
                return original.apply(this,args);
            };
        }''')
        await page.emulate_media(reduced_motion='reduce')
        await page.wait_for_timeout(1400)
        await page.evaluate('window.__characterDraws = {}')
        await page.wait_for_timeout(1500)
        report['reduced_motion_draws'] = await page.evaluate('window.__characterDraws')
        await page.evaluate('window.__restoreCharacterDraws()')
        await page.emulate_media(reduced_motion='no-preference')
        print(json.dumps(report, indent=2))

asyncio.run(main())
