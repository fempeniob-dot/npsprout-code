import asyncio, json
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.connect_over_cdp('http://localhost:9222')
        page = next(p for c in browser.contexts for p in c.pages if p.url == 'http://localhost:3000/workspace')
        await page.bring_to_front()
        await page.emulate_media(reduced_motion='no-preference')
        await page.add_init_script('''() => {}''')
        await page.add_init_script('''{
          window.__mascotContexts = new Set(); window.__mascotDraws = {};
          const originalContext = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function(type,...args) {
            const context = originalContext.call(this,type,...args);
            if (context && (type==='webgl2'||type==='webgl')) window.__mascotContexts.add(context);
            return context;
          };
          const originalDraw = CanvasRenderingContext2D.prototype.drawImage;
          CanvasRenderingContext2D.prototype.drawImage = function(...args) {
            const h = this.canvas.closest('[data-agent-character]');
            if(h) { const key=(h.closest('[data-agent-rail]')?'rail:':'panel:')+h.dataset.agentCharacter;window.__mascotDraws[key]=(window.__mascotDraws[key]||0)+1; }
            return originalDraw.apply(this,args);
          };
        }''')
        await page.reload()
        await page.locator('[data-agent-character="ava"]').first.wait_for()
        if await page.locator('[data-agent-rail]').get_attribute('data-collapsed') == 'true':
            await page.locator('[data-agent-bubble]').first.click()
        await page.locator('[data-agent-bubble="webster"]').click()
        await page.locator('[data-agent-bubble="ava"]').click()
        await page.mouse.move(800,100)
        await page.wait_for_timeout(1500)
        async def draws():
            await page.evaluate('window.__mascotDraws = {}')
            await page.wait_for_timeout(1300)
            return await page.evaluate('window.__mascotDraws')
        report = {'contexts': await page.evaluate('window.__mascotContexts.size')}
        report['normal_draws'] = await draws()
        report['reduced_cycles'] = []
        for i in range(2):
            await page.emulate_media(reduced_motion='reduce')
            await page.wait_for_timeout(800)
            report['reduced_cycles'].append(await draws())
            await page.emulate_media(reduced_motion='no-preference')
            await page.wait_for_timeout(800)
        report['resumed_draws'] = await draws()
        report['ava_textareas'] = await page.locator('[data-agent-window="ava"] textarea').count()
        report['ava_standby'] = 'Standby' in await page.locator('[data-agent-window="ava"]').inner_text()
        print(json.dumps(report,indent=2))
        assert report['contexts'] == 1
        assert all(not counts for counts in report['reduced_cycles'])
        assert report['resumed_draws'].get('rail:sage',0)>0
        assert report['resumed_draws'].get('panel:webster',0)>0
        assert report['resumed_draws'].get('panel:ava',0)>0
        assert report['ava_textareas']==0 and report['ava_standby']
        print('PASS: single renderer, live reduced-motion changes on every visible surface, resumption and decorative-only Ava')

asyncio.run(main())
