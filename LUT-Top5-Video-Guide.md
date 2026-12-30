# Sony ZV-E10 · Chọn LUT theo cảnh quay — plugin v1.1.4

**Dùng nhanh:** quay người thử `#5 [PT] PT`, quay sản phẩm thử `#55 [HNCS+] HNCS_X2D`, quay cả người lẫn cảnh thử `#20 [RA] RealaAce`. So với `#0` (tắt lọc) trước khi chốt.

> **Gói mặc định V3 có 68 LUT**, không tính `#0`. Tài liệu phát hành ghi 70, nhưng tệp `assets/lut/zvp_default.zplook` tại thẻ `v1.1.4` và dữ liệu nhúng trong `include/zvp_zplook_builtins.h` đều có 68 mục. Số trong sổ tay là vị trí trong gói đầy đủ, không phải thứ tự sau khi lọc. Gói V1Fuji và gói nhập từ thẻ SD có danh sách riêng.

## Chọn và ghim màu

- **Trên máy:** từ màn hình chụp, vuốt từ mép trái sang phải để mở **Ngăn kéo Bộ lọc**. Chọn LUT, chạm nút sao của LUT để ghim hoặc bỏ ghim. Chạm biểu tượng yêu thích trên thanh trên cùng để mở danh sách đã ghim.
- **Trên web của bản tùy chỉnh có hỗ trợ ghim LUT:** mở địa chỉ máy ảnh hiển thị → **Remote/Tether** → chọn LUT → nhấn **★ Yêu thích** cạnh bộ chọn LUT. Bật **Chỉ yêu thích** để thu gọn danh sách; tắt để tìm màu chưa ghim. Nút ★ cạnh ảnh Tether đánh dấu **ảnh**, không phải LUT. Nếu không có nút sao cạnh LUT, dùng ngăn kéo trên máy.
- **Trong sổ tay:** đánh dấu `[x]` để ghi nhớ lựa chọn cá nhân. Các ô này không đồng bộ với máy ảnh.

**Thiết lập gợi ý để so màu:** bắt đầu với Picture Profile **OFF**, Creative Style **Standard**, cố định cân bằng trắng và phơi sáng khi ánh sáng không đổi. Quay cùng một cảnh ở `#0`, rồi thử LUT ở **80%** và **100%**. Các gợi ý dưới đây là lựa chọn theo mục đích, không phải kết quả đo độ chính xác màu. Tên bộ lọc không bảo đảm màu giống máy ảnh hay phim cùng tên.

## Top 8 nên ghim ★

- [ ] **`#5 [PT] PT`** — Livestream cận mặt.
- [ ] **`#15 [AST] Astia`** — Mỹ phẩm và chân dung.
- [ ] **`#55 [HNCS+] HNCS_X2D`** — Sản phẩm, quần áo.
- [ ] **`#20 [RA] RealaAce`** — Người và cảnh chung khung hình.
- [ ] **`#3 [VV2] VV2`** — Vlog ngoài trời.
- [ ] **`#14 [VLV] Velvia`** — Phong cảnh nhiều màu.
- [ ] **`#19 [ET] Eterna`** — Phim ngắn, ánh sáng chiều.
- [ ] **`#16 [CC] ClassicChrome`** — Đường phố, trời âm u.

## Top 5 theo 8 dạng video

### 1. Livestream bán hàng và mỹ phẩm

- [ ] **`#5 [PT] PT`** — Thử đầu tiên khi khuôn mặt chiếm phần lớn khung hình.
- [ ] **`#15 [AST] Astia`** — So với PT khi quay cận mặt; nhìn kỹ màu son và má.
- [ ] **`#10 [SH] SH`** — Thử với phông sáng; kiểm tra vùng trán và áo trắng.
- [ ] **`#55 [HNCS+] HNCS_X2D`** — Khi đưa sản phẩm lên cạnh mặt, so cả da và bao bì.
- [ ] **`#1 [ST] ST`** — Dùng làm mốc thứ hai sau khi tắt lọc nếu chưa quyết định được.

### 2. Review sản phẩm, quần áo và công nghệ

