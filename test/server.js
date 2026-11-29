// local server: static files + /api/noxa on the mock chain
const http = require("http"), fs = require("fs"), path = require("path");
const M = require("./mock")({ quiet: process.env.QUIET === "1" }); const A = require("../api/noxa");
const root = path.join(__dirname, ".."), types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".woff": "font/woff", ".jpg": "image/jpeg", ".png": "image/png" };
const srv = http.createServer((req, res) => {
  if (req.url.startsWith("/api/noxa")) return A(req, res);
  let p = decodeURIComponent(req.url.split("?")[0].split("#")[0]); if (p === "/") p = "/index.html"; if (!path.extname(p)) p += ".html";
  let f = path.join(root, p); if (!f.startsWith(root) || !fs.existsSync(f) || /\/(test|api)\//.test(f)) { res.statusCode = 404; f = path.join(root, "404.html"); }
  res.setHeader("content-type", types[path.extname(f)] || "application/octet-stream"); fs.createReadStream(f).pipe(res);
});
module.exports = { srv, M }; if (require.main === module) srv.listen(+process.env.PORT || 4431, () => console.log("up"));
