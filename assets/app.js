"use strict";
/* ================= State ================= */
var RECORD_SECONDS = 10;
var MAX_FILE_SECONDS = 25;
var state = {
  token: "",
  tokenSource: "",      // "local" (saved on this device) | "deploy" (injected at build time) | ""
  acoustidKey: "",
  acoustidSource: "",   // "local" | "deploy" | ""
  engine: "auto",
  lang: "vi",
  history: [],        // persisted to localStorage, newest first, max 50
  recording: false,
  identifying: false,
  demoPopupDismissed: false,
  lastSong: null, lastPlaybackUrl: null, lastIsDemo: false, demoInfo: false, noScroll: false,
  lastBlobUrl: null,
  stream: null,
  recorder: null,
  chunks: [],
  audioCtx: null,
  analyser: null,
  rafId: null,
  timerId: null,
  startedAt: 0
};

var $ = function (id) { return document.getElementById(id); };
var els = {
  banner: $("tokenBanner"), bannerTag: $("bannerTag"), bannerText: $("bannerText"),
  demoPopup: $("demoPopup"),
  statusText: $("statusText"), statusSub: $("statusSub"),
  recWrap: $("recWrap"), recBtn: $("recBtn"), ringProg: $("ringProg"),
  countdown: $("countdown"), wave: $("wave"), waveHint: $("waveHint"),
  errorBox: $("errorBox"), infoBox: $("infoBox"),
  uploadZone: $("uploadZone"), fileInput: $("fileInput"), fileName: $("fileName"),
  resultSection: $("resultSection"),
  viewHome: $("viewHome"), viewHistory: $("viewHistory"),
  btnMenu: $("btnMenu"), navMenu: $("navMenu"), btnHome: $("btnHome"), btnDonate: $("btnDonate"),
  langVi: $("langVi"), langEn: $("langEn"),
  btnHistory: $("btnHistory"), histCount: $("histCount"),
  histGrid: $("histGrid"), histEmpty: $("histEmpty"), histSearch: $("histSearch"),
  settingsModal: $("settingsModal"), tokenInput: $("tokenInput"),
  acoustidInput: $("acoustidInput"), engineSelect: $("engineSelect"),
  toast: $("toast")
};
var RING_C = 641; // 2 * PI * 102

