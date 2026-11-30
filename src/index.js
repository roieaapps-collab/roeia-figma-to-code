/**
 * رؤية — محوّل فيجما إلى HTML + Tailwind (عربي RTL)
 * الواجهة الرئيسية: تحويل JSON فيجما أو ملف فيجما عبر API إلى HTML.
 */
const { Converter, convertFigmaJson, darken } = require('./converter.js');
const { FigmaClient } = require('./figma.js');

async function convertFromFigma({ fileKey, fileUrl, accessToken, options = {} }) {
  const key = fileKey || FigmaClient.fileKeyFromUrl(fileUrl || '');
  if (!key) throw new Error('Figma: ضع File Key أو رابط ملف فيجما');
  const client = new FigmaClient(accessToken);
  const file = await client.getFile(key);
  return convertFigmaJson(file, options);
}

module.exports = { Converter, convertFigmaJson, FigmaClient, convertFromFigma, darken };
