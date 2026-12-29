const express = require('express');
const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');
const path = require('path');

// ==================== การตั้งค่าเซิร์ฟเวอร์ ====================
const app = express();
const PORT = process.env.PORT || 3000;
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || "";
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID || "";
const TARGET_URL = "https://senzv2.com/stocks";
const CHECK_INTERVAL_MS = 30000; // เช็กทุก 30 วินาที
const CONFIG_FILE = path.join(__dirname, 'config.json');
// ==============================================================

app.use(express.json());

// รายชื่อสัตว์เลี้ยงครบ 100% ตามหน้าเว็บจริง (Divine 10, Eternal 18, Secret 23, Event 3)
const DEFAULT_PETS = {
    Divine: [
        "Krampus Skywhale", "Prismare", "Fractal Frost", "Obsidian Rex", "Royal Skywhale",
        "ArchAngel", "World Burner", "Nightflame", "Kitsune", "Unicorn"
    ],
    Eternal: [
        "Midnight Mauler", "Abyssjaw", "Pinecrest Turtle", "Viridian Prowler", "Celestial Sunlion",
        "Pegasus", "Skeleton Horse", "Gorilla King", "Frosthorn Bear", "Oni Tiger",
        "General Nutcracker", "Eternal Lunar Rabbit", "Tempest Bull", "Mosasaurus", "El Maja",
        "Lava Dragon", "Phoenix", "Ice Dragon"
    ],
    Secret: [
        "Frost Wendigo", "Tideler", "Aurora Stag", "Borealis Jellyfish", "Starry Fox",
        "Centaur", "RazorFang", "Pure Jellyfish", "Gargoyle", "Mutant Shark",
        "Canefang", "Stag", "Cosmic Dragon", "Nutcracker Construct", "Cosmic Skeleton",
        "Thundercoil", "Stormclaw Wolf", "Tralaledon", "TRex", "Kraken",
        "Cerberus", "Yeti", "King Snake"
    ],
    Event: [
        "Butterfly Bloom", "Slick Rick", "Tidal Surge"
    ]
};

// โหลดหรือสร้างค่าการเปิด-ปิดรายตัว
let enabledPets = {};

function loadConfig() {
    if (fs.existsSync(CONFIG_FILE)) {
        try {
            const raw = fs.readFileSync(CONFIG_FILE, 'utf8');
            enabledPets = JSON.parse(raw);
            return;
        } catch (err) {
            console.error("[Config Load Error]", err.message);
        }
    }
    // ค่าเริ่มต้น: เปิดแจ้งเตือนทุกตัว
    for (const list of Object.values(DEFAULT_PETS)) {
        for (const pet of list) {
            enabledPets[pet] = true;
        }
    }
    saveConfig();
}

function saveConfig() {
    try {
        fs.writeFileSync(CONFIG_FILE, JSON.stringify(enabledPets, null, 2), 'utf8');
    } catch (err) {
        console.error("[Config Save Error]", err.message);
    }
}

loadConfig();

// ฟังก์ชันส่งแจ้งเตือนเข้า Telegram Bot (ไวสุด 1-2 วินาที ไม่ติด Error 429)
async function sendTelegramAlert(title, message) {
    if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
        console.log("[Mock Telegram]", title, message);
        return { ok: false, error: "ยังไม่ได้ตั้งค่า TELEGRAM_BOT_TOKEN หรือ TELEGRAM_CHAT_ID ใน Render" };
    }
    try {
        const text = `🚨 *${title}*\n\n${message}\n\n🔗 [เปิดหน้า SenZ V2 Stocks](${TARGET_URL})`;
        await axios.post(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
            chat_id: TELEGRAM_CHAT_ID,
            text: text,
            parse_mode: "Markdown"
        });
        console.log(`[Telegram Sent] ${title}: ${message}`);
        return { ok: true };
    } catch (err) {
        const detail = err.response?.data?.description || err.message;
        console.error("[Telegram Error]", detail);
        return { ok: false, error: detail };
    }
}

// หน่วยความจำกันแจ้งเตือนซ้ำ (5 นาที)
const lastAlertMap = new Map();
const COOLDOWN_MS = 5 * 60 * 1000;

async function checkWebsite() {
    try {
        const res = await axios.get(TARGET_URL, {
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
            timeout: 15000
        });
        const $ = cheerio.load(res.data);
        const bodyText = $('body').text();
        const now = Date.now();

        for (const [pet, isEnabled] of Object.entries(enabledPets)) {
            if (!isEnabled) continue;
            if (bodyText.includes(pet)) {
                const lastSent = lastAlertMap.get(pet) || 0;
                if (now - lastSent > COOLDOWN_MS) {
                    console.log(`[Detected] ${pet}`);
                    await sendTelegramAlert(
                        `พบ ${pet} เกิดแล้ว!`,
                        `ตรวจพบสัตว์เลี้ยง ${pet} บนหน้าเว็บ SenZ V2 Stocks รีบเข้าเกมด่วน!`
                    );
                    lastAlertMap.set(pet, now);
                }
            }
        }
    } catch (err) {
        console.error("[Check Error]", err.message);
    }
}

setInterval(checkWebsite, CHECK_INTERVAL_MS);

