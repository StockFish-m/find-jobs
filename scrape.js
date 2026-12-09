import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SESSION_FILE = path.join(__dirname, 'session.json');
const CONFIG_FILE = path.join(__dirname, 'config.json');
const DB_FILE = path.join(__dirname, 'jobs_db.json');
const SEEN_POSTS_FILE = path.join(__dirname, 'seen_posts.json');
const REPORT_FILE = path.join(__dirname, 'Intern_Jobs.md');
const REPORT_FILE_PARENT = path.join(__dirname, '..', 'Intern_Jobs.md');
const NOTIFY_SCRIPT = path.join(__dirname, 'notify.ps1');

// Helper: Kiểm tra từ khóa có trong text (hỗ trợ tốt tiếng Việt, cũng như ký tự +, #, . như c++, c#, .net, 3+)
function containsWord(text, word) {
  word = word.toLowerCase();
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(?<![a-z0-9\\u00C0-\\u1EF9])${escaped}(?![a-z0-9\\u00C0-\\u1EF9'’])`, 'i');
  return regex.test(text);
}

// Helper: Tách bài viết thành các Khối/Đoạn vị trí công việc riêng biệt (Section / Job Chunks)
function getJobChunks(text) {
  // 1. Tách theo khoảng trắng xuống dòng kép (\n\n)
  const rawParagraphs = text.split(/\n\s*\n+/);
  const chunks = [];

  for (const para of rawParagraphs) {
    // 2. Tách tiếp nếu trong đoạn chứa nhiều đầu mục tuyển dụng (•, ▪, ★, 🔹, ▶, 📌, 🚀, 1., 2., 3., vị trí 1, job 1...)
    const subChunks = para.split(/(?=\n\s*(?:[•▪★🔹▶📌🚀\-\*]|\d+[\.\)]|vị trí|job\s*\d+))/i);
    for (const sub of subChunks) {
      const trimmed = sub.trim();
      if (trimmed.length > 5) {
        chunks.push(trimmed);
      }
    }
  }

  if (chunks.length === 0) chunks.push(text);
  return chunks;
}

// Helper: Loại bỏ các bài viết của sinh viên/ứng viên tự đi xin việc hoặc hỏi đáp (không phải tin tuyển dụng)
function isSeekerOrQuestionPost(t) {
  const seekerPatterns = [
    /\bcho\s+(?:em|e|mình|mk)\s+hỏi\b/i,
    /\bmọi\s+người\s+cho\s+(?:em|e)\s+hỏi\b/i,
    /\bmn\s+cho\s+(?:em|e)\s+hỏi\b/i,
    /\b(?:em|e|mình)\s+(?:đang|muốn|cần)\s+tìm\s+(?:việc|job|chỗ\s+thực\s+tập|đơn\s+vị\s+thực\s+tập|vị\s+trí\s+thực\s+tập|nơi\s+thực\s+tập|công\s+ty\s+thực\s+tập)\b/i,
    /\b(?:em|e)\s+(?:là\s+)?sinh\s+viên\s+năm\b/i,
    /\b(?:em|e)\s+cần\s+hoàn\s+thành\s+thực\s+tập\b/i,
    /\b(?:góp\s+ý|nhận\s+xét|review|sửa)\s+cv\b/i,
    /\bcó\s+(?:ac|anh\s+chị|a\/c)\s+hr\s+nào\b/i,
    /\b(?:em|e)\s+chào\s+(?:a\/c|anh\s*chị|mọi\s+người)\b.*\b(?:tìm\s+thực\s+tập|xin\s+thực\s+tập|apply\s+intern|góp\s+ý\s+cv)\b/is,
    /\bcó\s+ai\s+nhận\s+được\s+mail\b/i
  ];
  return seekerPatterns.some(re => re.test(t));
}

// Helper: Kiểm tra yêu cầu kinh nghiệm >= 1+ hoặc >= 2 năm (loại trừ 0-1 năm / 0-1 yoe)
function hasHighExperience(t) {
  if (/(?<![a-z0-9-])(?:[2-9]|1\d)\s*\+?\s*(?:-\s*\d+\s*)?(?:năm|nam|yoe|years?|yrs?|y\+?)(?![a-z0-9])/i.test(t)) {
    return true;
  }
  if (/(?<![a-z0-9-])1\s*\+\s*(?:năm|nam|yoe|years?|yrs?)(?![a-z0-9])/i.test(t)) {
    return true;
  }
  if (/(?:từ|trên|ít\s*nhất|tối\s*thiểu|min)\s*[1-9]\s*(?:năm|nam|yoe|years?|yrs?)/i.test(t)) {
    return true;
  }
  return false;
}

// Function to clean and check keyword match
function matchesKeywords(text, config, groupUrl = '') {
  const t = text.toLowerCase();

  // 1. Kiểm tra từ khóa địa điểm (hỗ trợ tất cả nhóm Đà Nẵng kể cả nhóm dùng ID số)
  const gLower = (groupUrl || '').toLowerCase();
  const isLocalDaNangGroup = gLower && (
    gLower.includes('danang') || 
    gLower.includes('dn') || 
    gLower.includes('vieclamcnttdn') || 
    gLower.includes('jobitdanang') ||
    gLower.includes('itdanang') ||
    gLower.includes('777110019027822') ||
    gLower.includes('1261520704501124') ||
    gLower.includes('533932866958136')
  );

  let matchesLocation = false;
  if (config.locations && config.locations.length > 0) {
    for (const loc of config.locations) {
      const locLower = loc.toLowerCase();
      if (locLower === 'dn') {
        if (/(?<![a-z0-9\u00C0-\u1EF9])(?:dn|đn)(?![a-z0-9\u00C0-\u1EF9])/i.test(t)) {
          matchesLocation = true;
          break;
        }
      } else if (t.includes(locLower)) {
        matchesLocation = true;
        break;
      }
    }
  } else {
    matchesLocation = true;
  }

  if (!isLocalDaNangGroup && !matchesLocation) {
    return false;
  }

  // Nếu ở nhóm Đà Nẵng nhưng bài đăng ghi rõ chỉ tuyển ở tỉnh/thành khác (HCM, Hà Nội, Bình Dương, Đài Loan...) mà không nhắc Đà Nẵng / Remote -> Loại bỏ
  if (isLocalDaNangGroup && !matchesLocation) {
    const explicitOtherCity = /(?:\[\s*(?:hcm|tp\.?\s*hcm|sài gòn|hà nội|hn|bình dương|cần thơ|đài loan)[^\]]*\]|(?:địa điểm|location|làm việc tại)\s*[:\-]?\s*(?:hà nội|tp\.?\s*hcm|hồ chí minh|quận\s+\d|bình dương|cần thơ))/i.test(t);
    if (explicitOtherCity) return false;
  }

  // 2. Loại bỏ bài hỏi đáp hoặc sinh viên tự đi xin việc
  if (isSeekerOrQuestionPost(t)) return false;

  // Các từ khóa giáo dục / quảng cáo không phải tuyển dụng (luôn loại ở cấp độ khối)
  const alwaysExcludeWords = [
    "học bổng", "thạc sĩ", "tuyển sinh", "khai giảng", "khóa học",
    "giảng viên", "giáo viên", "trợ giảng", "gia sư", "hội thảo", "webinar"
  ];

  // Các vai trò kỹ thuật rõ ràng giúp giữ lại bài nếu lỡ nhắc từ "marketing", "sales"... trong mô tả sản phẩm
  const unambiguousTechRoles = [
    "developer", "dev", "lập trình", "lập trình viên", "programmer", "coder",
    "backend", "back-end", "frontend", "front-end", "fullstack", "full-stack",
    "java", "spring", "springboot", "react", "reactjs", "node", "nodejs", "angular", "vue", "php", "laravel",
    ".net", "dotnet", "asp.net", "c#", "c++", "c/c++", "python", "golang", "flutter", "ios", "android",
    "tester", "kiểm thử", "sdet", "qa", "qc", "pqa",
    "devops", "sre", "sysadmin", "helpdesk", "it support", "it intern", "thực tập sinh it", "thực tập sinh cntt",
    "embedded", "nhúng", "ebd", "mbd", "pentest", "pentester", "cybersecurity",
    "data engineer", "data analyst", "data science", "ai engineer", "ai developer", "ai intern",
    "ui/ux", "ux/ui", "business analyst", "solution builder"
  ];

  const hasEntryKeyword = (str) => {
    for (const kw of config.entryKeywords || []) {
      if (containsWord(str, kw)) return true;
    }
    return false;
  };

  const hasExcludeLevel = (str) => {
    for (const exLevel of config.excludeLevel || []) {
      if (containsWord(str, exLevel)) return true;
    }
    return hasHighExperience(str);
  };

  const chunkHasTech = (chunk, origChunk) => {
    for (const tech of config.technologies || []) {
      if (containsWord(chunk, tech)) return true;
    }
    // Nhận diện chữ "AI" viết hoa (tránh trùng chữ "ai" tiếng Việt)
    if (/\bAI\b/.test(origChunk)) return true;
    return false;
  };

  const chunkIsNonTech = (chunk) => {
    for (const ex of alwaysExcludeWords) {
      if (containsWord(chunk, ex)) return true;
    }
    let hasExclude = false;
    for (const exTech of config.excludeTech || []) {
      if (containsWord(chunk, exTech)) {
        hasExclude = true;
        break;
      }
    }
    if (!hasExclude) return false;

    for (const role of unambiguousTechRoles) {
      if (containsWord(chunk, role)) return false;
    }
    return true;
  };

  // Loại ngay nếu toàn bài mang tính chất tuyển sinh / học bổng / thạc sĩ
  for (const ex of alwaysExcludeWords) {
    if (containsWord(t, ex)) return false;
  }

  // 3. Tách bài viết thành từng Khối vị trí tuyển dụng (Job Chunks)
  const lowerChunks = getJobChunks(t);
  const origChunks = getJobChunks(text);

  const hasAnySeniorOrHighExp = hasExcludeLevel(t);
  const postHasEntryLevel = hasEntryKeyword(t);
  const headerChunk = lowerChunks[0] || '';
  const headerHasEntry = hasEntryKeyword(headerChunk);
  const headerHasExclLevel = hasExcludeLevel(headerChunk);

  // 4. Phân tích từng Khối vị trí riêng biệt (mọi vị trí công nghệ ở mức Intern / Fresher)
  for (let i = 0; i < lowerChunks.length; i++) {
    const chunk = lowerChunks[i];
    const origChunk = origChunks[i] || chunk;

    // A. Phải thuộc ngành công nghệ / IT
    if (!chunkHasTech(chunk, origChunk)) continue;

    // B. Không phải vị trí phi kỹ thuật (Sales, HR, Marketing, Kế toán, Thợ điện...)
    if (chunkIsNonTech(chunk)) continue;

    // C. Phải có cấp độ Intern / Fresher
    const chunkHasEntry = hasEntryKeyword(chunk);
    const canInheritHeaderEntry = headerHasEntry && !headerHasExclLevel;
    const isEntryAllowed = chunkHasEntry || canInheritHeaderEntry || (!hasAnySeniorOrHighExp && postHasEntryLevel);
    if (!isEntryAllowed) continue;

    // D. Nếu khối này yêu cầu Senior / Middle / >=2 năm KN mà KHÔNG ghi Intern/Fresher ngay trên khối -> Bỏ qua khối này
    if (hasExcludeLevel(chunk) && !chunkHasEntry) {
      continue;
    }

    return true;
  }

  return false;
}

