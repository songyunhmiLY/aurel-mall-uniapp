/**
 * 小程序 rich-text 不认页面 CSS 里的 img 标签选择器，富文本插图会按原始尺寸
 * 撑破容器（资讯详情、福利文案、商品详情都遇到过）。给每个 img 注入内联
 * max-width:100%;height:auto 约束；已带 style 的在其前面拼接，保留原有声明。
 * 后端净化新数据时也会注入同样的样式，这里主要兜底库里的历史富文本。
 */
const IMG_FIT = 'max-width:100%;height:auto;'

export function fitRichImages(html: string): string {
  if (!html) return ''
  return html.replace(/<img\b([^>]*)>/gi, (_match, attrs: string) => {
    // 去掉编辑器写入的固定像素宽高，避免撑破容器。
    const clean = attrs.replace(/\s+(width|height)\s*=\s*(["'])[^"']*\2/gi, '')
    if (/style=(["'])([\s\S]*?)\1/i.test(clean)) {
      return `<img${clean.replace(
        /style=(["'])([\s\S]*?)\1/i,
        (_m2, quote: string, value: string) => `style=${quote}${IMG_FIT}${value}${quote}`,
      )}>`
    }
    return `<img style="${IMG_FIT}"${clean}>`
  })
}
