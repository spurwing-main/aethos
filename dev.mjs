import { context } from "esbuild";
import { createServer } from "node:http";

const port = Number.parseInt(process.env.PORT || "5508", 10);
const options = {
  bundle: true,
  format: "esm",
  sourcemap: "inline",
  write: false,
};
const assets = new Map([
  ["/bundle.js", { type: "application/javascript", build: await context({ ...options, entryPoints: ["src/index.js"] }) }],
  ["/styles.css", { type: "text/css", build: await context({ ...options, entryPoints: ["src/css/index.css"] }) }],
]);

createServer(async (request, response) => {
  const path = new URL(request.url || "/", `http://${request.headers.host}`).pathname;
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Expose-Headers", "X-Aethos-Bundle");
  response.setHeader("X-Aethos-Bundle", "tiquo");
  response.setHeader("Cache-Control", "no-store");

  if (request.method === "OPTIONS") {
    response.writeHead(204, { "Access-Control-Allow-Methods": "GET, OPTIONS" });
    response.end();
    return;
  }

  const asset = assets.get(path);
  if (asset) {
    try {
      const result = await asset.build.rebuild();
      response.writeHead(200, { "Content-Type": asset.type + "; charset=utf-8" });
      response.end(result.outputFiles[0].contents);
    } catch (error) {
      console.error("[dev] The build failed.", error);
      response.writeHead(500, { "Content-Type": "text/plain" });
      response.end(`The local build failed. ${error.message}`);
    }
    return;
  }

  response.writeHead(404);
  response.end("Not found");
}).listen(port, "127.0.0.1", () => {
  for (const path of assets.keys()) console.log(`http://127.0.0.1:${port}${path}`);
});
