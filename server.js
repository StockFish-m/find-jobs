import express from 'express';
import { WebSocketServer } from 'ws';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn, exec } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3088;
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const CONFIG_FILE = path.join(__dirname, 'config.json');
const DB_FILE = path.join(__dirname, 'jobs_db.json');
const LOG_FILE = path.join(__dirname, 'scraper_log.txt');

// Helper: Đọc JSON an toàn
function readJsonFile(filePath, defaultValue = {}) {
  if (!fs.existsSync(filePath)) return defaultValue;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch (e) {
    console.error(`Lỗi khi đọc file ${filePath}:`, e);
    return defaultValue;
  }
}

// API: Lấy danh sách việc làm
app.get('/api/jobs', (req, res) => {
  const db = readJsonFile(DB_FILE, {});
  const jobs = Object.entries(db).map(([url, data]) => ({
    url,
    ...data
  })).sort((a, b) => new Date(b.scrapedAt) - new Date(a.scrapedAt));
  
  res.json(jobs);
});

// API: Xóa một công việc khỏi database
app.delete('/api/jobs', (req, res) => {
  const { url } = req.body;
  if (!url) return res.status(400).json({ error: 'Thiếu URL công việc' });

  const db = readJsonFile(DB_FILE, {});
  if (db[url]) {
    delete db[url];
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
      res.json({ success: true, message: 'Đã xóa công việc khỏi cơ sở dữ liệu.' });
    } catch (err) {
      res.status(500).json({ error: 'Không thể lưu thay đổi vào cơ sở dữ liệu' });
    }
  } else {
    res.status(404).json({ error: 'Không tìm thấy công việc' });
  }
});

// API: Lấy cấu hình lọc và nhóm
app.get('/api/config', (req, res) => {
  const config = readJsonFile(CONFIG_FILE, {});
  res.json(config);
});

// API: Lưu cấu hình mới
app.post('/api/config', (req, res) => {
  const newConfig = req.body;
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(newConfig, null, 2), 'utf-8');
    res.json({ success: true, message: 'Đã cập nhật cấu hình thành công!' });
  } catch (err) {
    res.status(500).json({ error: 'Không thể ghi file cấu hình.' });
  }
});

// API: Lấy trạng thái Task Scheduler
app.get('/api/scheduler', (req, res) => {
  exec('schtasks /query /tn "FB_Job_Scraper" /fo LIST', (error, stdout, stderr) => {
    if (error) {
      return res.json({
        active: false,
        error: error.message,
        details: 'Không tìm thấy tác vụ FB_Job_Scraper trong Task Scheduler hoặc không có quyền truy cập.'
      });
    }

    const lines = stdout.split('\n');
    const info = {};
    lines.forEach(line => {
      const idx = line.indexOf(':');
      if (idx !== -1) {
        const key = line.substring(0, idx).trim();
        const val = line.substring(idx + 1).trim();
        if (key) {
          info[key] = val;
        }
      }
    });

    res.json({
      active: true,
      taskName: info['TaskName'] || '\\FB_Job_Scraper',
      nextRunTime: info['Next Run Time'] || 'N/A',
      status: info['Status'] || 'Ready',
      logonMode: info['Logon Mode'] || 'N/A'
    });
  });
});

// API: Cập nhật giờ chạy tự động trong Task Scheduler
app.post('/api/scheduler', (req, res) => {
  const { time } = req.body; // định dạng "HH:mm" (ví dụ "15:00")
  if (!time || !/^\d{2}:\d{2}$/.test(time)) {
    return res.status(400).json({ error: 'Giờ chạy không đúng định dạng HH:mm' });
  }

  // Sử dụng schtasks để thay đổi giờ bắt đầu
  exec(`schtasks /change /tn "FB_Job_Scraper" /st ${time}`, (error, stdout, stderr) => {
    if (error) {
      console.error(error);
      return res.status(500).json({
        error: 'Lỗi khi cập nhật Task Scheduler. Hãy đảm bảo bạn chạy ứng dụng với quyền Administrator.',
        details: error.message
      });
    }
    res.json({ success: true, message: `Đã đổi giờ chạy tự động sang ${time} thành công!`, stdout });
  });
});

// API: Lấy lịch sử log cào gần nhất
app.get('/api/logs', (req, res) => {
  if (!fs.existsSync(LOG_FILE)) {
    return res.send('Chưa có lịch sử hoạt động.');
  }
  try {
    const logs = fs.readFileSync(LOG_FILE, 'utf-8');
    // Trả về 1000 dòng cuối cùng
    const lines = logs.split('\n');
    const lastLines = lines.slice(-200).join('\n');
    res.send(lastLines);
  } catch (err) {
    res.status(500).send('Không thể đọc file log.');
  }
});

