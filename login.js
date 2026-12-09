import { chromium } from 'playwright';
import readline from 'readline';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SESSION_FILE = path.join(__dirname, 'session.json');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

(async () => {
  console.log('Dang khoi chay trinh duyet...');
  const browser = await chromium.launch({
    headless: false,
    args: [
      '--disable-blink-features=AutomationControlled',
      '--no-sandbox',
      '--disable-infobars',
      '--window-position=100,100',
      '--disable-extensions',
      '--disable-setuid-sandbox',
      '--start-maximized'
    ]
  });

  const context = await browser.newContext({
    viewport: null, // null = dung kich thuoc cua so that
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh'
  });

  // An dau vet webdriver - buoc quan trong nhat de tranh vong lap dang nhap
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    // Xoa cac thuoc tinh to lo la automation
    delete window.cdc_adoQpoasnfa76pfcZLmcfl_Array;
    delete window.cdc_adoQpoasnfa76pfcZLmcfl_Promise;
    delete window.cdc_adoQpoasnfa76pfcZLmcfl_Symbol;
  });

  const page = await context.newPage();

  // Mo thang Facebook (khong mo group de FB it de y hon)
  console.log('Dang mo Facebook...');
  await page.goto('https://www.facebook.com/', { waitUntil: 'domcontentloaded', timeout: 30000 });

  console.log('\n=============================================================');
  console.log('HUONG DAN DANG NHAP:');
  console.log('1. Dang nhap vao Facebook tren cua so trinh duyet vua hien len.');
  console.log('2. Doi cho trang chu Facebook tai xong hoan toan (co thong bao, feed...)');
  console.log('3. Sau khi dang nhap thanh cong, quay lai day va nhan ENTER.');
  console.log('QUAN TRONG: Chi nhan ENTER khi ban da thay trang chu Facebook day du, KHONG phai trang dang nhap!');
  console.log('=============================================================\n');

  rl.question('Nhan [ENTER] sau khi da dang nhap thanh cong...', async () => {
    console.log('Dang luu thong tin phien dang nhap vao session.json...');
    await context.storageState({ path: SESSION_FILE });
    console.log('Da luu phien dang nhap thanh cong! File session.json da duoc tao/cap nhat.');
    console.log('Ban co the dong cua so trinh duyet va chay "npm run scrape" de kiem tra.');
    await browser.close();
    rl.close();
    process.exit(0);
  });
})();
