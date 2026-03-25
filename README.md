# OCR Chrome Extension

一個 Chrome 插件，讓你在網頁上框選範圍，自動辨識其中的文字（支援繁體中文、英文、標點符號與特殊字元）。

---

## 技術架構

```
extension/   Chrome 插件（React + TypeScript + Vite）
server/      OCR 後端（Node.js + Express + Tesseract.js）
```

**使用流程**

1. 點擊插件圖示 → 畫面變暗
2. 拖曳選取含有文字的範圍
3. 放開滑鼠 → 自動截圖並送往 OCR 伺服器
4. 再次點擊插件圖示 → 顯示辨識結果

---

## 本地開發

### 啟動後端

```bash
cd server
yarn install
yarn dev
# 伺服器啟動於 http://localhost:3000
```

### 啟動插件

```bash
cd extension
yarn install
yarn dev   # 監聽模式，修改即自動重新 build
```

在 Chrome 開啟 `chrome://extensions`，開啟「開發人員模式」，點「載入未封裝項目」，選擇 `extension/dist/` 資料夾。

每次修改後，回到 `chrome://extensions` 點插件旁的重新整理按鈕。

---

## 部署後端（Render.com）

1. 將整個專案推上 GitHub
2. 前往 [render.com](https://render.com)，建立新的 **Web Service**
3. 連接 GitHub repo，填入以下設定：

| 欄位 | 值 |
|------|----|
| Root Directory | `server` |
| Runtime | `Node` |
| Build Command | `yarn install && yarn build` |
| Start Command | `yarn start` |

4. 部署完成後，修改 `extension/src/popup/App.tsx` 第 3 行：

```typescript
const OCR_SERVER_URL = 'https://你的網址.onrender.com/ocr'
```

5. 重新 `yarn build`，回到 `chrome://extensions` 重新整理插件。

---

## 支援語言

| 語言 | 說明 |
|------|------|
| 繁體中文 | `chi_tra` |
| 英文 | `eng` |
| 標點符號 | 自動包含 |
| 特殊字元 | 依 Tesseract 辨識能力 |

---

## 注意事項

- Render 免費方案閒置 15 分鐘後會休眠，第一次呼叫需等 30–60 秒喚醒
- 圖片傳輸上限：20MB
- 截圖資料暫存於 `chrome.storage.local`，不會上傳至任何第三方
