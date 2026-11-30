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

class Converter {
  constructor(options = {}) {
    this.options = {
      font: options.font || 'Cairo', // الخط الافتراضي للعربية
      title: options.title || 'صفحة من فيجما',
      tailwindCdn: options.tailwindCdn !== false,
      arabicNumbers: options.arabicNumbers === true,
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
    const body = frames.map((f) => this.convertNode(f, true)).join('\n');
    const fontLinks = [...this.fonts].map((f) => 'family=' + encodeURIComponent(f) + ':wght@400;500;700;800').join('&');
    const tailwind = this.options.tailwindCdn
      ? '  <script src="https://cdn.tailwindcss.com"></script>\n'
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
</head>
<body>
${body}
</body>
</html>`;
  }

  convertNode(node, isTop = false) {
    if (!node || node.visible === false) return '';
    const type = node.type || '';

    if (type === 'TEXT') return this.convertText(node);
    if (type === 'RECTANGLE' && hasImageFill(node)) return this.convertImage(node);
    if (type === 'ELLIPSE') return this.convertEllipse(node);
    if (type === 'VECTOR' || type === 'LINE') return '';

    const tag = semanticTag(node, isTop);
    const classes = this.frameClasses(node, isTop);
    const style = this.frameStyle(node);
    const children = (node.children || []).map((c) => this.convertNode(c)).filter(Boolean).join('\n');
    const attrs = tag === 'a' ? ' href="#"' : '';
    const styleAttr = style ? ` style="${style}"` : '';
    return `  <${tag} class="${classes}"${attrs}${styleAttr}>\n${children}\n  </${tag}>`;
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
    this.fonts.add(fam);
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

module.exports = { Converter, convertFigmaJson, toHex, fillColor };