/* ================= I18N (Vietnamese / English) ================= */
var I18N = {
  vi: {
    brandSub: "Nhận diện bài hát qua đoạn nhạc",
    menuLabel: "Menu",
    menuAria: "Mở menu điều hướng",
    navMainAria: "Điều hướng chính",
    navHome: "Trang chủ",
    navHistory: "Lịch sử",
    navSettings: "Cài đặt",
    navDonate: "Ủng hộ",
    language: "Ngôn ngữ",
    previewDemo: "Xem kết quả mẫu",
    demoPopupTitle: "Bạn đang ở chế độ Demo",
    demoLater: "Để sau",
    demoCloseAria: "Đóng thông báo Demo",
    statusIdle: "Chạm để nghe nhạc quanh bạn",
    statusIdleSub: "Đưa điện thoại lại gần nguồn nhạc rồi bấm nút — app sẽ ghi 10 giây và tìm tên bài hát.",
    waveHintIdle: "Sóng âm sẽ chạy theo nhạc khi đang ghi",
    waveHintRec: "Đang ghi — sóng âm chạy theo âm thanh micro thu được",
    uploadHtml: "<strong>Hoặc tải file nhạc lên</strong> — chọn file MP3, WAV, M4A… hoặc kéo thả file vào khung này. AudD nhận tối đa 25 giây đầu của file; AcoustID tạo vân tay ngay trên máy, không tải file lên.",
    uploadSmall: "Không cần micro vẫn nhận diện được bằng cách này.",
    pickFile: "Chọn file nhạc",
    stageAria: "Ghi âm để nhận diện",
    recStartAria: "Bắt đầu ghi âm nhận diện",
    recStopAria: "Dừng ghi âm",
    resultAria: "Kết quả nhận diện",
    historyTitle: "Lịch sử nhận diện",
    histSearchPh: "Tìm bài hát, ca sĩ… (không cần dấu)",
    histSearchAria: "Tìm trong lịch sử",
    clearAll: "Xóa toàn bộ",
    histNote: "Lưu tối đa 50 kết quả gần nhất trên máy này — đóng trang mở lại vẫn còn. Bấm vào một mục để xem lại chi tiết.",
    histEmptyHtml: "Chưa có bài hát nào được nhận diện.<br />Quay lại trang chính, bấm nút micro và để app nghe một đoạn nhạc nhé.",
    histNoMatch: "Không tìm thấy bài nào khớp với từ khóa này.",
    footerHtml: "© 2026 FindMusik — nghe nhạc, biết ngay tên bài.<br />Nhận diện bởi <a href=\"https://audd.io\" target=\"_blank\" rel=\"noopener\">AudD</a> và <a href=\"https://acoustid.org\" target=\"_blank\" rel=\"noopener\">AcoustID</a> (miễn phí) · Cần hỗ trợ hoặc góp ý? Bấm nút <strong>Liên hệ</strong> ở góc dưới bên phải, hoặc nhắn qua <a href=\"https://facebook.com/khahdihdz\" target=\"_blank\" rel=\"noopener\">Facebook</a>.",
    contactLabel: "Liên hệ",
    contactAria: "Liên hệ qua Facebook (mở tab mới)",
    settingsTitle: "Cài đặt",
    settingsIntro: "Kết nối AudD và / hoặc AcoustID để nhận diện nhạc thật. Shazam không có API công khai, nên FindMusik dùng hai engine này: AudD mạnh với đoạn thu qua micro, AcoustID miễn phí và hợp với file nhạc sạch.",
    tokenLabel: "API token của AudD",
    tokenPh: "Dán api_token của bạn vào đây",
    tokenFineHtml: "Token được lưu trên máy này trong localStorage của trình duyệt và chỉ được gửi tới api.audd.io khi bạn nhận diện nhạc — không qua máy chủ trung gian nào khác. Lịch sử nhận diện cũng được lưu trên máy này, đóng trang mở lại vẫn còn. Bấm <strong>Xóa token</strong> để gỡ token khỏi máy.",
    saveToken: "Lưu token",
    clearToken: "Xóa token",
    howTokenTitle: "Cách lấy token miễn phí",
    howToken1: "Vào <a href=\"https://audd.io\" target=\"_blank\" rel=\"noopener\">audd.io</a>, đăng ký tài khoản miễn phí.",
    howToken2: "Trong trang quản trị của AudD, sao chép <strong>api_token</strong> của bạn.",
    howToken3: "Dán token vào ô trên rồi bấm <strong>Lưu token</strong>. Gói miễn phí có giới hạn lượt nhận diện mỗi tháng — hết lượt API sẽ báo lỗi và app hiển thị rõ.",
    micTitle: "Quyền micro",
    micText: "App chỉ xin quyền micro khi bạn bấm nút ghi âm. Nếu đã từ chối trước đó, hãy bật lại micro cho trang này trong cài đặt trình duyệt (biểu tượng ổ khóa / cài đặt trang ở thanh địa chỉ). Không dùng được micro thì vẫn nhận diện bằng cách tải file lên.",
    closeAria: "Đóng cài đặt",
    demoTag: "Demo",
    connectedTag: "Đã kết nối",
    bannerDemoHtml: "<strong>Đang ở chế độ Demo — chưa kết nối API thật.</strong> Nhập API token của AudD trong Menu → Cài đặt để nhận diện nhạc thật. Chưa có token vẫn ghi âm và xem trước giao diện kết quả được.",
    bannerOkHtml: "<strong>Đã có API token của AudD.</strong> Mọi lần nhận diện sẽ gửi đoạn ghi âm tới AudD API thật và trả về kết quả thật.",
    addToken: "Nhập API token",
    changeToken: "Đổi token",
    toastNoToken: "Bạn chưa nhập token nào.",
    toastTokenSaved: "Đã lưu token — sẵn sàng nhận diện nhạc thật.",
    toastTokenCleared: "Đã xóa token — app quay về chế độ Demo.",
    statusMicAsk: "Đang xin quyền micro…",
    statusMicAskSub: "Trình duyệt sẽ hỏi quyền dùng micro — bấm Cho phép / Allow để app nghe được nhạc.",
    statusListening: "Đang nghe…",
    statusListeningSub: "Đưa máy lại gần nguồn nhạc. Bấm nút đỏ để dừng sớm khi đã đủ đoạn nhạc rõ.",
    countdownLeft: "Còn {s} giây",
    statusIdentifying: "Đang nhận diện…",
    statusIdentifyingSub: "Đang gửi đoạn nhạc tới máy chủ nhận diện, chờ một chút nhé.",
    demoInfoHtml: "<strong>Đây là kết quả Demo — chưa kết nối API thật.</strong> Nhập API token của AudD trong Menu → Cài đặt để nhận diện bài hát thật từ đoạn ghi của bạn.",
    errNoGUMTitle: "Trình duyệt không hỗ trợ ghi âm.",
    errNoGUMDetail: "Trình duyệt này không có getUserMedia (hoặc trang chưa chạy trên HTTPS). Hãy mở app bằng link HTTPS — ví dụ link GitHub Pages — hoặc dùng tính năng tải file nhạc lên ở bên dưới.",
    errNoMRTitle: "Trình duyệt không hỗ trợ MediaRecorder.",
    errNoMRDetail: "Hãy thử Chrome / Edge / Firefox bản mới, hoặc dùng tính năng tải file nhạc lên ở bên dưới.",
    errDeniedTitle: "Micro đã bị từ chối.",
    errDeniedDetail: "Bạn (hoặc trình duyệt) đã chặn quyền micro. Hãy bấm biểu tượng ổ khóa / cài đặt trang ở thanh địa chỉ, bật lại Micro cho trang này rồi thử lại. Nếu không tiện, hãy dùng tính năng tải file nhạc lên ở bên dưới — không cần micro.",
    errNoMicTitle: "Không tìm thấy micro.",
    errNoMicDetail: "Thiết bị không có micro khả dụng. Bạn vẫn nhận diện được bằng cách tải file nhạc lên ở bên dưới.",
    errMicTitle: "Không mở được micro.",
    errMicDetail: "Đã xảy ra lỗi khi truy cập micro ({name}). Hãy thử lại, hoặc tải file nhạc lên để nhận diện.",
    errEmptyTitle: "Chưa thu được âm thanh.",
    errEmptyDetail: "Đoạn ghi trống — hãy thử ghi lại ở nơi rõ nhạc hơn.",
    errBadFileTitle: "File không phải file nhạc.",
    errBadFileDetail: "Hãy chọn file âm thanh (mp3, wav, m4a, aac, ogg, flac).",
    errNoMatchTitle: "Không nhận diện được bài hát.",
    errNoMatchDetail: "AudD không tìm thấy bài hát khớp với đoạn nhạc này. Hãy thử ghi lại ở nơi rõ nhạc hơn, gần loa hơn và ít tiếng ồn hơn.",
    errNetTitle: "Mất kết nối mạng.",
    errNetDetail: "Không gửi được đoạn nhạc tới AudD. Kiểm tra Wi-Fi / 4G của bạn rồi thử lại.",
    errBadRespTitle: "Máy chủ không phản hồi hợp lệ.",
    errBadRespDetail: "AudD trả về dữ liệu không đọc được. Hãy thử lại sau ít phút.",
    errTokenTitle: "API token không đúng hoặc đã hết hạn.",
    errTokenDetail: "AudD báo lỗi token ({code}{msg}). Kiểm tra lại token trong Cài đặt, hoặc lấy token mới tại audd.io.",
    errQuotaTitle: "Đã hết lượt nhận diện.",
    errQuotaDetail: "Token của bạn có thể đã hết lượt miễn phí của AudD trong tháng này ({code}{msg}). Đợi chu kỳ mới hoặc nâng cấp gói tại audd.io.",
    errAuddTitle: "AudD báo lỗi {code}.",
    errAuddDetail: "{msg} Hãy thử lại sau ít phút; nếu vẫn lỗi, kiểm tra lại token trong Cài đặt.",
    errUnknown: "Không rõ nguyên nhân.",
    statusNotFound: "Chưa nhận diện được",
    statusNotFoundSub: "Thử ghi lại ở đoạn điệp khúc hoặc nơi rõ nhạc hơn nhé.",
    statusFound: "Đã tìm thấy bài hát!",
    statusFoundDemoSub: "Đây là kết quả Demo để xem trước giao diện — chưa phải kết quả nhận diện thật.",
    statusFoundSub: "Kết quả từ {engine}. Bấm các nút bên dưới để nghe trên app nhạc.",
    unknownTitle: "Không rõ tên bài",
    unknownArtist: "Không rõ ca sĩ",
    coverAlt: "Ảnh bìa album",
    lblAlbum: "Album",
    lblRelease: "Phát hành",
    lblLabel: "Hãng đĩa",
    playbackLabel: "Nghe lại đoạn vừa thu / vừa tải lên",
    ytSearch: "Tìm trên YouTube",
    songPage: "Trang bài hát & lời",
    againBtn: "Nhận diện bài khác",
    shareBtn: "Chia sẻ kết quả",
    shareBy: "Nhận diện bằng FindMusik",
    toastCopied: "Đã sao chép kết quả — dán vào nơi bạn muốn chia sẻ.",
    toastCopyFail: "Không sao chép được trên trình duyệt này.",
    demoCardTag: "Demo — chưa kết nối API thật",
    fileChosen: "Đã chọn: ",
    fileRemoved: "File đã được loại bỏ khỏi bộ nhớ sau khi nhận diện xong.",
    toastHistDel: "Đã xóa khỏi lịch sử.",
    toastHistClear: "Đã xóa toàn bộ lịch sử.",
    delAria: "Xóa {t} khỏi lịch sử",
    engineTitle: "Engine nhận diện",
    engineLabel: "Ưu tiên dùng",
    engineAuto: "Tự động (khuyên dùng)",
    engineAuddOpt: "Chỉ AudD",
    engineAcoustOpt: "Chỉ AcoustID (miễn phí)",
    engineNote: "Tự động: tải file lên sẽ thử AcoustID miễn phí trước, ghi âm micro thử AudD trước; engine còn lại sẽ thử tiếp nếu engine đầu không nhận ra bài.",
    engineSaved: "Đã lưu lựa chọn engine.",
    acoustTitle: "AcoustID — engine miễn phí",
    acoustIntro: "AcoustID nhận diện bằng vân tay âm thanh (Chromaprint) tra trong cơ sở dữ liệu MusicBrainz — miễn phí cho dùng phi thương mại, không tính tiền theo lượt. Vân tay được tạo ngay trong trình duyệt: file nhạc của bạn không rời khỏi máy, chỉ vân tay ẩn danh được gửi đi. AcoustID hợp nhất với file nhạc sạch; bản thu qua micro lẫn tạp âm thường khó nhận hơn AudD.",
    acoustLabel: "API key của AcoustID (client key)",
    acoustPh: "Dán API key của AcoustID vào đây",
    acoustFineHtml: "Key được lưu trên máy này trong localStorage và chỉ được gửi tới api.acoustid.org khi bạn nhận diện bằng AcoustID. Bấm <strong>Xóa key</strong> để gỡ key khỏi máy.",
    saveAcoust: "Lưu key",
    clearAcoust: "Xóa key",
    howAcoustTitle: "Cách lấy API key AcoustID miễn phí",
    howAcoust1: "Vào <a href=\"https://acoustid.org/new-application\" target=\"_blank\" rel=\"noopener\">acoustid.org/new-application</a>, đăng nhập (tạo tài khoản AcoustID / MusicBrainz nếu chưa có) và đăng ký một application — miễn phí.",
    howAcoust2: "Sao chép <strong>API key</strong> (client key) của application vừa tạo.",
    howAcoust3: "Dán key vào ô trên rồi bấm <strong>Lưu key</strong>. AcoustID miễn phí cho mục đích phi thương mại; vui lòng không dùng key cho ứng dụng thương mại.",
    toastNoAcoust: "Bạn chưa nhập AcoustID key nào.",
    toastAcoustSaved: "Đã lưu AcoustID key — sẵn sàng nhận diện miễn phí.",
    toastAcoustCleared: "Đã xóa AcoustID key.",
    bannerNoneHtml: "<strong>Đang ở chế độ Demo — chưa kết nối API thật.</strong> Nhập API token của AudD hoặc API key miễn phí của AcoustID trong Menu → Cài đặt để nhận diện nhạc thật. Chưa có key vẫn ghi âm và xem trước giao diện kết quả được.",
    bannerAuddHtml: "<strong>Đã có API token của AudD.</strong> Mọi lần nhận diện sẽ dùng AudD API thật. Muốn thêm phương án miễn phí cho file tải lên, nhập thêm API key của AcoustID trong Cài đặt.",
    bannerAcoustHtml: "<strong>Đã kết nối AcoustID (miễn phí).</strong> File tải lên sẽ được tạo vân tay ngay trên máy và tra bằng AcoustID / MusicBrainz. Nhận diện qua micro vẫn nên dùng thêm AudD để chính xác hơn.",
    bannerBothHtml: "<strong>Đã kết nối cả AudD và AcoustID.</strong> Nhận diện sẽ tự chọn engine phù hợp và thử engine còn lại nếu chưa nhận ra bài.",
    statusFingerprint: "Đang tạo vân tay âm thanh…",
    statusFingerprintSub: "Chromaprint đang phân tích file ngay trên máy của bạn — file không được tải lên, chỉ vân tay sẽ gửi tới AcoustID.",
    statusAcoustSub: "Đang tra vân tay trên AcoustID / MusicBrainz…",
    errNoAcoustKeyTitle: "Chưa có API key của AcoustID.",
    errNoAcoustKeyDetail: "Bạn đang chọn chỉ dùng AcoustID nhưng chưa nhập key. Mở Menu → Cài đặt, dán API key miễn phí của AcoustID (lấy tại acoustid.org) rồi thử lại — hoặc đổi engine sang Tự động / AudD.",
    errNoMatchAcoustTitle: "Không nhận diện được bài hát.",
    errNoMatchAcoustDetail: "AcoustID / MusicBrainz không tìm thấy bài hát khớp với vân tay này. AcoustID hợp với file nhạc sạch, đủ dài; hãy thử file gốc chất lượng tốt hơn, hoặc dùng AudD cho đoạn thu qua micro.",
    errAcoustKeyTitle: "API key của AcoustID không đúng.",
    errAcoustKeyDetail: "AcoustID báo lỗi key ({code}{msg}). Kiểm tra lại key trong Cài đặt, hoặc đăng ký key mới tại acoustid.org.",
    errAcoustApiTitle: "AcoustID báo lỗi {code}.",
    errAcoustApiDetail: "{msg} Hãy thử lại sau ít phút; nếu vẫn lỗi, kiểm tra lại API key trong Cài đặt.",
    errFpTitle: "Không tạo được vân tay âm thanh.",
    errFpDetail: "Trình duyệt không chạy được bộ tạo vân tay Chromaprint (WASM) hoặc file nhạc không giải mã được. Hãy thử trình duyệt mới hơn, hoặc dùng engine AudD.",
    errDecodeTitle: "Không đọc được file nhạc.",
    errDecodeDetail: "Trình duyệt không giải mã được file này để tạo vân tay. Hãy thử file MP3 / WAV / M4A khác, hoặc dùng engine AudD.",
    mbPage: "Xem trên MusicBrainz",
    viaEngine: "Nhận diện qua {engine}",
    bannerDeployNoteHtml: " Key này thuộc chế độ Demo của bản deploy, chỉ dùng khi bạn chưa nhập key riêng.",
    toastTokenClearedDeploy: "Đã xóa token trên máy này — app quay về chế độ Demo.",
    toastAcoustClearedDeploy: "Đã xóa key trên máy này — app quay về chế độ Demo.",
    demoSecretTag: "Demo",
    demoSecretTitle: "Bạn đang ở chế độ Demo",
    bannerSecretDemoHtml: "<strong>Đang ở chế độ Demo — nhận diện vẫn dùng API thật.</strong> Bản deploy này có sẵn một key dùng chung cho chế độ Demo nên bạn nhận diện được nhạc thật ngay, nhưng lượt dùng chung có thể hết bất cứ lúc nào. Nhập key của riêng bạn trong Cài đặt để dùng ổn định bằng key của mình.",
    addOwnKey: "Nhập key của tôi",
    useSecretDemo: "Dùng chế độ Demo",
    viaSecretEngine: "Demo · {engine}",
    statusFoundSecretSub: "Kết quả thật từ {engine} ở chế độ Demo. Nhập key của bạn trong Cài đặt để dùng key riêng ổn định hơn.",
    errTokenSecretDetail: "Key dùng cho chế độ Demo không dùng được nữa ({code}{msg}) — key dùng chung có thể đã hết lượt hoặc bị đổi. Hãy nhập key của riêng bạn trong Cài đặt để tiếp tục.",
    errQuotaSecretDetail: "Chế độ Demo đã hết lượt dùng chung ({code}{msg}). Hãy nhập key của riêng bạn trong Cài đặt để tiếp tục nhận diện."
  },
  en: {
    brandSub: "Identify any song from a short clip",
    menuLabel: "Menu",
    menuAria: "Open navigation menu",
    navMainAria: "Main navigation",
    navHome: "Home",
    navHistory: "History",
    navSettings: "Settings",
    navDonate: "Donate",
    language: "Language",
    previewDemo: "Preview sample result",
    demoPopupTitle: "You're in Demo mode",
    demoLater: "Later",
    demoCloseAria: "Close Demo notice",
    statusIdle: "Tap to listen to the music around you",
    statusIdleSub: "Hold your phone near the music and tap the button — the app records 10 seconds and finds the song title.",
    waveHintIdle: "The waveform moves with the music while recording",
    waveHintRec: "Recording — the waveform follows the microphone input",
    uploadHtml: "<strong>Or upload a music file</strong> — pick an MP3, WAV, M4A… file or drag &amp; drop it into this box. AudD receives at most the first 25 seconds; AcoustID fingerprints the file on your device — no upload.",
    uploadSmall: "No microphone needed with this option.",
    pickFile: "Choose a music file",
    stageAria: "Record to identify",
    recStartAria: "Start recording to identify",
    recStopAria: "Stop recording",
    resultAria: "Recognition result",
    historyTitle: "Recognition history",
    histSearchPh: "Search songs, artists…",
    histSearchAria: "Search history",
    clearAll: "Clear all",
    histNote: "Keeps up to the 50 most recent results on this device — they are still here when you reopen the page. Tap an item to view it again.",
    histEmptyHtml: "No songs have been identified yet.<br />Go back to Home, tap the microphone button and let the app listen to a clip.",
    histNoMatch: "No songs match your search.",
    footerHtml: "© 2026 FindMusik — hear a song, know its name.<br />Recognition powered by <a href=\"https://audd.io\" target=\"_blank\" rel=\"noopener\">AudD</a> and <a href=\"https://acoustid.org\" target=\"_blank\" rel=\"noopener\">AcoustID</a> (free) · Need help or have feedback? Tap the <strong>Contact</strong> button in the bottom-right corner, or message us on <a href=\"https://facebook.com/khahdihdz\" target=\"_blank\" rel=\"noopener\">Facebook</a>.",
    contactLabel: "Contact",
    contactAria: "Contact via Facebook (opens in a new tab)",
    settingsTitle: "Settings",
    settingsIntro: "Connect AudD and / or AcoustID to identify real music. Shazam has no public API, so FindMusik uses these two engines: AudD is strong with microphone recordings, AcoustID is free and suits clean music files.",
    tokenLabel: "Your AudD API token",
    tokenPh: "Paste your api_token here",
    tokenFineHtml: "The token is stored on this device in your browser's localStorage and is only sent to api.audd.io when you identify a song — never to any other server. Your recognition history is also stored on this device and is still here when you reopen the page. Tap <strong>Remove token</strong> to delete the token from this device.",
    saveToken: "Save token",
    clearToken: "Remove token",
    howTokenTitle: "How to get a free token",
    howToken1: "Go to <a href=\"https://audd.io\" target=\"_blank\" rel=\"noopener\">audd.io</a> and create a free account.",
    howToken2: "In your AudD dashboard, copy your <strong>api_token</strong>.",
    howToken3: "Paste the token into the field above and tap <strong>Save token</strong>. The free plan limits identifications per month — when you run out, the API reports an error and the app shows it clearly.",
    micTitle: "Microphone permission",
    micText: "The app only asks for microphone access when you tap the record button. If you denied it before, re-enable the microphone for this site in your browser settings (the lock icon / site settings in the address bar). If the microphone is unavailable, you can still identify songs by uploading a file.",
    closeAria: "Close settings",
    demoTag: "Demo",
    connectedTag: "Connected",
    bannerDemoHtml: "<strong>Demo mode — not connected to the real API yet.</strong> Enter your AudD API token in Menu → Settings to identify real music. Without a token you can still record and preview the result layout.",
    bannerOkHtml: "<strong>AudD API token connected.</strong> Every identification sends your clip to the real AudD API and returns real results.",
    addToken: "Enter API token",
    changeToken: "Change token",
    toastNoToken: "You haven't entered a token yet.",
    toastTokenSaved: "Token saved — ready to identify real music.",
    toastTokenCleared: "Token removed — the app is back in Demo mode.",
    statusMicAsk: "Requesting microphone access…",
    statusMicAskSub: "Your browser will ask for microphone permission — tap Allow so the app can hear the music.",
    statusListening: "Listening…",
    statusListeningSub: "Hold the phone near the music. Tap the red button to stop early once the clip is clear enough.",
    countdownLeft: "{s}s left",
    statusIdentifying: "Identifying…",
    statusIdentifyingSub: "Sending the clip to the recognition service — one moment…",
    demoInfoHtml: "<strong>This is a Demo result — not connected to the real API.</strong> Enter your AudD API token in Menu → Settings to identify real songs from your recording.",
    errNoGUMTitle: "This browser doesn't support recording.",
    errNoGUMDetail: "This browser has no getUserMedia (or the page isn't running over HTTPS). Open the app via an HTTPS link — e.g. your GitHub Pages link — or use the file upload option below.",
    errNoMRTitle: "This browser doesn't support MediaRecorder.",
    errNoMRDetail: "Try a recent Chrome / Edge / Firefox, or use the file upload option below.",
    errDeniedTitle: "Microphone access was denied.",
    errDeniedDetail: "You (or your browser) blocked the microphone. Tap the lock icon / site settings in the address bar, allow the Microphone for this site, then try again. Or simply use the file upload option below — no microphone needed.",
    errNoMicTitle: "No microphone found.",
    errNoMicDetail: "This device has no available microphone. You can still identify songs by uploading a music file below.",
    errMicTitle: "Couldn't open the microphone.",
    errMicDetail: "Something went wrong while accessing the microphone ({name}). Please try again, or upload a music file to identify instead.",
    errEmptyTitle: "No audio was captured.",
    errEmptyDetail: "The recording was empty — try recording again where the music is clearer.",
    errBadFileTitle: "That file isn't a music file.",
    errBadFileDetail: "Please choose an audio file (mp3, wav, m4a, aac, ogg, flac).",
    errNoMatchTitle: "Couldn't identify this song.",
    errNoMatchDetail: "AudD found no song matching this clip. Try recording again where the music is clearer, closer to the speaker and with less background noise.",
    errNetTitle: "Network connection lost.",
    errNetDetail: "The clip couldn't be sent to AudD. Check your Wi-Fi / mobile data and try again.",
    errBadRespTitle: "The server returned an unreadable response.",
    errBadRespDetail: "AudD returned data that couldn't be read. Please try again in a few minutes.",
    errTokenTitle: "API token is invalid or expired.",
    errTokenDetail: "AudD reported a token error ({code}{msg}). Check your token in Settings, or get a new one at audd.io.",
    errQuotaTitle: "Out of identifications.",
    errQuotaDetail: "Your token may have used up this month's free AudD identifications ({code}{msg}). Wait for the next cycle or upgrade your plan at audd.io.",
    errAuddTitle: "AudD error {code}.",
    errAuddDetail: "{msg} Please try again in a few minutes; if it keeps failing, check your token in Settings.",
    errUnknown: "Unknown cause.",
    statusNotFound: "Couldn't identify it",
    statusNotFoundSub: "Try again at the chorus, or somewhere the music is clearer.",
    statusFound: "Song found!",
    statusFoundDemoSub: "This is a Demo result to preview the layout — not a real identification.",
    statusFoundSub: "Result from {engine}. Use the buttons below to listen in your music app.",
    unknownTitle: "Unknown title",
    unknownArtist: "Unknown artist",
    coverAlt: "Album cover",
    lblAlbum: "Album",
    lblRelease: "Released",
    lblLabel: "Label",
    playbackLabel: "Play back your recording / uploaded clip",
    ytSearch: "Search on YouTube",
    songPage: "Song page & lyrics",
    againBtn: "Identify another song",
    shareBtn: "Share result",
    shareBy: "Identified with FindMusik",
    toastCopied: "Result copied — paste it wherever you want to share.",
    toastCopyFail: "Couldn't copy in this browser.",
    demoCardTag: "Demo — not connected to the real API",
    fileChosen: "Selected: ",
    fileRemoved: "The file was removed from memory after identification.",
    toastHistDel: "Removed from history.",
    toastHistClear: "All history cleared.",
    delAria: "Remove {t} from history",
    engineTitle: "Recognition engine",
    engineLabel: "Prefer",
    engineAuto: "Automatic (recommended)",
    engineAuddOpt: "AudD only",
    engineAcoustOpt: "AcoustID only (free)",
    engineNote: "Automatic: uploads try the free AcoustID first, microphone recordings try AudD first; the other engine is tried next if the first one can't identify the song.",
    engineSaved: "Engine preference saved.",
    acoustTitle: "AcoustID — free engine",
    acoustIntro: "AcoustID identifies songs by audio fingerprint (Chromaprint) looked up in the MusicBrainz database — free for non-commercial use, with no per-lookup charge. The fingerprint is computed right in your browser: your music file never leaves your device, only the anonymous fingerprint is sent. AcoustID works best with clean music files; noisy microphone recordings are usually harder for it than for AudD.",
    acoustLabel: "Your AcoustID API key (client key)",
    acoustPh: "Paste your AcoustID API key here",
    acoustFineHtml: "The key is stored on this device in localStorage and is only sent to api.acoustid.org when you identify with AcoustID. Tap <strong>Remove key</strong> to delete it from this device.",
    saveAcoust: "Save key",
    clearAcoust: "Remove key",
    howAcoustTitle: "How to get a free AcoustID API key",
    howAcoust1: "Go to <a href=\"https://acoustid.org/new-application\" target=\"_blank\" rel=\"noopener\">acoustid.org/new-application</a>, sign in (create an AcoustID / MusicBrainz account if needed) and register an application — it's free.",
    howAcoust2: "Copy the <strong>API key</strong> (client key) of the application you created.",
    howAcoust3: "Paste the key into the field above and tap <strong>Save key</strong>. AcoustID is free for non-commercial use; please don't use the key in a commercial app.",
    toastNoAcoust: "You haven't entered an AcoustID key yet.",
    toastAcoustSaved: "AcoustID key saved — ready for free identification.",
    toastAcoustCleared: "AcoustID key removed.",
    bannerNoneHtml: "<strong>Demo mode — not connected to a real API yet.</strong> Enter an AudD API token or a free AcoustID API key in Menu → Settings to identify real music. Without a key you can still record and preview the result layout.",
    bannerAuddHtml: "<strong>AudD API token connected.</strong> Identifications use the real AudD API. To add a free option for uploaded files, also enter an AcoustID API key in Settings.",
    bannerAcoustHtml: "<strong>AcoustID connected (free).</strong> Uploaded files are fingerprinted on your device and looked up via AcoustID / MusicBrainz. For microphone recordings, adding AudD as well gives better accuracy.",
    bannerBothHtml: "<strong>Both AudD and AcoustID are connected.</strong> The app picks the best engine for each clip and tries the other one if the song isn't found.",
    statusFingerprint: "Creating audio fingerprint…",
    statusFingerprintSub: "Chromaprint is analysing the file right on your device — the file is not uploaded; only the fingerprint goes to AcoustID.",
    statusAcoustSub: "Looking the fingerprint up on AcoustID / MusicBrainz…",
    errNoAcoustKeyTitle: "No AcoustID API key yet.",
    errNoAcoustKeyDetail: "You selected AcoustID only but haven't entered a key. Open Menu → Settings, paste your free AcoustID API key (from acoustid.org) and try again — or switch the engine to Automatic / AudD.",
    errNoMatchAcoustTitle: "Couldn't identify this song.",
    errNoMatchAcoustDetail: "AcoustID / MusicBrainz found no song matching this fingerprint. AcoustID works best with clean, full music files; try a better-quality original file, or use AudD for microphone recordings.",
    errAcoustKeyTitle: "AcoustID API key is invalid.",
    errAcoustKeyDetail: "AcoustID reported a key error ({code}{msg}). Check your key in Settings, or register a new one at acoustid.org.",
    errAcoustApiTitle: "AcoustID error {code}.",
    errAcoustApiDetail: "{msg} Please try again in a few minutes; if it keeps failing, check your API key in Settings.",
    errFpTitle: "Couldn't create the audio fingerprint.",
    errFpDetail: "The browser couldn't run the Chromaprint (WASM) fingerprinter, or the file couldn't be decoded. Try a newer browser, or use the AudD engine.",
    errDecodeTitle: "Couldn't read this music file.",
    errDecodeDetail: "The browser couldn't decode this file to fingerprint it. Try another MP3 / WAV / M4A file, or use the AudD engine.",
    mbPage: "View on MusicBrainz",
    viaEngine: "Identified via {engine}",
    bannerDeployNoteHtml: " This key belongs to the deployment's Demo mode and is only used until you enter your own key.",
    toastTokenClearedDeploy: "Token on this device removed — the app is back in Demo mode.",
    toastAcoustClearedDeploy: "Key on this device removed — the app is back in Demo mode.",
    demoSecretTag: "Demo",
    demoSecretTitle: "You're in Demo mode",
    bannerSecretDemoHtml: "<strong>Demo mode — identification still uses the real API.</strong> This deployment provides a shared key for Demo mode so you can identify real music right away, but the shared quota can run out at any time. Enter your own key in Settings to identify reliably with your own quota.",
    addOwnKey: "Enter my own key",
    useSecretDemo: "Use Demo mode",
    viaSecretEngine: "Demo · {engine}",
    statusFoundSecretSub: "Real result from {engine} in Demo mode. Enter your own key in Settings for reliable identification with your own key.",
    errTokenSecretDetail: "The Demo mode key no longer works ({code}{msg}) — the shared key may be out of quota or rotated. Enter your own key in Settings to continue.",
    errQuotaSecretDetail: "Demo mode has used up its shared quota ({code}{msg}). Enter your own key in Settings to keep identifying."
  }
};
function t(key) {
  var dict = I18N[state.lang] || I18N.vi;
  var v = dict[key];
  if (typeof v !== "string") v = I18N.vi[key];
  return typeof v === "string" ? v : key;
}
function fillTpl(str, map) {
  return String(str).replace(/\{(\w+)\}/g, function (m, k) {
    return Object.prototype.hasOwnProperty.call(map, k) ? map[k] : m;
  });
}
function localeTag() { return state.lang === "en" ? "en-US" : "vi-VN"; }
/* Donate destination depends on the UI language: Vietnamese visitors go
   to the author's page, English visitors to the Tip4Serv thank-you page. */
