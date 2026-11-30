/**
 * عميل Figma REST API — جلب ملف تصميم من فيجما.
 * يحتاج Personal Access Token من: Figma → Settings → Security → Personal access tokens
 * والـ File Key من رابط الملف: figma.com/design/{FILE_KEY}/...
 */
const FIGMA_API = 'https://api.figma.com/v1';

class FigmaClient {
  constructor(accessToken) {
    if (!accessToken) throw new Error('Figma: الـ Access Token مطلوب');
    this.token = accessToken;
  }

  async _get(path) {
    const res = await fetch(FIGMA_API + path, {
      headers: { 'X-Figma-Token': this.token },
      signal: AbortSignal.timeout(30000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(`Figma API: ${data.message || data.err || 'خطأ (HTTP ' + res.status + ')'}`);
    }
    return data;
  }

  /** جلب الملف كاملاً (شجرة العقد) */
  async getFile(fileKey) {
    if (!fileKey) throw new Error('Figma: الـ File Key مطلوب');
    return this._get('/files/' + encodeURIComponent(fileKey));
  }

  /** جلب عقد محددة فقط — أسرع للملفات الكبيرة */
  async getNodes(fileKey, nodeIds) {
    const ids = (Array.isArray(nodeIds) ? nodeIds : [nodeIds]).join(',');
    return this._get('/files/' + encodeURIComponent(fileKey) + '/nodes?ids=' + encodeURIComponent(ids));
  }

  /** استخراج File Key من رابط فيجما */
  static fileKeyFromUrl(url) {
    const m = String(url || '').match(/figma\.com\/(?:design|file)\/([A-Za-z0-9]+)/);
    return m ? m[1] : null;
  }

  /** روابط صور العقد (للصور داخل التصميم) */
  async getImages(fileKey, nodeIds, format = 'png', scale = 2) {
    const ids = (Array.isArray(nodeIds) ? nodeIds : [nodeIds]).join(',');
    return this._get('/images/' + encodeURIComponent(fileKey) + '?ids=' + encodeURIComponent(ids) + '&format=' + format + '&scale=' + scale);
  }
}

module.exports = { FigmaClient };
