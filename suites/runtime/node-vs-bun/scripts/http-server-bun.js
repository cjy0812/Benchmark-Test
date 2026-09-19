// D: HTTP Server for Bun
// Bun.serve API

const server = Bun.serve({
  port: 3000,
  fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/" && req.method === "GET") {
      return new Response(JSON.stringify({ status: "ok" }), {
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response("Not Found", { status: 404 });
  },
});

console.log(`Bun HTTP server listening on http://localhost:${server.port}`);
console.log(`PID: ${process.pid}`);