var DONATE_URLS = {
  vi: "https://khahdihdz.github.io",
  en: "https://thankyou.tip4serv.com"
};
function donateUrl() { return DONATE_URLS[state.lang] || DONATE_URLS.vi; }
function demoInfoHtml() { return t("demoInfoHtml"); }
function applyLanguage(lang) {
  state.lang = lang === "en" ? "en" : "vi";
  document.documentElement.lang = state.lang;
  document.title = state.lang === "en"
    ? "FindMusik — Song Finder: identify any song"
    : "FindMusik — Nhận diện bài hát";
  /* Only overwrite an element when a real translation exists. A missing key
     must never leak its raw key name (e.g. "navDonate") over the label that
     is already written in the HTML. */
  var hasStr = function (key) {
    var dict = I18N[state.lang] || I18N.vi;
    return typeof dict[key] === "string" || typeof I18N.vi[key] === "string";
  };
  document.querySelectorAll("[data-i18n]").forEach(function (el) { var k = el.getAttribute("data-i18n"); if (hasStr(k)) el.textContent = t(k); });
  document.querySelectorAll("[data-i18n-html]").forEach(function (el) { var k = el.getAttribute("data-i18n-html"); if (hasStr(k)) el.innerHTML = t(k); });
  document.querySelectorAll("[data-i18n-ph]").forEach(function (el) { var k = el.getAttribute("data-i18n-ph"); if (hasStr(k)) el.setAttribute("placeholder", t(k)); });
  document.querySelectorAll("[data-i18n-aria]").forEach(function (el) { var k = el.getAttribute("data-i18n-aria"); if (hasStr(k)) el.setAttribute("aria-label", t(k)); });
  els.langVi.classList.toggle("active", state.lang === "vi");
  els.langEn.classList.toggle("active", state.lang === "en");
  els.langVi.setAttribute("aria-pressed", state.lang === "vi" ? "true" : "false");
  els.langEn.setAttribute("aria-pressed", state.lang === "en" ? "true" : "false");
  if (els.btnDonate) els.btnDonate.setAttribute("href", donateUrl());
  refreshBanner();
  els.recBtn.setAttribute("aria-label", state.recording ? t("recStopAria") : t("recStartAria"));
  if (!state.recording && !state.identifying) {
    els.waveHint.textContent = t("waveHintIdle");
    if (els.resultSection.hidden) setStatus(t("statusIdle"), t("statusIdleSub"));
  }
  if (state.lastSong && !els.resultSection.hidden) {
    state.noScroll = true;
    renderResult(state.lastSong, state.lastPlaybackUrl, state.lastIsDemo);
    state.noScroll = false;
  }
  if (state.demoInfo && els.infoBox.classList.contains("show")) showInfo(demoInfoHtml());
  if (showingHistory) renderHistory();
}
function setLanguage(lang) {
  storageSet(LANG_KEY, lang === "en" ? "en" : "vi");
  applyLanguage(lang);
}

