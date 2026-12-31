require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const Database = require("better-sqlite3");
const crypto = require("crypto");
const path = require("path");

const required = ["BASE_URL", "BTCPAY_URL", "BTCPAY_STORE_ID", "BTCPAY_API_KEY", "BTCPAY_WEBHOOK_SECRET"];
const missing = required.filter(k => !process.env[k]);
const app = express();
const db = new Database(process.env.DB_PATH || "./data/bizflow.sqlite");
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY, plan TEXT NOT NULL, amount TEXT NOT NULL, currency TEXT NOT NULL,
  invoice_id TEXT UNIQUE, checkout_link TEXT, status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS licenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL UNIQUE,
  license_key TEXT NOT NULL UNIQUE, plan TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`);
app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: false }));
app.use("/api/", rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: "draft-7", legacyHeaders: false }));

// Webhook must receive the exact raw bytes for HMAC verification.
app.post("/api/btcpay/webhook", express.raw({ type: "application/json", limit: "256kb" }), (req, res) => {
  const signature = req.get("BTCPay-Sig") || "";
  const digest = "sha256=" + crypto.createHmac("sha256", process.env.BTCPAY_WEBHOOK_SECRET || "")
    .update(req.body).digest("hex");
  const a = Buffer.from(signature);
  const b = Buffer.from(digest);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.sendStatus(401);

  let event;
  try { event = JSON.parse(req.body.toString("utf8")); } catch { return res.sendStatus(400); }
  const invoiceId = event.invoiceId;
  const eventType = event.type;
  if (!invoiceId) return res.sendStatus(200);

  // Only issue a license after BTCPay reports a settled invoice.
  if (eventType === "InvoiceSettled") {
    const order = db.prepare("SELECT * FROM orders WHERE invoice_id = ?").get(invoiceId);
    if (order && order.status !== "paid") {
      const license = "BIZ-" + crypto.randomBytes(4).toString("hex").toUpperCase() + "-" +
        crypto.randomBytes(4).toString("hex").toUpperCase() + "-" +
        crypto.randomBytes(4).toString("hex").toUpperCase();
      const tx = db.transaction(() => {
        db.prepare("UPDATE orders SET status='paid' WHERE id=?").run(order.id);
        db.prepare("INSERT OR IGNORE INTO licenses(order_id, license_key, plan) VALUES(?,?,?)")
          .run(order.id, license, order.plan);
      });
      tx();
    }
  }
  if (eventType === "InvoiceExpired" || eventType === "InvoiceInvalid") {
    db.prepare("UPDATE orders SET status=? WHERE invoice_id=? AND status='pending'")
      .run(eventType === "InvoiceExpired" ? "expired" : "invalid", invoiceId);
  }
  res.sendStatus(200);
});

app.use(express.json({ limit: "32kb" }));
app.use(express.static(path.join(__dirname, "public")));

const PLANS = {
  standard: { name: "Standard Lifetime", price: "199.00" },
  professional: { name: "Professional Lifetime", price: "399.00" },
  agency: { name: "Agency Lifetime", price: "799.00" }
};

app.post("/api/checkout", async (req, res) => {
  try {
    if (missing.length) return res.status(503).json({ error: "Bitcoin checkout belum dikonfigurasi. Lihat README." });
    const plan = PLANS[req.body.plan];
    if (!plan) return res.status(400).json({ error: "Paket tidak valid." });
    const orderId = crypto.randomUUID();
    const response = await fetch(
      `${process.env.BTCPAY_URL.replace(/\/$/, "")}/api/v1/stores/${encodeURIComponent(process.env.BTCPAY_STORE_ID)}/invoices`,
      {
        method: "POST",
        headers: {
          "Authorization": `token ${process.env.BTCPAY_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          amount: plan.price,
          currency: "USD",
          metadata: { orderId, itemDesc: `BizFlow Pro - ${plan.name}` },
          checkout: { redirectURL: `${process.env.BASE_URL}/success.html?order=${orderId}` }
        })
      }
    );
    if (!response.ok) {
      const detail = await response.text();
      console.error("BTCPay invoice error:", response.status, detail.slice(0, 500));
      return res.status(502).json({ error: "Tidak dapat membuat invoice Bitcoin. Periksa konfigurasi BTCPay." });
    }
    const invoice = await response.json();
    db.prepare(`INSERT INTO orders(id,plan,amount,currency,invoice_id,checkout_link)
      VALUES(?,?,?,?,?,?)`).run(orderId, req.body.plan, plan.price, "USD", invoice.id, invoice.checkoutLink);
    res.json({ checkoutLink: invoice.checkoutLink, orderId });
  } catch (err) {
    console.error("Checkout error:", err.message);
    res.status(500).json({ error: "Terjadi kesalahan saat membuat checkout." });
  }
});

app.get("/api/order/:id", (req, res) => {
  const order = db.prepare("SELECT id,plan,status,created_at FROM orders WHERE id=?").get(req.params.id);
  if (!order) return res.status(404).json({ error: "Pesanan tidak ditemukan." });
  const license = order.status === "paid"
    ? db.prepare("SELECT license_key,plan FROM licenses WHERE order_id=?").get(order.id) : null;
  res.json({ ...order, license });
});

app.post("/api/license/verify", (req, res) => {
  const key = String(req.body.licenseKey || "").trim().toUpperCase();
  if (!key || key.length > 80) return res.status(400).json({ valid: false });
  const license = db.prepare("SELECT plan,created_at FROM licenses WHERE license_key=?").get(key);
  res.json({ valid: !!license, plan: license?.plan || null, issuedAt: license?.created_at || null });
});

app.get("/health", (_req, res) => res.json({ ok: true, name: "BizFlow Pro" }));
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`BizFlow Pro running on http://localhost:${port}`);
  if (missing.length) console.warn("Bitcoin checkout not configured. Missing:", missing.join(", "));
});
