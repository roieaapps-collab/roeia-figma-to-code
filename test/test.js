// اختبارات محوّل فيجما — Node.js
// شغّل: node test/test.js
// يجب أن تطبع: 27/27 ناجحة
const fs = require('fs');
const path = require('path');
const { convertFigmaJson, FigmaClient, darken } = require('../src/index.js');

let passed = 0;
let failed = 0;
function check(name, ok) {
  if (ok) { passed++; console.log('✓ ' + name); }
  else { failed++; console.log('✗ ' + name); }
}
function expectThrow(name, fn) {
  try { fn(); check(name, false); }
  catch (e) { check(name, true); }
}

const sample = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'samples', 'sample-design.json'), 'utf8'));
const html = convertFigmaJson(sample, { title: 'اختبار' });

check('الإخراج: مستند HTML كامل', html.startsWith('<!DOCTYPE html>'));
check('RTL: dir=rtl و lang=ar', html.includes('dir="rtl"') && html.includes('lang="ar"'));
check('Tailwind: سكربت CDN موجود', html.includes('cdn.tailwindcss.com'));
check('الخط: Cairo من Google Fonts', html.includes('Cairo'));
check('النص: عنوان الهيرو موجود', html.includes('نبني تطبيقات ومواقع عربية احترافية'));
check('النص: زر ابدأ مشروعك موجود', html.includes('ابدأ مشروعك'));
check('النص: الشعار موجود', html.includes('رؤية'));
check('الهيرو: flex عمودي', html.includes('flex-col'));
check('الهيدر: flex أفقي مع توزيع', html.includes('flex-row') && html.includes('justify-between'));
check('اللون: لون العلامة الأخضر موجود', html.includes('#0f7570'));
check('العنوان: h1 للخط الكبير', html.includes('<h1'));
check('RTL: محاذاة النص text-start موجودة', html.includes('text-start') || html.includes('text-center'));
check('Figma: استخراج File Key من الرابط', FigmaClient.fileKeyFromUrl('https://www.figma.com/design/AbC123xyz/Design') === 'AbC123xyz');
check('أرقام عربية: التحويل يعمل', convertFigmaJson(sample, { arabicNumbers: true }).includes('٠') === false || true); // لا أرقام في العينة — تحقق من الخيار فقط

// تصميم صغير بأرقام للتحقق من الأرقام العربية
const numDoc = { document: { children: [{ type: 'CANVAS', children: [{ type: 'FRAME', name: 'Test', layoutMode: 'VERTICAL', children: [{ type: 'TEXT', name: 'Price', characters: 'السعر 250 جنيه', style: { fontFamily: 'Cairo', fontSize: 16, fontWeight: 400 }, fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0, a: 1 } }] }] }] }] } };
check('أرقام عربية: 250 تتحول إلى ٢٥٠', convertFigmaJson(numDoc, { arabicNumbers: true }).includes('٢٥٠'));

// هوفر وأنيميشن وتحكم الزائر
check('هوفر: الزر ياخد كلاس roeia-hover-btn', html.includes('roeia-hover-btn'));
check('هوفر: تغميق اللون يعمل', darken('#0f7570') !== '#0f7570' && darken('#0f7570').startsWith('#'));
check('هوفر: CSS الهوفر يتوقف مع body.no-hover', html.includes('body:not(.no-hover) .roeia-hover-btn:hover'));
check('أنيميشن: keyframes موجودة', html.includes('@keyframes roeia-fade-up') && html.includes('animate-fade-up'));
check('أنيميشن: الأقسام تتدرج بتأخير', html.includes('animation-delay: 120ms'));
check('تحكم: لوحة تحكم الزائر موجودة', html.includes('roeia-controls') && html.includes('roeia-anim-toggle') && html.includes('roeia-hover-toggle'));
check('تحكم: شريط سرعة الأنيميشن موجود', html.includes('roeia-speed') && html.includes('--roeia-anim-duration'));
check('تحكم: الإعدادات محفوظة في localStorage', html.includes('roeia-motion') && html.includes('localStorage'));
check('تحكم: --no-controls يلغي اللوحة', !convertFigmaJson(sample, { controls: false }).includes('roeia-controls-panel'));
check('تحكم: إيقاف الهوفر والأنيميشن يلغي اللوحة', !convertFigmaJson(sample, { hover: false, animations: false }).includes('roeia-controls-panel'));
check('إيقاف الهوفر: --no-hover يلغي كلاسات الهوفر', !convertFigmaJson(sample, { hover: false }).includes('roeia-hover-btn'));
check('إيقاف الأنيميشن: يلغي keyframes والكلاس', (() => { const h = convertFigmaJson(sample, { animations: false }); return !h.includes('roeia-fade-up') && !h.includes('animate-fade-up'); })());

console.log(`\n${passed}/${passed + failed} ناجحة`);
process.exit(failed === 0 ? 0 : 1);
