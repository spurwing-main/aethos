import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
}

function refuse(reason) {
  console.error(reason);
  process.exit(1);
}

let remote;
try {
  remote = git("remote", "get-url", "origin");
} catch {
  refuse("There is no origin remote.");
}
const match = remote.match(/github\.com[/:]([^/]+)\/([^/]+?)(?:\.git)?$/);
if (!match) refuse("The origin must be a GitHub repository.");
const [, owner, repository] = match;

const css = process.argv[2] === "--css";
const artifact = css ? "dist/styles.css" : "dist/bundle.js";
const ref = process.argv[css ? 3 : 2] || "HEAD";
let sha;
try {
  sha = git("rev-parse", "--verify", `${ref}^{commit}`);
} catch {
  refuse(`${ref} is not a commit.`);
}

if (!git("branch", "-r", "--contains", sha, "--list", "origin/tiquo")) {
  refuse(`${sha} is not on origin/tiquo. Push it, then run git fetch.`);
}

if (owner !== "spurwing-main" || repository !== "aethos") refuse("Unexpected origin.");
try {
  for (const file of (css ? [artifact] : ["loader.js", artifact])) git("cat-file", "-e", sha + ":" + file);
} catch {
  if (css) refuse("The commit must contain dist/styles.css.");
  refuse("The commit must contain the loader and built bundle.");
}

// Only HEAD is built: node_modules matches its lockfile. An earlier commit is a
// rollback to a bundle that was checked when it was released.
if (sha === git("rev-parse", "HEAD")) {
  const dir = mkdtempSync(join(tmpdir(), "tag-"));
  let problem = null;
  try {
    execFileSync("git", ["archive", "-o", join(dir, "commit.tar"), sha]);
    execFileSync("tar", ["-xf", join(dir, "commit.tar"), "-C", dir]);
    symlinkSync(resolve("node_modules"), join(dir, "node_modules"));
    execFileSync("npm", ["run", "build", "--silent", "--", "--log-level=warning"], { cwd: dir, stdio: ["ignore", "ignore", "inherit"] });
    const committed = execFileSync("git", ["show", `${sha}:${artifact}`], { encoding: "utf8" });
    if (readFileSync(join(dir, artifact), "utf8") !== committed) {
      problem = `${artifact} at ${sha} is not built from that commit. Run npm run build and commit.`;
    }
  } catch {
    problem = `The build of ${sha} failed.`;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  if (problem) refuse(problem);
}

const base = `https://cdn.jsdelivr.net/gh/${owner}/${repository}@${sha}`;
console.log(css
  ? `<link rel="stylesheet" data-aethos-tiquo-css href="${base}/${artifact}">`
  : `<script src="${base}/loader.js"></script>`);
