# FindMusic — Webapp nhận diện bài hát / Song Finder

Webapp tĩnh (HTML + CSS + JavaScript thuần, không backend, không build step ở phía người dùng) nhận diện bài hát từ đoạn ghi âm micro hoặc file nhạc tải lên, dùng **hai engine**: **AudD API** (mạnh với đoạn thu qua micro) và **AcoustID** (miễn phí cho dùng phi thương mại, hợp với file nhạc sạch — vân tay Chromaprint được tạo ngay trong trình duyệt bằng WebAssembly, file nhạc không rời khỏi máy). Shazam không có API công khai nên đây là các lựa chọn chạy được hoàn toàn trên trang tĩnh.

**Song ngữ Việt – Anh:** toàn bộ giao diện có 2 ngôn ngữ. Mở **Menu** ở góc phải header → mục **Ngôn ngữ / Language** → chọn **VI · Tiếng Việt** hoặc **EN · English**. Lựa chọn được lưu trên máy (localStorage, key `timnhac:lang`); lần đầu mở app sẽ tự theo ngôn ngữ trình duyệt (trình duyệt tiếng Anh sẽ vào thẳng giao diện English). Tất cả mục ở header (Trang chủ, Lịch sử, Cài đặt, Ngôn ngữ) đều nằm gọn trong Menu này.

> **English:** FindMusic is a static song-recognition web app (like Shazam) powered by two engines: the AudD API (best for microphone recordings) and AcoustID (free for non-commercial use, best for clean music files — its Chromaprint fingerprint is computed in your browser via WebAssembly, so your file never leaves your device). Record 10 seconds from the microphone or upload a music file to get the song title, artist, album and listening links. Switch the interface language anytime from the **Menu** in the top-right header → **Language** → **EN · English**. Your choice is remembered on this device, and first-time visitors with an English browser get the English UI automatically. Enter an AudD `api_token` (audd.io) and / or a free AcoustID API key (acoustid.org/new-application) in **Settings** to enable real recognition; without any key the app runs in a clearly labelled Demo mode.

## Cấu trúc file

- `index.html` — trang chủ: khung giao diện (khu ghi âm, tải file, thẻ kết quả, màn Lịch sử, hộp thoại Cài đặt).
- `assets/github-pages.yml` — **workflow GitHub Actions mẫu**: đặt vào repo tại `.github/workflows/deploy.yml` để deploy lên GitHub Pages bằng Actions; lúc build, workflow tiêm **GitHub Secrets** thẳng vào bản deploy (xem mục "Thiết lập API bằng GitHub Secrets" bên dưới).
- `assets/styles.css` — toàn bộ CSS của app.
- `assets/app.js` — toàn bộ JavaScript của app (ghi âm, nhận diện qua AudD + AcoustID, lịch sử, cài đặt token / key). File này chứa các chuỗi placeholder `__TIMNHAC_...__` để workflow thay bằng giá trị Secret khi deploy — bản trong repo không chứa key thật.
- `assets/chromaprint.js` + `assets/chromaprint.wasm` — thư viện Chromaprint biên dịch sang WebAssembly (từ gói `@unimusic/chromaprint`, MIT) để tạo vân tay AcoustID ngay trong trình duyệt.
- `assets/manifest.webmanifest`, `assets/og-image.png` — cấu hình PWA và ảnh chia sẻ.

## Tính năng

- Ghi âm 10 giây từ micro, vòng đếm ngược + sóng âm (waveform) vẽ realtime bằng Web Audio API.
- Tải file nhạc lên (chọn file hoặc kéo thả); gửi AudD sẽ tự cắt 25 giây đầu, gửi AcoustID sẽ tạo vân tay tối đa 120 giây đầu ngay trên máy.
- Hai engine nhận diện, chọn trong **Cài đặt → Engine nhận diện**: Tự động (tải file thử AcoustID miễn phí trước, ghi âm thử AudD trước, engine còn lại thử tiếp nếu chưa nhận ra), Chỉ AudD, hoặc Chỉ AcoustID.
- Kết quả: ảnh bìa album, tên bài, ca sĩ, album, ngày phát hành, link nghe trên Apple Music / Spotify / Deezer (AudD) hoặc trang MusicBrainz (AcoustID), tìm trên YouTube, nghe lại đoạn vừa thu, chia sẻ kết quả. Thẻ kết quả ghi rõ engine nào đã nhận diện.
- Lịch sử tối đa 50 kết quả gần nhất, lưu trên máy trong localStorage, tìm kiếm không dấu tiếng Việt, xóa từng mục hoặc toàn bộ.
- Chế độ Demo khi chưa có API token (ghi rõ nhãn "Demo — chưa kết nối API thật").
- Song ngữ Việt – Anh cho toàn bộ giao diện (kể cả thông báo lỗi, thẻ kết quả, lịch sử), đổi ngôn ngữ trong Menu ở header; header chỉ còn logo + nút Menu, mọi mục điều hướng nằm trong menu thả xuống.

