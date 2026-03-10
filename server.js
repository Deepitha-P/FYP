const http = require("http");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const { spawn } = require("child_process");

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

const ROOT_DIR = __dirname;
const UPLOADS_DIR = path.join(ROOT_DIR, "uploads");
const DATA_DIR = path.join(ROOT_DIR, "data");
const ATTACK_RESULTS_DIR = path.join(ROOT_DIR, "attack_results");

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(ATTACK_RESULTS_DIR)) {
  fs.mkdirSync(ATTACK_RESULTS_DIR, { recursive: true });
}

// --------- Simple persistence (JSON files) ---------
const USERS_PATH = path.join(DATA_DIR, "users.json");
const MESSAGES_PATH = path.join(DATA_DIR, "messages.json");

function readJson(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2), "utf-8");
}

let users = readJson(USERS_PATH, []);
let messages = readJson(MESSAGES_PATH, []);

function saveUsers() {
  writeJson(USERS_PATH, users);
}

function saveMessages() {
  writeJson(MESSAGES_PATH, messages);
}

// --------- Helpers ---------

function makeId(bytes = 6) {
  return crypto.randomBytes(bytes).toString("base64url");
}

function hashPassword(password, salt) {
  const s = salt || crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, s, 32).toString("hex");
  return { salt: s, hash };
}

function verifyPassword(password, hash, salt) {
  const { hash: check } = hashPassword(password, salt);
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(check, "hex"));
}

// Very simple in-memory session store (sufficient for demo/FYP)
const sessions = new Map(); // sid -> { userId, createdAt }

function parseCookies(req) {
  const header = req.headers.cookie;
  if (!header) return {};
  return header.split(";").reduce((acc, part) => {
    const [k, v] = part.split("=").map((x) => x.trim());
    if (k) acc[k] = decodeURIComponent(v || "");
    return acc;
  }, {});
}

function createSession(userId) {
  const sid = makeId(12);
  sessions.set(sid, { userId, createdAt: Date.now() });
  return sid;
}

function destroySession(sid) {
  sessions.delete(sid);
}

function getCurrentUser(req) {
  const cookies = parseCookies(req);
  const sid = cookies.sid;
  if (!sid) return null;
  const session = sessions.get(sid);
  if (!session) return null;
  const user = users.find((u) => u.id === session.userId);
  return user || null;
}

function setSessionCookie(res, sid) {
  const cookie = `sid=${encodeURIComponent(sid)}; HttpOnly; Path=/; SameSite=Lax`;
  res.setHeader("Set-Cookie", cookie);
}

function clearSessionCookie(res) {
  res.setHeader("Set-Cookie", "sid=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax");
}

function sendJson(res, statusCode, obj) {
  const body = Buffer.from(JSON.stringify(obj));
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": body.length
  });
  res.end(body);
}

