// A2: Module loading startup test
// 测试加载多个核心模块后的启动时间
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

// 执行一次简单操作，确保模块被实际加载
const data = fs.readFileSync(path.join(__dirname, "hello.js"), "utf-8");
const hash = crypto.createHash("sha256").update(data).digest("hex");

console.log(JSON.stringify({ file: "hello.js", hash }));