/* ================= Deployment keys (GitHub Secrets, build-time injection) =================
   A static page cannot read GitHub Secrets at runtime. When this app is
   deployed with the sample GitHub Actions workflow (assets/github-pages.yml),
   the workflow replaces the placeholder strings below with the repository
   Secrets AUDD_API_TOKEN / ACOUSTID_API_KEY / DEFAULT_ENGINE / DEFAULT_LANG
   inside this file before the site is published — no config file is
   committed or edited by hand. Without that build step the placeholders
   stay untouched and are treated as "not set".
   PRIORITY RULE: a key the user enters in Settings on their own device
   (frontend / localStorage) is ALWAYS used first. An injected Secret key
   is only a shared trial key for Demo use — it applies solely while the
   visitor has no key of their own, and results made with it are labelled
   as Demo (via Secret key). */
var BUILD_AUDD_TOKEN = "__TIMNHAC_AUDD_API_TOKEN__";
var BUILD_ACOUSTID_KEY = "__TIMNHAC_ACOUSTID_API_KEY__";
var BUILD_DEFAULT_ENGINE = "__TIMNHAC_DEFAULT_ENGINE__";
var BUILD_DEFAULT_LANG = "__TIMNHAC_DEFAULT_LANG__";
function buildValue(v) {
  return (typeof v === "string" && v.indexOf("__TIMNHAC_") !== 0) ? v.trim() : "";
}
var DEPLOY_TOKEN = buildValue(BUILD_AUDD_TOKEN);
var DEPLOY_ACOUSTID_KEY = buildValue(BUILD_ACOUSTID_KEY);
var DEPLOY_ENGINE = (function () {
  var e = buildValue(BUILD_DEFAULT_ENGINE);
  return e === "audd" || e === "acoustid" || e === "auto" ? e : "";
})();
var DEPLOY_LANG = (function () {
  var l = buildValue(BUILD_DEFAULT_LANG).toLowerCase();
  return l === "vi" || l === "en" ? l : "";
})();

/* ================= Persistent storage (localStorage) ================= */
var TOKEN_KEY = "timnhac:token";
var ACOUSTID_KEY = "timnhac:acoustid";
var ENGINE_KEY = "timnhac:engine";
var HISTORY_KEY = "timnhac:history";
var LANG_KEY = "timnhac:lang";
var OLD_TOKEN_KEY = "songfinder-vn:token";
var OLD_HISTORY_KEY = "songfinder-vn:history";
var HISTORY_MAX = 50;
function storageGet(key) {
  try { return window.localStorage.getItem(key); } catch (e) { return null; }
}
function storageSet(key, value) {
  try { window.localStorage.setItem(key, value); } catch (e) { /* storage full/blocked — keep working in memory */ }
}
function storageRemove(key) {
  try { window.localStorage.removeItem(key); } catch (e) { /* ignore */ }
}
function loadStoredLang() {
  var saved = storageGet(LANG_KEY);
  if (saved === "vi" || saved === "en") return saved;
  if (DEPLOY_LANG) return DEPLOY_LANG;
  // First visit: follow the browser language so foreign visitors land in English.
  var nav = (navigator.language || "vi").toLowerCase();
  return nav.indexOf("en") === 0 ? "en" : "vi";
}
function loadStoredToken() {
  var t = storageGet(TOKEN_KEY);
  if (typeof t !== "string" || !t) {
    // Migrate a token saved under the app's previous name, if any.
    var old = storageGet(OLD_TOKEN_KEY);
    if (typeof old === "string" && old) {
      storageSet(TOKEN_KEY, old);
      storageRemove(OLD_TOKEN_KEY);
      t = old;
    }
  }
  return typeof t === "string" ? t.trim() : "";
}
function loadStoredAcoustidKey() {
  var k = storageGet(ACOUSTID_KEY);
  return typeof k === "string" ? k.trim() : "";
}
function loadStoredEngine() {
  var e = storageGet(ENGINE_KEY);
  if (e === "audd" || e === "acoustid" || e === "auto") return e;
  return DEPLOY_ENGINE || "auto";
}
function loadStoredHistory() {
  var raw = storageGet(HISTORY_KEY);
  if (!raw) {
    // Migrate history saved under the app's previous name, if any.
    var oldRaw = storageGet(OLD_HISTORY_KEY);
    if (oldRaw) {
      storageSet(HISTORY_KEY, oldRaw);
      storageRemove(OLD_HISTORY_KEY);
      raw = oldRaw;
    }
  }
  if (!raw) return [];
  try {
    var parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(function (s) {
      return s && typeof s === "object" && typeof s.title === "string" && typeof s.artist === "string";
    }).slice(0, HISTORY_MAX);
  } catch (e) { return []; }
}
function persistHistory() {
  storageSet(HISTORY_KEY, JSON.stringify(state.history.slice(0, HISTORY_MAX)));
}

