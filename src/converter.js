/**
 * رؤية — محوّل فيجما إلى HTML + Tailwind (عربي RTL)
 * يحوّل شجرة عقد فيجما (Figma JSON) إلى صفحة HTML جاهزة.
 * يعمل من غير أي مكتبة خارجية.
 */

// تحويل لون فيجما {r,g,b,a} إلى hex
function toHex(color) {
  if (!color) return null;
  const c = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0');
  return '#' + c(color.r) + c(color.g) + c(color.b);
}

function fillColor(node) {
  const fills = node.fills || [];
  for (const f of fills) {
    if (f.visible === false) continue;
    if (f.type === 'SOLID' && f.color) return { hex: toHex(f.color), opacity: f.opacity ?? 1 };
  }
  return null;
}

function hasImageFill(node) {
  return (node.fills || []).some((f) => f.visible !== false && f.type === 'IMAGE');
}

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function slug(name, fallback) {
  const s = String(name || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return s || fallback;
}

// تغميق لون hex بنسبة (للهوفر على الأزرار)
function darken(hex, amount = 0.15) {
  const h = hex.replace('#', '');
  const f = (i) => Math.max(0, Math.round(parseInt(h.substr(i, 2), 16) * (1 - amount)));
  return '#' + [f(0), f(2), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

// هل العقدة تفاعلية (زر / رابط / كارت)؟ — من اسمها أو وسمها
function interactiveKind(node, tag) {
  const name = String(node.name || '').toLowerCase();
  if (tag === 'button' || /button|btn|زر/.test(name)) return 'button';
  if (tag === 'a' || /link|رابط/.test(name)) return 'link';
  if (/card|item|product|منتج|كارت/.test(name)) return 'card';
  return null;
}

function semanticTag(node, isTop) {
  const name = String(node.name || '').toLowerCase();
  if (isTop) {
    if (name.includes('header') || name.includes('هيدر') || name.includes('navbar')) return 'header';
    if (name.includes('hero')) return 'section';
    if (name.includes('footer') || name.includes('فوتر')) return 'footer';
    if (name.includes('section') || name.includes('قسم')) return 'section';
    return 'section';
  }
  if (name.includes('button') || name.includes('زر')) return 'button';
  if (name.includes('link') || name.includes('رابط')) return 'a';
  return 'div';
}

function textTag(node) {
  const size = node.style && node.style.fontSize ? node.style.fontSize : 16;
  if (size >= 32) return 'h1';
  if (size >= 24) return 'h2';
  if (size >= 19) return 'h3';
  return 'p';
}

// الخطوط العربية المتاحة على Google Fonts — غيرها لا يضاف لرابط الخطوط (يكسر الرابط)
const GOOGLE_ARABIC_FONTS = new Set(['Cairo', 'Tajawal', 'IBM Plex Sans Arabic', 'Noto Kufi Arabic']);

function fontFamilyName(node) {
  const fam = node.style && node.style.fontFamily ? String(node.style.fontFamily) : '';
  // الخطوط العربية المعروفة في فيجما → Cairo / Tajawal
  if (/cairo/i.test(fam)) return 'Cairo';
  if (/tajawal/i.test(fam)) return 'Tajawal';
  if (/plex.*arabic|ibm.*arabic/i.test(fam)) return 'IBM Plex Sans Arabic';
  if (/noto.*(arabic|kufi|naskh)/i.test(fam)) return 'Noto Kufi Arabic';
  if (fam) return fam;
  return 'Cairo';
}

// ميلان العقدة بالدرجات من حقل rotation (راديان) — فيجما يدوّر مع عقارب الساعة مثل CSS
function nodeRotationDeg(node) {
  const r = node.rotation || 0;
  let deg = (r * 180) / Math.PI;
  deg = ((deg + 180) % 360 + 360) % 360 - 180; // تطبيع إلى (-180, 180]
  return Math.abs(deg) < 0.5 ? 0 : Math.round(deg * 10) / 10;
}

// ظل الإسقاط من تأثيرات فيجما
function dropShadow(node) {
  const e = (node.effects || []).find((x) => x.visible !== false && x.type === 'DROP_SHADOW');
  if (!e) return null;
  const o = e.offset || { x: 0, y: 4 };
  const c = e.color || { r: 0, g: 0, b: 0, a: 0.25 };
  return `${Math.round(o.x)}px ${Math.round(o.y)}px ${Math.round(e.radius || 8)}px rgba(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)}, ${c.a ?? 0.25})`;
}

class Converter {
  constructor(options = {}) {
    this.options = {
      font: options.font || 'Cairo', // الخط الافتراضي للعربية
      title: options.title || 'صفحة من فيجما',
      tailwindCdn: options.tailwindCdn !== false,
      arabicNumbers: options.arabicNumbers === true,
      hover: options.hover !== false, // هوفر على الأزرار والكروت واللينكات
      animations: options.animations !== false, // أنيميشن دخول متدرج للأقسام
      controls: options.controls !== false, // لوحة تحكم للزائر (تشغيل/إيقاف الهوفر والأنيميشن + السرعة)
      ...options,
    };
    this.fonts = new Set([this.options.font]);
  }

  convert(document) {
    const root = document.document || document;
    const pages = (root.children || []).filter((n) => n.type === 'CANVAS');
    const frames = [];
    for (const page of pages) {
      for (const child of page.children || []) frames.push(child);
    }
    const body = frames.map((f, i) => {
      const delay = this.options.animations ? i * 120 : 0;
      // إطار بلا Auto Layout (لوحة حرة) → تخطيط مطلق مسطّح يحافظ على أماكن العناصر وميلانها
      if (!f.layoutMode) return this.convertAbsoluteFrame(f, delay);
      return this.convertNode(f, true, delay);
    }).join('\n');
    const fontLinks = [...this.fonts].map((f) => 'family=' + encodeURIComponent(f) + ':wght@400;500;700;800').join('&');
    const tailwind = this.options.tailwindCdn
      ? '  <script src="https://cdn.tailwindcss.com"></script>\n'
      : '';
    const showControls = this.options.controls && (this.options.hover || this.options.animations);
    const motionCss = (this.options.animations || this.options.hover || showControls)
      ? `  <style>
    :root { --roeia-anim-duration: 0.7s; }
${this.options.animations ? `    body:not(.no-anim) .animate-fade-up { animation: roeia-fade-up var(--roeia-anim-duration) ease both; }
    @keyframes roeia-fade-up { from { opacity: 0; translate: 0 24px; } to { opacity: 1; translate: 0 0; } }
` : ''}${this.options.hover ? `    .roeia-hover-btn, .roeia-hover-card, .roeia-hover-link { transition: all 0.3s ease; }
    body:not(.no-hover) .roeia-hover-btn:hover { scale: 1.04; filter: brightness(0.88); box-shadow: 0 10px 24px rgba(0,0,0,0.2); cursor: pointer; }
    body:not(.no-hover) .roeia-hover-card:hover { translate: 0 -4px; box-shadow: 0 12px 28px rgba(0,0,0,0.18); }
    body:not(.no-hover) .roeia-hover-link:hover { opacity: 0.75; text-decoration: underline; }
` : ''}${this.options.animations ? `    @media (prefers-reduced-motion: reduce) { .animate-fade-up { animation: none; } }
` : ''}${showControls ? `    .roeia-controls { position: fixed; bottom: 16px; inset-inline-start: 16px; z-index: 9999; direction: rtl; font-family: inherit; }
    .roeia-controls-toggle { width: 44px; height: 44px; border-radius: 50%; border: 1px solid #d1d5db; background: #ffffff; color: #374151; font-size: 20px; cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,0.15); }
    .roeia-controls-panel { margin-top: 8px; background: #ffffff; color: #1f2937; border: 1px solid #e5e7eb; border-radius: 12px; box-shadow: 0 8px 24px rgba(0,0,0,0.18); padding: 14px; width: 230px; font-size: 14px; }
    .roeia-controls-panel label { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; cursor: pointer; }
    .roeia-controls-panel input[type="range"] { flex: 1; }
    .roeia-controls-reset { width: 100%; border: 1px solid #d1d5db; background: #f9fafb; border-radius: 8px; padding: 7px; cursor: pointer; font-size: 13px; }
` : ''}  </style>\n`
      : '';
    const controlsHtml = showControls
      ? `
  <!-- لوحة تحكم الزائر في الهوفر والأنيميشن (roeia-controls) -->
  <div class="roeia-controls">
    <button class="roeia-controls-toggle" id="roeia-controls-toggle" aria-label="إعدادات الحركة" title="إعدادات الحركة">⚙</button>
    <div class="roeia-controls-panel" id="roeia-controls-panel" hidden>
      <div style="font-weight: 700; margin-bottom: 10px;">إعدادات الحركة</div>
${this.options.animations ? `      <label><input type="checkbox" id="roeia-anim-toggle" checked> الأنيميشن</label>
` : ''}${this.options.hover ? `      <label><input type="checkbox" id="roeia-hover-toggle" checked> الهوفر</label>
` : ''}${this.options.animations ? `      <label>السرعة <input type="range" id="roeia-speed" min="0.3" max="1.2" step="0.1" value="0.7"> <span id="roeia-speed-val">0.7s</span></label>
` : ''}      <button class="roeia-controls-reset" id="roeia-reset">إعادة ضبط</button>
    </div>
  </div>
  <script>
  (function () {
    var KEY = 'roeia-motion';
    var prefs = { anim: true, hover: true, speed: 0.7 };
    try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) prefs = Object.assign(prefs, s); } catch (e) {}
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches && !localStorage.getItem(KEY)) prefs.anim = false;
    function apply() {
      document.body.classList.toggle('no-anim', !prefs.anim);
      document.body.classList.toggle('no-hover', !prefs.hover);
      document.documentElement.style.setProperty('--roeia-anim-duration', prefs.speed + 's');
      var a = document.getElementById('roeia-anim-toggle'); if (a) a.checked = prefs.anim;
      var h = document.getElementById('roeia-hover-toggle'); if (h) h.checked = prefs.hover;
      var sp = document.getElementById('roeia-speed'); if (sp) sp.value = prefs.speed;
      var sv = document.getElementById('roeia-speed-val'); if (sv) sv.textContent = prefs.speed + 's';
    }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) {} }
    document.getElementById('roeia-controls-toggle').addEventListener('click', function () { var p = document.getElementById('roeia-controls-panel'); p.hidden = !p.hidden; });
    var at = document.getElementById('roeia-anim-toggle'); if (at) at.addEventListener('change', function (e) { prefs.anim = e.target.checked; apply(); save(); });
    var ht = document.getElementById('roeia-hover-toggle'); if (ht) ht.addEventListener('change', function (e) { prefs.hover = e.target.checked; apply(); save(); });
    var spd = document.getElementById('roeia-speed'); if (spd) spd.addEventListener('input', function (e) { prefs.speed = parseFloat(e.target.value); apply(); save(); });
    document.getElementById('roeia-reset').addEventListener('click', function () { prefs = { anim: true, hover: true, speed: 0.7 }; save(); apply(); });
    apply();
  })();
  </script>
`
      : '';

    return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(this.options.title)}</title>
${tailwind}  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?${fontLinks}&display=swap" rel="stylesheet">
  <style>body { font-family: '${this.options.font}', system-ui, sans-serif; }</style>
${motionCss}</head>
<body>
${body}
${controlsHtml}</body>
</html>`;
  }

  convertNode(node, isTop = false, animDelay = 0) {
    if (!node || node.visible === false) return '';
    const type = node.type || '';

    if (type === 'TEXT') return this.convertText(node);
    if (type === 'RECTANGLE' && hasImageFill(node)) return this.convertImage(node);
    if (type === 'ELLIPSE') return this.convertEllipse(node);
    if (type === 'VECTOR' || type === 'LINE') return '';

    const tag = semanticTag(node, isTop);
    let classes = this.frameClasses(node, isTop);
    let style = this.frameStyle(node);

    // هوفر: للأزرار والكروت واللينكات (كلاسات CSS خاصة يتحكم فيها body.no-hover من لوحة تحكم الزائر)
    if (this.options.hover) {
      const kind = interactiveKind(node, tag);
      if (kind === 'button') {
        classes += ' roeia-hover-btn cursor-pointer';
      } else if (kind === 'card') {
        classes += ' roeia-hover-card';
      } else if (kind === 'link') {
        classes += ' roeia-hover-link';
      }
    }

    // أنيميشن دخول: الأقسام العلوية تظهر متدرجة
    if (isTop && this.options.animations) {
      classes += ' animate-fade-up';
      if (animDelay > 0) style += (style ? '; ' : '') + `animation-delay: ${animDelay}ms`;
    }

    const children = (node.children || []).map((c) => this.convertNode(c)).filter(Boolean).join('\n');
    const attrs = tag === 'a' ? ' href="#"' : '';
    const styleAttr = style ? ` style="${style}"` : '';
    return `  <${tag} class="${classes}"${attrs}${styleAttr}>\n${children}\n  </${tag}>`;
  }

  // إطار حر (بلا Auto Layout): كل العناصر تتموضع بشكل مطلق حسب absoluteBoundingBox
  // مع ميلانها الصافي (مجموع rotation على طول السلسلة) — فيجما نفسه يعرضها كده.
  convertAbsoluteFrame(frame, animDelay = 0) {
    const box = frame.absoluteBoundingBox || {};
    const w = Math.round(box.width || 0);
    const h = Math.round(box.height || 0);
    const origin = { x: box.x || 0, y: box.y || 0 };
    const fill = fillColor(frame);
    const parts = [];
    if (w) parts.push(`width: ${w}px`);
    if (h) parts.push(`height: ${h}px`);
    if (fill) parts.push(`background: ${fill.hex}`);
    if (frame.cornerRadius) parts.push(`border-radius: ${Math.round(frame.cornerRadius)}px`);
    const shadow = dropShadow(frame);
    if (shadow) parts.push(`box-shadow: ${shadow}`);
    let cls = 'relative overflow-hidden';
    if (this.options.animations) {
      cls += ' animate-fade-up';
      if (animDelay > 0) parts.push(`animation-delay: ${animDelay}ms`);
    }
    const tag = semanticTag(frame, true);
    const inner = [];
    for (const child of frame.children || []) this.collectAbsolute(child, origin, 0, inner);
    const styleAttr = parts.length ? ` style="${parts.join('; ')}"` : '';
    return `  <${tag} class="${cls}"${styleAttr}>\n${inner.join('\n')}\n  </${tag}>`;
  }

  collectAbsolute(node, origin, parentRotDeg, out) {
    if (!node || node.visible === false) return;
    const rot = nodeRotationDeg(node);
    let netRot = parentRotDeg + rot;
    netRot = ((netRot + 180) % 360 + 360) % 360 - 180;
    const type = node.type || '';
    const box = node.absoluteBoundingBox;
    const hasBox = box && box.width > 0 && box.height > 0;
    if (hasBox && type !== 'LINE') {
      const left = Math.round(box.x - origin.x);
      const top = Math.round(box.y - origin.y);
      const style = [`position: absolute`, `left: ${left}px`, `top: ${top}px`, `width: ${Math.round(box.width)}px`, `height: ${Math.round(box.height)}px`];
      if (Math.abs(netRot) > 0.5) style.push(`transform: rotate(${Math.round(netRot * 10) / 10}deg)`);
      const fill = fillColor(node);
      const shadow = dropShadow(node);
      if (shadow) style.push(`box-shadow: ${shadow}`);
      if (node.cornerRadius) style.push(`border-radius: ${Math.round(node.cornerRadius)}px`);
      const stroke = (node.strokes || []).find((s) => s.visible !== false && s.type === 'SOLID' && s.color);
      if (stroke && node.strokeWeight) style.push(`border: ${Math.round(node.strokeWeight)}px solid ${toHex(stroke.color)}`);

      if (type === 'TEXT') {
        out.push(this.convertTextAbsolute(node, style));
      } else if (hasImageFill(node)) {
        // أي عقدة بخلفية صورة (مستطيل أو إطار) → <img> بعلامة data-figma-image
        const alt = slug(node.name, 'صورة');
        out.push(`    <img src="" alt="${escapeHtml(alt)}" data-figma-image="${escapeHtml(node.id || '')}" style="${style.join('; ')}; object-fit: cover">`);
      } else if (type === 'VECTOR') {
        // شكل حر (غالباً بقعة/دائرة زخرفية) — تقريب بدائرة بلون التعبئة
        if (fill) {
          style.push(`background: ${fill.hex}`, 'border-radius: 50%');
          if (fill.opacity < 1) style.push(`opacity: ${fill.opacity}`);
          out.push(`    <div style="${style.join('; ')}"></div>`);
        }
      } else if (type === 'ELLIPSE') {
        if (fill) {
          style.push(`background: ${fill.hex}`, 'border-radius: 50%');
          out.push(`    <div style="${style.join('; ')}"></div>`);
        }
      } else {
        // مستطيل / إطار / مجموعة / مكوّن — يُرسم فقط لو له شكل مرئي
        const visual = fill || stroke || shadow || node.cornerRadius;
        if (visual) {
          if (fill) {
            style.push(`background: ${fill.hex}`);
            if (fill.opacity < 1) style.push(`opacity: ${fill.opacity}`);
          }
          let cls = '';
          if (this.options.hover) {
            const tag = semanticTag(node, false);
            const kind = interactiveKind(node, tag);
            if (kind === 'button') cls = ' class="roeia-hover-btn"';
            else if (kind === 'card') cls = ' class="roeia-hover-card"';
            else if (kind === 'link') cls = ' class="roeia-hover-link"';
          }
          out.push(`    <div${cls} style="${style.join('; ')}"></div>`);
        }
      }
    }
    for (const child of node.children || []) this.collectAbsolute(child, origin, netRot, out);
  }

  convertTextAbsolute(node, styleParts) {
    const tag = textTag(node);
    const st = node.style || {};
    const size = Math.round(st.fontSize || 16);
    styleParts.push(`font-size: ${size}px`);
    const weight = st.fontWeight || 400;
    styleParts.push(`font-weight: ${weight}`);
    const fill = fillColor(node);
    if (fill) styleParts.push(`color: ${fill.hex}`);
    const align = st.textAlignHorizontal;
    if (align === 'CENTER') styleParts.push('text-align: center');
    else if (align === 'RIGHT') styleParts.push('text-align: end');
    else if (align === 'LEFT') styleParts.push('text-align: start');
    if (st.lineHeightPx) styleParts.push(`line-height: ${Math.round(st.lineHeightPx)}px`);
    if (st.letterSpacing) styleParts.push(`letter-spacing: ${Math.round(st.letterSpacing)}px`);
    const fam = fontFamilyName(node);
    if (GOOGLE_ARABIC_FONTS.has(fam)) this.fonts.add(fam);
    if (fam !== this.options.font) styleParts.push(`font-family: '${fam}', '${this.options.font}', sans-serif`);
    let text = escapeHtml(node.characters || '');
    if (this.options.arabicNumbers) text = text.replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
    return `    <${tag} style="${styleParts.join('; ')}">${text}</${tag}>`;
  }

  frameClasses(node, isTop) {
    const cls = [];
    const layout = node.layoutMode;
    if (layout === 'HORIZONTAL') cls.push('flex', 'flex-row');
    else if (layout === 'VERTICAL') cls.push('flex', 'flex-col');
    else if (!isTop) cls.push('relative');

    if (node.itemSpacing) cls.push(`gap-[${Math.round(node.itemSpacing)}px]`);

    const pad = node.paddingLeft || node.paddingTop || node.paddingRight || node.paddingBottom;
    if (pad) {
      if (node.paddingTop) cls.push(`pt-[${Math.round(node.paddingTop)}px]`);
      if (node.paddingBottom) cls.push(`pb-[${Math.round(node.paddingBottom)}px]`);
      // RTL: paddingLeft في فيجما = نهاية السطر في RTL → pe، و Right → ps
      if (node.paddingLeft) cls.push(`pe-[${Math.round(node.paddingLeft)}px]`);
      if (node.paddingRight) cls.push(`ps-[${Math.round(node.paddingRight)}px]`);
    }

    if (layout) {
      const primary = node.primaryAxisAlignItems;
      const counter = node.counterAxisAlignItems;
      if (primary === 'CENTER') cls.push('justify-center');
      else if (primary === 'MAX') cls.push('justify-end');
      else if (primary === 'SPACE_BETWEEN') cls.push('justify-between');
      if (counter === 'CENTER') cls.push('items-center');
      else if (counter === 'MAX') cls.push('items-end');
    }

    const fill = fillColor(node);
    if (fill) cls.push(`bg-[${fill.hex}]`);
    if (node.cornerRadius) {
      const r = Math.round(node.cornerRadius);
      cls.push(r >= 999 ? 'rounded-full' : `rounded-[${r}px]`);
    }
    if (node.strokes && node.strokes.length && node.strokeWeight) {
      cls.push(`border-[${Math.round(node.strokeWeight)}px]`);
      const sc = fillColor({ fills: node.strokes });
      if (sc) cls.push(`border-[${sc.hex}]`);
    }
    if ((node.effects || []).some((e) => e.visible !== false && e.type === 'DROP_SHADOW')) {
      cls.push('shadow-lg');
    }
    if (isTop && node.absoluteBoundingBox && node.absoluteBoundingBox.width) {
      cls.push('w-full');
    }
    return cls.join(' ') || '';
  }

  frameStyle(node) {
    const parts = [];
    const fill = fillColor(node);
    if (fill && fill.opacity < 1) parts.push(`opacity: ${fill.opacity}`);
    const box = node.absoluteBoundingBox;
    const parentLayout = node._parentLayout;
    if (box && node.layoutAlign === undefined && parentLayout === undefined && box.width && box.height) {
      // عقدة حرة من غير Auto Layout: موضع مطلق
      if (node.x !== undefined) parts.push(`left: ${Math.round(node.x)}px`);
      if (node.y !== undefined) parts.push(`top: ${Math.round(node.y)}px`);
      parts.push(`width: ${Math.round(box.width)}px`);
      parts.push(`height: ${Math.round(box.height)}px`);
    }
    return parts.join('; ');
  }

  convertText(node) {
    const tag = textTag(node);
    const style = node.style || {};
    const cls = [];
    const size = Math.round(style.fontSize || 16);
    cls.push(`text-[${size}px]`);
    const weight = style.fontWeight || 400;
    if (weight >= 800) cls.push('font-extrabold');
    else if (weight >= 700) cls.push('font-bold');
    else if (weight >= 600) cls.push('font-semibold');
    else if (weight >= 500) cls.push('font-medium');
    const fill = fillColor(node);
    if (fill) cls.push(`text-[${fill.hex}]`);
    const align = style.textAlignHorizontal;
    if (align === 'CENTER') cls.push('text-center');
    else if (align === 'RIGHT') cls.push('text-end');
    else if (align === 'LEFT') cls.push('text-start');
    if (style.lineHeightPx) cls.push(`leading-[${Math.round(style.lineHeightPx)}px]`);
    if (style.letterSpacing) cls.push(`tracking-[${Math.round(style.letterSpacing)}px]`);
    const fam = fontFamilyName(node);
    if (GOOGLE_ARABIC_FONTS.has(fam)) this.fonts.add(fam);
    let text = escapeHtml(node.characters || '');
    if (this.options.arabicNumbers) {
      text = text.replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
    }
    const fontStyle = fam !== this.options.font ? ` style="font-family: '${fam}', sans-serif"` : '';
    return `    <${tag} class="${cls.join(' ')}"${fontStyle}>${text}</${tag}>`;
  }

  convertImage(node) {
    const box = node.absoluteBoundingBox || {};
    const alt = slug(node.name, 'صورة');
    const w = box.width ? ` width="${Math.round(box.width)}"` : '';
    const h = box.height ? ` height="${Math.round(box.height)}"` : '';
    const r = node.cornerRadius ? ` rounded-[${Math.round(node.cornerRadius)}px]` : '';
    // رابط الصورة يأتي من Figma Images API — ضع رابطه هنا بعد التصدير
    return `    <img src="" alt="${escapeHtml(alt)}" class="object-cover${r}"${w}${h} data-figma-image="${escapeHtml(node.id || '')}">`;
  }

  convertEllipse(node) {
    const fill = fillColor(node);
    const cls = ['rounded-full'];
    if (fill) cls.push(`bg-[${fill.hex}]`);
    const box = node.absoluteBoundingBox || {};
    const style = box.width ? ` style="width: ${Math.round(box.width)}px; height: ${Math.round(box.height || box.width)}px"` : '';
    return `    <div class="${cls.join(' ')}"${style}></div>`;
  }
}

function convertFigmaJson(document, options = {}) {
  return new Converter(options).convert(document);
}

module.exports = { Converter, convertFigmaJson, toHex, fillColor, darken };
