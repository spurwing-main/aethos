const { readdirSync } = require('node:fs');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

for (const file of readdirSync(__dirname).filter(name => name.endsWith('.browser.cjs')).sort()) {
  console.log(file);
  execFileSync(process.execPath, [join(__dirname, file)], {stdio: 'inherit'});
}