/* ================= Helpers ================= */
function toast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(function () { els.toast.classList.remove("show"); }, 2600);
}
function showError(title, detail) {
  els.errorBox.innerHTML = "";
  var s = document.createElement("strong"); s.textContent = title;
  els.errorBox.appendChild(s);
  els.errorBox.appendChild(document.createTextNode(detail || ""));
  els.errorBox.classList.add("show");
  els.infoBox.classList.remove("show");
}
function showInfo(html) {
  els.infoBox.innerHTML = html;
  els.infoBox.classList.add("show");
  els.errorBox.classList.remove("show");
}
function clearMsgs() {
  els.errorBox.classList.remove("show");
  els.infoBox.classList.remove("show");
}
function setStatus(main, sub) {
  els.statusText.textContent = main;
  if (sub !== undefined) els.statusSub.textContent = sub;
}
function stripAccents(str) {
  return (str || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d").replace(/Đ/g, "D")
    .toLowerCase();
}
function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function fmtDate(iso) {
  if (!iso) return "";
  var d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(localeTag(), { day: "2-digit", month: "2-digit", year: "numeric" });
}
function fmtTime(ts) {
  var d = new Date(ts);
  return d.toLocaleString(localeTag(), { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
}

/* ================= Key priority =================
   Priority 1: a key the user enters in Settings on this device
   (frontend, localStorage, source "local") — always used first.
   Priority 2: the deployment's GitHub Secret key (source "deploy") —
   a shared trial key for Demo use only, applied solely while the
   visitor has no key of their own. No key at all: pure Demo with a
   sample result and no real API call. */
function hasLocalKey() {
  return (state.tokenSource === "local" && !!state.token) ||
    (state.acoustidSource === "local" && !!state.acoustidKey);
}
function hasDeployKey() {
  return (state.tokenSource === "deploy" && !!state.token) ||
    (state.acoustidSource === "deploy" && !!state.acoustidKey);
}
function keyMode() {
  if (hasLocalKey()) return "local";
  if (hasDeployKey()) return "secret-demo";
  return "none";
}
function engineKeySource(eng) {
  return eng === "audd" ? state.tokenSource : state.acoustidSource;
}
/* ================= Token / demo popup =================
   The Demo notice is a popup overlay, not a banner fixed on the page.
   It appears on load in both Demo flavours — no key at all (pure Demo)
   and Secret-key-only (Demo via the deployment's shared Secret key) —
   and the user can dismiss it (✕, the secondary button, tapping the
   backdrop, or Esc); once dismissed it stays hidden for the rest of
   this page session, even when the language changes or the popup
   content is refreshed. When the visitor's own frontend key is
   connected the popup never shows and nothing is pinned to the page. */
function showDemoPopup() {
  if (els.demoPopup) els.demoPopup.hidden = false;
}
function hideDemoPopup() {
  if (els.demoPopup) els.demoPopup.hidden = true;
}
function dismissDemoPopup() {
  state.demoPopupDismissed = true;
  hideDemoPopup();
}
function refreshBanner() {
  var mode = keyMode();
  if (mode === "local") {
    // The visitor's own frontend key wins: fully connected, no popup.
    hideDemoPopup();
    return;
  }
  var titleEl = $("demoPopupTitle");
  if (mode === "secret-demo") {
    // Only the deployment's Secret key: Demo trial on the shared key.
    els.bannerTag.textContent = t("demoSecretTag");
    if (titleEl) titleEl.textContent = t("demoSecretTitle");
    els.bannerText.innerHTML = t("bannerSecretDemoHtml");
    $("btnAddToken").textContent = t("addOwnKey");
    $("btnDismissDemo").textContent = t("useSecretDemo");
    // Real identification runs on the Secret key here, so the fake
    // sample-result preview would be misleading — hide it.
    $("btnPreviewDemo").hidden = true;
  } else {
    els.bannerTag.textContent = t("demoTag");
    if (titleEl) titleEl.textContent = t("demoPopupTitle");
    els.bannerText.innerHTML = t("bannerNoneHtml");
    $("btnAddToken").textContent = t("addToken");
    $("btnDismissDemo").textContent = t("demoLater");
    $("btnPreviewDemo").hidden = false;
  }
  if (!state.demoPopupDismissed && !els.settingsModal.classList.contains("open")) {
    showDemoPopup();
  } else {
    hideDemoPopup();
  }
}
function openSettings() {
  els.tokenInput.value = state.token;
  if (els.acoustidInput) els.acoustidInput.value = state.acoustidKey;
  if (els.engineSelect) els.engineSelect.value = state.engine;
  els.settingsModal.classList.add("open");
}
function closeSettings() {
  els.settingsModal.classList.remove("open");
  // If the app fell back to Demo while Settings was open (e.g. the last
  // key was just removed), surface the Demo popup now that Settings is gone.
  refreshBanner();
}

$("btnSettings").addEventListener("click", openSettings);
$("btnAddToken").addEventListener("click", function () { dismissDemoPopup(); openSettings(); });
$("btnCloseDemoPopup").addEventListener("click", dismissDemoPopup);
$("btnDismissDemo").addEventListener("click", dismissDemoPopup);
els.demoPopup.addEventListener("click", function (e) {
  if (e.target === els.demoPopup) dismissDemoPopup();
});
$("btnCloseSettings").addEventListener("click", closeSettings);
els.settingsModal.addEventListener("click", function (e) {
  if (e.target === els.settingsModal) closeSettings();
});
$("btnSaveToken").addEventListener("click", function () {
  var v = els.tokenInput.value.trim();
  if (!v) { toast(t("toastNoToken")); return; }
  state.token = v;
  state.tokenSource = "local";
  storageSet(TOKEN_KEY, v);
  refreshBanner();
  closeSettings();
  toast(t("toastTokenSaved"));
});
$("btnClearToken").addEventListener("click", function () {
  storageRemove(TOKEN_KEY);
  storageRemove(OLD_TOKEN_KEY);
  if (DEPLOY_TOKEN) {
    // Fall back to the deployment's Secret key — Demo trial mode again,
    // so the Demo popup may show once Settings closes.
    state.token = DEPLOY_TOKEN;
    state.tokenSource = "deploy";
    els.tokenInput.value = DEPLOY_TOKEN;
    if (!hasLocalKey()) state.demoPopupDismissed = false;
    refreshBanner();
    toast(t("toastTokenClearedDeploy"));
    return;
  }
  state.token = "";
  state.tokenSource = "";
  els.tokenInput.value = "";
  state.demoPopupDismissed = false; // back in Demo: popup may show again once Settings closes
  refreshBanner();
  toast(t("toastTokenCleared"));
});
$("btnSaveAcoustid").addEventListener("click", function () {
  var v = els.acoustidInput.value.trim();
  if (!v) { toast(t("toastNoAcoust")); return; }
  state.acoustidKey = v;
  state.acoustidSource = "local";
  storageSet(ACOUSTID_KEY, v);
  refreshBanner();
  toast(t("toastAcoustSaved"));
});
$("btnClearAcoustid").addEventListener("click", function () {
  storageRemove(ACOUSTID_KEY);
  if (DEPLOY_ACOUSTID_KEY) {
    state.acoustidKey = DEPLOY_ACOUSTID_KEY;
    state.acoustidSource = "deploy";
    els.acoustidInput.value = DEPLOY_ACOUSTID_KEY;
    if (!hasLocalKey()) state.demoPopupDismissed = false;
    refreshBanner();
    toast(t("toastAcoustClearedDeploy"));
    return;
  }
  state.acoustidKey = "";
  state.acoustidSource = "";
  els.acoustidInput.value = "";
  if (!hasLocalKey()) state.demoPopupDismissed = false; // back in a Demo mode (none or Secret)
  refreshBanner();
  toast(t("toastAcoustCleared"));
});
els.engineSelect.addEventListener("change", function () {
  var v = els.engineSelect.value;
  state.engine = v === "audd" || v === "acoustid" ? v : "auto";
  storageSet(ENGINE_KEY, state.engine);
  toast(t("engineSaved"));
});

/* ================= Views ================= */
var showingHistory = false;
function setView(history) {
  showingHistory = history;
  els.viewHome.hidden = history;
  els.viewHistory.hidden = !history;
  els.btnHistory.setAttribute("aria-pressed", history ? "true" : "false");
  if (history) renderHistory();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
els.btnHistory.addEventListener("click", function () { setView(!showingHistory); });

/* ================= Nav menu (header) ================= */
function closeMenu() {
  els.navMenu.hidden = true;
  els.btnMenu.setAttribute("aria-expanded", "false");
}
function toggleMenu(force) {
  var open = typeof force === "boolean" ? force : els.navMenu.hidden;
  els.navMenu.hidden = !open;
  els.btnMenu.setAttribute("aria-expanded", open ? "true" : "false");
}
/* Toggle on the button; close on any tap outside BOTH the button and the
   panel. Deciding by the event target (closest) instead of stopPropagation
   alone keeps this correct in in-app browsers that retarget or re-dispatch
   tap events, where the old wiring could close the panel with the same tap
   that opened it. The timestamp guard also ignores a duplicated click a
   single tap sometimes dispatches in WebViews, which would toggle the
   panel open and shut in one tap. */
var lastMenuToggleAt = 0;
els.btnMenu.addEventListener("click", function (e) {
  e.stopPropagation();
  var now = (e && e.timeStamp) || Date.now();
  if (now - lastMenuToggleAt < 350) return;
  lastMenuToggleAt = now;
  toggleMenu();
});
document.addEventListener("click", function (e) {
  var t = e.target;
  if (t && t.closest && (t.closest("#btnMenu") || t.closest("#navMenu"))) return;
  closeMenu();
});
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") {
    if (els.demoPopup && !els.demoPopup.hidden) { dismissDemoPopup(); return; }
    closeMenu(); closeSettings();
  }
});
els.btnHome.addEventListener("click", function () { setView(false); closeMenu(); });
if (els.btnDonate) els.btnDonate.addEventListener("click", function () { closeMenu(); });
els.btnHistory.addEventListener("click", function () { closeMenu(); });
$("btnSettings").addEventListener("click", function () { closeMenu(); });
els.langVi.addEventListener("click", function () { setLanguage("vi"); });
els.langEn.addEventListener("click", function () { setLanguage("en"); });

/* ================= Waveform ================= */
var waveCtx = els.wave.getContext("2d");
/* Size the canvas backing store to the element's real CSS size x devicePixelRatio
   so the waveform stays sharp on Retina / high-DPI screens and fluid layouts. */
function sizeWaveCanvas() {
  var w = els.wave.clientWidth || 520;
  var h = els.wave.clientHeight || 74;
  var dpr = Math.min(window.devicePixelRatio || 1, 3);
  var bw = Math.max(1, Math.round(w * dpr));
  var bh = Math.max(1, Math.round(h * dpr));
  if (els.wave.width !== bw || els.wave.height !== bh) {
    els.wave.width = bw;
    els.wave.height = bh;
  }
  waveCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function waveSize() {
  return { w: els.wave.clientWidth || 520, h: els.wave.clientHeight || 74 };
}
var waveResizeTimer = null;
window.addEventListener("resize", function () {
  clearTimeout(waveResizeTimer);
  waveResizeTimer = setTimeout(function () {
    sizeWaveCanvas();
    if (!state.recording) drawIdleWave();
  }, 120);
});
window.addEventListener("orientationchange", function () {
  setTimeout(function () {
    sizeWaveCanvas();
    if (!state.recording) drawIdleWave();
  }, 250);
});
function drawIdleWave() {
  var sz = waveSize(), w = sz.w, h = sz.h;
  waveCtx.clearRect(0, 0, w, h);
  waveCtx.fillStyle = "rgba(139,147,196,0.5)";
  var bars = 52, bw = w / bars;
  for (var i = 0; i < bars; i++) {
    var bh = 4 + 3 * Math.sin(i * 0.7);
    waveCtx.beginPath();
    waveCtx.roundRect(i * bw + bw * 0.28, (h - bh) / 2, bw * 0.44, bh, 3);
    waveCtx.fill();
  }
}
function drawLiveWave() {
  if (!state.analyser) return;
  var sz = waveSize(), w = sz.w, h = sz.h;
  var data = new Uint8Array(state.analyser.frequencyBinCount);
  state.analyser.getByteFrequencyData(data);
  waveCtx.clearRect(0, 0, w, h);
  var bars = 52, bw = w / bars;
  var grad = waveCtx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, "#38bdf8"); grad.addColorStop(0.6, "#a78bfa"); grad.addColorStop(1, "#f472b6");
  waveCtx.fillStyle = grad;
  for (var i = 0; i < bars; i++) {
    var idx = Math.floor(Math.pow(i / bars, 1.4) * data.length * 0.72);
    var v = data[idx] / 255;
    var bh = Math.max(4, v * (h - 8));
    waveCtx.beginPath();
    waveCtx.roundRect(i * bw + bw * 0.28, (h - bh) / 2, bw * 0.44, bh, 3);
    waveCtx.fill();
  }
  if (state.recording) state.rafId = requestAnimationFrame(drawLiveWave);
}
sizeWaveCanvas();
drawIdleWave();

/* ================= Recording ================= */
function pickMime() {
  var candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/ogg"];
  for (var i = 0; i < candidates.length; i++) {
    if (window.MediaRecorder && MediaRecorder.isTypeSupported(candidates[i])) return candidates[i];
  }
  return "";
}
function stopStream() {
  if (state.stream) {
    state.stream.getTracks().forEach(function (t) { t.stop(); });
    state.stream = null;
  }
  if (state.audioCtx) { state.audioCtx.close().catch(function () {}); state.audioCtx = null; }
  state.analyser = null;
  if (state.rafId) cancelAnimationFrame(state.rafId);
}
function setRing(frac) {
  els.ringProg.style.strokeDashoffset = String(RING_C * (1 - Math.min(1, Math.max(0, frac))));
}

function startRecording() {
  clearMsgs();
  els.resultSection.hidden = true;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showError(t("errNoGUMTitle"), t("errNoGUMDetail"));
    return;
  }
  if (!window.MediaRecorder) {
    showError(t("errNoMRTitle"), t("errNoMRDetail"));
    return;
  }
  setStatus(t("statusMicAsk"), t("statusMicAskSub"));
  navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
    state.stream = stream;
    state.chunks = [];
    var mime = pickMime();
    try {
      state.recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    } catch (e) {
      state.recorder = new MediaRecorder(stream);
    }
    state.recorder.addEventListener("dataavailable", function (e) {
      if (e.data && e.data.size) state.chunks.push(e.data);
    });
    state.recorder.addEventListener("stop", onRecordStop);
    try {
      state.recorder.start(250);
    } catch (e1) {
      try {
        state.recorder.start();
      } catch (e2) {
        stopStream();
        showError(t("errMicTitle"),
          fillTpl(t("errMicDetail"), { name: e2 && e2.name ? e2.name : "unknown" }));
        setStatus(t("statusIdle"), t("statusIdleSub"));
        return;
      }
    }

    var AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      state.audioCtx = new AC();
      var src = state.audioCtx.createMediaStreamSource(stream);
      state.analyser = state.audioCtx.createAnalyser();
      state.analyser.fftSize = 256;
      state.analyser.smoothingTimeConstant = 0.78;
      src.connect(state.analyser);
    }

    state.recording = true;
    state.startedAt = Date.now();
    els.recWrap.classList.add("listening");
    els.recBtn.setAttribute("aria-label", t("recStopAria"));
    setStatus(t("statusListening"), t("statusListeningSub"));
    els.waveHint.textContent = t("waveHintRec");
    drawLiveWave();
    state.timerId = setInterval(function () {
      var elapsed = (Date.now() - state.startedAt) / 1000;
      var remain = Math.max(0, RECORD_SECONDS - elapsed);
      var remainTxt = remain.toFixed(1);
      if (state.lang === "vi") remainTxt = remainTxt.replace(".", ",");
      els.countdown.textContent = fillTpl(t("countdownLeft"), { s: remainTxt });
      setRing(elapsed / RECORD_SECONDS);
      if (elapsed >= RECORD_SECONDS) stopRecording();
    }, 100);
  }).catch(function (err) {
    stopStream();
    if (err && (err.name === "NotAllowedError" || err.name === "SecurityError")) {
      showError(t("errDeniedTitle"), t("errDeniedDetail"));
    } else if (err && (err.name === "NotFoundError" || err.name === "OverconstrainedError")) {
      showError(t("errNoMicTitle"), t("errNoMicDetail"));
    } else {
      showError(t("errMicTitle"),
        fillTpl(t("errMicDetail"), { name: err && err.name ? err.name : "unknown" }));
    }
    setStatus(t("statusIdle"), t("statusIdleSub"));
  });
}
function stopRecording() {
  if (!state.recording) return;
  state.recording = false;
  clearInterval(state.timerId);
  els.countdown.textContent = "";
  if (state.recorder && state.recorder.state !== "inactive") {
    try { state.recorder.stop(); } catch (e) { onRecordStop(); }
  } else {
    onRecordStop();
  }
}
function onRecordStop() {
  els.recWrap.classList.remove("listening");
  els.recBtn.setAttribute("aria-label", t("recStartAria"));
  setRing(0);
  var type = state.recorder && state.recorder.mimeType ? state.recorder.mimeType : "audio/webm";
  var blob = new Blob(state.chunks, { type: type });
  stopStream();
  drawIdleWave();
  els.waveHint.textContent = t("waveHintIdle");
  if (!blob.size) {
    showError(t("errEmptyTitle"), t("errEmptyDetail"));
    setStatus(t("statusIdle"));
    return;
  }
  if (state.lastBlobUrl) URL.revokeObjectURL(state.lastBlobUrl);
  state.lastBlobUrl = URL.createObjectURL(blob);
  var ext = type.indexOf("mp4") >= 0 ? "m4a" : (type.indexOf("ogg") >= 0 ? "ogg" : "webm");
  identify(blob, "ghi-am." + ext, state.lastBlobUrl, "mic");
}
els.recBtn.addEventListener("click", function () {
  if (state.identifying) return;
  if (state.recording) stopRecording(); else startRecording();
});