- [ ] **`#55 [HNCS+] HNCS_X2D`** — Đặt sản phẩm cạnh thẻ xám và quay dưới ánh sáng sẽ dùng lúc bán hàng.
- [ ] **`#56 [HNCS] HNCS`** — So với HNCS+ trên vải trắng, kem và xám.
- [ ] **`#20 [RA] RealaAce`** — Thử khi vừa giới thiệu trước máy vừa cầm sản phẩm.
- [ ] **`#1 [ST] ST`** — Đối chiếu chữ nhỏ và màu logo với bản tắt lọc.
- [ ] **`#44 [Neutral] Neutral`** — Kiểm tra các sắc độ gần nhau, nhất là quần áo tối màu.

### 3. Thiên nhiên, biển và du lịch

- [ ] **`#14 [VLV] Velvia`** — Thử khi muốn cảnh rực hơn; giảm xuống 70–80% nếu màu lá quá gắt.
- [ ] **`#40 [PXL] PX_Landscape`** — So với Velvia trên cùng khung hình có mây và cây.
- [ ] **`#3 [VV2] VV2`** — Thử khi người dẫn đứng trước nền trời xanh.
- [ ] **`#20 [RA] RealaAce`** — Dùng để so cảnh có cả nắng và bóng râm.
- [ ] **`#54 [Hassel] Hasselblad`** — Thử ở bờ biển; xem lại chuyển sắc của trời và mặt nước.

### 4. Vlog đời thường, gia đình và trẻ em

- [ ] **`#13 [PRV] Provia`** — Bắt đầu với một đoạn sinh hoạt gia đình có nhiều màu quần áo.
- [ ] **`#3 [VV2] VV2`** — Thử khi đi chơi ngoài trời hoặc ở sân trường.
- [ ] **`#15 [AST] Astia`** — So với Provia ở cảnh cận mặt bên cửa sổ.
- [ ] **`#25 [GRS] GR_Standard`** — Thử khi đi bộ qua các dãy cửa hàng.
- [ ] **`#41 [PXN] PX_Natural`** — So với ST cho cảnh sinh hoạt trong nhà.

### 5. Ẩm thực, đồ uống và quán cà phê

- [ ] **`#2 [VV] VV`** — Thử cho trái cây và rau; kiểm tra màu đỏ của cà chua.
- [ ] **`#26 [GRV] GR_Vivid`** — So với VV dưới đèn quán, nhất là món có sốt đỏ.
- [ ] **`#27 [GR+] GR_Positive`** — Thử với cà phê, bánh nướng và bàn gỗ.
- [ ] **`#43 [PXV] PX_Vibrant`** — Thử cho đồ uống nhiều lớp màu, để ý vùng phản sáng trên ly.
- [ ] **`#20 [RA] RealaAce`** — So với bản tắt lọc trên đĩa trắng và màu món ăn.

### 6. Phim ngắn, hoàng hôn và kể chuyện

- [ ] **`#19 [ET] Eterna`** — Thử cho cảnh đối thoại lúc chiều muộn.
- [ ] **`#48 [Eterna] Eterna`** — So trực tiếp với `[ET]` ở cùng mức độ đậm; hai LUT cùng tên nhưng khác mã.
- [ ] **`#66 [2383] Kodak_2383`** — Thử khi muốn gợi chất phim ở cảnh hoàng hôn.
- [ ] **`#52 [Vision] Vision`** — Thử cho nội cảnh dùng đèn vàng và đạo cụ gỗ.
- [ ] **`#61 [RED-S] RED_IPP2Soft`** — So với Eterna `[ET]` ở cảnh ngược sáng; chỉnh phơi sáng trước nếu vùng sáng đã cháy.

### 7. Đường phố, quay đêm và phong cách hoài cổ

