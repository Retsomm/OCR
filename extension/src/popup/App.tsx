import { useEffect, useState } from 'react'

const OCR_SERVER_URL = 'https://ocr-43cx.onrender.com/ocr'

type ViewState = 'initial' | 'loading' | 'result' | 'error'

const App = () => {
  const [view, setView] = useState<ViewState>('initial')
  const [resultText, setResultText] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [copyFeedback, setCopyFeedback] = useState(false)
  const [loadingStatus, setLoadingStatus] = useState('準備中...')

  // 開啟時自動檢查是否有待辨識的截圖
  useEffect(() => {
    const checkPendingOcr = async () => {
      const result = await chrome.storage.local.get('pendingOcr')
      if (result.pendingOcr?.imageData) {
        const { imageData } = result.pendingOcr
        await chrome.storage.local.remove('pendingOcr')
        await runOcr(imageData)
      }
    }
    checkPendingOcr()
  }, [])

  const runOcr = async (imageData: string) => {
    setView('loading')
    setPreviewUrl(imageData)

    try {
      setLoadingStatus('連線至 OCR 伺服器...')
      const response = await fetch(OCR_SERVER_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: imageData }),
      })

      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: '伺服器錯誤' }))
        throw new Error(err.error ?? '伺服器錯誤')
      }

      setLoadingStatus('辨識完成')
      const data = await response.json()
      setResultText(data.text ?? '')
      setView('result')
    } catch (err) {
      const msg = err instanceof Error ? err.message : '未知錯誤'
      setErrorMsg(msg.includes('fetch') ? '無法連線至 OCR 伺服器，請稍後再試' : msg)
      setView('error')
    }
  }

  const startCapture = async () => {
    await chrome.runtime.sendMessage({ action: 'startCapture' })
    window.close()
  }

  const handleCopy = async () => {
    await navigator.clipboard.writeText(resultText)
    setCopyFeedback(true)
    setTimeout(() => setCopyFeedback(false), 2000)
  }

  return (
    <div className="app">
      {view === 'initial' && (
        <div className="view">
          <div className="header">
            <div className="icon-wrapper">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M3 9h18M9 21V9" />
              </svg>
            </div>
            <h1 className="title">OCR 截圖辨識</h1>
            <p className="subtitle">點擊按鈕後，在網頁上拖曳選取要辨識的文字區域</p>
          </div>
          <button className="btn-primary" onClick={startCapture}>
            選取截圖區域
          </button>
          <p className="tip">支援繁體中文、英文、標點符號及特殊字元</p>
        </div>
      )}

      {view === 'loading' && (
        <div className="view view-center">
          {previewUrl && (
            <div className="preview-container">
              <img src={previewUrl} alt="截圖預覽" className="preview-image" />
            </div>
          )}
          <div className="spinner" />
          <p className="loading-text">{loadingStatus}</p>
        </div>
      )}

      {view === 'result' && (
        <div className="view">
          {previewUrl && (
            <div className="preview-container">
              <img src={previewUrl} alt="截圖預覽" className="preview-image" />
            </div>
          )}
          <div className="result-header">
            <span className="result-label">辨識結果</span>
            <div className="result-actions">
              <button className="btn-icon" onClick={handleCopy}>
                {copyFeedback ? '已複製！' : '複製'}
              </button>
              <button className="btn-icon" onClick={startCapture}>
                重新選取
              </button>
            </div>
          </div>
          <textarea
            className="result-textarea"
            value={resultText}
            onChange={(e) => setResultText(e.target.value)}
            placeholder="（無辨識結果）"
          />
        </div>
      )}

      {view === 'error' && (
        <div className="view view-center">
          <div className="error-icon">⚠</div>
          <p className="error-text">{errorMsg}</p>
          <button className="btn-primary" onClick={startCapture}>
            重新選取
          </button>
        </div>
      )}
    </div>
  )
}

export default App
