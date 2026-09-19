// D: HTTP Server for Node.js
// 原生 http 模块
import http from "http";

const server = http.createServer((req, res) => {
  if (req.url === "/" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok" }));
  } else {
    res.writeHead(404);
    res.end("Not Found");
  }
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`Node.js HTTP server listening on http://localhost:${PORT}`);
  console.log(`PID: ${process.pid}`);
});

// Graceful shutdown
process.on("SIGINT", () => {
  server.close(() => process.exit(0));
});
