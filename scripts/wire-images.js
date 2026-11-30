// رؤية — توصيل صور فيجما بالـ HTML المولّد
// الاستخدام: node scripts/wire-images.js samples/figma-cover-69-5241.html samples/assets/mapping.json samples/figma-cover-69-5241-wired.html
// يملأ src لكل <img data-figma-image="..."> من mapping.json، والصور غير الموجودة تبقى رمادية كبديل.
const fs = require('fs');

const [,, htmlPath, mapPath, outPath] = process.argv;
if (!htmlPath || !mapPath || !outPath) {
  console.error('الاستخدام: node scripts/wire-images.js <html> <mapping.json> <out.html>');
  process.exit(1);
}
const mapping = JSON.parse(fs.readFileSync(mapPath, 'utf8'));
let html = fs.readFileSync(htmlPath, 'utf8');
const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
let wired = 0;
let missing = 0;
html = html.replace(/<img([^>]*?)>/g, (tag, attrs) => {
  const m = attrs.match(/data-figma-image="([^"]+)"/);
  if (!m) return tag;
  const id = m[1];
  if (mapping[id]) {
    wired++;
    return `<img${attrs.replace(/src="[^"]*"/, `src="${mapping[id]}"`)}>`;
  }
  missing++;
  let a = attrs.replace(/src="[^"]*"/, `src="${PIXEL}"`);
  if (!/background:/.test(a)) a = a.replace(/style="/, 'style="background: #e5e7eb; ');
  return `<img${a}>`;
});
fs.writeFileSync(outPath, html);
console.log(`تم التوصيل ✓ — ${wired} صورة متوصلة، ${missing} صورة بديلة (رمادية)`);