- [ ] **`#16 [CC] ClassicChrome`** — Thử vào ngày nhiều mây hoặc ở khu phố cũ.
- [ ] **`#21 [NC] ClassicNeg`** — So với ClassicChrome trên cảnh có nhiều biển hiệu.
- [ ] **`#22 [NN] NostalgicNeg`** — Thử ở con phố có nắng xiên cuối ngày.
- [ ] **`#53 [VisTeal] VisionTeal`** — Thử với đèn neon xanh và biển hiệu cam trong cùng khung hình.
- [ ] **`#51 [Tungstn] Tungsten`** — So dưới đèn đường vàng; đừng dùng LUT thay cho cân bằng trắng.

### 8. Talkshow, podcast và studio

- [ ] **`#60 [L-Nat] Leica_Natural`** — Thử trên cảnh trung có cả mặt người và phông nền.
- [ ] **`#59 [L-Cls] Leica_Classic`** — So với Leica_Natural khi chỉ dùng một đèn chính.
- [ ] **`#19 [ET] Eterna`** — Xem lại vùng trán và má khi quay dưới softbox.
- [ ] **`#44 [Neutral] Neutral`** — Thử với áo sơ mi trắng và phông xám.
- [ ] **`#6 [FL] FL`** — So với ST khi muốn thay đổi không khí của buổi trò chuyện.

## Kiểm tra trước khi phát trực tiếp

1. **Đường hình:** phân biệt **LUT Xem** (hỗ trợ theo dõi hình ảnh) với bộ lọc trong ngăn kéo. Không suy ra màu của tệp quay hoặc HDMI từ màn hình máy. Quay thử 10 giây với bộ lọc tắt rồi bật, mở tệp và xem riêng tín hiệu Cam Link trong LIVE Studio.
2. **Độ nét:** bắt đầu với độ nét mặc định, nhìn vào tóc và chữ nhỏ trên bao bì. Nếu tăng một nấc mà xuất hiện viền sáng, trả về mức cũ.
3. **Bitrate:** chọn độ phân giải, tốc độ khung hình, codec và bitrate mà LIVE Studio cho phép với tài khoản hiện tại. Thử cảnh có chuyển động và xem số khung hình bị rớt. Nếu đường truyền không ổn định, hạ bitrate hoặc tốc độ khung hình rồi thử lại. Không có một mức CBR tối ưu hay tỉ lệ quy đổi HEVC/H.264 cố định cho mọi cảnh.

## Bảng tra 68 LUT mặc định v1.1.4

**Nếu nâng từ `7902af7`:** cả 67 ID cũ vẫn còn, nhưng dữ liệu bộ lọc đã thay đổi. Hãy thử lại các màu từng ghim. Mới có `#57 [THNCS] THNCS`. Acros từ #66 chuyển lên #24, Leica_M8 từ #43 sang #58. Các mục cũ #24–42 tăng 1, #57–65 tăng 2, #67 thành #68; #1–23 và #44–56 giữ nguyên. Khi đối chiếu cài đặt cũ, ưu tiên **ID**, không chỉ nhìn số hoặc tên.