/* ================= File upload ================= */
$("btnPickFile").addEventListener("click", function () { els.fileInput.click(); });
els.fileInput.addEventListener("change", function () {
  if (els.fileInput.files && els.fileInput.files[0]) handleFile(els.fileInput.files[0]);
  els.fileInput.value = "";
});
["dragenter", "dragover"].forEach(function (ev) {
  els.uploadZone.addEventListener(ev, function (e) { e.preventDefault(); els.uploadZone.classList.add("drag"); });
});
["dragleave", "drop"].forEach(function (ev) {
  els.uploadZone.addEventListener(ev, function (e) { e.preventDefault(); els.uploadZone.classList.remove("drag"); });
});
els.uploadZone.addEventListener("drop", function (e) {
  var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if (f) handleFile(f);
});

function handleFile(file) {
  if (state.identifying || state.recording) return;
  clearMsgs();
  els.resultSection.hidden = true;
  if (file.type && file.type.indexOf("audio/") !== 0 && !/\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(file.name)) {
    showError(t("errBadFileTitle"), t("errBadFileDetail"));
    return;
  }
  els.fileName.textContent = t("fileChosen") + file.name + " (" + (file.size / 1024 / 1024).toFixed(2) + " MB)";
  if (state.lastBlobUrl) URL.revokeObjectURL(state.lastBlobUrl);
  state.lastBlobUrl = URL.createObjectURL(file);
  // The original file goes to identify(): the AudD path trims it to 25s
  // first, the AcoustID path fingerprints up to 120s of it in-browser.
  identify(file, file.name, state.lastBlobUrl, "file");
}

/* Drop the uploaded file once identification is over: revoke its object
   URL (the only handle the page keeps) and clear the chosen-file label.
   Nothing of the file is stored anywhere else (history keeps metadata
   only), so after this the page no longer holds the uploaded music. */
function cleanupUploadedFile() {
  if (state.lastBlobUrl) URL.revokeObjectURL(state.lastBlobUrl);
  state.lastBlobUrl = null;
  if (state.lastPlaybackUrl) state.lastPlaybackUrl = null;
  els.fileInput.value = "";
  els.fileName.textContent = t("fileRemoved");
}