function readRequestBody(req, limitBytes = 20 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > limitBytes) {
        reject(new Error("Payload too large."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function safeJoin(root, urlPath) {
  const decoded = decodeURIComponent(urlPath);
  const normalized = path.normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, "");
  return path.join(root, normalized);
}

function contentTypeFor(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case ".html":
      return "text/html; charset=utf-8";
    case ".js":
      return "application/javascript; charset=utf-8";
    case ".css":
      return "text/css; charset=utf-8";
    case ".json":
      return "application/json; charset=utf-8";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    case ".svg":
      return "image/svg+xml; charset=utf-8";
    case ".ico":
      return "image/x-icon";
    default:
      return "application/octet-stream";
  }
}

function parseMessageIdFromPath(urlPath) {
  // /api/messages/:id, /api/messages/:id/stego, /api/messages/:id/meta
  const parts = urlPath.split("/").filter(Boolean);
  const idx = parts.indexOf("messages");
  if (idx === -1 || !parts[idx + 1]) return null;
  const id = parts[idx + 1];
  const tail = parts.slice(idx + 2).join("/");
  return { id, tail }; // tail: "", "stego", "meta"
}

function dataUrlToPngBuffer(dataUrl) {
  const m = /^data:image\/png;base64,(.+)$/i.exec(dataUrl || "");
  if (!m) throw new Error("Invalid stegoDataUrl; expected PNG data URL.");
  return Buffer.from(m[1], "base64");
}

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const pathname = urlObj.pathname;

    // -------- API: health --------
    if (pathname === "/api/health" && req.method === "GET") {
      return sendJson(res, 200, { ok: true });
    }

    // -------- API: auth --------
    if (pathname === "/api/auth/signup" && req.method === "POST") {
      const bodyBuf = await readRequestBody(req);
      let payload;
      try {
        payload = JSON.parse(bodyBuf.toString("utf-8"));
      } catch {
        return sendJson(res, 400, { error: "Invalid JSON body." });
      }

      const username = (payload.username || "").trim();
      const password = payload.password || "";
      if (!username || !password) {
        return sendJson(res, 400, { error: "Username and password are required." });
      }
      if (users.find((u) => u.username.toLowerCase() === username.toLowerCase())) {
        return sendJson(res, 409, { error: "Username already exists." });
      }

      const { salt, hash } = hashPassword(password);
      const user = {
        id: makeId(10),
        username,
        passwordHash: hash,
        salt,
        createdAt: new Date().toISOString()
      };
      users.push(user);
      saveUsers();

      const sid = createSession(user.id);
      setSessionCookie(res, sid);

      return sendJson(res, 201, { id: user.id, username: user.username });
    }

    if (pathname === "/api/auth/login" && req.method === "POST") {
      const bodyBuf = await readRequestBody(req);
      let payload;
      try {
        payload = JSON.parse(bodyBuf.toString("utf-8"));
      } catch {
        return sendJson(res, 400, { error: "Invalid JSON body." });
      }

      const username = (payload.username || "").trim();
      const password = payload.password || "";
      const user = users.find((u) => u.username.toLowerCase() === username.toLowerCase());
      if (!user) {
        return sendJson(res, 401, { error: "Invalid credentials." });
      }
      if (!verifyPassword(password, user.passwordHash, user.salt)) {
        return sendJson(res, 401, { error: "Invalid credentials." });
      }

      const sid = createSession(user.id);
      setSessionCookie(res, sid);

      return sendJson(res, 200, { id: user.id, username: user.username });
    }

    if (pathname === "/api/auth/logout" && req.method === "POST") {
      const cookies = parseCookies(req);
      const sid = cookies.sid;
      if (sid) {
        destroySession(sid);
      }
      clearSessionCookie(res);
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === "/api/me" && req.method === "GET") {
      const user = getCurrentUser(req);
      if (!user) return sendJson(res, 401, { error: "Not authenticated." });
      return sendJson(res, 200, { id: user.id, username: user.username });
    }

    if (pathname === "/api/users" && req.method === "GET") {
      const currentUser = getCurrentUser(req);
      if (!currentUser) return sendJson(res, 401, { error: "Not authenticated." });
      const list = users
        .filter((u) => u.id !== currentUser.id)
        .map((u) => ({ id: u.id, username: u.username }));
      return sendJson(res, 200, list);
    }

    // -------- API: messages --------
    if (pathname === "/api/messages" && req.method === "POST") {
      const currentUser = getCurrentUser(req);
      if (!currentUser) return sendJson(res, 401, { error: "Not authenticated." });

      const bodyBuf = await readRequestBody(req);
      let payload;
      try {
        payload = JSON.parse(bodyBuf.toString("utf-8"));
      } catch {
        return sendJson(res, 400, { error: "Invalid JSON body." });
      }

      const stegoDataUrl = payload?.stegoDataUrl;
      const metaPayload = payload?.metaPayload;
      const receiverId = payload?.receiverId;

      if (!stegoDataUrl) {
        return sendJson(res, 400, { error: "Missing field 'stegoDataUrl'." });
      }
      if (!receiverId) {
        return sendJson(res, 400, { error: "Missing field 'receiverId'." });
      }
      const receiver = users.find((u) => u.id === receiverId);
      if (!receiver) {
        return sendJson(res, 404, { error: "Receiver not found." });
      }
      if (receiver.id === currentUser.id) {
        return sendJson(res, 400, { error: "Cannot send to yourself." });
      }

      const stegoId = makeId();
      const stegoPath = path.join(UPLOADS_DIR, `${stegoId}.png`);
      const pngBuf = dataUrlToPngBuffer(stegoDataUrl);
      fs.writeFileSync(stegoPath, pngBuf);

      let hasMeta = false;
      let metaFile = null;
      if (metaPayload) {
        const metaPath = path.join(UPLOADS_DIR, `${stegoId}.json`);
        fs.writeFileSync(metaPath, Buffer.from(JSON.stringify(metaPayload), "utf-8"));
        hasMeta = true;
        metaFile = path.basename(metaPath);
      }

      const message = {
        id: makeId(10),
        senderId: currentUser.id,
        receiverId: receiver.id,
        stegoFile: path.basename(stegoPath),
        metaFile,
        hasMeta,
        createdAt: new Date().toISOString(),
        readAt: null
      };
      messages.push(message);
      saveMessages();

      // Run steganalysis attacks on the stego image (background, non-blocking)
      const scriptPath = path.join(ROOT_DIR, "run_attacks_on_stego.py");
      const pythonCmd = process.env.PYTHON || "python";
      const child = spawn(pythonCmd, [
        scriptPath,
        stegoPath,
        "--output", ATTACK_RESULTS_DIR,
        "--id", message.id
      ], {
        cwd: ROOT_DIR,
        stdio: "ignore"
      });
      child.on("error", (err) => {
        console.error("Steganalysis script error:", err.message);
      });

      return sendJson(res, 200, {
        id: message.id,
        receiverId: receiver.id,
        receiverName: receiver.username,
        hasMeta: message.hasMeta
      });
    }

    if (pathname === "/api/messages/inbox" && req.method === "GET") {
      const currentUser = getCurrentUser(req);
      if (!currentUser) return sendJson(res, 401, { error: "Not authenticated." });

      const inbox = messages
        .filter((m) => m.receiverId === currentUser.id)
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
        .map((m) => {
          const sender = users.find((u) => u.id === m.senderId);
          return {
            id: m.id,
            from: sender ? sender.username : "Unknown",
            hasMeta: !!m.hasMeta,
            createdAt: m.createdAt,
            readAt: m.readAt
          };
        });
      return sendJson(res, 200, inbox);
    }

    if (pathname === "/api/messages/sent" && req.method === "GET") {
      const currentUser = getCurrentUser(req);
      if (!currentUser) return sendJson(res, 401, { error: "Not authenticated." });

      const sent = messages
        .filter((m) => m.senderId === currentUser.id)
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
        .map((m) => {
          const receiver = users.find((u) => u.id === m.receiverId);
          return {
            id: m.id,
            to: receiver ? receiver.username : "Unknown",
            hasMeta: !!m.hasMeta,
            createdAt: m.createdAt,
            readAt: m.readAt
          };
        });
      return sendJson(res, 200, sent);
    }

    if (pathname.startsWith("/api/messages/") && req.method === "GET") {
      const parsed = parseMessageIdFromPath(pathname);
      if (!parsed) return sendJson(res, 404, { error: "Not found." });

      const { id, tail } = parsed;
      const currentUser = getCurrentUser(req);
      if (!currentUser) return sendJson(res, 401, { error: "Not authenticated." });

      const message = messages.find((m) => m.id === id);
      if (!message) return sendJson(res, 404, { error: "Not found." });

      const isParticipant = message.senderId === currentUser.id || message.receiverId === currentUser.id;
      if (!isParticipant) return sendJson(res, 403, { error: "Forbidden." });

      const stegoPath = path.join(UPLOADS_DIR, message.stegoFile);
      const metaPath = message.metaFile ? path.join(UPLOADS_DIR, message.metaFile) : null;

      if (!tail) {
        return sendJson(res, 200, {
          id: message.id,
          hasMeta: !!message.hasMeta
        });
      }

      if (tail === "stego") {
        if (!fs.existsSync(stegoPath)) {
          return sendJson(res, 404, { error: "Not found." });
        }
        const stat = fs.statSync(stegoPath);
        res.writeHead(200, { "Content-Type": "image/png", "Content-Length": stat.size });
        fs.createReadStream(stegoPath).pipe(res);
        return;
      }

      if (tail === "meta") {
        if (!metaPath || !fs.existsSync(metaPath)) {
          return sendJson(res, 404, { error: "No metadata for this message." });
        }
        const stat = fs.statSync(metaPath);
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Content-Length": stat.size });
        fs.createReadStream(metaPath).pipe(res);
        return;
      }

      if (tail === "attack-report") {
        const reportPath = path.join(ATTACK_RESULTS_DIR, `feasibility_${id}.json`);
        if (!fs.existsSync(reportPath)) {
          return sendJson(res, 404, { error: "Attack report not ready yet. Run steganalysis after sending the message." });
        }
        const reportData = fs.readFileSync(reportPath, "utf-8");
        let report;
        try {
          report = JSON.parse(reportData);
        } catch {
          return sendJson(res, 500, { error: "Invalid report format." });
        }
        return sendJson(res, 200, report);
      }

      return sendJson(res, 404, { error: "Not found." });
    }

    // -------- Static frontend --------
    let filePath = pathname === "/" ? "/index.html" : pathname;
    const abs = safeJoin(ROOT_DIR, filePath);

    // Prevent escaping ROOT_DIR
    const rel = path.relative(ROOT_DIR, abs);
    if (rel.startsWith("..") || path.isAbsolute(rel) === false && rel.includes("..")) {
      return sendJson(res, 403, { error: "Forbidden." });
    }

    if (!fs.existsSync(abs) || fs.statSync(abs).isDirectory()) {
      // SPA-like fallback
      const fallback = path.join(ROOT_DIR, "index.html");
      const stat = fs.statSync(fallback);
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Content-Length": stat.size });
      fs.createReadStream(fallback).pipe(res);
      return;
    }

    const stat = fs.statSync(abs);
    res.writeHead(200, { "Content-Type": contentTypeFor(abs), "Content-Length": stat.size });
    fs.createReadStream(abs).pipe(res);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(err);
    sendJson(res, 500, { error: "Server error." });
  }
});

server.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Server running at http://localhost:${PORT}`);
});