| # | Mã | Tên trong gói | ID |
|---:|---|---|---|
| 1 | `ST` | `ST` | `zve10m2-st` |
| 2 | `VV` | `VV` | `zve10m2-vv` |
| 3 | `VV2` | `VV2` | `zve10m2-vv2` |
| 4 | `NT` | `NT` | `zve10m2-nt` |
| 5 | `PT` | `PT` | `zve10m2-pt` |
| 6 | `FL` | `FL` | `zve10m2-fl` |
| 7 | `FL2` | `FL2` | `zve10m2-fl2` |
| 8 | `FL3` | `FL3` | `zve10m2-fl3` |
| 9 | `IN` | `IN` | `zve10m2-in` |
| 10 | `SH` | `SH` | `zve10m2-sh` |
| 11 | `BW` | `BW` | `zve10m2-bw` |
| 12 | `SE` | `SE` | `zve10m2-se` |
| 13 | `PRV` | `Provia` | `fuji-provia` |
| 14 | `VLV` | `Velvia` | `fuji-velvia` |
| 15 | `AST` | `Astia` | `fuji-astia` |
| 16 | `CC` | `ClassicChrome` | `fuji-cc` |
| 17 | `PNS` | `ProNegStd` | `fuji-pnstd` |
| 18 | `PNH` | `ProNegHi` | `fuji-pnhi` |
| 19 | `ET` | `Eterna` | `fuji-eterna` |
| 20 | `RA` | `RealaAce` | `fuji-reala` |
| 21 | `NC` | `ClassicNeg` | `fuji-nc` |
| 22 | `NN` | `NostalgicNeg` | `fuji-nn` |
| 23 | `EBB` | `BleachBypass` | `fuji-ebb` |
| 24 | `ACROS` | `Acros` | `fuji-acros` |
| 25 | `GRS` | `GR_Standard` | `ricoh-gr-std` |
| 26 | `GRV` | `GR_Vivid` | `ricoh-gr-vivid` |
| 27 | `GR+` | `GR_Positive` | `ricoh-gr-pos` |
| 28 | `GR-` | `GR_Negative` | `ricoh-gr-neg` |
| 29 | `GRM` | `GR_Monotone` | `ricoh-gr-mono` |
| 30 | `GRMS` | `GR_SoftMono` | `ricoh-gr-smono` |
| 31 | `GRMH` | `GR_HardMono` | `ricoh-gr-hmono` |
| 32 | `G9N` | `G9_ClassicNeo` | `g9m2-classic-neo` |
| 33 | `G9LM` | `G9_LeicaMono` | `g9m2-leica-mono` |
| 34 | `G9MD` | `G9_MonoD` | `g9m2-mono-d` |
| 35 | `G9MS` | `G9_MonoS` | `g9m2-mono-s` |
| 36 | `CD2` | `G9_CineD2` | `g9m2-cine-d2` |
| 37 | `CV2` | `G9_CineV2` | `g9m2-cine-v2` |
| 38 | `FLT` | `G9_Flat` | `g9m2-flat` |
| 39 | `PXB` | `PX_Bright` | `pentax-bright` |
| 40 | `PXL` | `PX_Landscape` | `pentax-landscape` |
| 41 | `PXN` | `PX_Natural` | `pentax-natural` |
| 42 | `PXP` | `PX_Portrait` | `pentax-portrait` |
| 43 | `PXV` | `PX_Vibrant` | `pentax-vibrant` |
| 44 | `Neutral` | `Neutral` | `arri-neutral` |
| 45 | `Bleach` | `Bleach` | `arri-bleach` |
| 46 | `Eastman` | `Eastman` | `arri-eastman` |
| 47 | `EastRM` | `EastmanRM` | `arri-eastmanrm` |
| 48 | `Eterna` | `Eterna` | `arri-eterna` |
| 49 | `IceBlue` | `IceBlue` | `arri-iceblue` |
| 50 | `Jamaica` | `Jamaica` | `arri-jamaica` |
| 51 | `Tungstn` | `Tungsten` | `arri-tungsten` |
| 52 | `Vision` | `Vision` | `arri-vision` |
| 53 | `VisTeal` | `VisionTeal` | `arri-visionteal` |
| 54 | `Hassel` | `Hasselblad` | `hasselblad-natural` |
| 55 | `HNCS+` | `HNCS_X2D` | `hasselblad-x2d` |
| 56 | `HNCS` | `HNCS` | `hasselblad-hncsf` |
| 57 | `THNCS` | `THNCS` | `hasselblad-thncs` |
| 58 | `M8` | `Leica_M8` | `leica-m8` |
| 59 | `L-Cls` | `Leica_Classic` | `leica-classic` |
| 60 | `L-Nat` | `Leica_Natural` | `leica-natural` |
| 61 | `RED-S` | `RED_IPP2Soft` | `red-ipp2-soft` |
| 62 | `RED-F` | `RED_FilmBias` | `red-filmbias` |
| 63 | `RED-B` | `RED_Bleach` | `red-bleach` |
| 64 | `RED-O` | `RED_Offset` | `red-offset` |
| 65 | `RED-BW` | `RED_Achromic` | `red-achromic` |
| 66 | `2383` | `Kodak_2383` | `cineon-2383` |
| 67 | `3513` | `Fuji_3513DI` | `cineon-3513` |
| 68 | `NLog` | `Nikon_NLog` | `nikon-nlog709` |
