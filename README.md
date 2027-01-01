# 課程申請表系統

學生不需登入，自行填寫申請人資料（學號、姓名、科系、學部別），從一般課程名單（自動取自校務資訊系統）搜尋選取 1～3 門一般課程 A（不開放自行輸入，以免科號打錯；名單裡沒有的課，例如外校課程，請洽課務組另以書面申請），再選一門 X-Class 課程 B（科號 15 碼），產生含條碼區的申請表，列印後送交課務組。

條碼區在表頭下方：左邊每門從名單選取的一般課程各一個條碼（`學號-科號-A`，27 碼，由上而下 A1～A3），右邊是 X-Class 條碼（`學號-科號-B`，27 碼）。沒有名單時，申請頁無法送出。

## 需求

- Node 22（建議透過 [mise](https://mise.jdx.dev/) 管理版本）

## Quick start

```bash
npm install
npm run dev
```

資料庫一開始是空的（資料表會自動建立），請先到 `/login` 以管理員登入（本機預設密碼 `admin`），再到 `/admin/courses` 匯入或新增 X-Class 課程，學生申請頁才有課程可選。

## 頁面

- `/apply`：學生填寫申請表（不需登入）。按「產生申請表」後在同一頁顯示含條碼的申請表，可列印或「下載 PDF」（A4 單頁，手機上也是完整 A4 版面）。申請表是一次性產出：伺服器只驗證資料並產生條碼，不把申請人或課程資料寫入資料庫；表單也關閉瀏覽器自動填入。離開或重新整理頁面後就無法再開啟，請學生先列印或下載 PDF。
- `/login`：管理員登入（密碼為環境變數 `ADMIN_PASSWORD`）
- `/admin/courses`：課程管理，需管理員登入（新增／停用／批次匯入：貼上 Excel（第一行為標題：科號、中文課名、英文課名、上課時間、教師、備註，順序不限；英文課名、備註可省略）或上傳 UTF-8 CSV，預覽後整批寫入；科號已存在會略過。科號 15 碼可含空格補位（如 `11510AIA 500700`），系統會原樣保留，條碼內也會保留該空格。）

- `/admin/regular-courses`：一般課程（Course A）名單，需管理員登入。名單自動取自校務資訊系統每日匯出的 [open_course_data.json](https://www.ccxp.nthu.edu.tw/ccxp/INQUIRE/JH/OPENDATA/open_course_data.json)（科號、中英文課名、上課時間、教師中文姓名），不需人工匯入，做法見下方「一般課程名單的更新」。頁面顯示門數、校方資料更新時間與上次檢查時間，也可按「立即更新」。
- `/admin/syllabus`：課綱搜尋，需管理員登入。貼上校方課綱總表網址（預設為 115 上學期 `11510all_syllabus_pdf.htm`）後按「儲存網址並更新課綱」，系統會在背景下載總表上所有課綱 PDF、擷取文字存進資料庫；之後輸入關鍵字（可用逗號、頓號分隔多個，符合任一即列出）即可找出包含關鍵字的課程與前後文。第一次更新約需數分鐘，更新期間請保持頁面開啟；之後再按更新只會下載有變更的 PDF（依伺服器的 ETag／Last-Modified 判斷）。掃描圖檔型的 PDF 讀不到文字，不會出現在搜尋結果中。
- `/admin/settings`：申請表設定，需管理員登入（中、英文各自編輯申請人同意事項與送交說明；資料庫沒有設定時使用 `lib/form-settings.ts` 的預設文字）

導覽列可切換中文／English（記在 `lang` cookie），申請頁、課程管理、列印的申請表都會跟著切換；英文版申請表的學部別顯示英文，X-Class 課程下拉選單顯示英文課名。

## 一般課程名單的更新

- 有人開啟 `/apply`、`/admin/regular-courses` 或呼叫 `/api/health` 時，若距離上次檢查超過 1 小時（上次失敗則 10 分鐘），就在回應送出後於背景檢查來源檔；檔案有變才整批取代名單。`.github/workflows/keep-alive.yml` 每 6 小時呼叫一次 `/api/health`，沒人使用時也會更新。
- 下載失敗或格式不符時沿用舊名單。超過 24 小時連不上校方，改用 [nthu-courses-excel](https://github.com/Hsu-Pei-Chun/nthu-courses-excel) 定時抓取的同一份檔案（`course-data` 分支）。
- 來源檔標記「停開」的課不列入名單。
- 來源檔的上課時間附在教室後面，沒有排教室的課在來源檔裡也沒有時間，名單上的時間會是空白。

## 管理員登入

| 環境變數 | 說明 |
| --- | --- |
| `ADMIN_PASSWORD` | 管理員密碼。**正式環境必填**，未設定時無法登入課程管理；本機開發未設定時預設為 `admin`。 |
| `ADMIN_SESSION_SECRET` | 選填，登入 cookie 的簽章金鑰；未設定時沿用 `ADMIN_PASSWORD`。 |

登入有效 8 小時；更換 `ADMIN_PASSWORD`（或 `ADMIN_SESSION_SECRET`）會讓所有已登入的 session 立即失效。

## 測試

```bash
npm test
```

## Schema 變更

改了 `lib/db/schema.ts` 後，需要重新產生 migration：

```bash
npm run db:generate
```

## 資料庫（Turso）

正式環境使用 [Turso](https://turso.tech)（雲端 SQLite），資料不會因為 Render 重新部署、重啟或休眠而遺失。本機開發未設定時自動改用本機檔案 `data/app.db`。

| 環境變數 | 說明 |
| --- | --- |
| `TURSO_DATABASE_URL` | Turso 資料庫網址，例：`libsql://school-apply-form-xxx.turso.io` |
| `TURSO_AUTH_TOKEN` | Turso 資料庫的存取 token |
| `DATABASE_PATH` | 未設定 Turso 時使用的本機 SQLite 檔案路徑（預設 `data/app.db`） |

建立 Turso 資料庫（**請建立 libSQL 類型**，`@libsql/client` 與 Drizzle 連線的是 libSQL 資料庫；不要加 `--tursodb`）：

```bash
turso auth signup                              # 或 turso auth login
turso db create school-apply-form              # 建立 libSQL 資料庫
turso db show school-apply-form --url          # → TURSO_DATABASE_URL（libsql://...）
turso db tokens create school-apply-form       # → TURSO_AUTH_TOKEN
```

也可以在 https://app.turso.tech 後台建立資料庫，並在該資料庫頁面取得 URL 與建立 token（需讀寫權限）。

資料表會在網站第一次存取資料庫時自動建立（migration 自動套用），不需手動執行。

**Turso 免費方案閒置 10 天會封存資料庫**，封存後需用 `turso group unarchive <group>` 恢復。`.github/workflows/keep-alive.yml` 每 6 小時呼叫一次 `/api/health`（會實際查詢資料庫）以避免封存；GitHub 會在 repo 連續 60 天沒有 commit 時停用排程，屆時需到 Actions 頁面重新啟用。網站網址不同時，在 repo 的 Settings → Secrets and variables → Actions → Variables 設定 `HEALTHCHECK_URL`。

## 部署

### Render

1. 把 repo push 到 GitHub。
2. Render → New → Web Service，連結此 repo；Render 會自動偵測 `Dockerfile`。
3. Environment 新增：
   - `ADMIN_PASSWORD`：管理員密碼
   - `TURSO_DATABASE_URL`、`TURSO_AUTH_TOKEN`：見上方「資料庫（Turso）」
4. 部署完成後，以管理員登入並匯入課程。

未設定 Turso 時會退回容器內的 SQLite 檔案；Render 免費方案磁碟不持久，重啟後資料會遺失（僅適合 demo）。

### Railway

1. 把 repo push 到 GitHub。
2. Railway → New Project → Deploy from GitHub repo，選此 repo；Railway 會偵測 `Dockerfile`。
3. Variables 新增 `ADMIN_PASSWORD`、`TURSO_DATABASE_URL`、`TURSO_AUTH_TOKEN`。
4. Settings → Networking → Generate Domain，即可拿到公開網址。

> 正式建置使用 webpack（`npm run build`）；Turbopack 的 production build 目前無法處理 `@libsql/client`，開發模式（`npm run dev`）仍使用 Turbopack。
