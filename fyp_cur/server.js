const http = require("http");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

const ROOT_DIR = __dirname;
const UPLOADS_DIR = path.join(ROOT_DIR, "uploads");

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function makeId() {
  // short, URL-safe-ish code for sharing
  return crypto.randomBytes(6).toString("base64url"); // ~8 chars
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

    // -------- API --------
    if (pathname === "/api/health" && req.method === "GET") {
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === "/api/messages" && req.method === "POST") {
      const bodyBuf = await readRequestBody(req);
      let payload;
      try {
        payload = JSON.parse(bodyBuf.toString("utf-8"));
      } catch {
        return sendJson(res, 400, { error: "Invalid JSON body." });
      }

      const stegoDataUrl = payload?.stegoDataUrl;
      const metaPayload = payload?.metaPayload;

      if (!stegoDataUrl) {
        return sendJson(res, 400, { error: "Missing field 'stegoDataUrl'." });
      }

      const id = makeId();
      const stegoPath = path.join(UPLOADS_DIR, `${id}.png`);
      const pngBuf = dataUrlToPngBuffer(stegoDataUrl);
      fs.writeFileSync(stegoPath, pngBuf);

      let hasMeta = false;
      if (metaPayload) {
        const metaPath = path.join(UPLOADS_DIR, `${id}.json`);
        fs.writeFileSync(metaPath, Buffer.from(JSON.stringify(metaPayload), "utf-8"));
        hasMeta = true;
      }

      const receiveUrl = `/index.html?mode=decode&id=${encodeURIComponent(id)}`;
      return sendJson(res, 200, { id, hasMeta, receiveUrl });
    }

    if (pathname.startsWith("/api/messages/") && req.method === "GET") {
      const parsed = parseMessageIdFromPath(pathname);
      if (!parsed) return sendJson(res, 404, { error: "Not found." });

      const { id, tail } = parsed;
      const stegoPath = path.join(UPLOADS_DIR, `${id}.png`);
      const metaPath = path.join(UPLOADS_DIR, `${id}.json`);

      if (!fs.existsSync(stegoPath)) {
        return sendJson(res, 404, { error: "Not found." });
      }

      if (!tail) {
        return sendJson(res, 200, { id, hasMeta: fs.existsSync(metaPath) });
      }

      if (tail === "stego") {
        const stat = fs.statSync(stegoPath);
        res.writeHead(200, { "Content-Type": "image/png", "Content-Length": stat.size });
        fs.createReadStream(stegoPath).pipe(res);
        return;
      }

      if (tail === "meta") {
        if (!fs.existsSync(metaPath)) {
          return sendJson(res, 404, { error: "No metadata for this code." });
        }
        const stat = fs.statSync(metaPath);
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Content-Length": stat.size });
        fs.createReadStream(metaPath).pipe(res);
        return;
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

