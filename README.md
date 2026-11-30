# رؤية — محوّل فيجما إلى HTML + Tailwind (عربي RTL)

حوّل أي تصميم فيجما إلى صفحة HTML + Tailwind جاهزة، **بالعربي RTL** — بلا أي مكتبات خارجية.

## الفكرة

فيجما بيصدّر التصميم كشجرة عقد (JSON): إطارات، نصوص، ألوان، خطوط، مسافات، Auto Layout.
المحوّل يقرأ الشجرة ويحوّلها:

| فيجما | الكود |
|---|---|
| Frame / Group | `<div>` أو `<section>` / `<header>` / `<footer>` حسب الاسم |
| Text (خط كبير) | `<h1>` / `<h2>` / `<h3>` — والصغير `<p>` |
| Rectangle بلون | `div` بخلفية `bg-[#hex]` |
| Rectangle بصورة | `<img>` مع `data-figma-image` برقم العقدة |
| Ellipse | `div` دائري `rounded-full` |
| Auto Layout أفقي/عمودي | `flex flex-row` / `flex flex-col` مع `gap` و `justify-*` و `items-*` |
| Padding يمين/شمال | `ps-*` / `pe-*` (خصائص منطقية — صح في RTL) |
| محاذاة نص LEFT/RIGHT | `text-start` / `text-end` (مش left/right) |
| زر / كارت / رابط | هوفر تلقائي: الزر يكبّر ويغمق لونه، الكارت يرتفع ويظهر ظل، الرابط يظهر تحته خط |
| أقسام الصفحة | أنيميشن دخول متدرج: كل قسم يظهر بعد اللي قبله بـ 120ms |

## التخطيط المطلق والميلان (v1.3.0)

- **إطار بلا Auto Layout** (لوحة حرة مثل أغلفة العروض) يتحول لتخطيط مطلق مسطّح: كل عنصر يتموضع حسب `absoluteBoundingBox` الحقيقي بالنسبة لأصل الإطار، مع ميلانه الصافي (`rotation` على طول السلسلة — دوران 180° للأب مع 180° للابن يلغي بعضه والنص يفضل مستقيم).
- **الزوايا والظلال والحدود** الحقيقية من التصميم (corner radius, drop shadow, stroke) بتتحول لـ CSS.
- **الصور:** العقد ذات تعبئة صورة تتحول لـ `<img data-figma-image="node-id">` — جيب الصور بـ `FigmaClient.getImages` أو `scripts/wire-images.js` مع `samples/assets/mapping.json` (أداة MCP `download_assets`).
- **الخطوط الغريبة** (مثل FF Shamel Sans) لا تكسر رابط Google Fonts — تفضل في `font-family` كبديل محلي وتتحول للخط الافتراضي.
- الهوفر والأنيميشن يستخدمون خصائص `scale` / `translate` المنفصلة، فتتوافق مع `transform: rotate()` بدون ما تلغيه.

## الهوفر والأنيميشن

- **هوفر (افتراضي: شغال):** أي زر في التصميم ياخد `hover:scale` + تغميق لون خلفيته + ظل، والكروت ترتفع عند الهوفر، واللينكات تظهر خط تحتها — كله بـ `transition` ناعم. جرّب تمرر الماوس على أي زر في المعاينة.
- **أنيميشن دخول (افتراضي: شغال):** الأقسام تظهر بتدرج من تحت لفوق (`fade-up`)، كل قسم بعد اللي قبله بـ 120ms، وبتتوقف تلقائياً لو المستخدم مفعّل `prefers-reduced-motion`.
- للإيقاف: `convertFigmaJson(doc, { hover: false, animations: false })` أو من سطر الأوامر `--no-hover --no-animations`، أو من الصفحة التجريبية بإلغاء العلامتين.

## تحكم الزائر في الهوفر والأنيميشن

كل صفحة مولّدة فيها **لوحة تحكم عائمة** (زر ⚙ أسفل الصفحة) يقدر زائر الموقع نفسه يتحكم منها:

- **تشغيل/إيقاف الأنيميشن** و **تشغيل/إيقاف الهوفر** — بتتطبق فوراً على الصفحة كلها.
- **شريط سرعة الأنيميشن** (0.3s حتى 1.2s).
- **إعادة ضبط** ترجّع الإعدادات الافتراضية.
- الإعدادات **بتتحفظ في المتصفح** (`localStorage`) فبتفضل زي ما الزائر اختارها في زياراته الجاية.
- لو الزائر مفعّل `prefers-reduced-motion` في جهازه، الأنيميشن بتتقفل افتراضياً من أول زيارة.
- لإلغاء اللوحة من الصفحة المولّدة: `{ controls: false }` أو `--no-controls`.

