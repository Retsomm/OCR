// Content script 常駐於頁面，等待 background 發送 activateOcr 訊息後才顯示 Overlay

let isActive = false

const showOverlay = () => {
  if (isActive) {
    // 若已存在則移除舊的（讓使用者重新選取）
    document.getElementById('__ocr-overlay')?.remove()
    isActive = false
    return
  }

  isActive = true

  const overlay = document.createElement('div')
  overlay.id = '__ocr-overlay'

  const selectionBox = document.createElement('div')
  selectionBox.id = '__ocr-selection'

  const hint = document.createElement('div')
  hint.id = '__ocr-hint'
  hint.textContent = '拖曳選取要辨識的範圍，按 ESC 取消'

  overlay.appendChild(selectionBox)
  overlay.appendChild(hint)
  document.body.appendChild(overlay)

  let startX = 0
  let startY = 0
  let isDragging = false

  const cleanup = () => {
    overlay.remove()
    isActive = false
  }

  overlay.addEventListener('mousedown', (e) => {
    e.preventDefault()
    isDragging = true
    startX = e.clientX
    startY = e.clientY

    selectionBox.style.left = `${startX}px`
    selectionBox.style.top = `${startY}px`
    selectionBox.style.width = '0px'
    selectionBox.style.height = '0px'
    selectionBox.style.display = 'block'
  })

  overlay.addEventListener('mousemove', (e) => {
    if (!isDragging) return

    const x = Math.min(e.clientX, startX)
    const y = Math.min(e.clientY, startY)
    const w = Math.abs(e.clientX - startX)
    const h = Math.abs(e.clientY - startY)

    selectionBox.style.left = `${x}px`
    selectionBox.style.top = `${y}px`
    selectionBox.style.width = `${w}px`
    selectionBox.style.height = `${h}px`
  })

  overlay.addEventListener('mouseup', async (e) => {
    if (!isDragging) return
    isDragging = false

    const rect = selectionBox.getBoundingClientRect()

    if (rect.width < 10 || rect.height < 10) {
      cleanup()
      return
    }

    hint.textContent = '截圖中...'

    // DPR 校正（Retina 螢幕）
    const dpr = window.devicePixelRatio || 1
    const region = {
      x: Math.round(rect.x * dpr),
      y: Math.round(rect.y * dpr),
      width: Math.round(rect.width * dpr),
      height: Math.round(rect.height * dpr),
    }

    try {
      const { dataUrl, error: captureError } = await chrome.runtime.sendMessage({ action: 'captureTab' })

      if (captureError) {
        console.error('[OCR] 截圖失敗:', captureError)
        cleanup()
        return
      }

      cleanup()

      await chrome.runtime.sendMessage({
        action: 'cropAndStore',
        dataUrl,
        region,
      })
    } catch (err) {
      console.error('[OCR] 截圖流程錯誤:', err)
      cleanup()
    }
  })

  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape') cleanup()
    },
    { once: true }
  )
}

chrome.runtime.onMessage.addListener((message) => {
  if (message.action === 'activateOcr') {
    showOverlay()
  }
})

export {}
