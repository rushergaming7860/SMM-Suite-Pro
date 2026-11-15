const fs = require('fs');
let content = fs.readFileSync('main.js', 'utf8');
const pattern = /let sourceBrandId = null;\s*try {\s*const sp = contents\.session\?\.getStoragePath\?\.\(\) \|\| '';.*?}\s*catch \([^)]*\) { }/gs;
const replacement = `let sourceBrandId = null;
              try {
                  const sp = contents.session?.getStoragePath?.() || '';
                  const match = sp.match(/brand-\\d+/);
                  if (match) {
                      sourceBrandId = match[0];
                  }
              } catch (_) { }`;
content = content.replace(pattern, replacement);
fs.writeFileSync('main.js', content, 'utf8');
console.log('Replaced');
