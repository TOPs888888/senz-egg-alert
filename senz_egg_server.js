const express = require('express');
const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');
const path = require('path');

// ==================== การตั้งค่าเซิร์ฟเวอร์ ====================
const app = express();
const PORT = process.env.PORT || 3000;
const NTFY_TOPIC = process.env.NTFY_TOPIC || "senzeggtop888";
const TARGET_URL = "https://senzv2.com/stocks";
const CHECK_INTERVAL_MS = 10000; // เช็กทุกๆ 10 วินาที
const CONFIG_FILE = path.join(__dirname, 'pets_config.json');
// ============================================================

// รายชื่อสัตว์เลี้ยงเกม Steal An Egg แบ่งตามระดับความหายาก + อีเวนต์ (ครบตามหน้าเว็บจริง 100%)
const DEFAULT_PETS = {
    Divine: [
        "Krampus Skywhale", "Prismare", "Fractal Frost", "Obsidian Rex",
        "Royal Skywhale", "ArchAngel", "World Burner", "Nightflame",
        "Kitsune", "Unicorn"
    ],
    Eternal: [
        "Midnight Mauler", "Abyssjaw", "Pinecrest Turtle", "Viridian Prowler",
        "Celestial Sunlion", "Pegasus", "Skeleton Horse", "Gorilla King",
        "Frosthorn Bear", "Oni Tiger", "General Nutcracker", "Eternal Lunar Rabbit",
        "Tempest Bull", "Mosasaurus", "El Maja", "Lava Dragon",
        "Phoenix", "Ice Dragon"
    ],
    Secret: [
        "Frost Wendigo", "Tideler", "Aurora Stag", "Borealis Jellyfish",
        "Starry Fox", "Centaur", "RazorFang", "Pure Jellyfish",
        "Gargoyle", "Mutant Shark", "Canefang", "Stag",
        "Cosmic Dragon", "Nutcracker Construct", "Cosmic Skeleton", "Thundercoil",
        "Stormclaw Wolf", "Tralaledon", "TRex", "Kraken",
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
            enabledPets = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
            return;
        } catch (e) {
            console.error("โหลด config ไม่สำเร็จ ใช้ค่าเริ่มต้นแทน");
        }
    }
    // ค่าเริ่มต้น: เปิดแจ้งเตือนทุกตัวไว้ก่อน
    Object.values(DEFAULT_PETS).flat().forEach(pet => {
        enabledPets[pet] = true;
    });
    saveConfig();
}

function saveConfig() {
    try {
        fs.writeFileSync(CONFIG_FILE, JSON.stringify(enabledPets, null, 2));
    } catch (e) {
        console.error("บันทึก config ไม่สำเร็จ:", e);
    }
}

loadConfig();

app.use(express.json());
const sentCache = new Map(); // กันแจ้งเตือนซ้ำในเวลาสั้นๆ
let lastCheckTime = "ยังไม่ได้เช็ก";
let lastFoundSpawns = [];

/**
 * ส่งข้อความแจ้งเตือนเข้าแอป ntfy บน iPhone 15 Pro Max
 */
async function sendNtfyAlert(title, message, priority = "urgent") {
    if (!NTFY_TOPIC || NTFY_TOPIC.includes("เปลี่ยนเป็นชื่อห้อง")) {
        console.log("[Mock NTFY]", title, message);
        return;
    }
    try {
        await axios.post(`https://ntfy.sh/${encodeURIComponent(NTFY_TOPIC)}`, message, {
            headers: {
                "Title": title,
                "Priority": priority,
                "Tags": "egg,rotating_light"
            }
        });
        console.log(`[NTFY Sent] ${title}: ${message}`);
    } catch (err) {
        console.error("[NTFY Error]", err.message);
    }
}

/**
 * ดึงข้อมูลจากหน้าเว็บ SenZ V2 แล้วตรวจหาสัตว์เลี้ยงที่เปิดแจ้งเตือนไว้
 */