## Thiết lập API bằng GitHub Secrets

Key cho cả bản deploy được lấy từ **GitHub Secrets** của repo — không có file env, không sửa code để đổi key.

> **Cách hoạt động, nói rõ:** trang tĩnh **không thể đọc GitHub Secrets khi đang chạy** (Secrets chỉ tồn tại phía GitHub). Vì vậy việc cấp key diễn ra **lúc build trong GitHub Actions**: workflow deploy đọc các Secret của repo và tiêm thẳng giá trị vào file `assets/app.js` của bản build (thay các chuỗi placeholder `__TIMNHAC_...__`) ngay trước khi publish lên GitHub Pages. Repo chỉ chứa placeholder, không chứa key thật.

Các Secret cần tạo (chỉ tạo secret cho engine bạn dùng):

| Secret | Giá trị |
| --- | --- |
| `AUDD_API_TOKEN` | api_token của AudD (lấy tại audd.io) |
| `ACOUSTID_API_KEY` | API key (client key) của AcoustID (miễn phí, tại acoustid.org/new-application) |
| `DEFAULT_ENGINE` | Tùy chọn: engine mặc định cho người chưa từng chọn trong Cài đặt — `auto` (khuyên dùng), `audd` hoặc `acoustid` (bỏ qua = `auto`) |
| `DEFAULT_LANG` | Tùy chọn: ngôn ngữ mặc định cho người mở lần đầu — `vi` hoặc `en` (bỏ qua = tự theo ngôn ngữ trình duyệt) |

Cách thiết lập:

1. Trong repo, vào **Settings → Secrets and variables → Actions → New repository secret** và tạo các secret ở bảng trên.
2. Đặt file workflow mẫu `assets/github-pages.yml` vào repo tại đúng đường dẫn **`.github/workflows/deploy.yml`** (tải file này ngay trong app: **Menu → Cài đặt → mục "Đưa app lên GitHub Pages" → Tải workflow mẫu (.yml)**).
3. Vào **Settings → Pages → Build and deployment → Source**, chọn **GitHub Actions**.
4. Push lên nhánh `main` (hoặc chạy tay ở tab **Actions → Deploy FindMusic to GitHub Pages → Run workflow**). Workflow sẽ: checkout repo → tiêm Secrets vào bản build (giá trị secret không in ra log; thiếu placeholder thì workflow báo lỗi và dừng) → deploy lên GitHub Pages.

Từ đó, đổi key chỉ cần sửa Secret trong repo rồi chạy lại workflow. **Thứ tự ưu tiên key:** key người dùng tự nhập trong Cài đặt trên máy của họ (frontend) **luôn được ưu tiên dùng trước**; key Secret được tiêm của bản deploy **chỉ dùng để dùng thử (Demo)** cho người chưa có key riêng — kết quả nhận diện bằng key Secret được gắn nhãn "Demo · qua key Secret", và popup Demo cũng hiện ở chế độ này để mời người dùng nhập key riêng. Khi họ xóa key trên máy, app quay về key Secret (Demo).

> **Vẫn phải rõ:** Secrets giữ key **ngoài mã nguồn repo**, nhưng key sau khi tiêm nằm trong bản build đã deploy và trang tĩnh được tải công khai — ai mở app cũng xem được key trong bản đã deploy. Chỉ nên để key miễn phí / key bị giới hạn trong Secrets cho app này, và đổi key mới nếu bị lộ. Muốn mỗi người dùng key riêng hoàn toàn thì không tạo Secret nào và để từng người tự nhập key trong Cài đặt.

> **English:** Deployment keys come only from the repo's **GitHub Secrets** — there is no env file and no key in the source. A static page **cannot read GitHub Secrets at runtime**; injection happens **at build time in GitHub Actions**: the deploy workflow reads the secrets `AUDD_API_TOKEN`, `ACOUSTID_API_KEY` (optionally `DEFAULT_ENGINE`, `DEFAULT_LANG`) and injects their values into the deployed copy of `assets/app.js` (replacing the `__TIMNHAC_...__` placeholders) before publishing to GitHub Pages. Create the secrets under **Settings → Secrets and variables → Actions**, place the sample workflow `assets/github-pages.yml` at **`.github/workflows/deploy.yml`**, set **Settings → Pages → Source** to **GitHub Actions**, and push to `main`. **Key priority:** a key a visitor enters in Settings on their own device (frontend) **always takes precedence**; the injected Secret key is a **trial (Demo) key only**, used while a visitor has no key of their own, and results made with it are labelled "Demo · via Secret key". Note: secrets keep keys out of the repo source, but an injected key sits in the publicly served deployed build — only use free / restricted keys.

