# دليل الاستخدام — محوّل فيجما إلى HTML + Tailwind

## خطوة بخطوة: من تصميم فيجما إلى صفحة شغالة

### 1) جهّز التوكن
فيجما ← Settings ← Security ← Personal access tokens ← Generate new token.
احتفظ بالتوكن في مكان آمن — هو مفتاح حسابك، لا تشاركه.

### 2) خد الـ File Key
افتح التصميم في فيجما، الرابط شكله كده:
`https://www.figma.com/design/AbC123xYz/اسم-التصميم`
الـ File Key هو `AbC123xYz`.

### 3) حوّل

**من سطر الأوامر:**
```bash
export FIGMA_TOKEN=figd_xxx
node bin/convert.js --figma AbC123xYz --token $FIGMA_TOKEN my-page.html
```

**أو من المتصفح:**
افتح `demo/index.html`، ضع الـ File Key والتوكن، اضغط "جلب من فيجما" ثم "حوّل".

**أو من JSON مصدّر:**
- من Figma API: `curl -H "X-Figma-Token: $FIGMA_TOKEN" https://api.figma.com/v1/files/AbC123xYz -o design.json`
- ثم: `node bin/convert.js design.json my-page.html`

### 4) راجع الكود
- افتح `my-page.html` في المتصفح.
- قارن مع التصميم: الألوان والمسافات والنصوص.
- عدّل ما يحتاج تعديل — الكود نظيف ومقروء، كلاس Tailwind واضح.

## نصائح لتصميم يتحول صح

1. **سمّي الإطارات بوضوح:** `Header` و `Hero` و `Footer` تتحول لوسوم دلالية (`<header>` و `<section>` و `<footer>`).
2. **استخدم Auto Layout** بدل التموضع الحر — يتحول لـ flex نظيف، أما العقد الحرة فتتحول لمواضع مطلقة بالبكسل.
3. **سمّي الأزرار:** إطار اسمه `Button` أو `زر` يتحول لـ `<button>`.
4. **الخطوط:** استخدم Cairo أو Tajawal في التصميم عشان الكود يطابقها تلقائياً.
5. **الصور:** صدّر الصور من فيجما وحط روابطها مكان `src=""` في وسم `<img>` — المحوّل بيحط `data-figma-image` برقم العقدة عشان تعرف أي صورة دي.

## خيارات التحويل

| الخيار | الوصف | الافتراضي |
|---|---|---|
| `font` | الخط الافتراضي للصفحة | Cairo |
| `title` | عنوان الصفحة | صفحة من فيجما |
| `arabicNumbers` | حوّل الأرقام 123 إلى ١٢٣ | false |
| `tailwindCdn` | تضمين Tailwind من CDN | true |
| `hover` | هوفر تلقائي للأزرار والكروت واللينكات | true |
| `animations` | أنيميشن دخول متدرج للأقسام | true |
| `controls` | لوحة تحكم عائمة للزائر (هوفر/أنيميشن/سرعة + حفظ) | true |

## التخطيط المطلق والميلان

الإطارات الحرة (بلا Auto Layout) تتحول تلقائياً لتخطيط مطلق: مواضع العناصر وميلانها من بيانات فيجما الحقيقية (`absoluteBoundingBox` + `rotation`). لا يحتاج إعداداً — يكفي تمرير JSON من Figma REST API (وليس من MCP فقط، لأن بيانات MCP بلا ميلان ولا ألوان ولا نصوص).

## توصيل الصور

الصور في التصميم تظهر كـ `<img data-figma-image="node-id">`. لتوصيلها:

1. اجلب الصور بأداة Figma MCP `download_assets` (لكل node id) أو بـ `FigmaClient.getImages` من REST API.
2. احفظها في `samples/assets/` وسجّلها في `samples/assets/mapping.json` بصيغة `{"node-id": "assets/xxx.png"}`.
3. شغّل `node scripts/wire-images.js samples/figma-cover-69-5241.html samples/assets/mapping.json samples/figma-cover-69-5241-wired.html`.

## لوحة تحكم الزائر

كل صفحة مولّدة فيها زر ⚙ أسفل الصفحة يفتح لوحة تحكم يقدر زائر الموقع منها يشغّل أو يوقف الأنيميشن والهوفر، ويغيّر سرعة الأنيميشن (0.3s–1.2s)، ويرجّع الإعدادات الافتراضية. اختياراته بتتحفظ في `localStorage`، ولو جهازه مفعّل `prefers-reduced-motion` الأنيميشن بتتقفل افتراضياً. لإلغاء اللوحة: `{ controls: false }` أو `--no-controls`.

## أسئلة شائعة

**الكود طالع مش مطابق 100% للتصميم؟**
التحويل التلقائي بيوصل 80–90% من الشكل — التفاصيل الدقيقة (مثل تأثيرات معقدة أو مكونات متداخلة) تحتاج مراجعة يدوية بسيطة. ده طبيعي في كل أدوات التحويل.

**ليه الصور فاضية؟**
فيجما لا يضمّن الصور في JSON. استخدم `FigmaClient.getImages(fileKey, [nodeIds])` أو صدّرها يدوياً.

**هل يشتغل مع ملفات كبيرة؟**
نعم، لكن استخدم `getNodes` لعقد محددة لو الملف ضخم جداً — `FigmaClient.getNodes(fileKey, ['1:2', '1:3'])`.
