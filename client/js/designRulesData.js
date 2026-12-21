/**
 * =============================================================================
 * ADVISION AI - DESIGN RULES DATA (GENERATED FILE - DO NOT EDIT)
 * =============================================================================
 * File nay duoc sinh tu dong boi scripts/export_design_rules_js.py
 * Nguon du lieu duy nhat: data/design_rules.json (Knowledge Base v2)
 * Schema: principle -> metric -> checklist -> anti-pattern -> vi du
 *          -> audit hint -> remediation -> nguon trich dan.
 * =============================================================================
 */

window.DESIGN_RULES_DATA = {
  "rulebook_version": "2.0",
  "schema": "advision-rulebook/v2",
  "generated_source": "AdVision Grounded Knowledge Base — distilled from 16 research PDFs",
  "categories": {
    "layout_composition": {
      "label_vi": "Bố cục & Hệ thống lưới",
      "order": 1
    },
    "color_contrast": {
      "label_vi": "Màu sắc & Tương phản",
      "order": 2
    },
    "typography": {
      "label_vi": "Chữ & Phân cấp thị giác",
      "order": 3
    },
    "cta_optimization": {
      "label_vi": "CTA & Chuyển đổi",
      "order": 4
    },
    "branding": {
      "label_vi": "Nhận diện thương hiệu",
      "order": 5
    },
    "visual_assets": {
      "label_vi": "Hình ảnh & Đồ họa",
      "order": 6
    }
  },
  "rules": [
    {
      "rule_id": "layout_rule_of_thirds",
      "category": "layout_composition",
      "title": "Quy tắc một phần ba trong bố cục thị giác",
      "principle": "Mắt người quan sát tự nhiên quét theo đường chéo/lưới 3x3; đặt điểm nhấn tại giao điểm tạo cân bằng thị giác.",
      "description": "Chia khu vực thiết kế thành lưới 3x3 gồm 9 ô vuông bằng nhau bằng 2 đường ngang và 2 đường dọc. Đặt điểm nhấn chính (focal point) của hình ảnh hoặc thông điệp quảng cáo tại hoặc gần các giao điểm lưới để tạo độ cân bằng thị giác tự nhiên.",
      "threshold": "Lưới 3x3; focal point nằm trên hoặc gần 1 trong 4 giao điểm lưới (sai số chấp nhận ~1/6 chiều rộng ô)",
      "metric": {
        "kind": "position",
        "spec": "focal_point ∈ 4 giao điểm lưới 3x3 (±1/6 ô)",
        "unit": "grid_intersection"
      },
      "severity": "critical",
      "checklist": [
        "Đã xác định được 1 focal point duy nhất của banner (sản phẩm/chủ thể/thông điệp chính)",
        "Focal point nằm tại hoặc gần giao điểm lưới 3x3, không đặt chính giữa trừ khi bố cục đối xứng có chủ đích",
        "Các yếu tố còn lại được sắp xếp để hỗ trợ, không cạnh tranh với focal point"
      ],
      "anti_patterns": [
        "Đặt chủ thể ngay giữa khung một cách mặc định (composition 'dead center' không chủ đích)",
        "Nhiều điểm nhấn ngang nhau khiến mắt không biết nhìn vào đâu trước"
      ],
      "examples": [
        {
          "context": "Banner F&B 1:1",
          "good": "Ly trà sữa đặt tại giao điểm trên-trái, CTA ở giao điểm dưới-phải",
          "bad": "Sản phẩm đặt giữa banner, chữ dàn đều 4 góc"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "telemetry.saliency.focalX",
          "telemetry.saliency.focalY",
          "telemetry.saliency.ruleOfThirdsAligned"
        ],
        "local_audit_check_ids": [
          "saliency_rule_of_thirds"
        ],
        "detectable_locally": true
      },
      "remediation": "Kéo chủ thể/thông điệp chính về giao điểm lưới gần nhất; nếu ảnh đã chụp sẵn thì dùng crop/đối xứng để tái bố cục.",
      "impact": "Tối ưu đường quét mắt tự nhiên, tăng khả năng ghi nhớ vị trí thông điệp chính.",
      "source_book": "The Graphic Design Book- A Comprehensive Guide for Beginners.pdf",
      "source_location": "Section 2 Fundamentals — The Rule of Thirds (tr.32-34)",
      "aliases": [],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "layout_3x4_grid_partition",
      "category": "layout_composition",
      "title": "Cấu trúc lưới 3x4 và các phương án phân chia bố cục",
      "principle": "Lưới ô vuông là khung xương vô hình giúp phân bổ nội dung có trật tự; lưới càng đơn giản càng dễ áp dụng cho banner quảng cáo.",
      "description": "Sử dụng hệ thống lưới cơ sở 3 cột x 4 hàng với 892 phương án phân chia duy nhất (unique partitions) để tổ chức các khối nội dung, tiêu đề và hình ảnh trên trang hoặc màn hình quảng cáo.",
      "threshold": "Lưới 3 x 4 (12 ô cơ sở, 892 biến thể phân chia cấu trúc)",
      "metric": {
        "kind": "grid",
        "spec": "3 cols x 4 rows; mỗi element chiếm 1+ ô liền kề",
        "unit": "cells"
      },
      "severity": "moderate",
      "checklist": [
        "Các khối nội dung (headline, subhead, visual, CTA) đều bám vào ranh giới ô lưới",
        "Mỗi ô lưới chỉ chứa 1 nhóm thông tin — không nhồi nhiều ý vào cùng một ô",
        "Có ít nhất 1 vùng negative space chủ động (ô để trống)"
      ],
      "anti_patterns": [
        "Các element đặt lệch lưới tự do không căn cứ, gây cảm giác 'rải rác'",
        "Nhồi toàn bộ 4-5 khối nội dung vào banner nhỏ khiến mỗi khối chỉ còn vài chữ"
      ],
      "examples": [
        {
          "context": "Banner dọc 9:16",
          "good": "Hàng trên: visual chiếm 2x2 ô; hàng dưới: headline 3 ô + CTA 1 ô",
          "bad": "Ảnh nền full-bleed, chữ và nút đặt tùy ý không theo hàng/cột nào"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "ratioKey",
          "dimensions"
        ],
        "local_audit_check_ids": [
          "platform_aspect_ratio"
        ],
        "detectable_locally": false
      },
      "remediation": "Vẽ lưới 3x4 lên bản nháp, snap các element vào ô; lược bớt nội dung thay vì thu nhỏ chữ.",
      "impact": "Tạo cấu trúc trật tự, nhất quán; não bộ dễ phân loại thông tin, giảm tải nhận thức.",
      "source_book": "Designing for Clarity.pdf",
      "source_location": "Layout — 3x4 grid & The 892 unique ways to partition a 3x4 grid (tr.52-53, 60)",
      "aliases": [],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "layout_golden_ratio_section",
      "category": "layout_composition",
      "title": "Tỷ lệ vàng trong phân chia không gian thiết kế",
      "principle": "Tỷ lệ 1:1.618 là chuẩn mực toán học được dùng hàng thế kỷ để chia không gian hài hòa; áp dụng cho tỷ lệ khung, vùng nội dung và khoảng trắng.",
      "description": "Áp dụng tỷ lệ hằng số vàng (Golden Ratio ~ 1 : 1.618, phi ≈ 1.618) để tính toán tỷ lệ khung hình, kích thước tỷ lệ giữa các phần tử và xác định độ rộng của vùng nội dung so với khoảng trắng bao quanh. Lưu ý: nghiên cứu thực nghiệm cho thấy người dùng không nhất thiết cảm nhận trang sách theo tỷ lệ vàng — đây là nguyên tắc tham khảo, không phải luật cứng.",
      "threshold": "Tỷ lệ 1 : 1.618 (a:b = b:(a+b)); có thể dùng bội số 1.62 để chia vùng",
      "metric": {
        "kind": "ratio",
        "spec": "phi = 1.6180339…; vùng chính : vùng phụ ≈ 1.618",
        "unit": "ratio"
      },
      "severity": "moderate",
      "checklist": [
        "Tỷ lệ giữa vùng hình ảnh chủ đạo và vùng chữ/CTA xấp xỉ 1.618 (hoặc bội số của nó)",
        "Khi chia đôi khung, phần lớn hơn chứa thông điệp chính",
        "Không áp dụng máy móc khi phá vỡ nó làm bố cục rõ ràng hơn"
      ],
      "anti_patterns": [
        "Chia đôi banner đúng 50/50 giữa ảnh và chữ một cách cứng nhắc",
        "Dùng tỷ lệ vàng cho mọi thứ đến mức bố cục trở nên gượng ép"
      ],
      "examples": [
        {
          "context": "Banner web 728x90",
          "good": "Vùng sản phẩm ~62% chiều rộng, vùng copy+CTA ~38%",
          "bad": "Ảnh và chữ mỗi thứ đúng 50% chiều ngang"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "dimensions",
          "ratioKey"
        ],
        "local_audit_check_ids": [
          "platform_aspect_ratio"
        ],
        "detectable_locally": false
      },
      "remediation": "Đo tỷ lệ vùng ảnh:vùng chữ; điều chỉnh crop/padding để tiến gần 1.618 thay vì 1:1.",
      "impact": "Mang lại sự hài hòa toán học chuẩn mực, cảm giác dễ chịu và thẩm mỹ cao.",
      "source_book": "Graphic Design and Print Production Fundamentals.pdf",
      "source_location": "Chapter 3.4 — Types of Grids / The Golden Section (tr.75-76); tham chiếu nghiên cứu phản biện: Graphic Design.pdf tr.32-33",
      "aliases": [],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "layout_hang_lines_rule",
      "category": "layout_composition",
      "title": "Quy tắc đường treo nằm ngang (Hang Lines)",
      "principle": "Chia mặt phẳng theo chiều ngang thành các band để phân định rõ vùng hình ảnh và vùng văn bản.",
      "description": "Chia mặt phẳng thiết kế theo chiều ngang thành 3 phần bằng nhau để tạo các đường treo (hang lines). Quy tắc này giúp cố định và phân định ranh giới riêng biệt giữa vùng dành cho hình ảnh và vùng dành cho các khối văn bản.",
      "threshold": "Phân chia mặt phẳng ngang thành 3 phần bằng nhau (rule of thirds theo chiều ngang)",
      "metric": {
        "kind": "band",
        "spec": "2 đường ngang tại 1/3 và 2/3 chiều cao",
        "unit": "fraction"
      },
      "severity": "moderate",
      "checklist": [
        "Ranh giới giữa vùng visual và vùng text nằm gần 1/3 hoặc 2/3 chiều cao khung",
        "Không để chữ đè lên ranh giới hang line một cách tùy tiện",
        "Mỗi band có vai trò rõ: visual / headline / supporting hoặc CTA"
      ],
      "anti_patterns": [
        "Ảnh và chữ trộn lẫn không có ranh giới ngang nào",
        "Chia ngang quá nhiều band nhỏ khiến banner rối"
      ],
      "examples": [
        {
          "context": "Banner 16:9",
          "good": "Band trên 2/3: ảnh sản phẩm; band dưới 1/3: headline + CTA",
          "bad": "Chữ đặt chồng lên sản phẩm ở nhiều độ cao khác nhau"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [],
        "local_audit_check_ids": [],
        "detectable_locally": false
      },
      "remediation": "Kẻ 2 đường ngang tại 1/3–2/3 chiều cao, snap vùng ảnh và vùng chữ vào hai phía ranh giới.",
      "impact": "Cố định yếu tố thị giác theo nhịp điệu, tăng trật tự và trải nghiệm đọc.",
      "source_book": "Graphic Design and Print Production Fundamentals.pdf",
      "source_location": "Chapter 3.4 — Hang Lines (tr.77-78)",
      "aliases": [],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "layout_single_vs_multicolumn_grid",
      "category": "layout_composition",
      "title": "Phân bổ lưới đơn cột và đa cột theo độ phức tạp nội dung",
      "principle": "Độ phức tạp của nội dung quyết định cấu trúc lưới: đơn giản → 1 cột; phức hợp → đa cột.",
      "description": "Áp dụng lưới 1 cột đối với thông điệp đơn giản; đối với quảng cáo phức tạp hợp nhất nhiều hình ảnh và văn bản, bắt buộc sử dụng lưới đa cột (multi-column) để phân vùng các cấp bậc thông tin. Cột càng nhiều càng linh hoạt, cho phép element span nhiều cột.",
      "threshold": "1 cột cho nội dung đơn giản; ≥ 2-4 cột cho bố cục phức tạp hợp nhất văn bản & hình ảnh",
      "metric": {
        "kind": "grid",
        "spec": "cols = 1 (simple) | 2-4 (complex); elements span theo zone",
        "unit": "columns"
      },
      "severity": "moderate",
      "checklist": [
        "Quảng cáo 1 thông điệp duy nhất dùng bố cục 1 trục/1 cột dọc",
        "Quảng cáo có ≥2 nhóm nội dung (visual + copy + CTA) dùng phân vùng rõ ràng",
        "Không trộn nội dung phức tạp vào bố cục đơn giản làm mất phân cấp"
      ],
      "anti_patterns": [
        "Banner có 3-4 thông điệp nhưng chỉ xếp dọc 1 cột → phải đọc lâu, mất focal point",
        "Dùng lưới đa cột cho banner chỉ có 1 thông điệp → phân mảnh không cần thiết"
      ],
      "examples": [
        {
          "context": "Banner khuyến mãi F&B",
          "good": "2 cột: trái ảnh món ăn, phải headline+giá+CTA",
          "bad": "Toàn bộ chữ xếp thành 1 cột dọc chật chội trên nền ảnh"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [],
        "local_audit_check_ids": [],
        "detectable_locally": false
      },
      "remediation": "Đếm số nhóm nội dung; nếu >2 nhóm thì chuyển sang bố cục 2 cột/ngang thay vì xếp chồng dọc.",
      "impact": "Tăng tính linh hoạt phối hợp, phân rõ vùng ảnh/văn bản, tránh rối mắt.",
      "source_book": "Graphic Design and Print Production Fundamentals.pdf",
      "source_location": "Chapter 3.4 — Single-Column & Multi-Column Grid (tr.76-77)",
      "aliases": [],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "layout_modular_grid_consistency",
      "category": "layout_composition",
      "title": "Hệ thống lưới module cố định vị trí thông tin",
      "principle": "Module lưới giống ô nhạc: anchor mọi element vào nhịp chung để bố cục nhất quán giữa các biến thể.",
      "description": "Sử dụng lưới ô module (modular grid) với các module giống hệt nhau được tạo bởi chia đều ngang/dọc không gian thiết kế. Các module neo layout element và typography vào một nhịp chung (baseline grid). Nhất quán margin và cột tạo cấu trúc nền thống nhất cho nhiều trang/banners cùng chiến dịch.",
      "threshold": "Module đồng nhất; baseline grid = leading của text block; margin/gutter cố định trong toàn chiến dịch",
      "metric": {
        "kind": "grid",
        "spec": "uniform modules + baseline grid anchored to leading",
        "unit": "grid"
      },
      "severity": "critical",
      "checklist": [
        "Tất cả banner trong cùng chiến dịch dùng chung vị trí logo, headline, CTA",
        "Các edge của element bám vào module/baseline grid",
        "Khoảng cách giữa các nhóm element đồng nhất (rhythm)"
      ],
      "anti_patterns": [
        "Mỗi banner một bố cục khác nhau → mất nhận diện chiến dịch",
        "Element đặt 'gần đúng' nhưng lệch module vài pixel → trông cẩu thả"
      ],
      "examples": [
        {
          "context": "Chuỗi banner Shopee sale",
          "good": "Logo luôn góc trái-trên, CTA luôn góc phải-dưới trên mọi size",
          "bad": "Mỗi size một vị trí logo/CTA khác nhau"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [],
        "local_audit_check_ids": [],
        "detectable_locally": false
      },
      "remediation": "Định nghĩa safe zones cố định (logo zone, headline zone, CTA zone) rồi áp cho mọi biến thể.",
      "impact": "Tạo nhất quán giữa các biến thể, dẫn dắt hierarchy, tăng nhận diện chiến dịch.",
      "source_book": "Graphic Design and Print Production Fundamentals.pdf",
      "source_location": "Chapter 3.4 — Modular Grid & Baseline Grid (tr.78-79)",
      "aliases": [],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "layout_gestalt_grouping_proximity",
      "category": "layout_composition",
      "title": "Nguyên lý Gestalt: Proximity & Figure/Ground trong nhóm nội dung",
      "principle": "Não bộ tự động gom các element gần nhau thành một nhóm; khoảng cách chính là tín hiệu quan hệ.",
      "description": "Áp dụng 6 nguyên lý Gestalt (similarity, continuation, closure, proximity, figure/ground, symmetry) trong đó proximity là quan trọng nhất cho layout quảng cáo: các element gần nhau được hiểu là liên quan, element xa nhau được hiểu là tách biệt. Tương tự, figure/ground xác định đâu là chủ thể được nhìn trước.",
      "threshold": "Khoảng cách trong nhóm < khoảng cách giữa các nhóm (tỷ lệ ~1:2 hoặc rõ rệt hơn); 1 figure dominant trên ground",
      "metric": {
        "kind": "spacing",
        "spec": "intra-group gap < inter-group gap; single dominant figure",
        "unit": "px_ratio"
      },
      "severity": "moderate",
      "checklist": [
        "Mỗi nhóm nội dung (vd: logo+headline) có khoảng cách trong nhỏ hơn khoảng cách ra ngoài",
        "Chỉ có 1 figure dominant rõ ràng trên nền",
        "Các element cùng nhóm có thuộc tính thị giác tương đồng (màu/shape/kích thước)"
      ],
      "anti_patterns": [
        "Khoảng cách đều nhau giữa mọi element → mắt không biết cái gì thuộc về cái gì",
        "Nhiều figure cùng 'nói' to → không có điểm dừng mắt"
      ],
      "examples": [
        {
          "context": "Banner mỹ phẩm",
          "good": "Logo+tagline nhóm sát nhau góc trái, CTA tách riêng góc phải",
          "bad": "5 element rải đều với khoảng cách y hệt nhau"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [],
        "local_audit_check_ids": [],
        "detectable_locally": false
      },
      "remediation": "Tăng khoảng cách giữa các nhóm gấp ~2 lần khoảng cách trong nhóm; giảm số figure cạnh tranh.",
      "impact": "Giảm tải nhận thức, người xem phân loại thông tin tức thì.",
      "source_book": "Graphic Design and Print Production Fundamentals.pdf",
      "source_location": "Chapter 3.3 — Gestalt Principles (tr.63-67); Designing for Clarity.pdf tr.45-46",
      "aliases": [],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "color_schopenhauer_area_balance",
      "category": "color_contrast",
      "title": "Tỷ lệ diện tích cân bằng độ sáng màu sắc Schopenhauer",
      "principle": "Mắt tìm trạng thái nghỉ khi cường độ sáng phản xạ của các màu trong khung cân bằng; màu sáng (vàng) cần diện tích nhỏ hơn màu tối (tím) theo tỷ lệ nghịch với độ sáng.",
      "description": "Để đạt cân bằng thị giác tự nhiên giữa các màu thuần độ, diện tích hiển thị của từng cặp màu tương phản phải tỷ lệ nghịch với chỉ số phản xạ ánh sáng: Vàng=9, Cam=8, Đỏ=6, Lục=6, Lam=4, Tím=3 (tổng 36). Cụ thể diện tích Tím : Vàng = 3 : 1; Lam : Cam = 2 : 1; Đỏ : Lục = 1 : 1. Mỗi cặp bổ túc chiếm 1/3 vòng tròn màu (tổng 12/36).",
      "threshold": "Tỷ lệ diện tích: Tím/Vàng = 3:1, Lam/Cam = 2:1, Đỏ/Lục = 1:1",
      "metric": {
        "kind": "area_ratio",
        "spec": "area(colorA)/area(colorB) ≈ reflectance(B)/reflectance(A); cặp bổ túc tổng = 12",
        "unit": "ratio"
      },
      "severity": "critical",
      "checklist": [
        "Nếu dùng cặp màu bổ túc tương phản mạnh (vd tím-vàng), màu tối chiếm diện tích lớn hơn màu sáng theo tỷ lệ Schopenhauer",
        "Không để màu vàng/da cam rực chiếm >50% diện tích khi đi kèm tím/xanh đậm",
        "Các cặp bổ túc trong cùng banner có tổng 'trọng số sáng' cân bằng"
      ],
      "anti_patterns": [
        "Nền vàng chanh toàn khung + chữ tím nhỏ → chói, mất cân bằng sinh lý",
        "Cam+Xanh dương diện tích bằng nhau → cam lấn lướt vì độ sáng gấp đôi"
      ],
      "examples": [
        {
          "context": "Banner thời trang",
          "good": "Nền tím đậm 60% + điểm nhấn vàng 15% + trắng 25%",
          "bad": "Nền vàng 70% + chi tiết tím 10% → tím chìm, vàng chói"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "telemetry.palette.primary.percent",
          "telemetry.palette.secondary.percent",
          "telemetry.palette.accent.percent"
        ],
        "local_audit_check_ids": [
          "palette_60_30_10"
        ],
        "detectable_locally": true
      },
      "remediation": "Giảm diện tích màu sáng/rực, tăng màu tối; hoặc đổi cặp màu sang analogous cùng nhiệt độ.",
      "impact": "Đảm bảo cân bằng sinh lý cho mắt, ngăn màu sáng lấn lướt màu tối.",
      "source_book": "Understanding Color- An Introduction for Designers.pdf",
      "source_location": "Chapter 7 — Schopenhauer's Circle of Color Harmony (tr.142-144)",
      "aliases": [
        "color_schopenhauer_light_balance",
        "color_luminosity_ratio_schopenhauer"
      ],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "color_rgb_additive_8bit",
      "category": "color_contrast",
      "title": "Không gian màu RGB 8-bit cho quảng cáo kỹ thuật số",
      "principle": "Màn hình phát quang trộn ánh sáng (additive): RGB 0-255 mỗi kênh; sai không gian màu làm màu 'đục' (muddy).",
      "description": "Thiết kế quảng cáo hiển thị trên màn hình kỹ thuật số (TV, Web, Mobile) bắt buộc sử dụng hệ màu cộng RGB với dải giá trị 0-255 cho mỗi kênh 8-bit. Trộn đủ 3 kênh = trắng; tắt hết = đen. Tuyệt đối không dùng hệ CMYK cho quảng cáo số để tránh màu bị đục.",
      "threshold": "Kênh màu 8-bit (dải 0-255/kênh), RGB Mode",
      "metric": {
        "kind": "color_space",
        "spec": "R,G,B ∈ [0,255] integer; additive mixing",
        "unit": "8bit_channel"
      },
      "severity": "critical",
      "checklist": [
        "File thiết kế quảng cáo số được xuất ở chế độ RGB/sRGB",
        "Màu thương hiệu kiểm tra lại trên nền trắng và nền tối trước khi chạy ads",
        "Không xuất file CMYK rồi up lên nền tảng số"
      ],
      "anti_patterns": [
        "Logo vàng 'chết' khi đăng Facebook vì file thiết kế ở CMYK",
        "Màu neon rực trên màn hình thiết kế nhưng xám đục trên điện thoại thật"
      ],
      "examples": [
        {
          "context": "Banner Shopee",
          "good": "Export PNG/sRGB, kiểm tra trên điện thoại thật",
          "bad": "Export CMYK từ file in ấn rồi đăng web"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [],
        "local_audit_check_ids": [],
        "detectable_locally": false
      },
      "remediation": "Chuyển profile sang sRGB, export lại PNG/JPG chất lượng cao, kiểm tra trên thiết bị thật.",
      "impact": "Đảm bảo độ rực rỡ và chính xác màu thương hiệu trên thiết bị phát quang.",
      "source_book": "The Graphic Design Book- A Comprehensive Guide for Beginners.pdf",
      "source_location": "Section 5 — RGB: The Additive Colour Mixing Model (tr.107-108); Understanding Color.pdf — RGB display mode",
      "aliases": [
        "color_rgb_space_8bit_depth",
        "color_rgb_gamut_range"
      ],
      "applies_to": [
        "digital",
        "all"
      ]
    },
    {
      "rule_id": "color_cmyk_subtractive_print",
      "category": "color_contrast",
      "title": "Quy chuẩn thang màu trừ CMYK cho ấn phẩm in ấn",
      "principle": "Vật liệu hấp thụ ánh sáng (subtractive): CMYK 0-100% mỗi kênh mực; in ấn sai model làm màu lệch hoàn toàn.",
      "description": "Các ấn phẩm quảng cáo in ấn thực tế (Poster, Billboard, Packaging) bắt buộc sử dụng hệ màu trừ CMYK tính theo phần trăm 0-100% cho từng mực in (Cyan, Magenta, Yellow, Key/Black). In thực tế dùng halftone dots ở các mật độ khác nhau để tạo hàng trăm màu từ 4 mực nền.",
      "threshold": "Thang đo 0% - 100% cho mỗi kênh C, M, Y, K",
      "metric": {
        "kind": "color_space",
        "spec": "C,M,Y,K ∈ [0,100]%; subtractive; K=100 → đen",
        "unit": "percent"
      },
      "severity": "critical",
      "checklist": [
        "File in chuyển sang CMYK + đúng profile nhà in trước khi xuất",
        "Tổng mực (total ink coverage) không vượt giới hạn của nhà in",
        "Có bản proof in thử trước khi chạy số lượng lớn"
      ],
      "anti_patterns": [
        "Dùng file RGB in offset → màu lệch, chữ có thể bị nhiễu",
        "Tổng lượng mực >300-320% gây lem, khô chậm, sai màu"
      ],
      "examples": [
        {
          "context": "Poster khai trương",
          "good": "CMYK profile nhà in + proof ký duyệt",
          "bad": "In thẳng file RGB thiết kế màn hình"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [],
        "local_audit_check_ids": [],
        "detectable_locally": false
      },
      "remediation": "Chuyển CMYK theo profile nhà in, giới hạn total ink coverage, in proof.",
      "impact": "Tránh sai lệch màu giữa màn hình và bản in, giảm lãng phí chi phí in ấn.",
      "source_book": "Understanding Color- An Introduction for Designers.pdf",
      "source_location": "Chapter 9 — Process Colors / CMYK printing (tr.178+); The Graphic Design Book.pdf tr.108-109",
      "aliases": [
        "color_cmyk_scale_print"
      ],
      "applies_to": [
        "print"
      ]
    },
    {
      "rule_id": "color_black_shading_increment",
      "category": "color_contrast",
      "title": "Quy tắc giảm độ thuần màu bằng bước tăng sắc đen",
      "principle": "Độ rực của màu thuần giảm dần có hệ thống khi thêm đen theo nấc chuẩn — kiểm soát tone mà không phá cấu trúc màu.",
      "description": "Mức độ rực rỡ của một màu thuần (pure color) được làm dịu hoặc tạo độ trầm (shaded) bằng cách bổ sung thêm sắc đen (Black/K) theo từng nấc tỷ lệ chuẩn 6%.",
      "threshold": "Bước điều chỉnh 6% sắc đen (6% increments)",
      "metric": {
        "kind": "increment",
        "spec": "ΔK = 6% mỗi nấc shade",
        "unit": "percent"
      },
      "severity": "suggestion",
      "checklist": [
        "Khi cần tông màu trầm hơn của cùng một hue, dùng các nấc shade cách đều ~6% đen",
        "Không trộn đen tùy ý tạo ra các tông lệch hue (muddy)",
        "Giữ hue gốc ổn định qua các nấc shade/tint"
      ],
      "anti_patterns": [
        "Thêm đen một lượng lớn một lần → màu xám bùn, mất sắc độ",
        "Dùng opacity đen tùy ý trên màu nền → các tông không nhất quán giữa các banner"
      ],
      "examples": [
        {
          "context": "Chuỗi màu thương hiệu F&B",
          "good": "Cam thuần → cam +6%K → +12%K → +18%K đồng nhất",
          "bad": "Mỗi banner một độ opacity đen khác nhau"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [],
        "local_audit_check_ids": [],
        "detectable_locally": false
      },
      "remediation": "Thiết lập scale màu theo nấc 6% đen thay vì chỉnh opacity ngẫu nhiên.",
      "impact": "Kiểm soát độ trầm màu tinh tế, tạo tông mượt mà không phá cấu trúc màu.",
      "source_book": "Understanding Color- An Introduction for Designers.pdf",
      "source_location": "Chapter 9 — Process Colors Act as Filters (tr.178)",
      "aliases": [],
      "applies_to": [
        "print",
        "all"
      ]
    },
    {
      "rule_id": "color_equilibrium_simultaneous_contrast",
      "category": "color_contrast",
      "title": "Cân bằng thị giác 3 màu gốc & Tương phản đồng thời",
      "principle": "Mắt đạt trạng thái nghỉ (equilibrium) khi cả 3 màu gốc hiện diện trong trường nhìn; một màu đơn lẻ khiến mắt 'tự sinh' màu bổ túc gây dịch màu nền (simultaneous contrast).",
      "description": "Trạng thái nghỉ ngơi của mắt đạt được khi cả 3 sắc độ màu gốc (Đỏ, Lục, Lam — hoặc Đỏ, Vàng, Lam) cùng hiện diện trong trường thị giác, kể cả dưới dạng hỗn hợp hoặc cặp bổ túc. Ngược lại, khi chỉ có một hue trong vùng nhìn, mắt tự động sinh màu bổ túc của nó như một 'vệt màu' lên các vùng trung tính gần đó (simultaneous contrast) — đây là lý do nền xám cạnh màu cam có thể ngả xanh.",
      "threshold": "Có mặt đủ 3 sắc gốc trong bố cục; màu trung tính (trắng/xám) đặt cạnh màu rực cần kiểm tra cast màu",
      "metric": {
        "kind": "color_balance",
        "spec": "≥3 primary hues present OR muted earth tones; neutral areas checked for hue cast",
        "unit": "hue_count"
      },
      "severity": "critical",
      "checklist": [
        "Bố cục có đủ dải màu (ấm + lạnh hoặc đủ bộ ba gốc) thay vì chỉ 1-2 hue đơn điệu",
        "Vùng chữ/nút CTA trên nền trung tính không bị 'nhuộm' màu lạ do tương phản đồng thời",
        "Các màu rực (saturated) không chiếm diện tích lớn gây mỏi mắt"
      ],
      "anti_patterns": [
        "Toàn banner một màu cam rực → mắt mỏi, nền trắng ngả xanh khó chịu",
        "Chữ trắng trên nền pastel có cast màu → tương phản thực tế thấp hơn cảm giác"
      ],
      "examples": [
        {
          "context": "Banner đồ uống",
          "good": "Nền xanh lạnh + sản phẩm cam ấm + chữ trắng kiểm soát cast",
          "bad": "Nền trắng + toàn chữ cam neon → nền ngả xanh, cam chói"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "telemetry.wcag.contrastRatio",
          "telemetry.environment.warmth",
          "telemetry.palette"
        ],
        "local_audit_check_ids": [
          "wcag_contrast",
          "brightness_warmth"
        ],
        "detectable_locally": true
      },
      "remediation": "Thêm màu bổ sung cho đủ bộ ba; giảm saturation vùng lớn; test màu chữ trên nền thật.",
      "impact": "Giảm mỏi mắt, giữ chân ánh nhìn lâu hơn, màu trung tính hiển thị đúng.",
      "source_book": "Understanding Color- An Introduction for Designers.pdf",
      "source_location": "Chapter 5 — Equilibrium & Simultaneous Contrast (tr.97-100)",
      "aliases": [
        "color_simultaneous_contrast_balance"
      ],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "color_foreground_background_contrast",
      "category": "color_contrast",
      "title": "Tương phản tiền cảnh - hậu cảnh cho khả năng đọc",
      "principle": "Chữ và element tương tác phải tách biệt rõ khỏi nền bằng chênh lệch value/saturation; tương phản yếu = không đọc được.",
      "description": "Contrast trong thiết kế là sự khác biệt giữa các yếu tố: sáng/tối, to/nhỏ, đậm/nhạt. Đặc biệt với chữ và nút CTA, cần tương phản rõ giữa màu chữ/nút và nền để não bộ nhận diện ngay cấp bậc và điểm tương tác. 'Khi mọi thứ đều nổi bật thì không gì nổi bật' — chỉ element quan trọng mới được đẩy contrast cao.",
      "threshold": "Chữ body: tương phản ≥ 4.5:1 (WCAG AA); chữ lớn/nút CTA: ≥ 3:1; cấm chữ cùng hue với nền chỉ khác nhẹ",
      "metric": {
        "kind": "contrast_ratio",
        "spec": "WCAG ratio ≥ 4.5 (text) / ≥ 3.0 (large/UI)",
        "unit": "ratio"
      },
      "severity": "critical",
      "checklist": [
        "Tương phản chữ-nền đo được ≥ 4.5:1 cho chữ nhỏ, ≥ 3:1 cho chữ lớn/nút",
        "CTA có contrast cao hơn rõ rệt so với phần còn lại của banner",
        "Không dùng màu chữ 'gần giống' màu nền (cùng hue, khác nhẹ saturation)"
      ],
      "anti_patterns": [
        "Chữ vàng nhạt trên nền kem — cùng họ màu, contrast thấp",
        "Nút CTA cùng màu với sản phẩm chủ đạo → chìm vào nền",
        "Nhiều vùng cùng contrast cao → loạn, không còn điểm nhấn"
      ],
      "examples": [
        {
          "context": "Banner thời trang tối giản",
          "good": "Nền kem #FAF5EF + nút CTA đen #1F1E1D (contrast ~15:1)",
          "bad": "Nền trắng + nút xám nhạt #CCCCCC + chữ trắng"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "telemetry.wcag.contrastRatio",
          "telemetry.wcag.passed",
          "telemetry.wcag.verdict"
        ],
        "local_audit_check_ids": [
          "wcag_contrast"
        ],
        "detectable_locally": true
      },
      "remediation": "Đo contrast thực tế, đẩy CTA sang màu bù/trung tính tương phản cao, thêm viền hoặc đổ bóng nếu cần.",
      "impact": "Trực tiếp quyết định khả năng đọc và tỷ lệ nhấp; lỗi contrast là lỗi đo được rõ nhất.",
      "source_book": "Graphic Design.txt (Information Design) + Graphic Design and Print Production Fundamentals.pdf",
      "source_location": "Graphic Design.txt — Legibility of text (contrast fg/bg, tránh tonal fills); GDPF Chapter 3.3 — Contrast & Emphasis (tr.59-60)",
      "aliases": [],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "color_warm_cool_temperature",
      "category": "color_contrast",
      "title": "Nhiệt độ màu nóng - lạnh trong bố cục",
      "principle": "Màu nóng (đỏ-cam-vàng) gợi cảm giác tiến lại gần và năng lượng; màu lạnh (xanh lam-lục-tím) gợi cảm giác lùi xa và bình tĩnh.",
      "description": "Vành đai màu chia thành warm colours (đỏ → vàng) và cool colours (xanh lam → xanh lục → tím). Kết hợp ấm/lạnh cân bằng tạo không gian thị giác: chủ thể/CTA nên dùng màu nóng để 'tiến' về phía mắt, nền/hậu cảnh dùng màu lạnh để 'lùi' ra. Tương phản nhiệt độ cũng là một trục contrast mạnh.",
      "threshold": "Chủ thể/CTA ưu tiên warm; background ưu tiên cool hoặc neutral; tỷ lệ warm:cool theo mục tiêu cảm xúc",
      "metric": {
        "kind": "temperature",
        "spec": "warm hues (R-O-Y) trên figure/CTA; cool hues (B-G-V) trên ground",
        "unit": "hue_family"
      },
      "severity": "moderate",
      "checklist": [
        "Sản phẩm/CTA nổi bật nhờ nhiệt độ ấm tương phản với nền lạnh",
        "Không để toàn banner một nhiệt độ → phẳng, thiếu chiều sâu",
        "Lựa chọn nhiệt độ phù hợp tâm lý ngành hàng (F&B→ấm, tech→lạnh/trung tính)"
      ],
      "anti_patterns": [
        "Nền đỏ cam rực + CTA đỏ → CTA chìm vì cùng nhiệt độ",
        "Toàn bộ palette lạnh cho banner F&B bán cảm xúc → thiếu năng lượng"
      ],
      "examples": [
        {
          "context": "Banner cà phê",
          "good": "Nền nâu-đen lạnh trầm + ly cà phê và nút CTA cam ấm",
          "bad": "Toàn palette be-cream ấm nhạt → không có điểm nhấn nhiệt"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "telemetry.environment.warmth",
          "telemetry.environment.brightness",
          "telemetry.palette"
        ],
        "local_audit_check_ids": [
          "brightness_warmth",
          "palette_60_30_10"
        ],
        "detectable_locally": true
      },
      "remediation": "Đổi nền sang họ lạnh/trung tính hoặc đổi CTA sang họ ấm tương phản; kiểm tra warmth telemetry.",
      "impact": "Tạo chiều sâu thị giác, dẫn dắt điểm nhấn, truyền đúng tâm lý thương hiệu.",
      "source_book": "The Graphic Design Book- A Comprehensive Guide for Beginners.pdf",
      "source_location": "Section 5 — Warm and Cool Colours (tr.80); Understanding Color.pdf — color temperature",
      "aliases": [
        "color_warm_cool_temperature_contrast",
        "color_monochromatic_hierarchy"
      ],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "color_harmony_scheme_selection",
      "category": "color_contrast",
      "title": "Chọn hệ màu hài hòa theo mục đích (Monochromatic → Tetradic)",
      "principle": "Mọi bảng màu nên xuất phát từ một công thức harmony trên vòng màu; monochromatic an toàn nhất, complementary mạnh nhất nhưng cần kiểm soát diện tích.",
      "description": "Có 6 công thức harmony cơ bản: Monochromatic (1 hue + tint/shade — an toàn tuyệt đối), Analogous (3-4 màu kề nhau — hài hòa, chọn 1 màu chủ), Complementary (2 màu đối diện — contrast cao nhất), Split-complementary (1 màu + 2 màu kề bổ túc — cân bằng tốt), Triadic (tam giác đều — nổi bật, cần thận trọng), Tetradic (hình chữ nhật — phức tạp, cần 1 màu dominate). Quy tắc chung: 1 màu chủ đạo + các màu accent.",
      "threshold": "1 dominant color + 1-2 accent; tối đa 2-3 hue families có chủ đích; tránh 'rainbow' >4 hue không quan hệ",
      "metric": {
        "kind": "palette",
        "spec": "hue_families ≤ 3; dominant share ≥ 50%",
        "unit": "hue_count"
      },
      "severity": "moderate",
      "checklist": [
        "Xác định được công thức harmony đang dùng (hoặc monochromatic)",
        "Có 1 dominant color chiếm diện tích lớn nhất",
        "Màu accent chỉ dùng cho điểm nhấn (CTA, giá, badge)"
      ],
      "anti_patterns": [
        "4-5 màu không quan hệ trên vòng màu → cảm giác 'vỡ màu'",
        "Complementary full-saturation cho toàn banner → rung, mỏi mắt (xem color_equilibrium)"
      ],
      "examples": [
        {
          "context": "Banner mỹ phẩm Hàn",
          "good": "Monochromatic hồng + accent trắng/đen",
          "bad": "Hồng + xanh lá + vàng + tím + cam cùng lúc"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "telemetry.palette.primary",
          "telemetry.palette.secondary",
          "telemetry.palette.accent"
        ],
        "local_audit_check_ids": [
          "palette_60_30_10"
        ],
        "detectable_locally": true
      },
      "remediation": "Quy về 1 dominant + 1-2 accent; nếu đang dùng complementary thì giảm saturation 1 trong 2 màu.",
      "impact": "Palette có hệ thống truyền tải đúng cảm xúc, chuyên nghiệp và nhất quán.",
      "source_book": "The Graphic Design Book- A Comprehensive Guide for Beginners.pdf",
      "source_location": "Section 5 — Creating Colour Schemes (tr.84-95); Graphic Design.txt — Colour harmonies/chords",
      "aliases": [
        "color_monochromatic_hierarchy"
      ],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "typo_typeface_quantity_limit",
      "category": "typography",
      "title": "Giới hạn số lượng Typeface trong một thiết kế",
      "principle": "Quá nhiều kiểu chữ = hỗn loạn thị giác; quy tắc an toàn cho người mới là đúng 2 typeface: 1 serif + 1 sans serif.",
      "description": "Chỉ chọn tối đa 2 (hoặc không quá 3) font chữ cho toàn bộ dự án thiết kế: kết hợp 1 Serif (cho tiêu đề) và 1 Sans Serif (cho văn bản nội dung), hoặc ngược lại. Tuyệt đối không phối hợp quá nhiều kiểu chữ gây rối mắt. Trộn các typeface quá giống nhau trong cùng nhóm cũng gây cảm giác lạ.",
      "threshold": "Số lượng Typeface ≤ 2 (1 Serif + 1 Sans Serif); decorative/display chỉ dùng cho headline",
      "metric": {
        "kind": "count",
        "spec": "distinct_typefaces ≤ 2 (hard) / ≤ 3 (soft); display face chỉ ở headline",
        "unit": "count"
      },
      "severity": "critical",
      "checklist": [
        "Đếm số typeface khác nhau trong banner ≤ 2",
        "Phân vai rõ: 1 font cho headline/display, 1 font cho body/supporting",
        "Nếu dùng decorative font thì chỉ ở 1 vị trí tiêu đề"
      ],
      "anti_patterns": [
        "Mỗi dòng chữ một font khác nhau (headline script + subhead serif + body sans + CTA condensed + giá monospace)",
        "Dùng 2 font cùng nhóm serif trông gần giống nhau → vẫn rối"
      ],
      "examples": [
        {
          "context": "Banner F&B",
          "good": "Headline: serif đậm (Playfair); Body+CTA: sans (Inter)",
          "bad": "5 typeface khác nhau trong 1 banner 1080px"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "telemetry.textDensity.estimatedPercent"
        ],
        "local_audit_check_ids": [
          "text_density_meta20"
        ],
        "detectable_locally": false
      },
      "remediation": "Giữ 1 display font + 1 text font; chuyển các vai trò phụ về cùng text font với weight khác.",
      "impact": "Duy trì sạch sẽ, chuyên nghiệp; tăng tốc độ tiếp nhận thông tin.",
      "source_book": "Designing for Clarity.pdf",
      "source_location": "Typeface — choose just 2 typefaces (tr.20-21); The Graphic Design Book.pdf tr.60",
      "aliases": [],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "typo_leading_ratio",
      "category": "typography",
      "title": "Tỷ lệ khoảng cách dòng văn bản (Leading Ratio)",
      "principle": "Khoảng cách dòng phải 'thở' hơn cỡ chữ một nhịp cố định để mắt di chuyển không bị dính dòng.",
      "description": "Khoảng cách giữa các dòng (leading/line spacing) trong đoạn văn bản nội dung phải lớn hơn kích thước font chữ (font size) từ 1.25 đến 1.5 lần để đảm bảo độ dễ đọc và mắt không bị dính dòng. Trong khối nhiều dòng, leading còn là nền của baseline grid neo toàn bộ layout.",
      "threshold": "Leading = 1.25x - 1.5x Font Size (125% - 150%)",
      "metric": {
        "kind": "ratio",
        "spec": "line_height / font_size ∈ [1.25, 1.5]",
        "unit": "ratio"
      },
      "severity": "critical",
      "checklist": [
        "Đo line-height/font-size của block chữ phụ ∈ [1.25, 1.5]",
        "Headline đơn dòng không cần leading lớn; body nhiều dòng bắt buộc trong khoảng",
        "Các dòng không bị 'dính' (line-height < 1.1) hoặc 'rời' quá (>1.8)"
      ],
      "anti_patterns": [
        "Line-height = 1.0 (100%) → các dòng chữ dính nhau, khó đọc trên mobile",
        "Line-height 2.0+ cho đoạn dài → đứt quãng, tốn diện tích"
      ],
      "examples": [
        {
          "context": "Banner có mô tả sản phẩm 3 dòng",
          "good": "Body 14px, line-height 1.4 (19.6px)",
          "bad": "Body 14px, line-height 1.0 → chữ chồng nhau"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "telemetry.textDensity.estimatedPercent"
        ],
        "local_audit_check_ids": [
          "text_density_meta20"
        ],
        "detectable_locally": false
      },
      "remediation": "Set line-height 1.3-1.4 cho body text trên banner; giảm số dòng thay vì ép leading nhỏ.",
      "impact": "Mắt di chuyển mượt giữa các dòng, tăng readability đáng kể.",
      "source_book": "The Graphic Design Book- A Comprehensive Guide for Beginners.pdf",
      "source_location": "Section 4 — Leading (tr.62); Typography.pdf — glossary 'Leading'; GDPF — Baseline Grid (tr.78-79)",
      "aliases": [],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "typo_point_pica_xheight",
      "category": "typography",
      "title": "Hệ đo Typography chuẩn: Point, Pica & x-height khi ghép font",
      "principle": "Cỡ chữ đo bằng point (1/72 inch), độ rộng cột đo bằng pica (12pt); khi ghép 2 font phải cân theo x-height để trông cùng cỡ.",
      "description": "Áp dụng hệ thống đo lường typographic chuẩn: 1 Point = 1/72 inch (đo chiều cao font chữ), 12 Points = 1 Pica (đo độ rộng cột văn bản). Khi ghép font chữ, cần căn chỉnh dựa trên chiều cao chữ x (x-height) tương đồng — hai font cùng point size nhưng x-height khác nhau sẽ trông lệch cỡ rõ rệt.",
      "threshold": "1 Point = 1/72 inch; 1 Pica = 12 Points; x-height chênh ≤ ~10% khi pair",
      "metric": {
        "kind": "unit",
        "spec": "pt = 1/72in; pica = 12pt; pair fonts by x-height ratio ≈ 1.0",
        "unit": "typographic_unit"
      },
      "severity": "moderate",
      "checklist": [
        "Khi pair 2 font, so sánh x-height thay vì chỉ nhìn point size",
        "Điều chỉnh cỡ font phụ ±1-2pt để x-height cân với headline",
        "Trên banner digital ưu tiên px/rem nhưng giữ tỉ lệ tương đương"
      ],
      "anti_patterns": [
        "Pair font serif x-height thấp với sans x-height cao cùng size → trông mất cân đối",
        "Ghép font chỉ vì 'đẹp' mà không kiểm tra x-height/weight tương thích"
      ],
      "examples": [
        {
          "context": "Headline serif + body sans",
          "good": "Body sans tăng 1-2px để x-height ngang headline serif",
          "bad": "Cùng 16px nhưng sans trông to gấp rưỡi serif"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [],
        "local_audit_check_ids": [],
        "detectable_locally": false
      },
      "remediation": "Đo x-height tương đối của 2 font, chỉnh size chênh 1-2 đơn vị cho cân.",
      "impact": "Căn chỉnh chính xác kích thước và khoảng cách, tránh cảm giác 'lệch cỡ' khi ghép font.",
      "source_book": "The Graphic Design Book- A Comprehensive Guide for Beginners.pdf",
      "source_location": "Section 4 — Size & Point System, x-height (tr.62); Graphic Design.txt — Size of type & pica/point (tr.77-83)",
      "aliases": [
        "typo_point_pica_unit_standard"
      ],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "typo_font_size_hierarchy",
      "category": "typography",
      "title": "Tương phản kích thước Font phân cấp rõ rệt",
      "principle": "Phân cấp thông tin được tạo bằng chênh lệch RÕ giữa các cỡ chữ; chênh quá nhỏ = mắt không nhận ra phân cấp.",
      "description": "Sự chênh lệch kích thước font chữ giữa tiêu đề và văn bản nội dung phải đủ lớn để nhận biết lập tức (ví dụ: Headline lớn gấp 2-4x body). Tuyệt đối tránh dùng các kích thước quá gần nhau (như body 12pt và title 14pt) vì 'subtle signs of difference are not effective' — mắt khó nhận biết sự phân cấp. Có thể hỗ trợ bằng weight, màu, vị trí.",
      "threshold": "Headline ≥ 2x body size; cấm cặp size chênh < ~20% (vd 12 vs 14)",
      "metric": {
        "kind": "ratio",
        "spec": "max_font_size / body_font_size ≥ 2.0; min_pair_gap ≥ 20%",
        "unit": "ratio"
      },
      "severity": "critical",
      "checklist": [
        "Headline/banner title lớn gấp ≥2 lần cỡ chữ phụ",
        "Có ít nhất 2-3 cấp size rõ rệt nếu banner có nhiều lớp chữ",
        "CTA/giá có size riêng biệt nhận diện được ngay"
      ],
      "anti_patterns": [
        "Headline 18px vs body 14px — chênh quá nhỏ, nhìn như một khối chữ",
        "Tất cả chữ cùng size, phân cấp chỉ dựa vào màu nhạt/đậm"
      ],
      "examples": [
        {
          "context": "Banner sale",
          "good": "Giá KM: 42px đậm; headline: 24px; mô tả: 14px",
          "bad": "Mọi chữ 16px, chỉ khác màu"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "telemetry.textDensity.estimatedPercent"
        ],
        "local_audit_check_ids": [
          "text_density_meta20"
        ],
        "detectable_locally": false
      },
      "remediation": "Tăng cỡ headline/CTA lên ≥2x body; nếu chật thì giảm số dòng chữ thay vì thu nhỏ.",
      "impact": "Não bộ lập tức nhận diện thứ tự đọc: tiêu đề → nội dung → hành động.",
      "source_book": "Designing for Clarity.pdf",
      "source_location": "Size — Make Font Sizes Noticeably Different (tr.23-24); GDPF — Typographic Hierarchy (tr.71-72)",
      "aliases": [
        "typo_font_size_contrast_noticeable"
      ],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "typo_kerning_pairs_quality",
      "category": "typography",
      "title": "Tiêu chuẩn cặp Kerning lập trình sẵn trong Font",
      "principle": "Font chất lượng có sẵn hàng trăm cặp kerning; font rẻ thiếu kerning → chữ to trên banner bị hở thô.",
      "description": "Một font chữ đạt tiêu chuẩn kỹ thuật chất lượng cao bắt buộc phải có từ 600 đến 800 giá trị kerning (khoảng cách giữa 2 ký tự cụ thể như 'T' và 'o') được lập trình sẵn trong file để tự động xử lý khoảng hở thô. Cặp kinh điển cần kerning là 'To' — chữ 'o' phải tucking dưới chân 'T'. Font thiếu kerning gây spacing problems khi render.",
      "threshold": "600 - 800 kerning pair values programmed per font file",
      "metric": {
        "kind": "count",
        "spec": "kern_pairs ∈ [600, 800]; kiểm tra cặp 'To' có negative kern",
        "unit": "pairs"
      },
      "severity": "moderate",
      "checklist": [
        "Font dùng cho headline/CTA đến từ foundry uy tín (Google Fonts, Adobe Fonts) có kern pairs đầy đủ",
        "Cặp chữ 'To', 'AV', 'Yo' trên headline không bị hở to",
        "Không dùng font free lạ không rõ nguồn cho chữ lớn"
      ],
      "anti_patterns": [
        "Font script/display free tải lung tung → kerning tệ, headline trông 'rẻ'",
        "Chữ to 60px+ trên banner dùng font body không có display weight"
      ],
      "examples": [
        {
          "context": "Headline 'TỐI NAY' cỡ lớn",
          "good": "Font Inter/Be Vietnam Pro — kern pairs đầy đủ",
          "bad": "Font handwriting free → các cặp chữ hở lệch"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [],
        "local_audit_check_ids": [],
        "detectable_locally": false
      },
      "remediation": "Chọn font từ Google Fonts/Adobe Fonts; với headline custom thì chỉnh kerning thủ công các cặp chữ lộ rõ.",
      "impact": "Chữ hiển thị mượt, chuyên nghiệp; tránh ấn tượng 'font free' trên banner lớn.",
      "source_book": "Graphic Design and Print Production Fundamentals.pdf",
      "source_location": "Chapter 5 Pre-press — Kerning Values in Fonts (tr.134); Graphic Design.txt — Kerning (tr.163-165)",
      "aliases": [],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "typo_line_length_measure",
      "category": "typography",
      "title": "Độ dài dòng chữ tối ưu (Line Length / Measure)",
      "principle": "Độ dài dòng quyết định mắt có 'lạc' khi xuống dòng không; quá ngắn gây nhảy dòng liên tục, quá dài gây mất dòng.",
      "description": "Line length là độ dài ngang của một dòng chữ (đo bằng pica/inch/cm). Nguyên tắc: dòng càng dài thì cỡ chữ càng nên lớn; dòng càng ngắn cỡ chữ càng nhỏ được. Với justified text, dòng quá ngắn tạo 'rivers' (khoảng trắng lớn giữa các từ). Trên banner quảng cáo, các dòng headline nên ngắn gọn — mỗi dòng 1 ý.",
      "threshold": "Body text: ~45-75 ký tự/dòng; headline banner: ≤ ~20-25 ký tự/dòng; cấm dòng quá ngắn (<15 ký tự) hoặc quá dài (>90 ký tự)",
      "metric": {
        "kind": "length",
        "spec": "chars_per_line ∈ [45,75] body / ≤25 headline; line↔size tương quan",
        "unit": "chars"
      },
      "severity": "moderate",
      "checklist": [
        "Mỗi dòng headline ≤ ~25 ký tự, mỗi dòng một ý trọn vẹn",
        "Đoạn mô tả không kéo thành 1 dòng dài full-width",
        "Không có dòng 'mồ côi' 1-2 từ cuối đoạn"
      ],
      "anti_patterns": [
        "Headline 1 dòng 60 ký tự nhỏ xíu full-width banner",
        "Cắt chữ để mỗi dòng chỉ 3-4 từ → nhảy dòng chóng mặt"
      ],
      "examples": [
        {
          "context": "Banner siêu thị",
          "good": "'FREESHIP\nĐƠN TỪ 199K' — 2 dòng ngắn rõ ý",
          "bad": "'FREESHIP CHO ĐƠN HÀNG TỪ 199K TRỞ LÊN ÁP DỤNG TOÀN QUỐC' 1 dòng dài"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "telemetry.textDensity.estimatedPercent"
        ],
        "local_audit_check_ids": [
          "text_density_meta20"
        ],
        "detectable_locally": false
      },
      "remediation": "Ngắt dòng chủ động theo cụm ý; tăng cỡ chữ hoặc giảm số từ thay vì kéo dài dòng.",
      "impact": "Tăng tốc độ đọc, tránh mất dòng và 'rivers of space' trong justified text.",
      "source_book": "Graphic Design.txt (Information Design — Pettersson)",
      "source_location": "Line length (tr.152-155), Interline distance (tr.157), Justified text rivers",
      "aliases": [],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "typo_screen_legibility_basics",
      "category": "typography",
      "title": "Nguyên tắc chữ dễ đọc trên màn hình kỹ thuật số",
      "principle": "Chữ trên màn hình có ràng buộc riêng: sans serif đọc tốt hơn, tương phản cao, tránh ALL CAPS và nền ảnh bận.",
      "description": "Checklist legibility cho text trên màn hình: dùng typeface thiết kế cho screen (sans serif an toàn hơn serif), màu chữ tối trên nền sáng hoặc ngược lại với tương phản mạnh, tránh chữ hoa toàn bộ (khó đọc hơn), tránh nền gradient/ảnh phức tạp phía sau chữ. Chữ phải đủ lớn — kích thước tối thiểu phụ thuộc density pixel màn hình.",
      "threshold": "Sans serif cho screen body; contrast ≥4.5:1; tránh ALL CAPS cho đoạn >1 dòng; nền sau chữ đơn giản",
      "metric": {
        "kind": "guideline",
        "spec": "sans_serif + contrast≥4.5 + no_all_caps_body + clean_background",
        "unit": "checklist"
      },
      "severity": "critical",
      "checklist": [
        "Body/subtitle trên banner dùng sans serif",
        "Không viết HOA TOÀN BỘ cho đoạn mô tả dài",
        "Chữ đặt trên vùng ảnh có overlay tối/sáng đủ đọc"
      ],
      "anti_patterns": [
        "Chữ trắng nhỏ trên ảnh bận rộn không overlay → không đọc được",
        "ALL CAPS toàn bộ headline+body → khó đọc, 'shouty'",
        "Serif mảnh (Didone) cỡ nhỏ trên mobile → vỡ nét"
      ],
      "examples": [
        {
          "context": "Banner Facebook feed",
          "good": "Sans Inter 16px trắng trên overlay đen 40%",
          "bad": "Serif mảnh vàng nhạt trên ảnh nhiều chi tiết"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "telemetry.wcag.contrastRatio",
          "telemetry.textDensity.estimatedPercent"
        ],
        "local_audit_check_ids": [
          "wcag_contrast",
          "text_density_meta20"
        ],
        "detectable_locally": true
      },
      "remediation": "Thêm overlay đen/trắng sau lớp chữ, đổi sang sans serif, bỏ ALL CAPS cho đoạn dài.",
      "impact": "Quyết định trực tiếp tỷ lệ người xem đọc được nội dung quảng cáo.",
      "source_book": "Graphic Design.txt (Information Design — Pettersson)",
      "source_location": "Legibility of text — screen checklist (tr.61-64); The Graphic Design Book.pdf — Serif/Sans cho digital",
      "aliases": [],
      "applies_to": [
        "digital"
      ]
    },
    {
      "rule_id": "cta_aida_model_attention",
      "category": "cta_optimization",
      "title": "Mô hình truyền thông AIDA cho vị trí Nút CTA",
      "principle": "Quảng cáo phải dẫn mắt qua 4 chặng Attention→Interest→Desire→Action; CTA là điểm rơi cuối cùng của phễu thị giác.",
      "description": "Elias St. Elmo Lewis (1898) đề xuất mô hình AIDA: A (Attention — thu hút chú ý, concept và form phải nổi bật), I (Interest — giữ sự quan tâm đủ lâu để hấp thụ toàn bộ thông điệp), D (Desire — tạo khao khát sản phẩm/dịch vụ), A (Action — thúc đẩy hành động liên quan). Nút CTA phải nằm ở điểm chốt chặn cuối cùng của luồng thị giác sau khi người xem đã tiếp nhận A-I-D.",
      "threshold": "Trình tự thị giác A-I-D-A; CTA ở điểm kết thúc luồng quét (thường cuối Z/F-pattern hoặc góc đối diện focal point)",
      "metric": {
        "kind": "sequence",
        "spec": "attention→interest→desire→action; CTA tại terminal focal point",
        "unit": "flow"
      },
      "severity": "critical",
      "checklist": [
        "Có điểm thu hút chú ý đầu tiên (visual lớn/điểm nhấn mạnh)",
        "Thông tin đủ để tạo interest+desire trước khi gặp CTA",
        "CTA đặt ở vị trí 'hành động' tự nhiên của luồng mắt (cuối đường quét, góc tương phản với focal)"
      ],
      "anti_patterns": [
        "CTA đặt trước khi thông điệp đủ hấp dẫn → bấm nhưng không chuyển đổi",
        "Nhiều CTA cạnh tranh → không rõ hành động chính",
        "CTA chìm giữa các element, không phải điểm rơi cuối"
      ],
      "examples": [
        {
          "context": "Banner mỹ phẩm",
          "good": "Trái: ảnh model (Attention) → headline lợi ích (Interest/Desire) → nút 'MUA NGAY' góc phải-dưới (Action)",
          "bad": "Nút CTA to nhất banner đặt giữa, che sản phẩm, trước cả headline"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "telemetry.saliency.ruleOfThirdsAligned",
          "telemetry.textDensity"
        ],
        "local_audit_check_ids": [
          "saliency_rule_of_thirds",
          "text_density_meta20"
        ],
        "detectable_locally": true
      },
      "remediation": "Sắp xếp lại luồng: điểm nhấn → thông điệp → CTA cuối; đảm bảo CTA là element có contrast cao nhất.",
      "impact": "Đảm bảo người xem nhận đủ giá trị trước khi yêu cầu hành động; tăng conversion.",
      "source_book": "Graphic Design and Print Production Fundamentals.pdf",
      "source_location": "Chapter 2 — AIDA Framework (E. St. Elmo Lewis, 1898) (tr.32-33)",
      "aliases": [],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "cta_figure_ground_isolation",
      "category": "cta_optimization",
      "title": "Tách biệt Nút CTA bằng độ tương phản Chính/Nền (Figure/Ground)",
      "principle": "Nút CTA là 'figure' phải nổi trên 'ground'; figure/ground ổn định giúp mắt tìm điểm tương tác ngay lập tức.",
      "description": "Negative space (figure/ground) định hình nhận thức thị giác: khi positive element tách biệt rõ khỏi nền, mắt nhận diện nó là điểm tập trung. Nút CTA (Figure) bắt buộc phải có độ tương phản độ sáng (Value contrast) và màu sắc đủ lớn so với vùng nền xung quanh (Ground) để tạo điểm dừng mắt độc tôn. Figure/ground có 3 loại: stable (rõ ràng — tốt cho CTA), reversible (đảo vai — gây tò mò nhưng khó đọc), ambiguous (không focal — tránh cho CTA).",
      "threshold": "CTA contrast vs background ≥ 3:1 (tốt nhất ≥4.5:1); CTA là figure duy nhất ở cấp tương tác; tránh reversible/ambiguous figure-ground cho nút",
      "metric": {
        "kind": "contrast",
        "spec": "cta_vs_ground ≥ 3.0 (UI) / ≥4.5 (nếu có text nhỏ); stable figure-ground",
        "unit": "ratio"
      },
      "severity": "critical",
      "checklist": [
        "Nút CTA có màu/độ sáng tương phản rõ với nền xung quanh",
        "CTA có shape/viền đủ 'button-like' — người xem nhận ra là có thể bấm",
        "Không để element khác cùng contrast cao cạnh tranh với CTA"
      ],
      "anti_patterns": [
        "Nút CTA cùng màu nền, chỉ có viền mảnh → chìm, không ai thấy",
        "CTA đặt trên ảnh nhiều chi tiết không overlay → figure/ground ambiguous",
        "Nhiều 'button' giả (badge, tag) cùng nổi → CTA thật bị loãng"
      ],
      "examples": [
        {
          "context": "Banner F&B",
          "good": "Nút cam #FF6B35 viền trắng trên nền tối, chữ trắng đậm",
          "bad": "Chữ 'MUA NGAY' vàng nhạt trên ảnh nhiều màu, không nút"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "telemetry.wcag.contrastRatio",
          "telemetry.wcag.passed"
        ],
        "local_audit_check_ids": [
          "wcag_contrast"
        ],
        "detectable_locally": true
      },
      "remediation": "Tăng contrast CTA-nền ≥3:1, thêm nền nút đặc + chữ tương phản, giảm contrast các element lân cận.",
      "impact": "Biến nút CTA thành điểm dừng mắt tự nhiên; trực tiếp tăng CTR.",
      "source_book": "Graphic Design and Print Production Fundamentals.pdf",
      "source_location": "Chapter 3 — Negative Space & Figure/Ground (tr.48-49, 63-67)",
      "aliases": [],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "cta_copy_image_congruency",
      "category": "cta_optimization",
      "title": "Độ tương thích thông điệp CTA với hình ảnh & độ nhận diện thương hiệu",
      "principle": "Copy cảm xúc + ảnh tương thích cho kết quả tốt nhất với thương hiệu đã có nhận diện; copy thông tin lại hợp với ảnh bất tương thích.",
      "description": "Thí nghiệm banner advertising (Tsiotsou & Hatzithomas): với thương hiệu well-known, thông điệp cảm xúc (emotional copy) mang lại thái độ tích cực cao hơn hẳn khi hình ảnh tương thích (Congruent M=3.53 vs Incongruent M=2.60; interaction F=6.757, p<0.012). Ngược lại, thông điệp thông tin (informational copy) hiệu quả hơn khi kết hợp hình ảnh bất tương thích (Incongruent M=3.40 vs Congruent M=3.07). Với thương hiệu chưa biết (experiment 1), interaction không significant (p<0.885).",
      "threshold": "Brand đã biết: emotional+congruent (M=3.53) > emotional+incongruent (M=2.60), p<0.012; informational+incongruent (M=3.40) > informational+congruent (M=3.07)",
      "metric": {
        "kind": "experiment",
        "spec": "2x2 congruency×copy_type; att_toward_ad mean comparison",
        "unit": "mean_score"
      },
      "severity": "critical",
      "checklist": [
        "Xác định thương hiệu đã có nhận diện hay chưa trước khi chọn chiến lược copy",
        "Brand lớn + cảm xúc → đảm bảo ảnh và copy 'nói cùng một chuyện'",
        "Brand lớn + thông tin → có thể dùng ảnh bất tương thích để tạo curiosity"
      ],
      "anti_patterns": [
        "Brand lớn chạy emotional copy với ảnh lệch chủ đề → attitude giảm mạnh (M=2.60)",
        "Áp dụng kết quả này cho brand mới → thí nghiệm cho thấy không significant"
      ],
      "examples": [
        {
          "context": "Banner Vinamilk (brand lớn)",
          "good": "Copy cảm xúc 'Ngọt ngào như mẹ làm' + ảnh sữa tươi quen thuộc",
          "bad": "Copy cảm xúc + ảnh phong cảnh không liên quan sản phẩm"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [],
        "local_audit_check_ids": [],
        "detectable_locally": false
      },
      "remediation": "Hỏi rõ độ nhận diện brand; brand lớn ưu tiên congruent emotional, brand nhỏ thử nghiệm cả hai.",
      "impact": "Tối ưu thái độ đối với quảng cáo → tăng CTR và chuyển đổi cho brand đã có nhận diện.",
      "source_book": "ABSTRACTICCMI2017TsiotsouHatzithomas.pdf",
      "source_location": "Banner Advertising Effectiveness — Experiment 1 & 2 Results (toàn văn 2 trang)",
      "aliases": [
        "cta_copy_congruency_interaction"
      ],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "cta_relevance_brand_safety",
      "category": "cta_optimization",
      "title": "Độ liên quan thông điệp & An toàn thương hiệu trên banner",
      "principle": "Quảng cáo không liên quan hoặc bị crop xấu gây 'banner blindness' và làm tổn hại uy tín; relevancy là điều kiện tiên quyết của mọi banner hiệu quả.",
      "description": "Người tiêu dùng tiếp xúc hàng trăm quảng cáo mỗi ngày; nội dung không liên quan đến nhu cầu/kênh phân phối sẽ bị bỏ qua (banner blindness) hoặc chặn bởi ad-block. Banner bị crop nửa chữ nửa ảnh 'không hấp dẫn và không an toàn' — sloppy ads làm tổn hại credibility thương hiệu. Do đó mọi biến thể banner phải được kiểm tra trên đúng khung hiển thị thực tế của từng kênh.",
      "threshold": "100% text/CTA/logo nằm trong safe zone của từng placement; message phù hợp context kênh; không element bị crop",
      "metric": {
        "kind": "compliance",
        "spec": "0 cropped elements; message-channel fit; brand safety check",
        "unit": "checklist"
      },
      "severity": "critical",
      "checklist": [
        "Kiểm tra banner trên đúng tỷ lệ khung của placement (feed 1:1/4:5, story 9:16, leaderboard 728x90)",
        "Toàn bộ chữ, logo, CTA nằm trong vùng an toàn không bị UI che/crop",
        "Thông điệp phù hợp ngữ cảnh kênh và đối tượng xem"
      ],
      "anti_patterns": [
        "Banner thiết kế 16:9 up lên story 9:16 → mất nửa chữ và CTA",
        "Chạy cùng 1 banner mọi kênh không kiểm tra crop",
        "Nội dung generic không liên quan đối tượng mục tiêu"
      ],
      "examples": [
        {
          "context": "Chiến dịch đa kênh",
          "good": "3 biến thể riêng cho feed/story/leaderboard, mỗi cái kiểm tra safe zone",
          "bad": "1 file 16:9 đăng lên mọi placement"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "ratioKey",
          "dimensions"
        ],
        "local_audit_check_ids": [
          "platform_aspect_ratio"
        ],
        "detectable_locally": true
      },
      "remediation": "Xuất riêng theo từng placement ratio; đặt chữ/CTA trong safe zone 10-15% mép; kiểm tra preview trên thiết bị thật.",
      "impact": "Tránh mất ngân sách ads vì banner bị crop; bảo vệ brand equity.",
      "source_book": "EN-Ebook-Complete-guide-to-banner-advertising.pdf",
      "source_location": "Brand protection & Relevancy sections (tr.8-9)",
      "aliases": [],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "logo_simple_scalable_1color",
      "category": "branding",
      "title": "Logo đơn giản, co giãn được & có bản 1 màu",
      "principle": "Logo sống trong nhiều kích thước và phương thức in; nếu không đọc được ở favicon hoặc không in được 1 màu thì chưa đạt.",
      "description": "Good logos are SIMPLE: chọn 1 concept chính, loại bỏ element thừa (vòng tròn, gạch chân, hiệu ứng), dựa vào typography nguyên bản, đảm bảo mọi element đủ lớn để co nhỏ. Bắt buộc kiểm tra: co về favicon 16x16px/32x32px vẫn nhận diện được, và có phương án 1-2 màu cho in ấn đặc thù (laser engraving, single-color print).",
      "threshold": "Nhận diện được ở 16x16px/32x32px; có fallback 1-color; 1 concept chính duy nhất",
      "metric": {
        "kind": "scalability",
        "spec": "legible @16px; 1-color version exists; single concept",
        "unit": "checklist"
      },
      "severity": "critical",
      "checklist": [
        "Logo đọc được khi thu nhỏ cực độ (favicon/icon mạng xã hội)",
        "Có bản 1 màu (đen/trắng) dùng được trong mọi hoàn cảnh",
        "Chỉ 1 concept/ý chính — logo không phải montage toàn bộ hoạt động thương hiệu"
      ],
      "anti_patterns": [
        "Logo nhiều chi tiết nhỏ → vỡ khi thu nhỏ",
        "Logo bắt buộc gradient/màu đặc biệt → không in 1 màu được",
        "Nhồi cả hình+chữ+tagline+badge vào 1 mark → rối ở mọi size"
      ],
      "examples": [
        {
          "context": "Logo quán cà phê",
          "good": "Icon tách riêng đọc được ở 16px + wordmark full",
          "bad": "Logo trọn gói có tagline cong + icon phức tạp → favicon loạn"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "dimensions",
          "qualityTier"
        ],
        "local_audit_check_ids": [
          "resolution_floor"
        ],
        "detectable_locally": true
      },
      "remediation": "Tách symbol/wordmark; thiết kế bản single-color; test ở 16px, 32px, 64px.",
      "impact": "Logo hoạt động nhất quán trên mọi nền tảng từ banner lớn đến favicon.",
      "source_book": "Logo Design Guide.pdf",
      "source_location": "Section 2 — Good logos are: Simple (tr.26-27); Know Logo.pdf — 'less is more' (tr.34)",
      "aliases": [
        "logo_scaling_legibility_minimum",
        "branding_logo_scaling_threshold"
      ],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "logo_memorable_meaningful",
      "category": "branding",
      "title": "Logo đáng nhớ & giàu ý nghĩa (Ownable + Metaphor)",
      "principle": "Logo tốt phải 'ownable' (của riêng brand này) và truyền được ý nghĩa qua metaphor tinh tế — không minh họa trực diện mọi thứ.",
      "description": "Good logos are MEMORABLE: có đặc điểm nhận diện riêng để người xem nhớ lại (ownable). Good logos are MEANINGFUL: mỗi thành phần hình ảnh (form, typography, colour) được chọn vì nó khắc họa một khía cạnh của brand; dùng visual metaphor (ẩn dụ) thay vì minh họa trực diện. Essence, not literal — logo là ẩn dụ thị giác, không phải hieroglyphic của mission statement.",
      "threshold": "Có ≥1 đặc điểm ownable riêng; ý nghĩa truyền qua metaphor/subtle detail; phù hợp visual vocabulary của audience",
      "metric": {
        "kind": "qualitative",
        "spec": "ownable feature + metaphor + audience-fit",
        "unit": "checklist"
      },
      "severity": "moderate",
      "checklist": [
        "Logo có chi tiết/đặc trưng chỉ brand này có (ownable)",
        "Ý nghĩa truyền qua ẩn dụ tinh tế, không cần chú thích",
        "Hình khối/màu/font phù hợp 'ngôn ngữ thị giác' của đối tượng mục tiêu"
      ],
      "anti_patterns": [
        "Minh họa trực diện mọi dịch vụ của tổ chức → logo như poster thu nhỏ",
        "Logo generic (bóng đèn, bắt tay, quả địa cầu) → không ownable",
        "Ý nghĩa chỉ người thiết kế hiểu, audience không get"
      ],
      "examples": [
        {
          "context": "Logo quán lẩu",
          "good": "Chữ 'L' cách điệu thành hình nồi lửa — ownable + metaphor",
          "bad": "Logo vẽ đầy đủ nồi lẩu + đũa + rau + lửa + chữ 'QUÁN LẨU NGON'"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [],
        "local_audit_check_ids": [],
        "detectable_locally": false
      },
      "remediation": "Hỏi 'đặc điểm nào chỉ brand này có?'; thay minh họa trực diện bằng metaphor; test với người ngoài ngành.",
      "impact": "Tăng khả năng ghi nhớ và chiều sâu ý nghĩa — nền tảng của brand equity.",
      "source_book": "Logo Design Guide.pdf",
      "source_location": "Section 2 — Memorable & Meaningful + metaphor (tr.27-29, 32); Know Logo.pdf — essence not literal (tr.19-21)",
      "aliases": [],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "logo_wellcrafted_craft",
      "category": "branding",
      "title": "Chất lượng thủ công logo (Kerning, curves, không machine-skew)",
      "principle": "Logo là đại sứ thương hiệu; execution kém — kerning ẩu, đường cong xấu, hiệu ứng máy móc — tạo ấn tượng 'off-key' dù audience không nói rõ.",
      "description": "Good logos are WELL CRAFTED: kerning được chỉnh riêng cho từng cặp chữ, dùng đúng typographic marks (apostrophe thật, trademark optically sized), không dùng machine-skewed type effects (phải dùng font condensed/italic thật), đường cong không có bumps/wobbles/nipples, không có awkward shapes/gaps khi overlap — mỗi component có 'room to breathe'.",
      "threshold": "Kerning thủ công 100% cho wordmark; 0% machine skew; curves smooth; không gap/overlap xấu",
      "metric": {
        "kind": "craft",
        "spec": "manual kerning + real type styles + clean curves + breathing room",
        "unit": "checklist"
      },
      "severity": "moderate",
      "checklist": [
        "Wordmark được kern thủ công, các cặp chữ quan trọng (AV, To, Yo) chỉnh riêng",
        "Dùng font weight/style thật thay vì kéo giãn/bóp chữ bằng transform",
        "Đường cong mượt, không node thừa tạo bump",
        "Các element chồng lấn có khoảng thở, không gap khó chịu"
      ],
      "anti_patterns": [
        "Wordmark gõ xong không kern → chữ 'rời rạc' trên banner",
        "Chữ nghiêng giả (skew transform) thay vì font italic thật → trông rẻ",
        "Icon chồng chữ không chừa khoảng → rối, khó đọc"
      ],
      "examples": [
        {
          "context": "Wordmark café",
          "good": "Font serif thật + kern thủ công + icon cách chữ 1 khoảng thở",
          "bad": "Font thường kéo nghiêng + icon đè sát chữ + kerning mặc định"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [],
        "local_audit_check_ids": [],
        "detectable_locally": false
      },
      "remediation": "Dùng font thật cho mọi style; kern wordmark thủ công; chừa khoảng thở giữa icon và chữ.",
      "impact": "Tạo cảm giác chỉn chu, cao cấp — 'bad karaoke' effect ngược lại.",
      "source_book": "Logo Design Guide.pdf",
      "source_location": "Section 2 — Well crafted (tr.29); GDPF — Kerning 600-800 pairs (tr.134)",
      "aliases": [
        "logo_typeface_alteration_avoidance"
      ],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "logo_brief_research_process",
      "category": "branding",
      "title": "Logo phải qua Creative Brief & Competitive Landscape",
      "principle": "Logo là giải pháp cho vấn đề đã định nghĩa; thiết kế không qua brief + nghiên cứu đối thủ sẽ lệch mục tiêu và dễ trùng.",
      "description": "Quy trình logo đúng: (1) Problem definition — xác định vấn đề cần giải (brand position, thiếu nhận diện, logo nhỏ không đọc được); (2) Research — competitive landscape review bắt buộc để tránh giống đối thủ và định vị visual language, nghiên cứu audience vocabulary, kiểm tra production constraints; (3) Divergence — sketch nhiều hướng không phán xét; (4) Convergence — chọn theo brief; (5) Presentation — luôn show logo trong context ứng dụng. Creative brief tối thiểu: mô tả công ty, task, target audience, communication goals, competitive landscape, key concepts.",
      "threshold": "Có brief được duyệt trước khi thiết kế; 100% đối thủ trực tiếp đã được rà soát; logo được đánh giá trong context (không floating)",
      "metric": {
        "kind": "process",
        "spec": "brief approved + competitor review + in-context presentation",
        "unit": "checklist"
      },
      "severity": "moderate",
      "checklist": [
        "Có creative brief nêu rõ audience + goals + constraints",
        "Đã rà soát logo/màu/font của đối thủ cùng phân khúc",
        "Logo được trình bày trong ít nhất 2-3 context ứng dụng thực tế"
      ],
      "anti_patterns": [
        "Thiết kế logo 'theo gu' không brief → lệch audience",
        "Không check đối thủ → logo trùng với brand khác cùng ngành",
        "Chỉ show logo trôi trên nền trắng → không đánh giá được thực tế"
      ],
      "examples": [
        {
          "context": "Logo quán trà sữa",
          "good": "Brief: audience Gen Z, goals: trẻ/trendy/giá tốt; check 5 đối thủ; mockup lên ly trà",
          "bad": "Vẽ logo đẹp rồi đưa khách duyệt, không biết audience là ai"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [],
        "local_audit_check_ids": [],
        "detectable_locally": false
      },
      "remediation": "Viết mini-brief 1 trang trước khi thiết kế; moodboard 3-5 logo đối thủ; luôn mockup context.",
      "impact": "Logo đúng mục tiêu, khác biệt với đối thủ, được duyệt nhanh hơn.",
      "source_book": "Logo Design Guide.pdf",
      "source_location": "Section 1 Creative Brief (tr.14-20) + Section 2 Logo Design process (tr.22-25)",
      "aliases": [
        "brand_competitor_visual_divergence"
      ],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "brand_consistency_identity_system",
      "category": "branding",
      "title": "Đồng bộ nhận diện thị giác trong toàn bộ chiến dịch",
      "principle": "Logo không sống một mình — visual identity system (type pairing, color palette, image treatment) tạo sự nhất quán mà audience nhận ra ngay.",
      "description": "Một visual identity tốt định nghĩa rõ: supporting typefaces (headline/body/emphasis), primary/secondary/supporting color families, photography & image treatments (crop, color grade, lighting), và illustration/pattern style — tất cả áp dụng consistent qua mọi collateral. Style guide ghi lại logo usage, color palette, fonts để mọi người sản xuất material đều giữ đúng identity. Khách hàng hình thành 'brand' qua tổng thể trải nghiệm, không chỉ logo.",
      "threshold": "100% collateral trong chiến dịch dùng chung: palette, type pairing, image treatment; có style guide tối thiểu",
      "metric": {
        "kind": "consistency",
        "spec": "palette+type+imagery đồng nhất across all touchpoints",
        "unit": "checklist"
      },
      "severity": "critical",
      "checklist": [
        "Mọi banner trong chiến dịch dùng cùng palette + type pairing",
        "Cách crop/grade ảnh nhất quán (cùng filter, cùng tông)",
        "Logo luôn cùng vị trí/kích thương tương đối trên mọi size"
      ],
      "anti_patterns": [
        "Mỗi designer/banner một màu font khác → không nhận ra cùng chiến dịch",
        "Logo lúc to lúc nhỏ, lúc có chữ lúc không → mất consistency",
        "Ảnh lúc filter ấm lúc lạnh → brand không có 'look' riêng"
      ],
      "examples": [
        {
          "context": "Chuỗi banner Grab Tết",
          "good": "Cùng palette đỏ-vàng, cùng font Be Vietnam Pro, cùng style ảnh minh họa",
          "bad": "Banner 1 phong cách Tết truyền thống, banner 2 hiện đại tối giản"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "telemetry.palette"
        ],
        "local_audit_check_ids": [
          "palette_60_30_10"
        ],
        "detectable_locally": true
      },
      "remediation": "Lập mini style guide (3 màu + 2 font + 1 image style); checklist trước khi xuất mọi banner.",
      "impact": "Xây niềm tin và nhận diện thương hiệu qua lặp lại nhất quán.",
      "source_book": "Logo Design Guide.pdf",
      "source_location": "Section 3 Visual Identity Design (tr.34-37); Know Logo.pdf — Style Guide (tr.10); Introduction to Graphic Designing.pdf — Branding consistency",
      "aliases": [
        "branding_visual_consistency_campaign"
      ],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "img_resolution_no_stretch",
      "category": "visual_assets",
      "title": "Chất lượng ảnh: độ phân giải đủ & không méo hình",
      "principle": "Ảnh nhỏ phóng to = mờ; ảnh bị kéo méo = mất chuyên nghiệp — lỗi chất lượng ảnh là lỗi đo được rõ nhất trên banner.",
      "description": "Chất lượng ảnh có 2 khía cạnh: (1) chất lượng file — ảnh nhỏ bị stretch lớn sẽ mờ/nhoè, phải dùng ảnh đủ resolution hoặc crop đúng tỉ lệ; (2) không warp/ skew ảnh để nhét vào khung — tốt hơn là crop hoặc chọn ảnh tỉ lệ phù hợp sẵn. Trên banner digital, ảnh chủ đạo nên ≥ ~2x kích thước hiển thị để sắc nét trên màn hình Retina.",
      "threshold": "Ảnh hiển thị ≥1080px cạnh dài; không stretch méo >5% tỉ lệ gốc; không blur/nhoè nhìn thấy",
      "metric": {
        "kind": "quality",
        "spec": "source_px ≥ 2× display_px; aspect preserved ±5%; no visible blur",
        "unit": "px"
      },
      "severity": "critical",
      "checklist": [
        "Ảnh chủ đạo có độ phân giải đủ cho kích thước hiển thị thực tế ( Retina ~2x)",
        "Không có ảnh bị kéo dọc/ngang méo tỷ lệ",
        "Ảnh không mờ, nhoè, pixel hóa khi xem ở 100%"
      ],
      "anti_patterns": [
        "Ảnh 400px phóng full banner 1080px → mờ rõ",
        "Ảnh sản phẩm bị stretch ngang cho đầy khung → méo hình",
        "Ảnh stock watermark/low-res → mất uy tín"
      ],
      "examples": [
        {
          "context": "Banner mỹ phẩm",
          "good": "Ảnh sản phẩm 2000px, crop 4:5 đúng tỉ lệ",
          "bad": "Ảnh 500px kéo full-width banner"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "dimensions",
          "qualityTier"
        ],
        "local_audit_check_ids": [
          "resolution_floor"
        ],
        "detectable_locally": true
      },
      "remediation": "Yêu cầu ảnh gốc độ phân giải cao; crop đúng tỷ lệ thay vì stretch; kiểm tra ở zoom 100%.",
      "impact": "Ảnh mờ/méo làm toàn bộ banner trông 'rẻ' và mất uy tín ngay lập tức.",
      "source_book": "Designing for Clarity.pdf",
      "source_location": "Graphics — image quality (tr.33-35)",
      "aliases": [],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "img_relevance_single_focus",
      "category": "visual_assets",
      "title": "Ảnh liên quan chủ đề & một điểm nhấn duy nhất",
      "principle": "Ít hơn là nhiều: một ảnh tuyệt vời > nhiều ảnh tạm; ảnh phải liên quan trực tiếp chủ đề, không 'cho có'.",
      "description": "Ba nguyên tắc chọn ảnh: (1) relevance — ảnh phải có kết nối mạnh với chủ đề/sản phẩm, ảnh không liên quan 'chỉ cản trở clarity'; (2) quantity — 'in most cases, less is more', một ảnh tuyệt vời tốt hơn nhiều ảnh tạm; (3) size — ảnh tốt nên chiếm diện tích lớn để tạo impact (đừng giữ ảnh tí hon vì sợ). Tránh ảnh stock quá phổ biến (Screen Beans, handshake+globe) vì trông 'trite or hokey'.",
      "threshold": "1 ảnh chủ đạo liên quan trực tiếp; ảnh chiếm ≥ ~40-60% diện tích banner; tránh ảnh stock cliché",
      "metric": {
        "kind": "composition",
        "spec": "hero_image_share ≥ 40%; subject-relevance confirmed; no cliché stock",
        "unit": "area_percent"
      },
      "severity": "moderate",
      "checklist": [
        "Ảnh chủ đạo liên quan trực tiếp sản phẩm/dịch vụ quảng cáo",
        "Chỉ 1-2 ảnh, không collage nhiều ảnh nhỏ",
        "Ảnh đủ lớn để tạo impact, không tí hon trong góc"
      ],
      "anti_patterns": [
        "Ảnh minh họa generic không liên quan sản phẩm",
        "Collage 4-6 ảnh nhỏ → không biết nhìn đâu",
        "Ảnh stock 'business handshake globe' quá cliché",
        "Ảnh sản phẩm tí hon, phần lớn là nền trống"
      ],
      "examples": [
        {
          "context": "Banner thời trang",
          "good": "1 ảnh outfit đẹp full-bleed + chữ overlay gọn",
          "bad": "3 ảnh mẫu nhỏ xếp ngang + nhiều icon + nền pattern"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "telemetry.saliency",
          "telemetry.textDensity.estimatedPercent"
        ],
        "local_audit_check_ids": [
          "saliency_rule_of_thirds",
          "text_density_meta20"
        ],
        "detectable_locally": true
      },
      "remediation": "Chọn 1 ảnh mạnh nhất làm hero; xóa ảnh phụ; tăng crop ảnh chính.",
      "impact": "Tăng impact thị giác và tốc độ truyền đạt; giảm tải nhận thức.",
      "source_book": "Designing for Clarity.pdf",
      "source_location": "Graphics — image relevance, quantity, size (tr.35-40)",
      "aliases": [],
      "applies_to": [
        "all"
      ]
    },
    {
      "rule_id": "img_negative_space_product",
      "category": "visual_assets",
      "title": "Khoảng thở quanh sản phẩm chủ thể (Negative Space cho figure)",
      "principle": "Figure chỉ nổi khi ground đủ 'thở'; sản phẩm/CTA cần khoảng trống chủ động xung quanh để mắt nhận diện là điểm tập trung.",
      "description": "Negative space là vùng 'im lặng' bao quanh element active; nó định hình figure/ground và quyết định focal point có 'đứng' được không. Nếu vùng xung quanh sản phẩm/chữ/CTA bị element khác lấp đầy với visual value tương đương, focal point mất sức mạnh. Negative space active còn tạo 'energy' và khoảng nghỉ cho mắt giữa các vùng thông tin.",
      "threshold": "Quanh figure chính có khoảng trống tối thiểu ~ bằng 1/4-1/3 kích thước figure; không element nào 'dính' sát figure",
      "metric": {
        "kind": "spacing",
        "spec": "clear_zone_around_figure ≥ 25-33% of figure size",
        "unit": "px"
      },
      "severity": "moderate",
      "checklist": [
        "Sản phẩm/chủ thể có 'vùng thở' rõ ràng không bị chữ/icon đè",
        "CTA không bị element khác áp sát (cần khoảng cách riêng)",
        "Có ít nhất 1 vùng negative space chủ động trong banner"
      ],
      "anti_patterns": [
        "Chữ tagline chạy sát mép sản phẩm → figure bị 'nghẹt'",
        "Icon trang trí lấp đầy mọi khoảng trống → không còn điểm nghỉ",
        "CTA dính sát mép banner hoặc sát element khác"
      ],
      "examples": [
        {
          "context": "Banner mỹ phẩm",
          "good": "Chai serum giữa banner, xung quanh trống, chỉ 1 CTA góc dưới",
          "bad": "Chai + chữ + icon + badge + pattern lấp kín mọi pixel"
        }
      ],
      "audit_hints": {
        "telemetry_fields": [
          "telemetry.textDensity.estimatedPercent",
          "telemetry.saliency"
        ],
        "local_audit_check_ids": [
          "text_density_meta20",
          "saliency_rule_of_thirds"
        ],
        "detectable_locally": true
      },
      "remediation": "Xóa bớt element trang trí, tăng padding quanh figure chính, chừa 1 vùng trống chủ động.",
      "impact": "Figure giữ được visual power; mắt có điểm nghỉ → đọc nhanh hơn.",
      "source_book": "Graphic Design and Print Production Fundamentals.pdf",
      "source_location": "Chapter 3 — Negative Space & Figure/Ground (tr.48-49); Designing for Clarity.pdf — Whitespace (tr.47-49)",
      "aliases": [
        "branding_negative_space_breathing_room"
      ],
      "applies_to": [
        "all"
      ]
    }
  ]
};