// API: Kiểm tra trạng thái session đăng nhập Facebook
app.get('/api/session-status', (req, res) => {
  const sessionPath = path.join(__dirname, 'session.json');
  if (!fs.existsSync(sessionPath)) {
    return res.json({ loggedIn: false, message: 'Chưa đăng nhập (thiếu session.json)' });
  }
  try {
    const stats = fs.statSync(sessionPath);
    if (stats.size < 100) {
      return res.json({ loggedIn: false, message: 'File session.json rỗng hoặc không hợp lệ.' });
    }
    const session = JSON.parse(fs.readFileSync(sessionPath, 'utf-8'));
    // Đếm số lượng cookies
    const cookiesCount = session.cookies ? session.cookies.length : 0;
    res.json({
      loggedIn: cookiesCount > 0,
      cookiesCount,
      lastModified: stats.mtime,
      message: cookiesCount > 0 ? `Đã đăng nhập (${cookiesCount} cookies)` : 'Session không chứa cookies hợp lệ'
    });
  } catch (e) {
    res.json({ loggedIn: false, error: e.message, message: 'Lỗi đọc session.json' });
  }
});

// Tạo server HTTP và WebSocket
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

let activeProcess = null;

wss.on('connection', (ws) => {
  console.log('Client WebSocket đã kết nối.');

  ws.on('message', async (message) => {
    try {
      const data = JSON.parse(message);
      
      if (data.action === 'run-scrape') {
        if (activeProcess) {
          ws.send(JSON.stringify({ event: 'log', data: '\n[Hệ thống] Đang có một tiến trình khác chạy. Vui lòng đợi hoặc hủy nó trước.' }));
          return;
        }

        ws.send(JSON.stringify({ event: 'log', data: '[Hệ thống] Bắt đầu chạy cào dữ liệu (scrape.js)...\n' }));
        
        activeProcess = spawn('node', ['scrape.js'], { cwd: __dirname });
        
        activeProcess.stdout.on('data', (chunk) => {
          ws.send(JSON.stringify({ event: 'log', data: chunk.toString() }));
        });

        activeProcess.stderr.on('data', (chunk) => {
          ws.send(JSON.stringify({ event: 'log', data: `LỖI: ${chunk.toString()}` }));
        });

        activeProcess.on('close', (code) => {
          ws.send(JSON.stringify({ event: 'exit', code }));
          activeProcess = null;
        });
      }

      else if (data.action === 'run-login') {
        if (activeProcess) {
          ws.send(JSON.stringify({ event: 'log', data: '\n[Hệ thống] Đang có một tiến trình khác chạy. Vui lòng đợi hoặc hủy nó trước.' }));
          return;
        }

        ws.send(JSON.stringify({ event: 'log', data: '[Hệ thống] Đang mở trình duyệt đăng nhập (login.js)...\n' }));
        ws.send(JSON.stringify({ event: 'log', data: '[Hệ thống] Một cửa sổ trình duyệt Chromium sẽ hiện lên trên máy tính của bạn.\n' }));
        ws.send(JSON.stringify({ event: 'log', data: '[Hệ thống] Vui lòng đăng nhập Facebook trên trình duyệt đó, đợi tải xong trang nhóm.\n' }));
        ws.send(JSON.stringify({ event: 'log', data: '[Hệ thống] Sau khi đăng nhập thành công, nhấn nút "Lưu phiên đăng nhập" trên giao diện này.\n\n' }));

        activeProcess = spawn('node', ['login.js'], { cwd: __dirname });

        activeProcess.stdout.on('data', (chunk) => {
          ws.send(JSON.stringify({ event: 'log', data: chunk.toString() }));
        });

        activeProcess.stderr.on('data', (chunk) => {
          ws.send(JSON.stringify({ event: 'log', data: `LỖI: ${chunk.toString()}` }));
        });

        activeProcess.on('close', (code) => {
          ws.send(JSON.stringify({ event: 'exit', code }));
          activeProcess = null;
        });
      }

      else if (data.action === 'login-input') {
        if (activeProcess) {
          ws.send(JSON.stringify({ event: 'log', data: '[Hệ thống] Đang gửi xác nhận ENTER tới trình đăng nhập...\n' }));
          activeProcess.stdin.write('\n');
        } else {
          ws.send(JSON.stringify({ event: 'log', data: '[Hệ thống] Không có tiến trình đăng nhập nào đang chạy.\n' }));
        }
      }

      else if (data.action === 'kill-process') {
        if (activeProcess) {
          ws.send(JSON.stringify({ event: 'log', data: '\n[Hệ thống] Đang dừng tiến trình hiện tại...\n' }));
          activeProcess.kill();
          activeProcess = null;
          ws.send(JSON.stringify({ event: 'exit', code: -1 }));
        } else {
          ws.send(JSON.stringify({ event: 'log', data: '[Hệ thống] Không có tiến trình nào đang chạy để dừng.\n' }));
        }
      }
    } catch (err) {
      console.error(err);
      ws.send(JSON.stringify({ event: 'log', data: `[Lỗi WebSocket] ${err.message}` }));
    }
  });

  ws.on('close', () => {
    console.log('Client WebSocket đã ngắt kết nối.');
  });
});

server.listen(PORT, () => {
  console.log(`=============================================================`);
  console.log(`DASHBOARD HOẠT ĐỘNG TẠI: http://localhost:${PORT}`);
  console.log(`=============================================================`);
});