async function checkSenZ() {
    try {
        const res = await axios.get(TARGET_URL, {
            headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
            },
            timeout: 8000
        });
        const $ = cheerio.load(res.data);
        const bodyText = $('body').text();
        const now = Date.now();
        lastCheckTime = new Date().toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok' });

        const foundNow = [];

        for (const [rarity, pets] of Object.entries(DEFAULT_PETS)) {
            for (const pet of pets) {
                if (bodyText.toLowerCase().includes(pet.toLowerCase())) {
                    foundNow.push(`${pet} (${rarity})`);

                    // ถ้าผู้ใช้เปิดสวิตช์ตัวนี้ไว้
                    if (enabledPets[pet]) {
                        const cacheKey = pet;
                        // กันส่งซ้ำใน 5 นาที (300,000 ms)
                        if (!sentCache.has(cacheKey) || now - sentCache.get(cacheKey) > 300000) {
                            sentCache.set(cacheKey, now);
                            await sendNtfyAlert(
                                `Steal An Egg: ${pet} (${rarity})`,
                                `พบ ${pet} ระดับ ${rarity} บนกระดาน SenZ V2!\nรีบเข้าเกมด่วน: ${TARGET_URL}`,
                                "urgent"
                            );
                        }
                    }
                }
            }
        }
        lastFoundSpawns = foundNow;
    } catch (err) {
        console.error("[Check Error]", err.message);
    }
}

// เริ่มเช็กทุกๆ 10 วินาที
setInterval(checkSenZ, CHECK_INTERVAL_MS);
checkSenZ();

// ==================== API สำหรับหน้าเว็บตั้งค่า ====================
app.get('/api/status', (req, res) => {
    res.json({
        ntfyTopic: NTFY_TOPIC,
        lastCheckTime,
        lastFoundSpawns,
        pets: DEFAULT_PETS,
        enabledPets
    });
});

app.post('/api/toggle', (req, res) => {
    const { pet, enabled } = req.body;
    if (pet !== undefined) {
        enabledPets[pet] = Boolean(enabled);
        saveConfig();
    }
    res.json({ ok: true, enabledPets });
});

app.post('/api/test', async (req, res) => {
    await sendNtfyAlert(
        "ทดสอบแจ้งเตือน Steal An Egg",
        "เชื่อมต่อ iPhone 15 Pro Max สำเร็จ! พร้อมแจ้งเตือนสัตว์เลี้ยงเรียลไทม์",
        "urgent"
    );
    res.json({ ok: true });
});

// ==================== หน้าเว็บตั้งค่าสำหรับ iPhone ====================
app.get('/', (req, res) => {
    res.send(`<!DOCTYPE html>
<html lang="th">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ตั้งค่าแจ้งเตือน Steal An Egg</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
        body { background-color: #0f172a; color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
        .toggle-checkbox:checked { right: 0; border-color: #22c55e; }
        .toggle-checkbox:checked + .toggle-label { background-color: #22c55e; }
    </style>
</head>
<body class="p-4 max-w-md mx-auto">
    <div class="mb-5 text-center">
        <h1 class="text-2xl font-bold text-amber-400">🥚 Steal An Egg Alert</h1>
        <p class="text-xs text-slate-400 mt-1">ห้อง ntfy: <span id="topic" class="text-sky-400 font-mono">...</span></p>
        <p class="text-xs text-slate-400">เช็กล่าสุด: <span id="lastTime" class="text-emerald-400">...</span></p>
    </div>

    <button onclick="sendTest()" class="w-full py-3 mb-5 rounded-xl bg-red-500 active:bg-red-600 text-white font-bold shadow-lg transition">
        🔊 ทดสอบยิงแจ้งเตือนเข้า iPhone
    </button>

    <div id="pet-lists" class="space-y-4"></div>

    <script>
        async function load() {
            const res = await fetch('/api/status');
            const data = await res.json();
            document.getElementById('topic').innerText = data.ntfyTopic;
            document.getElementById('lastTime').innerText = data.lastCheckTime;

            const container = document.getElementById('pet-lists');
            container.innerHTML = '';

            const colors = { Divine: 'text-amber-300', Eternal: 'text-pink-400', Secret: 'text-purple-400', Event: 'text-emerald-400' };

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
            await fetch('/api/test', { method: 'POST' });
        }

        load();
        setInterval(load, 15000);
    </script>
</body>
</html>`);
});

app.listen(PORT, () => {
    console.log(`Steal An Egg Alert Server running on port ${PORT}`);
});
