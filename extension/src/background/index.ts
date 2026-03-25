chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === 'startCapture') {
    handleStartCapture(sendResponse)
    return true
  }

  if (message.action === 'captureTab') {
    handleCaptureTab(sendResponse)
    return true
  }

  if (message.action === 'cropAndStore') {
    handleCropAndStore(message.dataUrl, message.region, sendResponse)
    return true
  }
})

const handleStartCapture = async (sendResponse: (r: unknown) => void) => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab.id) {
      sendResponse({ success: false, error: '無法取得當前分頁' })
      return
    }

    try {
      // 先嘗試直接傳訊息（content script 已注入的情況）
      await chrome.tabs.sendMessage(tab.id, { action: 'activateOcr' })
    } catch {
      // content script 尚未注入（頁面在插件載入前就開啟）
      // 從 manifest 讀取正確的檔案路徑（避免 hash 不符）
      const manifest = chrome.runtime.getManifest()
      const contentScript = manifest.content_scripts?.[0]

      if (contentScript?.css?.length) {
        await chrome.scripting.insertCSS({
          target: { tabId: tab.id },
          files: contentScript.css,
        })
      }

      if (contentScript?.js?.length) {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: contentScript.js,
        })
      }

      // 等待 listener 註冊完成
      await new Promise((resolve) => setTimeout(resolve, 100))
      await chrome.tabs.sendMessage(tab.id, { action: 'activateOcr' })
    }

    sendResponse({ success: true })
  } catch (err) {
    sendResponse({ success: false, error: String(err) })
  }
}

const handleCaptureTab = (sendResponse: (r: unknown) => void) => {
  chrome.tabs.captureVisibleTab(
    { format: 'png', quality: 100 },
    (dataUrl) => {
      if (chrome.runtime.lastError) {
        sendResponse({ error: chrome.runtime.lastError.message })
      } else {
        sendResponse({ dataUrl })
      }
    }
  )
}

const handleCropAndStore = async (
  dataUrl: string,
  region: { x: number; y: number; width: number; height: number },
  sendResponse: (r: unknown) => void
) => {
  try {
    const response = await fetch(dataUrl)
    const blob = await response.blob()
    const bitmap = await createImageBitmap(blob)

    const canvas = new OffscreenCanvas(region.width, region.height)
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(bitmap, region.x, region.y, region.width, region.height, 0, 0, region.width, region.height)

    const croppedBlob = await canvas.convertToBlob({ type: 'image/png' })
    const arrayBuffer = await croppedBlob.arrayBuffer()

    // 分塊編碼，避免大圖片 call stack overflow
    const uint8 = new Uint8Array(arrayBuffer)
    let binary = ''
    const chunkSize = 8192
    for (let i = 0; i < uint8.length; i += chunkSize) {
      binary += String.fromCharCode(...uint8.subarray(i, i + chunkSize))
    }
    const croppedDataUrl = `data:image/png;base64,${btoa(binary)}`

    // 改用 storage.local（上限 5MB，session 只有 1MB）
    await chrome.storage.local.set({
      pendingOcr: {
        imageData: croppedDataUrl,
        timestamp: Date.now(),
      },
    })

    sendResponse({ success: true })
  } catch (err) {
    sendResponse({ success: false, error: String(err) })
  }
}

export {}