function sendNotification(title, message, url) {
  const escTitle = title.replace(/"/g, '`"').replace(/\n/g, ' ');
  const escMsg = message.replace(/"/g, '`"').replace(/\n/g, ' ');
  const escUrl = url.replace(/"/g, '`"');
  
  const command = `powershell -ExecutionPolicy Bypass -File "${NOTIFY_SCRIPT}" -Title "${escTitle}" -Message "${escMsg}" -Url "${escUrl}"`;
  
  exec(command, (error) => {
    if (error) {
      console.error(`Lỗi khi gửi thông báo Toast: ${error.message}`);
    }
  });
}

(async () => {
  // Thêm chế độ bảo vệ ngắt sau tối đa 15 phút để tránh bị treo tiến trình vô hạn
  setTimeout(() => {
    console.error('LỖI: Quá thời gian chạy tối đa (15 phút). Tiến trình tự ngắt.');
    process.exit(1);
  }, 15 * 60 * 1000);

  console.log(`[${new Date().toLocaleString()}] Bắt đầu cào dữ liệu tuyển dụng...`);
  
  // Kiểm tra session.json
  if (!fs.existsSync(SESSION_FILE)) {
    console.error('LỖI: Chưa có file session.json. Hãy chạy lệnh "npm run login" trước để đăng nhập Facebook.');
    sendNotification('Facebook Scraper Error', 'Không tìm thấy session.json. Vui lòng đăng nhập lại.', 'https://facebook.com');
    process.exit(1);
  }
  
  // Load config
  let config = {
    groups: [],
    keywords: [],
    technologies: [],
    locations: [],
    excludeKeywords: []
  };
  if (fs.existsSync(CONFIG_FILE)) {
    try {
      config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
    } catch (e) {
      console.error('Không thể đọc file config.json, sử dụng cấu hình mặc định.');
    }
  }

  // Load database
  let db = {};
  if (fs.existsSync(DB_FILE)) {
    try {
      db = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
    } catch (e) {
      console.error('Không thể đọc file jobs_db.json, khởi tạo database trống.');
    }
  }

  // Load seen posts history
  let seenPosts = {};
  if (fs.existsSync(SEEN_POSTS_FILE)) {
    try {
      seenPosts = JSON.parse(fs.readFileSync(SEEN_POSTS_FILE, 'utf-8'));
    } catch (e) {
      seenPosts = {};
    }
  }

  // Hàm tạo delay ngẫu nhiên để giống người thật hơn
  const randomDelay = (min, max) => new Promise(resolve => setTimeout(resolve, Math.floor(Math.random() * (max - min + 1) + min)));

  // Khởi chạy trình duyệt với nhiều biện pháp qua mặt (stealth) hơn
  const browser = await chromium.launch({
    headless: false, // Đã đổi thành false theo yêu cầu để an toàn hơn (sẽ hiện cửa sổ trình duyệt khi chạy)
    args: [
      '--disable-blink-features=AutomationControlled',
      '--no-sandbox',
      '--disable-infobars',
      '--window-position=0,0',
      '--ignore-certifcate-errors',
      '--ignore-certifcate-errors-spki-list',
      '--disable-extensions',
      '--disable-setuid-sandbox'
    ]
  });
  
  const context = await browser.newContext({
    storageState: SESSION_FILE,
    viewport: { width: 1366 + Math.floor(Math.random() * 200), height: 768 + Math.floor(Math.random() * 100) }, // Kích thước màn hình ngẫu nhiên
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    geolocation: { longitude: 108.2022, latitude: 16.0544 }, // Tọa độ Đà Nẵng
    permissions: ['geolocation']
  });
  
  // Ẩn dấu vết webdriver
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
  });

  const page = await context.newPage();
  const allScrapedPosts = [];
  const initialSeenPosts = new Set(Object.keys(seenPosts));
  
  try {
    for (const groupUrl of config.groups) {
      console.log(`Đang quét nhóm: ${groupUrl}`);
      try {
        // Chờ ngẫu nhiên từ 3-7 giây trước khi vào nhóm mới để không bị nhận diện là bot spam
        let targetUrl = groupUrl;
        if (!targetUrl.includes('sorting_setting=')) {
          targetUrl += targetUrl.includes('?') ? '&sorting_setting=CHRONOLOGICAL' : '?sorting_setting=CHRONOLOGICAL';
        }
        console.log(`Navigating to group: ${targetUrl}`);
        await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await randomDelay(5000, 8000); // Đợi trang tải xong hẳn
        
        const groupPosts = [];
        let oldPostsInGroup = 0;
        console.log('Bắt đầu quét và cuộn trang tuần tự một cách tự nhiên...');
        
        let scrollCount = 0;
        for (let i = 0; i < 15; i++) {
          scrollCount = i + 1;
          // 1. Trích xuất các bài đăng hiện tại trên màn hình
          const parsed = await page.evaluate((gUrl) => {
            // Auto-click "Xem thêm" / "See more" buttons to un-truncate full post text
            try {
              const seeMoreBtns = Array.from(document.querySelectorAll('div[role="button"], span[role="button"]'))
                .filter(b => b.innerText && (b.innerText.includes('Xem thêm') || b.innerText.includes('See more')));
              seeMoreBtns.forEach(b => { try { b.click(); } catch(e){} });
            } catch(e) {}

            const results = [];
            
            // Helper function to extract best URL
            // wrapper: phần tử DOM chứa toàn bộ bài đăng
            const getBestPostUrl = (links, groupUrl, wrapper) => {
              // Helper: lấy group ID từ URL nhóm
              const getGroupId = () => {
                const m = groupUrl.match(/groups\/([^/?]+)/);
                return m ? m[1] : null;
              };
              
              // 1. Tìm link chứa /posts/ hoặc /permalink/ hoặc /multi_permalinks/
              let directLink = links.find(link => {
                const href = link.getAttribute('href') || '';
                if (href.includes('/user/') || href.includes('/people/') || href.includes('profile.php')) return false;
                return href.includes('/posts/') || href.includes('/permalink/') || href.includes('/multi_permalinks/');
              });
              
              if (directLink) {
                let href = directLink.getAttribute('href') || '';
                if (href.startsWith('/')) href = 'https://www.facebook.com' + href;
                const cIdx = href.indexOf('?comment_id');
                if (cIdx !== -1) href = href.substring(0, cIdx);
                const qIdx = href.indexOf('?');
                if (qIdx !== -1) href = href.substring(0, qIdx);
                return href;
              }
              
              // 2. Tìm link ảnh có chứa set=gm.<post_id> để tái tạo link bài viết
              let photoLink = links.find(link => {
                const href = link.getAttribute('href') || '';
                return href.includes('set=gm.');
              });
              
              if (photoLink) {
                const href = photoLink.getAttribute('href') || '';
                const match = href.match(/set=gm\.(\d+)/);
                if (match && match[1]) {
                  return groupUrl + '/posts/' + match[1] + '/';
                }
              }
              
              // 3. Tìm post ID trong data-ft JSON bên trong wrapper của bài viết này
              // Facebook nhúng top_level_post_id vào data-ft ngay cả với bài text thuần
              // Giới hạn trong wrapper để tránh lấy nhầm ID của bài khác trên trang
              const ftElements = wrapper ? wrapper.querySelectorAll('[data-ft]') : [];
              for (const el of ftElements) {
                try {
                  const ft = JSON.parse(el.getAttribute('data-ft'));
                  const pid = ft.top_level_post_id || ft.content_owner_id_new;
                  if (pid) {
                    const gid = getGroupId();
                    if (gid) return `https://www.facebook.com/groups/${gid}/posts/${pid}/`;
                  }
                } catch (e) { /* bỏ qua nếu JSON không hợp lệ */ }
              }
              
              // 4. Leo ngược DOM từ link đầu tiên để tìm data-ft ở cấp cha
              const ancestorFt = links[0]?.closest('[data-ft]');
              if (ancestorFt) {
                try {
                  const ft = JSON.parse(ancestorFt.getAttribute('data-ft'));
                  const pid = ft.top_level_post_id || ft.content_owner_id_new;
                  if (pid) {
                    const gid = getGroupId();
                    if (gid) return `https://www.facebook.com/groups/${gid}/posts/${pid}/`;
                  }
                } catch (e) { /* bỏ qua */ }
              }
              
              // Không thể xác định link trực tiếp cho bài viết văn bản thuần
              return null;
            };

            // Tìm tất cả các phần tử chứa tên tác giả bài viết
            const profiles = Array.from(document.querySelectorAll('[data-ad-rendering-role="profile_name"]'));
            
            profiles.forEach((prof) => {
              const author = prof.innerText.trim();
              if (!author || author === 'Không rõ') return;
              
              // Đi ngược lên cha để tìm wrapper chứa toàn bộ bài viết (tối đa 7 cấp)
              let wrapper = prof;
              for (let depth = 0; depth < 7; depth++) {
                if (!wrapper.parentElement) break;
                wrapper = wrapper.parentElement;
              }
              
              const links = Array.from(wrapper.querySelectorAll('a'));
              const postUrl = getBestPostUrl(links, gUrl, wrapper);
              
              if (!postUrl) return; // Không tìm thấy link bài viết
              
              // Tìm nội dung bài đăng (div[dir="auto"])
              const dirDivs = Array.from(wrapper.querySelectorAll('div[dir="auto"]'));
              let content = '';
              for (const div of dirDivs) {
                // Loại bỏ bình luận
                let isComment = false;
                let parent = div.parentElement;
                while (parent && parent !== wrapper) {
                  if (parent.getAttribute('role') === 'group' || parent.classList.contains('comment') || parent.id?.includes('comment')) {
                    isComment = true;
                    break;
                  }
                  parent = parent.parentElement;
                }
                if (isComment) continue;
                
                const txt = div.innerText.trim();
                if (txt.length > 30 && !txt.includes('Thích') && !txt.includes('Bình luận') && !txt.includes('Chia sẻ')) {
                  content = txt;
                  break;
                }
              }
              
              if (content && postUrl) {
                results.push({
                  author,
                  url: postUrl,
                  content
                });
              }
            });
            
            return results;
          }, groupUrl);
          
          // 2. Gom các bài viết tìm được, lọc trùng và đếm số bài đã từng thấy trong các lần quét trước
          for (const post of parsed) {
            const isNewToGroup = !groupPosts.some(p => p.url === post.url);
            if (isNewToGroup) {
              groupPosts.push(post);
              // Chỉ đếm là bài cũ nếu nó đã tồn tại trong database hoặc seenPosts từ các lần quét trước
              if (initialSeenPosts.has(post.url) || db[post.url]) {
                oldPostsInGroup++;
              }
            }
            seenPosts[post.url] = Date.now();
          }

          // Dừng sớm nếu đã cuộn ít nhất 7 lần VÀ phát hiện ít nhất 6 bài cũ từ lần chạy trước (đảm bảo luôn quét sâu 25-40 bài)
          if (scrollCount >= 7 && oldPostsInGroup >= 6) {
            console.log(`Đã phát hiện ${oldPostsInGroup} bài viết cũ đã lưu từ trước. Dừng cuộn sớm ở lần thứ ${scrollCount}.`);
            break;
          }
          
          // 3. Cuộn thêm một khoảng và chờ ngẫu nhiên để giống người thật
          await page.evaluate(() => {
            const scrollDistance = 800 + Math.floor(Math.random() * 800); // Cuộn từ 800 đến 1600 pixel
            window.scrollBy({ top: scrollDistance, behavior: 'smooth' });
          });
          await randomDelay(1500, 3000); // Đợi 1.5-3 giây để load bài
        }
        
        console.log(`Quét nhóm thành công. Tìm thấy tổng cộng ${groupPosts.length} bài đăng sau ${scrollCount} lần cuộn.`);
        
        // Loại trùng lặp và thêm vào danh sách chung
        for (const post of groupPosts) {
          if (!allScrapedPosts.some(p => p.url === post.url)) {
            post.groupUrl = groupUrl;
            allScrapedPosts.push(post);
          }
        }
      } catch (groupErr) {
        console.error(`Lỗi khi quét nhóm ${groupUrl}:`, groupErr.message);
      }
    }
    
    console.log(`\n=============================================================`);
    console.log(`Tổng số bài đăng thu thập được: ${allScrapedPosts.length}`);
    allScrapedPosts.forEach((post, idx) => {
      console.log(`[Bài đăng #${idx + 1}] Tác giả: ${post.author} | Nhóm: ${post.groupUrl}`);
      console.log(`Nội dung (tóm tắt): ${post.content.substring(0, 200).replace(/\n/g, ' ')}...`);
    });
    
    // Lọc theo từ khóa
    const matchingJobs = allScrapedPosts.filter(post => matchesKeywords(post.content, config, post.groupUrl));
    console.log(`Số bài đăng khớp từ khóa: ${matchingJobs.length}`);
    
    const newJobs = [];
    for (const job of matchingJobs) {
      if (!db[job.url]) {
        newJobs.push(job);
        db[job.url] = {
          author: job.author,
          scrapedAt: new Date().toISOString()
        };
      }
    }
    
    console.log(`Số bài đăng mới chưa gửi thông báo: ${newJobs.length}`);
    
    if (newJobs.length > 0) {
      // Cập nhật database với các tin mới
      for (const job of newJobs) {
        db[job.url] = {
          author: job.author,
          content: job.content,
          scrapedAt: new Date().toISOString()
        };
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
      
      // Gửi thông báo Toast trên Windows (dùng tin đầu tiên hoặc tổng hợp)
      const latestJob = newJobs[0];
      const title = `Tìm thấy ${newJobs.length} tin Intern/Fresher IT mới!`;
      const msg = `Đăng bởi: ${latestJob.author} - Click để xem chi tiết.`;
      sendNotification(title, msg, latestJob.url);
    } else {
      console.log('Không có tin tuyển dụng mới nào khớp từ khóa.');
    }
    
    // Luôn rebuild lại file báo cáo từ DB, sắp xếp theo ngày mới nhất
    {
      // Đọc lại DB (đã cập nhật nếu có tin mới)
      let freshDb = {};
      if (fs.existsSync(DB_FILE)) {
        try { freshDb = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8')); } catch(e) {}
      }
      
      // Sắp xếp tất cả entry theo scrapedAt giảm dần (mới nhất trên đầu)
      const entries = Object.entries(freshDb)
        .filter(([url, data]) => data.content && data.author)
        .sort(([, a], [, b]) => new Date(b.scrapedAt) - new Date(a.scrapedAt));
      
      let reportContent = `# Báo cáo Tin tuyển dụng Intern / Fresher Công nghệ (Đà Nẵng / Remote)\n\n`;
      for (const [url, data] of entries) {
        const timeStr = new Date(data.scrapedAt).toLocaleString('vi-VN');
        const cLower = data.content.toLowerCase();
        
        const tags = [];
        if (containsWord(cLower, 'java') || containsWord(cLower, 'spring')) tags.push('`Java`');
        if (containsWord(cLower, 'react') || containsWord(cLower, 'vue') || containsWord(cLower, 'angular') || containsWord(cLower, 'node') || containsWord(cLower, 'web') || containsWord(cLower, 'frontend') || containsWord(cLower, 'backend') || containsWord(cLower, 'php') || containsWord(cLower, 'laravel')) tags.push('`Web`');
        if (containsWord(cLower, 'mobile') || containsWord(cLower, 'ios') || containsWord(cLower, 'android') || containsWord(cLower, 'flutter')) tags.push('`Mobile`');
        if (containsWord(cLower, '.net') || containsWord(cLower, 'dotnet') || containsWord(cLower, 'c#')) tags.push('`.NET/C#`');
        if (containsWord(cLower, 'python') || containsWord(cLower, 'django') || containsWord(cLower, 'fastapi')) tags.push('`Python`');
        if (containsWord(cLower, 'c++') || containsWord(cLower, 'embedded') || containsWord(cLower, 'nhúng') || containsWord(cLower, 'ebd') || containsWord(cLower, 'mbd') || containsWord(cLower, 'iot')) tags.push('`Embedded/C++`');
        if (containsWord(cLower, 'tester') || containsWord(cLower, 'testing') || containsWord(cLower, 'qa') || containsWord(cLower, 'qc') || containsWord(cLower, 'pqa') || containsWord(cLower, 'sdet') || containsWord(cLower, 'kiểm thử')) tags.push('`Tester/QA`');
        if (containsWord(cLower, 'devops') || containsWord(cLower, 'sysadmin') || containsWord(cLower, 'system') || containsWord(cLower, 'cloud') || containsWord(cLower, 'network') || containsWord(cLower, 'helpdesk') || containsWord(cLower, 'it support') || containsWord(cLower, 'ams')) tags.push('`System/DevOps/IT`');
        if (/\bAI\b/.test(data.content) || containsWord(cLower, 'data') || containsWord(cLower, 'machine learning') || containsWord(cLower, 'llm')) tags.push('`AI/Data`');
        if (containsWord(cLower, 'security') || containsWord(cLower, 'cybersecurity') || containsWord(cLower, 'pentest')) tags.push('`Security`');
        if (containsWord(cLower, 'ui/ux') || containsWord(cLower, 'ux/ui') || containsWord(cLower, 'figma') || containsWord(cLower, 'business analyst') || containsWord(cLower, 'it ba')) tags.push('`BA/UI-UX`');
        if (containsWord(cLower, 'intern') || containsWord(cLower, 'thực tập') || containsWord(cLower, 'tts') || containsWord(cLower, 'trainee')) tags.push('`Intern`');
        if (containsWord(cLower, 'fresher')) tags.push('`Fresher`');
        if (containsWord(cLower, 'phụ cấp') || containsWord(cLower, 'trợ cấp') || containsWord(cLower, 'lương') || containsWord(cLower, 'dấu mộc')) tags.push('`Có Trợ Cấp/Dấu Mộc`');

        const tagStr = tags.length > 0 ? tags.join(' ') : '`IT/CNTT`';

        reportContent += `### 📌 Tin tuyển dụng từ ${data.author}\n`;
        reportContent += `- **Phân loại**: ${tagStr}\n`;
        reportContent += `- **Thời gian quét**: ${timeStr}\n`;
        reportContent += `- **Link bài đăng**: [Xem chi tiết bài viết trên Facebook](${url})\n`;
        reportContent += `- **Nội dung tóm tắt**:\n\n`;
        reportContent += `> ${data.content.replace(/\n/g, '\n> ')}\n\n`;
        reportContent += `---\n\n`;
      }
      
      fs.writeFileSync(REPORT_FILE, reportContent, 'utf-8');
      fs.writeFileSync(REPORT_FILE_PARENT, reportContent, 'utf-8');
      console.log(`Đã rebuild báo cáo với ${entries.length} tin (sắp xếp theo ngày mới nhất).`);
    }

    // Lưu danh sách tất cả các bài viết đã thấy để dùng cho việc dừng cuộn sớm ở lần sau
    try {
      fs.writeFileSync(SEEN_POSTS_FILE, JSON.stringify(seenPosts, null, 2), 'utf-8');
    } catch (e) {}

    // Tự động lưu lại session mới nếu đăng nhập thành công (giúp không phải đăng nhập lại lần sau)
    try {
      const state = await context.storageState();
      const hasCUser = state.cookies.some(cookie => cookie.name === 'c_user');
      if (hasCUser) {
        await context.storageState({ path: SESSION_FILE });
        console.log('Đã cập nhật và làm mới file session.json.');
      } else {
        console.log('Không cập nhật session do chưa đăng nhập (thiếu cookie c_user).');
      }
    } catch (saveErr) {
      console.warn('Không thể lưu session:', saveErr.message);
    }

  } catch (err) {
    console.error('Lỗi hệ thống khi cào dữ liệu:', err);
    sendNotification('Facebook Scraper Error', `Có lỗi xảy ra: ${err.message}`, 'https://facebook.com');
  } finally {
    await browser.close();
    console.log(`[${new Date().toLocaleString()}] Hoàn thành công việc quét dữ liệu.`);
    process.exit(0);
  }
})();