// ==================== API Endpoints ====================
app.get('/api/status', (req, res) => {
    res.json({
        pets: DEFAULT_PETS,
        enabledPets,
        telegramConfigured: Boolean(TELEGRAM_BOT_TOKEN && TELEGRAM_CHAT_ID)
    });
});

app.post('/api/toggle', (req, res) => {
    const { pet, enabled } = req.body;
    if (pet && typeof enabled === 'boolean') {
        enabledPets[pet] = enabled;
        saveConfig();
        return res.json({ ok: true, pet, enabled });
    }
    res.status(400).json({ ok: false, error: "Invalid payload" });
});

app.post('/api/test', async (req, res) => {
    const result = await sendTelegramAlert(
        "Steal An Egg - Test Alert",
        "เชื่อมต่อ Telegram บน iPhone 15 Pro Max สำเร็จ! พร้อมแจ้งเตือนสัตว์เลี้ยงเรียลไทม์"
    );
    res.json(result);
});

// ==================== หน้าเว็บ UI สำหรับมือถือ ====================
app.get('/', (req, res) => {
    res.send(`<!DOCTYPE html>
<html lang="th" class="dark">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Steal An Egg - ตั้งค่าแจ้งเตือน iPhone</title>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-900 text-slate-100 min-h-screen p-4 max-w-md mx-auto">
    <div class="text-center mb-5">
        <h1 class="text-2xl font-bold text-amber-400">🥚 Steal An Egg Alert</h1>
        <p class="text-xs text-slate-400 mt-1">แจ้งเตือนผ่าน Telegram: <span class="text-emerald-400 font-mono">${TELEGRAM_BOT_TOKEN && TELEGRAM_CHAT_ID ? "เชื่อมต่อแล้ว ✅" : "ยังไม่ตั้งค่า ❌"}</span></p>
    </div>

    <button id="testBtn" onclick="sendTest()" class="w-full py-3 mb-2 rounded-xl bg-red-500 active:bg-red-600 text-white font-bold shadow-lg transition">
        🔊 ทดสอบยิงแจ้งเตือนเข้า iPhone
    </button>
    <p id="testStatus" class="text-xs text-center mb-4 min-h-[16px] text-slate-300"></p>

    <div id="petContainer" class="space-y-4"></div>

    <script>
        async function load() {
            const res = await fetch('/api/status');
            const data = await res.json();
            const container = document.getElementById('petContainer');
            container.innerHTML = '';

            const colors = {
                Divine: 'text-amber-400',
                Eternal: 'text-purple-400',
                Secret: 'text-rose-400',
                Event: 'text-emerald-400'
            };

            for (const [rarity, list] of Object.entries(data.pets)) {
                const section = document.createElement('div');
                section.className = 'bg-slate-800/80 rounded-2xl p-4 border border-slate-700';
                const label = rarity === 'Event' ? 'อีเวนต์ (Live Events)' : rarity;
                section.innerHTML = \`<h2 class="text-sm font-bold uppercase tracking-wider mb-3 \${colors[rarity] || 'text-white'}">\${label} (\${list.length})</h2>\`;

                const ul = document.createElement('div');
                ul.className = 'space-y-2';

                list.forEach(pet => {
                    const checked = data.enabledPets[pet] ? 'checked' : '';
                    const row = document.createElement('div');
                    row.className = 'flex items-center justify-between py-1.5 border-b border-slate-700/50 last:border-0';
                    row.innerHTML = \`
                        <span class="text-sm font-medium">\${pet}</span>
                        <label class="relative inline-flex items-center cursor-pointer">
                            <input type="checkbox" class="sr-only peer" \${checked} onchange="togglePet('\${pet}', this.checked)">
                            <div class="w-11 h-6 bg-slate-600 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                        </label>
                    \`;
                    ul.appendChild(row);
                });
                section.appendChild(ul);
                container.appendChild(section);
            }
        }

        async function togglePet(pet, enabled) {
            await fetch('/api/toggle', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ pet, enabled })
            });
        }

        async function sendTest() {
            const btn = document.getElementById('testBtn');
            const status = document.getElementById('testStatus');
            btn.disabled = true;
            btn.innerText = '⏳ กำลังส่งแจ้งเตือน...';
            status.innerText = '';
            try {
                const res = await fetch('/api/test', { method: 'POST' });
                const data = await res.json();
                if (data.ok) {
                    status.className = 'text-xs text-center mb-4 min-h-[16px] text-emerald-400 font-bold';
                    status.innerText = '✅ ส่งแจ้งเตือนเข้า Telegram สำเร็จ! ลองดูที่ iPhone ได้เลย';
                } else {
                    status.className = 'text-xs text-center mb-4 min-h-[16px] text-rose-400 font-bold';
                    status.innerText = '❌ ส่งไม่สำเร็จ: ' + (data.error || 'Unknown error');
                }
            } catch (e) {
                status.className = 'text-xs text-center mb-4 min-h-[16px] text-rose-400 font-bold';
                status.innerText = '❌ เชื่อมต่อเซิร์ฟเวอร์ไม่ได้: ' + e.message;
            } finally {
                btn.disabled = false;
                btn.innerText = '🔊 ทดสอบยิงแจ้งเตือนเข้า iPhone';
            }
        }

        load();
    </script>
</body>
</html>`);
});

app.listen(PORT, () => {
    console.log(`Steal An Egg Alert Server running on port ${PORT}`);
});
