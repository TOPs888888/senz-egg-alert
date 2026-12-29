// ... existing code ...
async function sendNtfyAlert(title, message, priority = "urgent") {
    if (!NTFY_TOPIC || NTFY_TOPIC.includes("เปลี่ยนเป็นชื่อห้อง")) {
        console.log("[Mock NTFY]", title, message);
        return { ok: false, error: "ยังไม่ได้ตั้งค่า NTFY_TOPIC" };
    }
    try {
        // ใช้ encodeURIComponent หรือภาษาอังกฤษล้วนใน Header เพื่อป้องกัน HTTP Header Error
        const safeTitle = /[^\x00-\x7F]/.test(title) ? "Steal An Egg Alert" : title;
        await axios.post(`https://ntfy.sh/${encodeURIComponent(NTFY_TOPIC)}`, message, {
            headers: {
                "Title": safeTitle,
                "Priority": priority,
                "Tags": "egg,rotating_light"
            }
        });
        console.log(`[NTFY Sent] ${safeTitle}: ${message}`);
        return { ok: true };
    } catch (err) {
        console.error("[NTFY Error]", err.message);
        return { ok: false, error: err.message };
    }
}
// ... existing code ...
app.post('/api/test', async (req, res) => {
    const result = await sendNtfyAlert(
        "Steal An Egg - Test Alert",
        "เชื่อมต่อ iPhone 15 Pro Max สำเร็จ! พร้อมแจ้งเตือนสัตว์เลี้ยงเรียลไทม์",
        "urgent"
    );
    res.json(result);
});
// ... existing code ...
    <button id="testBtn" onclick="sendTest()" class="w-full py-3 mb-2 rounded-xl bg-red-500 active:bg-red-600 text-white font-bold shadow-lg transition">
        🔊 ทดสอบยิงแจ้งเตือนเข้า iPhone
    </button>
    <p id="testStatus" class="text-xs text-center mb-4 min-h-[16px] text-slate-300"></p>
// ... existing code ...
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
                    status.innerText = '✅ ส่งแจ้งเตือนสำเร็จ! ลองดูที่แอป ntfy บน iPhone ได้เลย';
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
// ... existing code ...
