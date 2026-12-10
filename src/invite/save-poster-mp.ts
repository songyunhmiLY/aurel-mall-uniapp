import { isInviteCode } from './code'
import { loadInviteQrFile } from './mp-qr'

interface PosterCanvas {
  width: number
  height: number
  getContext(contextId: '2d'): PosterContext | null
  createImage(): PosterImage
}

interface PosterContext {
  fillStyle: string
  strokeStyle: string
  lineWidth: number
  font: string
  textAlign: 'left' | 'center' | 'right'
  fillRect(x: number, y: number, w: number, h: number): void
  strokeRect(x: number, y: number, w: number, h: number): void
  beginPath(): void
  closePath(): void
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  arc(x: number, y: number, r: number, s: number, e: number): void
  stroke(): void
  fill(): void
  fillText(text: string, x: number, y: number): void
  drawImage(image: PosterImage, x: number, y: number, w: number, h: number): void
  scale(x: number, y: number): void
}

interface PosterImage {
  src: string
  onload: (() => void) | null
  onerror: (() => void) | null
}

interface SelectorResult {
  node?: PosterCanvas
}

export interface SavePosterMpOptions {
  query: UniApp.SelectorQuery
  name: string
  code: string
}

function polygon(ctx: PosterContext, cx: number, cy: number, r: number, steps: number) {
  for (let i = 0; i < steps; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 3
    const px = cx + Math.cos(angle) * r
    const py = cy + Math.sin(angle) * r
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}

function loadImage(canvas: PosterCanvas, src: string): Promise<PosterImage> {
  return new Promise((resolve, reject) => {
    const image = canvas.createImage()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('image load failed'))
    image.src = src
  })
}

export function saveInvitePosterMp(options: SavePosterMpOptions): Promise<void> {
  const { query, name, code } = options
  if (!isInviteCode(code)) {
    uni.showToast({ title: '还没有邀请码', icon: 'none' })
    return Promise.resolve()
  }
  return new Promise<void>((resolve, reject) => {
    const nodeQuery = query.select('#invite-poster') as unknown as {
      fields(opts: { node: boolean; size: boolean }): {
        exec(callback: (result: unknown[]) => void): void
      }
    }
    nodeQuery.fields({ node: true, size: true }).exec((result) => {
        const node = (result?.[0] as SelectorResult | undefined)?.node
        const ctx = node?.getContext('2d')
        if (!node || !ctx) {
          reject(new Error('canvas unavailable'))
          return
        }
        void (async () => {
          const width = 750
          const height = 1100
          const info = uni.getWindowInfo()
          const dpr = info.pixelRatio || 1
          node.width = width * dpr
          node.height = height * dpr
          ctx.scale(dpr, dpr)
          ctx.fillStyle = '#121820'
          ctx.fillRect(0, 0, width, height)
          ctx.strokeStyle = 'rgba(94,143,138,0.28)'
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.arc(640, 80, 180, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(640, 80, 110, 0, Math.PI * 2)
  ctx.closePath()
  ctx.stroke()
          ctx.fillStyle = '#5E8F8A'
          ctx.font = '500 22px sans-serif'
          ctx.textAlign = 'center'
          ctx.fillText('KANGLINK', width / 2, 120)
          ctx.fillStyle = '#F3F6F7'
          ctx.font = '600 64px sans-serif'
          ctx.fillText('康链荟', width / 2, 210)
          ctx.fillStyle = '#B7AFA4'
          ctx.font = '400 26px sans-serif'
          ctx.fillText('邀请好友，关注健康科技', width / 2, 270)
          ctx.strokeStyle = '#5E8F8A'
          ctx.beginPath()
          polygon(ctx, width / 2, 460, 110, 6)
          ctx.stroke()
          ctx.fillStyle = '#5E8F8A'
          ctx.beginPath()
          polygon(ctx, width / 2, 460, 70, 6)
          ctx.fill()
          const qrPath = await loadInviteQrFile(code)
          const qr = await loadImage(node, qrPath)
          ctx.drawImage(qr, 70, 700, 200, 200)
          ctx.textAlign = 'left'
          ctx.fillStyle = '#E8EEEF'
          ctx.font = '400 26px sans-serif'
          ctx.fillText(`我是 ${name || ''}`, 300, 760)
          ctx.fillStyle = '#8A9197'
          ctx.font = '400 22px sans-serif'
          ctx.fillText('长按识别或扫描二维码进入', 300, 804)
          ctx.fillStyle = '#5E8F8A'
          ctx.font = '500 20px sans-serif'
          ctx.textAlign = 'center'
          ctx.fillText('我的邀请码', width / 2, 960)
          ctx.fillStyle = '#C5D9D6'
          ctx.font = '600 52px sans-serif'
          ctx.fillText(code, width / 2, 1030)

          const temp = await new Promise<string>((res, rej) => {
            const options = {
              canvas: node,
              x: 0,
              y: 0,
              width,
              height,
              destWidth: width,
              destHeight: height,
              fileType: 'png',
              success: (event: { tempFilePath: string }) => res(event.tempFilePath),
              fail: () => rej(new Error('canvas export failed')),
            } as unknown as UniApp.CanvasToTempFilePathOptions
            uni.canvasToTempFilePath(options)
          })
          await new Promise<void>((res, rej) => {
            uni.saveImageToPhotosAlbum({
              filePath: temp,
              success: () => res(),
              fail: () => rej(new Error('save failed')),
            })
          })
          uni.showToast({ title: '邀请海报已保存', icon: 'none' })
          resolve()
        })().catch((error: unknown) => {
          const message = error instanceof Error ? error.message : ''
          if (message === 'save failed') {
            uni.showModal({
              title: '需要相册权限',
              content: '请在设置中允许保存到相册后重试',
              confirmText: '去设置',
              success: (res) => {
                if (res.confirm) uni.openSetting()
              },
            })
          } else {
            uni.showToast({ title: '邀请海报生成失败', icon: 'none' })
          }
          reject(error)
        })
      })
  })
}