/* Decode the file and, if longer than MAX_FILE_SECONDS, re-encode the first seconds as WAV. Falls back to the original file. */
function trimAudioFile(file) {
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return Promise.reject(new Error("no-audio-context"));
  return file.arrayBuffer().then(function (buf) {
    var ctx = new AC();
    return ctx.decodeAudioData(buf).then(function (audioBuf) {
      if (audioBuf.duration <= MAX_FILE_SECONDS) { ctx.close(); return file; }
      var sr = Math.min(audioBuf.sampleRate, 22050);
      var off = new OfflineAudioContext(1, Math.floor(sr * MAX_FILE_SECONDS), sr);
      var srcNode = off.createBufferSource();
      srcNode.buffer = audioBuf;
      srcNode.connect(off.destination);
      srcNode.start(0, 0, MAX_FILE_SECONDS);
      return off.startRendering().then(function (rendered) {
        ctx.close();
        return encodeWav(rendered);
      });
    }).catch(function (e) { ctx.close(); throw e; });
  });
}
function encodeWav(audioBuffer) {
  var ch = audioBuffer.getChannelData(0);
  var sr = audioBuffer.sampleRate;
  var bytes = 44 + ch.length * 2;
  var buf = new ArrayBuffer(bytes);
  var v = new DataView(buf);
  function wstr(off, s) { for (var i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); }
  wstr(0, "RIFF"); v.setUint32(4, bytes - 8, true); wstr(8, "WAVE");
  wstr(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  wstr(36, "data"); v.setUint32(40, ch.length * 2, true);
  var off = 44;
  for (var i = 0; i < ch.length; i++, off += 2) {
    var s = Math.max(-1, Math.min(1, ch[i]));
    v.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
  }
  return new Blob([buf], { type: "audio/wav" });
}

/* ================= Identify (AudD + AcoustID) ================= */
function setBusy(busy) {
  state.identifying = busy;
  els.recWrap.classList.toggle("busy", busy);
}
function showIdentifying(mainKey, subKey) {
  setStatus(t(mainKey), t(subKey));
  els.statusText.innerHTML = '<span class="spinner" aria-hidden="true"></span> ' + esc(t(mainKey));
}
function engineOrder(source) {
  // Which engines to try, in order. Only engines with a saved key qualify.
  if (state.engine === "audd") return state.token ? ["audd"] : [];
  if (state.engine === "acoustid") return state.acoustidKey ? ["acoustid"] : [];
  var order = [];
  if (source === "file") {
    // Uploads: the free AcoustID first (best with clean files).
    if (state.acoustidKey) order.push("acoustid");
    if (state.token) order.push("audd");
  } else {
    // Microphone recordings: AudD first (built for noisy clips).
    if (state.token) order.push("audd");
    if (state.acoustidKey) order.push("acoustid");
  }
  return order;
}
function identify(blob, filename, playbackUrl, source) {
  clearMsgs();
  state.demoInfo = false;
  setBusy(true);
  showIdentifying("statusIdentifying", "statusIdentifyingSub");
  var order = engineOrder(source);
  if (!order.length) {
    if (state.engine === "acoustid" && !state.acoustidKey) {
      // Forced AcoustID without a key: say so instead of faking a result.
      setBusy(false);
      if (source === "file") cleanupUploadedFile();
      showError(t("errNoAcoustKeyTitle"), t("errNoAcoustKeyDetail"));
      setStatus(t("statusIdle"), t("statusIdleSub"));
      return;
    }
    // Demo mode: no real API call is made.
    setTimeout(function () {
      setBusy(false);
      var demo = demoResult();
      if (source === "file") {
        cleanupUploadedFile();
        renderResult(demo, null, true);
      } else {
        renderResult(demo, playbackUrl, true);
      }
      addHistory(demo, true);
      state.demoInfo = true;
      showInfo(demoInfoHtml());
    }, 1400);
    return;
  }
  runEngine(order, 0, blob, filename, playbackUrl, source);
}
function runEngine(order, idx, blob, filename, playbackUrl, source) {
  var eng = order[idx];
  var isLast = idx === order.length - 1;
  var p = eng === "audd" ? identifyViaAudD(blob, filename, source) : identifyViaAcoustID(blob);
  p.then(function (song) {
    // Record which key produced this result: "local" = the visitor's own
    // frontend key (priority); "deploy" = the shared Secret Demo key.
    song.keySource = engineKeySource(eng);
    song.viaSecret = song.keySource === "deploy";
    setBusy(false);
    if (source === "file") {
      // Uploaded file is dropped as soon as identification finishes;
      // the result card therefore gets no playback of the upload.
      cleanupUploadedFile();
      renderResult(song, null, false);
    } else {
      renderResult(song, playbackUrl, false);
    }
    addHistory(song, false);
  }).catch(function (err) {
    if (!isLast) { runEngine(order, idx + 1, blob, filename, playbackUrl, source); return; }
    setBusy(false);
    if (source === "file") cleanupUploadedFile();
    handleIdentifyError(err, eng);
  });
}
function handleIdentifyError(err, eng) {
  err = err || {};
  var codeMsg = { code: String(err.code || ""), msg: err.msg ? ": " + err.msg : "" };
  if (err.kind === "nomatch") {
    if (eng === "acoustid") showError(t("errNoMatchAcoustTitle"), t("errNoMatchAcoustDetail"));
    else showError(t("errNoMatchTitle"), t("errNoMatchDetail"));
    setStatus(t("statusNotFound"), t("statusNotFoundSub"));
    return;
  }
  if (err.kind === "network") showError(t("errNetTitle"), t("errNetDetail"));
  else if (err.kind === "badresp") showError(t("errBadRespTitle"), t("errBadRespDetail"));
  else if (err.kind === "fingerprint") showError(t("errFpTitle"), t("errFpDetail"));
  else if (err.kind === "decode") showError(t("errDecodeTitle"), t("errDecodeDetail"));
  else if (err.kind === "token" && engineKeySource(eng) === "deploy") showError(t("errTokenTitle"), fillTpl(t("errTokenSecretDetail"), codeMsg));
  else if (err.kind === "quota" && engineKeySource(eng) === "deploy") showError(t("errQuotaTitle"), fillTpl(t("errQuotaSecretDetail"), codeMsg));
  else if (err.kind === "token" && eng === "acoustid") showError(t("errAcoustKeyTitle"), fillTpl(t("errAcoustKeyDetail"), codeMsg));
  else if (err.kind === "token") showError(t("errTokenTitle"), fillTpl(t("errTokenDetail"), codeMsg));
  else if (err.kind === "quota") showError(t("errQuotaTitle"), fillTpl(t("errQuotaDetail"), codeMsg));
  else if (eng === "acoustid") {
    showError(fillTpl(t("errAcoustApiTitle"), { code: String(err.code || "") }),
      fillTpl(t("errAcoustApiDetail"), { msg: err.msg || t("errUnknown") }));
  } else {
    showError(fillTpl(t("errAuddTitle"), { code: String(err.code || "") }),
      fillTpl(t("errAuddDetail"), { msg: err.msg || t("errUnknown") }));
  }
  setStatus(t("statusIdle"), t("statusIdleSub"));
}

/* ---- AudD engine: uploads the (trimmed) audio clip ---- */
function identifyViaAudD(blob, filename, source) {
  var prep = source === "file"
    ? trimAudioFile(blob).catch(function () { return blob; })
    : Promise.resolve(blob);
  return prep.then(function (clip) {
    showIdentifying("statusIdentifying", "statusIdentifyingSub");
    var fd = new FormData();
    fd.append("file", clip, filename || "audio");
    fd.append("api_token", state.token);
    fd.append("return", "apple_music,spotify,deezer");
    return fetch("https://api.audd.io/", { method: "POST", body: fd })
      .then(function (res) { return res.json().catch(function () { return null; }); })
      .then(function (json) {
        if (!json) throw { kind: "badresp" };
        if (json.status === "error" && json.error) {
          var e = json.error, code = e.error_code, msg = e.error_message || "";
          if (code === 901 || code === 900 || /token/i.test(msg)) throw { kind: "token", code: code, msg: msg };
          if (code === 902 || /limit|quota|request/i.test(msg)) throw { kind: "quota", code: code, msg: msg };
          throw { kind: "api", code: code, msg: msg };
        }
        if (!json.result) throw { kind: "nomatch" };
        return normalizeResult(json.result);
      })
      .catch(function (e) {
        if (e && e.kind) throw e;
        throw { kind: "network" };
      });
  });
}

/* ---- AcoustID engine: fingerprint in-browser (Chromaprint WASM),
        only the fingerprint leaves the device ---- */
var chromaModulePromise = null;
function loadChromaprint() {
  if (chromaModulePromise) return chromaModulePromise;
  if (typeof window.createChromaprintModule !== "function") {
    return Promise.reject({ kind: "fingerprint" });
  }
  chromaModulePromise = window.createChromaprintModule({
    locateFile: function (path) { return "assets/" + path; }
  });
  return chromaModulePromise;
}
function decodeBlob(blob) {
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return Promise.reject({ kind: "decode" });
  return blob.arrayBuffer().then(function (buf) {
    var ctx = new AC();
    return ctx.decodeAudioData(buf).then(function (audioBuf) {
      if (ctx.state !== "closed") ctx.close().catch(function () {});
      return audioBuf;
    }, function (e) { ctx.close().catch(function () {}); throw e; });
  }).catch(function (e) {
    if (e && e.kind) throw e;
    throw { kind: "decode" };
  });
}
function computeFingerprint(audioBuffer) {
  return loadChromaprint().then(function (Module) {
    var MAX_FP_SECONDS = 120;
    var channels = audioBuffer.numberOfChannels;
    var sr = audioBuffer.sampleRate;
    var frames = Math.min(audioBuffer.length, Math.floor(MAX_FP_SECONDS * sr));
    if (frames < sr * 3) throw { kind: "nomatch" }; // under ~3s can't fingerprint reliably
    var pcm = new Int16Array(frames * channels);
    var chanData = [];
    for (var c = 0; c < channels; c++) chanData.push(audioBuffer.getChannelData(c));
    for (var i = 0; i < frames; i++) {
      for (var ch = 0; ch < channels; ch++) {
        var s = Math.max(-1, Math.min(1, chanData[ch][i]));
        pcm[i * channels + ch] = Math.round(s * 32767);
      }
    }
    var ctx = Module._chromaprint_new(1); // 1 = Chromaprint default algorithm (TEST2)
    if (!ctx) throw { kind: "fingerprint" };
    var dataPtr = 0, fpPtr = 0;
    try {
      if (!Module._chromaprint_start(ctx, sr, channels)) throw { kind: "fingerprint" };
      dataPtr = Module._malloc(pcm.length * 2);
      if (!dataPtr) throw { kind: "fingerprint" };
      Module.HEAP16.set(pcm, dataPtr / 2);
      // Feed in ~10s chunks, like fpcalc does.
      var chunk = Math.floor(sr * 10) * channels, off = 0;
      while (off < pcm.length) {
        var n = Math.min(chunk, pcm.length - off);
        if (!Module._chromaprint_feed(ctx, dataPtr + off * 2, n)) throw { kind: "fingerprint" };
        off += n;
      }
      if (!Module._chromaprint_finish(ctx)) throw { kind: "fingerprint" };
      fpPtr = Module._malloc(4);
      if (!Module._chromaprint_get_fingerprint(ctx, fpPtr)) throw { kind: "fingerprint" };
      var cStr = Module.HEAP32[fpPtr / 4];
      var fp = Module.UTF8ToString(cStr);
      Module._free(cStr);
      if (!fp) throw { kind: "fingerprint" };
      return fp;
    } finally {
      if (dataPtr) Module._free(dataPtr);
      if (fpPtr) Module._free(fpPtr);
      Module._chromaprint_free(ctx);
    }
  }).catch(function (e) {
    if (e && e.kind) throw e;
    throw { kind: "fingerprint" };
  });
}
function identifyViaAcoustID(blob) {
  showIdentifying("statusFingerprint", "statusFingerprintSub");
  return decodeBlob(blob).then(function (audioBuffer) {
    var duration = Math.max(1, Math.round(Math.min(audioBuffer.duration, 120)));
    return computeFingerprint(audioBuffer).then(function (fp) {
      showIdentifying("statusIdentifying", "statusAcoustSub");
      var body = new URLSearchParams();
      body.set("format", "json");
      body.set("client", state.acoustidKey);
      body.set("duration", String(duration));
      body.set("fingerprint", fp);
      body.set("meta", "recordings+releasegroups");
      return fetch("https://api.acoustid.org/v2/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString()
      }).then(function (res) { return res.json().catch(function () { return null; }); })
        .then(function (json) {
          if (!json) throw { kind: "badresp" };
          if (json.status === "error" && json.error) {
            var code = json.error.code, msg = json.error.message || "";
            if (code === 4) throw { kind: "token", code: code, msg: msg };
            throw { kind: "api", code: code, msg: msg };
          }
          var song = normalizeAcoustID(json);
          if (!song) throw { kind: "nomatch" };
          return song;
        })
        .catch(function (e) {
          if (e && e.kind) throw e;
          throw { kind: "network" };
        });
    });
  });
}
function normalizeAcoustID(json) {
  var results = (json.results || []).slice().sort(function (a, b) { return (b.score || 0) - (a.score || 0); });
  for (var i = 0; i < results.length; i++) {
    var recs = results[i].recordings || [];
    if (!recs.length) continue;
    var rec = recs[0];
    var artist = (rec.artists || []).map(function (a) {
      return (a.name || "") + (a.joinphrase || "");
    }).join("").trim();
    var groups = rec.releasegroups || [];
    var album = "", albumId = "", releaseDate = "";
    var pick = null;
    for (var j = 0; j < groups.length; j++) {
      if (groups[j].type === "Album" && !(groups[j].secondarytypes && groups[j].secondarytypes.length)) { pick = groups[j]; break; }
    }
    if (!pick && groups.length) pick = groups[0];
    if (pick) {
      album = pick.title || "";
      albumId = pick.id || "";
      releaseDate = pick["first-release-date"] || "";
    }
    return {
      title: rec.title || t("unknownTitle"),
      artist: artist || t("unknownArtist"),
      album: album,
      releaseDate: releaseDate,
      label: "",
      cover: albumId ? "https://coverartarchive.org/release-group/" + albumId + "/front-250" : "",
      songLink: rec.id ? "https://musicbrainz.org/recording/" + rec.id : "",
      apple: "", spotify: "", deezer: "",
      engine: "acoustid", isDemo: false, at: Date.now()
    };
  }
  return null;
}
function normalizeResult(r) {
  var cover = "", apple = "", spotify = "", deezer = "";
  if (r.apple_music) {
    if (r.apple_music.artwork && r.apple_music.artwork.url) {
      cover = r.apple_music.artwork.url.replace("{w}", "600").replace("{h}", "600");
    }
    apple = r.apple_music.url || "";
  }
  if (r.spotify) {
    if (!cover && r.spotify.album && r.spotify.album.images && r.spotify.album.images[0]) cover = r.spotify.album.images[0].url;
    if (r.spotify.external_urls) spotify = r.spotify.external_urls.spotify || "";
  }
  if (r.deezer) {
    if (!cover && r.deezer.album) cover = r.deezer.album.cover_xl || r.deezer.album.cover_big || "";
    deezer = r.deezer.link || "";
  }
  return {
    title: r.title || t("unknownTitle"),
    artist: r.artist || t("unknownArtist"),
    album: r.album || "",
    releaseDate: r.release_date || "",
    label: r.label || "",
    cover: cover,
    songLink: r.song_link || "",
    apple: apple, spotify: spotify, deezer: deezer,
    engine: "audd", isDemo: false, at: Date.now()
  };
}
function demoResult() {
  return {
    title: "See Tình",
    artist: "Hoàng Thùy Linh",
    album: "LINK (Album)",
    releaseDate: "2022-02-20",
    label: "",
    cover: "",
    songLink: "",
    apple: "", spotify: "", deezer: "",
    engine: "demo", isDemo: true, at: Date.now()
  };
}

