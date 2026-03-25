import express from 'express'
import cors from 'cors'
import { createWorker, Worker } from 'tesseract.js'

const app = express()
const PORT = process.env.PORT ?? 3000

app.use(cors({ origin: '*' }))
app.use(express.json({ limit: '20mb' }))

let ocrWorker: Worker | null = null

const initWorker = async () => {
  console.log('初始化 Tesseract worker（繁體中文 + 英文）...')
  ocrWorker = await createWorker(['chi_tra', 'eng'], 1, {
    logger: (m) => {
      if (m.status === 'loading tesseract core') {
        console.log('載入 Tesseract core...')
      } else if (m.status === 'loading language traineddata') {
        console.log(`載入語言包: ${m.userJobId}`)
      }
    },
  })
  await ocrWorker.setParameters({
    preserve_interword_spaces: '1',
  })
  console.log('Tesseract worker 初始化完成')
}

app.post('/ocr', async (req, res) => {
  const { image } = req.body as { image?: string }

  if (!image || typeof image !== 'string') {
    res.status(400).json({ error: '請提供 base64 格式的圖片' })
    return
  }

  if (!ocrWorker) {
    res.status(503).json({ error: 'OCR worker 尚未初始化，請稍後再試' })
    return
  }

  try {
    // 移除 base64 header（如 "data:image/png;base64,"）
    const base64Data = image.replace(/^data:image\/\w+;base64,/, '')
    const imageBuffer = Buffer.from(base64Data, 'base64')

    const { data } = await ocrWorker.recognize(imageBuffer)

    // 移除連續空行（Tesseract 每行後會插入 \n\n）
    const text = data.text.trim().replace(/\n{2,}/g, '\n')
    res.json({ text })
  } catch (err) {
    console.error('OCR 辨識失敗:', err)
    res.status(500).json({ error: '辨識失敗，請重試' })
  }
})

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', workerReady: ocrWorker !== null })
})

const start = async () => {
  await initWorker()
  app.listen(PORT, () => {
    console.log(`OCR 伺服器啟動於 http://localhost:${PORT}`)
  })
}

start().catch((err) => {
  console.error('伺服器啟動失敗:', err)
  process.exit(1)
})
