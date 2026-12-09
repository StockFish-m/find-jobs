# ðŸ•µï¸â€â™‚ï¸ Facebook Group Intern Job Scraper

Dá»± Ã¡n nÃ y giÃºp báº¡n tá»± Ä‘á»™ng tÃ¬m kiáº¿m cÃ¡c bÃ i viáº¿t tuyá»ƒn dá»¥ng thá»±c táº­p sinh (Intern) vá» **Java** hoáº·c **Web** trÃªn nhÃ³m Facebook [Tuyá»ƒn dá»¥ng thá»±c táº­p sinh](https://www.facebook.com/groups/777110019027822) vÃ o 15:00 hÃ ng ngÃ y.

---

## ðŸ› ï¸ CÃ i Ä‘áº·t vÃ  sá»­ dá»¥ng

### BÆ°á»›c 1: ÄÄƒng nháº­p Facebook láº§n Ä‘áº§u tiÃªn Ä‘á»ƒ lÆ°u phiÃªn Ä‘Äƒng nháº­p
Äá»ƒ trÃ¡nh viá»‡c Facebook cháº·n do yÃªu cáº§u máº­t kháº©u má»—i láº§n quÃ©t, báº¡n cáº§n lÆ°u trá»¯ phiÃªn Ä‘Äƒng nháº­p (`session.json`) trÆ°á»›c:

1. Má»Ÿ terminal táº¡i thÆ° má»¥c nÃ y vÃ  cháº¡y lá»‡nh:
   ```bash
   npm run login
   ```
2. Má»™t cá»­a sá»• trÃ¬nh duyá»‡t Chromium sáº½ má»Ÿ ra. Báº¡n tiáº¿n hÃ nh Ä‘Äƒng nháº­p vÃ o Facebook báº±ng tÃ i khoáº£n cá»§a mÃ¬nh.
3. Äiá»u hÆ°á»›ng tá»›i nhÃ³m: `https://www.facebook.com/groups/777110019027822` (náº¿u trÃ¬nh duyá»‡t chÆ°a tá»± chuyá»ƒn). Äáº£m báº£o báº¡n Ä‘Ã£ tháº¥y giao diá»‡n cá»§a nhÃ³m.
4. Quay láº¡i cá»­a sá»• Terminal cá»§a báº¡n vÃ  nháº¥n **[ENTER]**.
5. ChÆ°Æ¡ng trÃ¬nh sáº½ lÆ°u láº¡i file `session.json` vÃ  tá»± Ä‘á»™ng Ä‘Ã³ng trÃ¬nh duyá»‡t.

### BÆ°á»›c 2: Cháº¡y kiá»ƒm thá»­ quÃ©t dá»¯ liá»‡u
Äá»ƒ thá»­ cÃ o dá»¯ liá»‡u ngay láº­p tá»©c, hÃ£y cháº¡y:
```bash
npm run scrape
```
- Káº¿t quáº£ quÃ©t sáº½ tá»± Ä‘á»™ng cáº­p nháº­t vÃ o file: [Intern_Jobs.md](file:///d:/Stock/My%20experience/Intern_Jobs.md)
- Náº¿u cÃ³ bÃ i Ä‘Äƒng má»›i phÃ¹ há»£p tá»« khÃ³a, má»™t thÃ´ng bÃ¡o Windows Toast Notification sáº½ hiá»‡n lÃªn á»Ÿ gÃ³c mÃ n hÃ¬nh.
- Nháº­t kÃ½ hoáº¡t Ä‘á»™ng sáº½ Ä‘Æ°á»£c ghi vÃ o file `scraper_log.txt`.

---

## â° Cáº¥u hÃ¬nh cháº¡y tá»± Ä‘á»™ng vÃ o 15:00 hÃ ng ngÃ y trÃªn Windows

ChÃºng tÃ´i sá»­ dá»¥ng **Windows Task Scheduler** Ä‘á»ƒ cháº¡y file `run.bat` má»™t cÃ¡ch tá»± Ä‘á»™ng vÃ  áº©n:

### CÃ¡ch 1: Sá»­ dá»¥ng Command Prompt (Nhanh nháº¥t)
Má»Ÿ Command Prompt vá»›i quyá»n Administrator (nháº¥p chuá»™t pháº£i vÃ o Command Prompt -> Run as Administrator) vÃ  cháº¡y lá»‡nh sau Ä‘á»ƒ tá»± Ä‘á»™ng Ä‘Äƒng kÃ½ tÃ¡c vá»¥:

```cmd
schtasks /create /tn "FB_Job_Scraper" /tr "\"d:\Stock\My experience\fb_job_scraper\run.bat\"" /sc daily /st 15:00 /f
```

*LÆ°u Ã½: Thay Ä‘á»•i Ä‘Æ°á»ng dáº«n Ä‘áº¿n file `run.bat` náº¿u báº¡n lÆ°u thÆ° má»¥c á»Ÿ vá»‹ trÃ­ khÃ¡c.*

### CÃ¡ch 2: Thiáº¿t láº­p thá»§ cÃ´ng qua Giao diá»‡n Windows Task Scheduler
1. Nháº¥n phÃ­m `Windows`, tÃ¬m kiáº¿m **Task Scheduler** vÃ  má»Ÿ á»©ng dá»¥ng.
2. Chá»n **Create Basic Task...** á»Ÿ khung bÃªn pháº£i.
3. Nháº­p tÃªn tÃ¡c vá»¥ (vÃ­ dá»¥: `FB_Job_Scraper`) -> Nháº¥n **Next**.
4. Chá»n **Daily** -> Nháº¥n **Next**.
5. Nháº­p thá»i gian báº¯t Ä‘áº§u (vÃ­ dá»¥: `15:00:00`) -> Nháº¥n **Next**.
6. Chá»n **Start a program** -> Nháº¥n **Next**.
7. Táº¡i Ã´ **Program/script**, nháº¥n *Browse...* vÃ  chá»n file `run.bat` táº¡i Ä‘Æ°á»ng dáº«n `d:\Stock\My experience\fb_job_scraper\run.bat`.
8. Nháº¥n **Next** -> Nháº¥n **Finish**.
