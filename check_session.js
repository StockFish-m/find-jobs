import { chromium } from 'playwright';
import fs from 'fs';

(async () => {
  if (!fs.existsSync('session.json')) {
    console.log('SESSION_NOT_FOUND');
    process.exit(0);
  }
  
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ storageState: 'session.json' });
  const page = await context.newPage();
  
  try {
    await page.goto('https://www.facebook.com/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await new Promise(r => setTimeout(r, 3000));
    
    const isLoginPage = await page.evaluate(() => {
      return !!document.querySelector('input[name="email"]') || !!document.querySelector('form[id="login_form"]');
    });

    if (isLoginPage) {
      console.log('LOGIN_FAILED');
    } else {
      console.log('LOGIN_SUCCESS');
    }
  } catch (err) {
    console.error('ERROR:', err.message);
  } finally {
    await browser.close();
  }
})();