## Cách dùng

1. Lấy key cho ít nhất một engine (có cả hai thì tốt nhất):
   - **AudD (api_token):** tại [audd.io](https://audd.io) — đăng ký tài khoản, sao chép api_token trong trang quản trị. Tài khoản mới có lượt thử miễn phí, sau đó tính phí theo gói.
   - **AcoustID (API key, miễn phí):** tại [acoustid.org/new-application](https://acoustid.org/new-application) — đăng nhập, đăng ký một application và sao chép API key (client key). Miễn phí cho dùng phi thương mại, không tính tiền theo lượt.
2. Mở app, bấm **Menu** ở header → **Cài đặt / Settings**, dán token / key vào ô tương ứng rồi bấm **Lưu**. Chọn engine ưu tiên ở mục **Engine nhận diện** (để Tự động là hợp lý nhất). Bỏ qua bước này nếu bản deploy đã được tiêm key từ GitHub Secrets (mục "Thiết lập API bằng GitHub Secrets" ở trên) — mở app là nhận diện được ngay.
3. Bấm nút micro lớn ở giữa, đưa máy lại gần nguồn nhạc. Hoặc tải file nhạc lên để nhận diện.

> Lưu ý: token AudD lưu ở localStorage key `timnhac:token` (chỉ gửi tới api.audd.io), key AcoustID lưu ở key `timnhac:acoustid` (chỉ gửi tới api.acoustid.org), lựa chọn engine ở key `timnhac:engine`; lịch sử nhận diện lưu ở key `timnhac:history` (tối đa 50 mục). Khi nhận diện bằng AcoustID, file nhạc không được tải lên — trình duyệt chỉ gửi vân tay âm thanh ẩn danh. AcoustID tra dữ liệu từ MusicBrainz nên bài hiếm / chưa có trong MusicBrainz có thể không nhận ra.

## Deploy lên GitHub Pages

Deploy bằng **GitHub Actions** (đây cũng là cách duy nhất để tiêm Secrets vào bản build):

1. Tạo repo mới trên GitHub (ví dụ `tim-nhac`).
2. Tải lên các file sau ở thư mục gốc của repo, nhánh `main`:
   - `index.html`
   - thư mục `assets/` (gồm `github-pages.yml`, `styles.css`, `app.js`, `chromaprint.js`, `chromaprint.wasm`, `manifest.webmanifest`, `og-image.png`, `README.md`)
   - file workflow: đặt `assets/github-pages.yml` tại `.github/workflows/deploy.yml` trong repo.
3. Tạo các GitHub Secrets theo mục "Thiết lập API bằng GitHub Secrets" ở trên (bỏ qua nếu muốn bản deploy chạy chế độ Demo / để người dùng tự nhập key).
4. Vào **Settings → Pages → Build and deployment → Source**, chọn **GitHub Actions**, rồi push lên nhánh `main` để workflow chạy và deploy.
5. Đợi workflow chạy xong (tab **Actions**), mở app tại:

   `https://<username>.github.io/<repo>/`

> **Bắt buộc dùng link HTTPS của GitHub Pages** (hoặc localhost) thì trình duyệt mới cho dùng micro. Mở file bằng `file://` sẽ bị chặn micro.

## Cài app lên màn hình chính (PWA)

Trang có sẵn `manifest.webmanifest` và meta `theme-color`. Trên điện thoại, mở link GitHub Pages bằng Chrome/Safari rồi chọn "Thêm vào màn hình chính" / "Add to Home Screen" để dùng như app.

## Ghi chú kỹ thuật

- Nhận diện AudD: `POST https://api.audd.io/` với form-data `file`, `api_token`, `return=apple_music,spotify,deezer`. Nếu AudD trả `result = null` nghĩa là không nhận diện được — hãy ghi lại ở nơi rõ nhạc hơn.
- Nhận diện AcoustID: tạo vân tay Chromaprint trong trình duyệt (WASM, tối đa 120 giây đầu, cần file / đoạn thu dài tối thiểu ~3 giây) rồi `POST https://api.acoustid.org/v2/lookup` với `client` (API key), `duration`, `fingerprint`, `meta=recordings+releasegroups`. Kết quả lấy tên bài / ca sĩ / album từ MusicBrainz, ảnh bìa từ Cover Art Archive.
- Key API đến từ đúng hai nguồn: GitHub Secrets được workflow tiêm vào bản build lúc deploy (bản trong repo chỉ có placeholder `__TIMNHAC_...__`, không có key thật), hoặc localStorage trên máy của từng người dùng khi họ tự nhập trong Cài đặt.
