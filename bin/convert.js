#!/usr/bin/env node
// سطر الأوامر: node bin/convert.js <ملف-figma.json> [ملف-الإخراج.html]
// أو: node bin/convert.js --figma <file-key> --token <token> [ملف-الإخراج.html]
const fs = require('fs');
const path = require('path');
const { convertFigmaJson, convertFromFigma } = require('../src/index.js');

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    console.log(`رؤية — محوّل فيجما إلى HTML + Tailwind (عربي RTL)

الاستخدام:
  node bin/convert.js <figma.json> [output.html]
  node bin/convert.js --figma <file-key> --token <token> [output.html]
  node bin/convert.js --sample [output.html]   # يحوّل التصميم التجريبي

الخيارات:
  --font <اسم>        الخط الافتراضي (افتراضي: Cairo)
  --title <عنوان>     عنوان الصفحة
  --arabic-numbers    أرقام عربية ٠١٢٣
  --no-hover          بدون تأثيرات هوفر
  --no-animations     بدون أنيميشن دخول
  --no-controls       بدون لوحة تحكم الزائر`);
    process.exit(0);
  }

  const opts = { font: 'Cairo', title: 'صفحة من فيجما' };
  let input = null;
  let output = 'output.html';
  let figmaKey = null;
  let token = process.env.FIGMA_TOKEN || null;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--font') opts.font = args[++i];
    else if (a === '--title') opts.title = args[++i];
    else if (a === '--arabic-numbers') opts.arabicNumbers = true;
    else if (a === '--no-hover') opts.hover = false;
    else if (a === '--no-animations') opts.animations = false;
    else if (a === '--no-controls') opts.controls = false;
    else if (a === '--figma') figmaKey = args[++i];
    else if (a === '--token') token = args[++i];
    else if (a === '--sample') input = 'sample';
    else if (!input) input = a;
    else output = a;
  }

  let html;
  if (figmaKey) {
    if (!token) {
      console.error('خطأ: ضع الـ Token بـ --token أو متغير FIGMA_TOKEN');
      process.exit(1);
    }
    html = await convertFromFigma({ fileKey: figmaKey, accessToken: token, options: opts });
  } else {
    const file = input === 'sample'
      ? path.join(__dirname, '..', 'samples', 'sample-design.json')
      : input;
    if (!fs.existsSync(file)) {
      console.error('خطأ: الملف غير موجود: ' + file);
      process.exit(1);
    }
    const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
    html = convertFigmaJson(doc, opts);
  }

  fs.writeFileSync(output, html);
  console.log('تم التحويل ✓ — ' + output + ' (' + html.length + ' حرف)');
}

main().catch((e) => { console.error('خطأ: ' + e.message); process.exit(1); });