/* ================= Result UI ================= */
function coverHtml(song, cls) {
  if (song.cover) return '<img class="' + cls + '" src="' + esc(song.cover) + '" alt="' + esc(t("coverAlt")) + " " + esc(song.album || song.title) + '" loading="lazy" onerror="this.outerHTML=window.__noteCover(\'' + cls + '\')" />';
  return noteCoverSvg(cls);
}
function noteCoverSvg(cls) {
  return '<span class="' + (cls === "cover" ? "cover-fallback" : "mini-fallback") + '" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M9 18.5a3 3 0 1 1-2-2.83V5.2c0-.4.26-.77.63-.9L19 2.06c.55-.14 1 .3 1 .87V15.5a3 3 0 1 1-2-2.83V6.11l-9 2.25v10.14Z" fill="#fff"/></svg></span>';
}
window.__noteCover = function (cls) { return noteCoverSvg(cls); };

function renderResult(song, playbackUrl, isDemo) {
  state.lastSong = song; state.lastPlaybackUrl = playbackUrl; state.lastIsDemo = !!isDemo;
  var yt = "https://www.youtube.com/results?search_query=" + encodeURIComponent(song.title + " " + song.artist);
  var links = "";
  if (song.apple) links += '<a class="listen-btn apple" href="' + esc(song.apple) + '" target="_blank" rel="noopener"><span class="dot"></span>Apple Music</a>';
  if (song.spotify) links += '<a class="listen-btn spotify" href="' + esc(song.spotify) + '" target="_blank" rel="noopener"><span class="dot"></span>Spotify</a>';
  if (song.deezer) links += '<a class="listen-btn deezer" href="' + esc(song.deezer) + '" target="_blank" rel="noopener"><span class="dot"></span>Deezer</a>';
  links += '<a class="listen-btn youtube" href="' + esc(yt) + '" target="_blank" rel="noopener"><span class="dot"></span>' + esc(t("ytSearch")) + "</a>";
  if (song.songLink) {
    var isMb = song.engine === "acoustid";
    links += '<a class="listen-btn link' + (isMb ? " mb" : "") + '" href="' + esc(song.songLink) + '" target="_blank" rel="noopener"><span class="dot"></span>' + esc(isMb ? t("mbPage") : t("songPage")) + "</a>";
  }

  var meta = "";
  if (song.album) meta += "<div><dt>" + esc(t("lblAlbum")) + "</dt><dd>" + esc(song.album) + "</dd></div>";
  if (song.releaseDate) meta += "<div><dt>" + esc(t("lblRelease")) + "</dt><dd>" + esc(fmtDate(song.releaseDate)) + "</dd></div>";
  if (song.label) meta += "<div><dt>" + esc(t("lblLabel")) + "</dt><dd>" + esc(song.label) + "</dd></div>";

  els.resultSection.innerHTML =
    '<article class="result-card">' +
      '<div class="result-head">' + coverHtml(song, "cover") +
        '<div class="result-meta">' +
          (isDemo ? '<span class="demo-tag">' + esc(t("demoCardTag")) + "</span>"
            : (song.engine && (song.viaSecret || song.keySource === "deploy") ? '<span class="secret-tag">' + esc(fillTpl(t("viaSecretEngine"), { engine: song.engine === "acoustid" ? "AcoustID" : "AudD" })) + "</span>"
            : (song.engine ? '<span class="engine-tag">' + esc(fillTpl(t("viaEngine"), { engine: song.engine === "acoustid" ? "AcoustID" : "AudD" })) + "</span>" : ""))) +
          "<h2>" + esc(song.title) + "</h2>" +
          '<p class="artist">' + esc(song.artist) + "</p>" +
          (meta ? "<dl>" + meta + "</dl>" : "") +
        "</div>" +
      "</div>" +
      (playbackUrl ? '<div class="playback"><label for="playbackAudio">' + esc(t("playbackLabel")) + '</label><audio id="playbackAudio" controls src="' + playbackUrl + '"></audio></div>' : "") +
      '<div class="listen-row">' + links + "</div>" +
      '<div class="result-actions">' +
        '<button class="btn" id="btnAgain" type="button">' + esc(t("againBtn")) + "</button>" +
        '<button class="btn ghost" id="btnShare" type="button">' + esc(t("shareBtn")) + "</button>" +
      "</div>" +
    "</article>";
  els.resultSection.hidden = false;
  setStatus(t("statusFound"), isDemo ? t("statusFoundDemoSub")
    : (song.viaSecret || song.keySource === "deploy")
      ? fillTpl(t("statusFoundSecretSub"), { engine: song.engine === "acoustid" ? "AcoustID / MusicBrainz" : "AudD" })
      : fillTpl(t("statusFoundSub"), { engine: song.engine === "acoustid" ? "AcoustID / MusicBrainz" : "AudD" }));
  if (!state.noScroll) els.resultSection.scrollIntoView({ behavior: "smooth", block: "start" });

  $("btnAgain").addEventListener("click", function () {
    els.resultSection.hidden = true;
    state.lastSong = null; state.demoInfo = false;
    clearMsgs();
    setStatus(t("statusIdle"), t("statusIdleSub"));
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  $("btnShare").addEventListener("click", function () { shareSong(song); });
}
function shareSong(song) {
  var text = "🎵 " + song.title + " — " + song.artist + (song.album ? " (Album: " + song.album + ")" : "") + " · " + t("shareBy");
  if (navigator.share) {
    navigator.share({ title: song.title + " — " + song.artist, text: text }).catch(function () {});
  } else if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(function () { toast(t("toastCopied")); },
      function () { toast(t("toastCopyFail")); });
  } else {
    toast(text);
  }
}
$("btnPreviewDemo").addEventListener("click", function () {
  dismissDemoPopup();
  clearMsgs();
  var demo = demoResult();
  renderResult(demo, null, true);
  state.demoInfo = true;
  showInfo(demoInfoHtml());
});

/* ================= History (localStorage) ================= */
function addHistory(song, isDemo) {
  state.history.unshift({
    title: song.title, artist: song.artist, album: song.album,
    releaseDate: song.releaseDate, label: song.label, cover: song.cover,
    songLink: song.songLink, apple: song.apple, spotify: song.spotify,
    deezer: song.deezer, engine: song.engine || "", isDemo: !!isDemo,
    keySource: song.keySource || "", viaSecret: !!song.viaSecret, at: Date.now()
  });
  if (state.history.length > HISTORY_MAX) state.history.length = HISTORY_MAX;
  persistHistory();
  updateHistBadge();
}
function updateHistBadge() {
  els.histCount.hidden = state.history.length === 0;
  els.histCount.textContent = String(state.history.length);
}
function renderHistory() {
  var q = stripAccents(els.histSearch.value.trim());
  var items = state.history.filter(function (s) {
    if (!q) return true;
    return stripAccents(s.title + " " + s.artist + " " + (s.album || "")).indexOf(q) >= 0;
  });
  els.histGrid.innerHTML = "";
  els.histEmpty.style.display = items.length ? "none" : "block";
  if (!items.length && state.history.length) {
    els.histEmpty.textContent = t("histNoMatch");
  } else if (!items.length) {
    els.histEmpty.innerHTML = t("histEmptyHtml");
  }
  items.forEach(function (song) {
    var idx = state.history.indexOf(song);
    var row = document.createElement("div");
    row.className = "hist-item";
    row.innerHTML =
      coverHtml(song, "mini") +
      '<span class="h-meta"><span class="h-title">' + esc(song.title) + (song.isDemo ? ' <span style="color:var(--accent-hot);font-size:.68rem;font-weight:800;">DEMO</span>' : (song.viaSecret || song.keySource === "deploy") ? ' <span style="color:var(--accent-hot);font-size:.68rem;font-weight:800;">DEMO</span>' : "") + '</span>' +
      '<span class="h-artist" style="display:block;">' + esc(song.artist) + "</span>" +
      '<span class="h-time">' + esc(fmtTime(song.at)) + (song.engine === "acoustid" ? " · AcoustID" : song.engine === "audd" ? " · AudD" : "") + "</span></span>";
    var del = document.createElement("button");
    del.className = "hist-del";
    del.type = "button";
    del.setAttribute("aria-label", fillTpl(t("delAria"), { t: song.title }));
    del.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m3 0-1 13a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1L6 7"/></svg>';
    del.addEventListener("click", function (e) {
      e.stopPropagation();
      state.history.splice(idx, 1);
      persistHistory();
      updateHistBadge();
      renderHistory();
      toast(t("toastHistDel"));
    });
    row.appendChild(del);
    row.addEventListener("click", function () {
      setView(false);
      renderResult(song, null, song.isDemo);
    });
    // Make the whole row keyboard accessible
    row.setAttribute("role", "button");
    row.setAttribute("tabindex", "0");
    row.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); row.click(); }
    });
    els.histGrid.appendChild(row);
  });
  $("btnClearHistory").disabled = state.history.length === 0;
  $("btnClearHistory").style.opacity = state.history.length === 0 ? "0.5" : "1";
}
els.histSearch.addEventListener("input", renderHistory);
$("btnClearHistory").addEventListener("click", function () {
  if (!state.history.length) return;
  state.history = [];
  persistHistory();
  updateHistBadge();
  renderHistory();
  toast(t("toastHistClear"));
});

state.token = loadStoredToken();
state.tokenSource = state.token ? "local" : "";
if (!state.token && DEPLOY_TOKEN) { state.token = DEPLOY_TOKEN; state.tokenSource = "deploy"; }
state.acoustidKey = loadStoredAcoustidKey();
state.acoustidSource = state.acoustidKey ? "local" : "";
if (!state.acoustidKey && DEPLOY_ACOUSTID_KEY) { state.acoustidKey = DEPLOY_ACOUSTID_KEY; state.acoustidSource = "deploy"; }
state.engine = loadStoredEngine();
state.history = loadStoredHistory();
state.lang = loadStoredLang();
applyLanguage(state.lang);
updateHistBadge();