## الاستخدام

### 1) سطر الأوامر (CLI)

```bash
# من ملف JSON مصدّر من فيجما
node bin/convert.js design.json output.html

# من Figma API مباشرة (يحتاج Personal Access Token)
node bin/convert.js --figma <file-key> --token <token> output.html

# جرّب التصميم التجريبي
node bin/convert.js --sample output.html

# خيارات
node bin/convert.js design.json output.html --font Tajawal --title "صفحتي" --arabic-numbers
```

### 2) صفحة تجريبية (متصفح)

افتح `demo/index.html` في المتصفح:
- الصق JSON التصميم (أو اضغط "جرّب التصميم التجريبي")
- أو اجلب الملف من Figma API بالـ File Key والـ Token
- اضغط "حوّل" — هتشوف المعاينة الحية والكود، وتنسخه أو تحمّله `index.html`

### 3) كمكتبة في Node

```js
const { convertFigmaJson, convertFromFigma } = require('./src/index.js');

// من JSON
const html = convertFigmaJson(figmaJson, { font: 'Cairo', title: 'صفحتي', arabicNumbers: false });

// من Figma API
const html = await convertFromFigma({ fileUrl: 'https://www.figma.com/design/ABC.../x', accessToken: 'figd_...', options: { font: 'Tajawal' } });
```

## إعداد Figma

1. **Personal Access Token:** فيجما ← Settings ← Security ← Personal access tokens ← Generate new token
2. **File Key:** من رابط الملف: `figma.com/design/{FILE_KEY}/...`
3. الملف لازم يكون مشترك مع حسابك (أو عام) عشان الـ API يقرأه.

## المزايا العربية (RTL)

- `dir="rtl"` و `lang="ar"` تلقائياً.
- خصائص منطقية: `ps/pe/ms/me/text-start/text-end` بدل `left/right`.
- خطوط عربية من Google Fonts: Cairo (افتراضي)، Tajawal، IBM Plex Sans Arabic، Noto Kufi Arabic — والمحوّل بيكتشف خط التصميم لو كان عربي.
- خيار **أرقام عربية** (`--arabic-numbers`): يحوّل 123 إلى ١٢٣.

## ملاحظات وحدود

- **الصور:** فيجما لا يضمّن الصور في JSON — المحوّل يضع `data-figma-image` برقم العقدة، وتجيب رابط الصورة من Figma Images API (`FigmaClient.getImages`) أو ترفعها بنفسك.
- **المكونات المعقّدة** (Variants, Interactions, Prototyping): لا تتحول — التحويل للتصميم الثابت (الهيكل والألوان والنصوص).
- **جلب API من المتصفح** قد يفشل بسبب CORS — استخدم سطر الأوامر في هذه الحالة.
- **الخطوط المخصصة** غير العربية تُستخدم كما هي بالاسم؛ تأكد من توفرها.

## الاختبارات

```bash
node test/test.js
# 35/35 ناجحة
```

## الملفات

```
roeia-figma-to-code/
├── src/
│   ├── converter.js   # قلب المحوّل (بلا اعتماديات)
│   ├── figma.js       # عميل Figma REST API
│   └── index.js       # الواجهة الرئيسية
├── bin/convert.js     # سطر الأوامر
├── demo/index.html    # صفحة تجريبية في المتصفح
├── samples/sample-design.json  # تصميم تجريبي (صفحة هبوط عربية)
├── test/test.js       # 35 اختبار
└── docs/usage.md      # دليل الاستخدام الكامل
```

## الإصدار

**v1.3.0** — مطابقة حقيقية: تخطيط مطلق + ميلان + زوايا وظلال من بيانات REST API، وتوصيل صور فيجما.
**v1.2.0** — تحكم الزائر: لوحة تحكم عائمة في الصفحة المولّدة للهوفر والأنيميشن والسرعة، مع حفظ الإعدادات.
**v1.1.0** — هوفر وأنيميشن: هوفر تلقائي للأزرار والكروت واللينكات + أنيميشن دخول متدرج للأقسام، مع خيار إيقاف كل منهما.
**v1.0.0** — أول إصدار: تحويل JSON + Figma API + CLI + صفحة تجريبية + RTL كامل.
