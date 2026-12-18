export type ArticleType = 'der' | 'die' | 'das' | 'Pl.' | null;

export interface PrototypeLexeme {
  id: string;
  lemma: string;
  article: ArticleType;
  plural?: string;
  pos: string;
  cefr: 'A1' | 'A2' | 'B1' | 'B2';
  ipa: string;
  meaningVi: string;
  meaningEn: string;
  exampleDe: string;
  exampleVi: string;
  conjugation?: { ich: string; du: string; erSieEs: string; wir: string };
  forms: string[];
  sourceLabel: string;
  license: string;
  reviewStatus: 'Draft (chưa duyệt)' | 'Imported (chỉ tra cứu)' | 'Prototype Fixture';
}

export interface MapMilestone {
  id: string;
  order: number;
  city: string;
  level: string;
  titleVi: string;
  status: 'completed' | 'current' | 'available' | 'roadmap';
  chaptersTotal: number;
  chaptersDone: number;
  objectives: string[];
  cultureNote: string;
  x: number;
  y: number;
}

export interface TranslationItem {
  id: string;
  level: 'A1' | 'A2';
  topic: string;
  direction: 'VI→DE';
  promptVi: string;
  acceptedAnswers: string[];
  hints: [string, string, string];
  grammarId: string;
  grammarTitle: string;
  explanationVi: string;
  reviewStatus: 'Prototype Fixture';
}

export interface GrammarLesson {
  id: string;
  level: 'A1' | 'A2';
  title: string;
  subtitleVi: string;
  formula: string;
  summaryVi: string;
  tableHeaders: string[];
  tableRows: string[][];
  examples: { de: string; vi: string; note?: string }[];
  commonMistakeVi: string;
  exercises: {
    id: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    explanationVi: string;
  }[];
}

export interface DailyQuestItem {
  id: string;
  title: string;
  progressText: string;
  xp: number;
  completed: boolean;
  route: string;
}

export const ALPHA_PACK_METRICS = {
  datasetVersion: 'v0.1.0-alpha',
  wiktionaryBytes: 536_845,
  wiktionaryLexemes: 2_066,
  wiktionaryForms: 6_081,
  tatoebaBytes: 41_017,
  tatoebaPairs: 470,
  reviewedCoreCount: 0,
  reviewedCoreTarget: 300,
  alphaDraftCount: 10,
} as const;

export const PROTOTYPE_LEXEMES: PrototypeLexeme[] = [
  {
    id: 'core_a1_name',
    lemma: 'Name',
    article: 'der',
    plural: 'die Namen',
    pos: 'Danh từ (Nomen)',
    cefr: 'A1',
    ipa: '/ˈnaːmə/',
    meaningVi: 'tên, họ tên',
    meaningEn: 'name',
    exampleDe: 'Mein Name ist Minh. Ich komme aus Vietnam.',
    exampleVi: 'Tên tôi là Minh. Tôi đến từ Việt Nam.',
    forms: ['Name', 'Namen', 'Namens'],
    sourceLabel: 'Alpha Draft · Wiktionary CC BY-SA 4.0',
    license: 'CC BY-SA 4.0',
    reviewStatus: 'Draft (chưa duyệt)',
  },
  {
    id: 'core_a1_heissen',
    lemma: 'heißen',
    article: null,
    pos: 'Động từ (Verb)',
    cefr: 'A1',
    ipa: '/ˈhaɪ̯sn̩/',
    meaningVi: 'tên là, gọi là',
    meaningEn: 'to be called',
    exampleDe: 'Wie heißen Sie? — Ich heiße Lan.',
    exampleVi: 'Ngài tên là gì ạ? — Tôi tên là Lan.',
    conjugation: { ich: 'heiße', du: 'heißt', erSieEs: 'heißt', wir: 'heißen' },
    forms: ['heißen', 'heiße', 'heißt', 'hieß', 'geheißen'],
    sourceLabel: 'Alpha Draft · Wiktionary CC BY-SA 4.0',
    license: 'CC BY-SA 4.0',
    reviewStatus: 'Draft (chưa duyệt)',
  },
  {
    id: 'core_a1_wohnen',
    lemma: 'wohnen',
    article: null,
    pos: 'Động từ (Verb)',
    cefr: 'A1',
    ipa: '/ˈvoːnən/',
    meaningVi: 'sống ở, cư trú',
    meaningEn: 'to live, reside',
    exampleDe: 'Ich wohne seit März in München.',
    exampleVi: 'Tôi sống ở München từ tháng Ba.',
    conjugation: { ich: 'wohne', du: 'wohnst', erSieEs: 'wohnt', wir: 'wohnen' },
    forms: ['wohnen', 'wohne', 'wohnst', 'wohnt', 'gewohnt'],
    sourceLabel: 'Alpha Draft · Wiktionary CC BY-SA 4.0',
    license: 'CC BY-SA 4.0',
    reviewStatus: 'Draft (chưa duyệt)',
  },
  {
    id: 'core_a1_sprechen',
    lemma: 'sprechen',
    article: null,
    pos: 'Động từ (Verb)',
    cefr: 'A1',
    ipa: '/ˈʃpʁɛçn̩/',
    meaningVi: 'nói, trò chuyện',
    meaningEn: 'to speak',
    exampleDe: 'Sprechen Sie Deutsch und Vietnamesisch?',
    exampleVi: 'Bạn có nói tiếng Đức và tiếng Việt không?',
    conjugation: { ich: 'spreche', du: 'sprichst', erSieEs: 'spricht', wir: 'sprechen' },
    forms: ['sprechen', 'spreche', 'sprichst', 'spricht', 'gesprochen'],
    sourceLabel: 'Alpha Draft · S3 viwiktionary CC BY-SA 4.0',
    license: 'CC BY-SA 4.0',
    reviewStatus: 'Draft (chưa duyệt)',
  },
  {
    id: 'proto_ausbildung',
    lemma: 'Ausbildung',
    article: 'die',
    plural: 'die Ausbildungen',
    pos: 'Danh từ (Nomen)',
    cefr: 'A2',
    ipa: '/ˈaʊ̯sˌbɪldʊŋ/',
    meaningVi: 'đào tạo nghề (du học nghề tại Đức)',
    meaningEn: 'vocational training',
    exampleDe: 'Ich mache eine Ausbildung zur Pflegefachkraft.',
    exampleVi: 'Tôi đang theo học nghề điều dưỡng viên.',
    forms: ['Ausbildung', 'Ausbildungen'],
    sourceLabel: 'Prototype Fixture (chưa qua QA Phase 8.5)',
    license: 'Original Prototype',
    reviewStatus: 'Prototype Fixture',
  },
  {
    id: 'proto_haus',
    lemma: 'Haus',
    article: 'das',
    plural: 'die Häuser',
    pos: 'Danh từ (Nomen)',
    cefr: 'A1',
    ipa: '/haʊ̯s/',
    meaningVi: 'ngôi nhà',
    meaningEn: 'house',
    exampleDe: 'Das Haus liegt in der Nähe vom Bahnhof.',
    exampleVi: 'Ngôi nhà nằm gần nhà ga.',
    forms: ['Haus', 'Hauses', 'Häuser', 'Häusern'],
    sourceLabel: 'S1/S3 Alpha Pack (CC BY-SA 4.0 · Imported)',
    license: 'CC BY-SA 4.0',
    reviewStatus: 'Imported (chỉ tra cứu)',
  },
  {
    id: 'proto_mensch',
    lemma: 'Mensch',
    article: 'der',
    plural: 'die Menschen',
    pos: 'Danh từ (Nomen)',
    cefr: 'A1',
    ipa: '/mɛnʃ/',
    meaningVi: 'con người, người',
    meaningEn: 'human being, person',
    exampleDe: 'In Berlin leben viele Menschen aus aller Welt.',
    exampleVi: 'Ở Berlin có rất nhiều người đến từ khắp nơi trên thế giới.',
    forms: ['Mensch', 'Menschen'],
    sourceLabel: 'S2/S3 Alpha Pack (CC BY-SA 4.0 · có conflict plural S2/S3)',
    license: 'CC BY-SA 4.0',
    reviewStatus: 'Imported (chỉ tra cứu)',
  },
];

export const LEARNING_MAP_MILESTONES: MapMilestone[] = [
  {
    id: 'vn-start',
    order: 1,
    city: 'Việt Nam · Khởi hành',
    level: 'A1.1',
    titleVi: 'Tự giới thiệu & Làm quen',
    status: 'completed',
    chaptersTotal: 3,
    chaptersDone: 3,
    objectives: ['Chào hỏi thân mật & trang trọng (du / Sie)', 'Giới thiệu tên, quê quán, ngôn ngữ', 'Chia động từ hiện tại cơ bản'],
    cultureNote: 'Tại Đức, dùng "Sie" với đồng nghiệp mới, thầy cô và cơ quan hành chính cho đến khi đối phương đề nghị chuyển sang "du".',
    x: 68,
    y: 255,
  },
  {
    id: 'frankfurt',
    order: 2,
    city: 'Frankfurt am Main',
    level: 'A1.1',
    titleVi: 'Sân bay, Giao thông & Thời gian',
    status: 'current',
    chaptersTotal: 4,
    chaptersDone: 2,
    objectives: ['Hỏi đường, mua vé tàu S-Bahn / U-Bahn', 'Nói giờ giấc, lịch hẹn đúng giờ', 'Giống danh từ der / die / das'],
    cultureNote: 'Sân bay Frankfurt (FRA) là cửa ngõ phổ biến nhất cho học viên Việt Nam sang Đức học nghề.',
    x: 195,
    y: 205,
  },
  {
    id: 'muenchen',
    order: 3,
    city: 'München',
    level: 'A1.2',
    titleVi: 'Đời sống, Mua sắm & Ẩm thực',
    status: 'available',
    chaptersTotal: 4,
    chaptersDone: 0,
    objectives: ['Đi siêu thị, hỏi giá và số lượng', 'Mạo từ xác định và không xác định ở cách 4 (Akkusativ)', 'Viết tin nhắn ngắn hằng ngày'],
    cultureNote: 'Hệ thống hoàn tiền vỏ chai Pfand (0,08–0,25 €) xuất hiện ở hầu hết siêu thị Đức.',
    x: 328,
    y: 248,
  },
  {
    id: 'stuttgart',
    order: 4,
    city: 'Stuttgart',
    level: 'A2.1',
    titleVi: 'Nhà ở, Hợp đồng & Anmeldung',
    status: 'available',
    chaptersTotal: 4,
    chaptersDone: 0,
    objectives: ['Đọc thông tin thuê phòng WG và Warmmiete', 'Đăng ký cư trú (Anmeldung) tại Bürgeramt', 'Thì quá khứ hoàn thành (Perfekt)'],
    cultureNote: 'Sau khi chuyển đến nơi ở mới tại Đức, bạn cần làm thủ tục Anmeldung trong vòng 14 ngày.',
    x: 455,
    y: 175,
  },
  {
    id: 'koeln',
    order: 5,
    city: 'Köln',
    level: 'A2.2',
    titleVi: 'Sức khỏe, Bác sĩ & Bảo hiểm',
    status: 'available',
    chaptersTotal: 4,
    chaptersDone: 0,
    objectives: ['Đặt lịch khám bệnh (Termin vereinbaren)', 'Mô tả triệu chứng và xin giấy nghỉ ốm (AU)', 'Động từ khuyết thiếu & câu phụ weil / dass'],
    cultureNote: 'Bảo hiểm y tế công (Gesetzliche Krankenversicherung) là bắt buộc khi học Ausbildung.',
    x: 580,
    y: 120,
  },
  {
    id: 'hamburg',
    order: 6,
    city: 'Hamburg',
    level: 'B1.1',
    titleVi: 'Công việc & Giao tiếp công sở',
    status: 'available',
    chaptersTotal: 5,
    chaptersDone: 0,
    objectives: ['Viết email chuyên nghiệp và gọi điện công việc', 'Trình bày ý kiến, đề xuất và phản hồi lịch sự', 'Mệnh đề quan hệ & cách 3 (Dativ)'],
    cultureNote: 'Văn hóa giao tiếp công sở Đức đề cao sự rõ ràng, trực diện nhưng tôn trọng lẫn nhau.',
    x: 705,
    y: 95,
  },
  {
    id: 'berlin',
    order: 7,
    city: 'Berlin',
    level: 'B1.2',
    titleVi: 'Hồ sơ Bewerbung & Phỏng vấn',
    status: 'available',
    chaptersTotal: 5,
    chaptersDone: 0,
    objectives: ['Chuẩn bị Lebenslauf & Anschreiben chuẩn Đức', 'Trả lời câu hỏi phỏng vấn thực tế', 'Thể bị động (Passiv) & Konjunktiv II'],
    cultureNote: 'Một bộ hồ sơ Bewerbung chuẩn thường gồm Anschreiben, Lebenslauf và bản dịch bằng cấp.',
    x: 820,
    y: 155,
  },
  {
    id: 'leipzig',
    order: 8,
    city: 'Leipzig & Dresden',
    level: 'B2',
    titleVi: 'Tiếng Đức chuyên ngành & Luyện B2',
    status: 'roadmap',
    chaptersTotal: 6,
    chaptersDone: 0,
    objectives: ['Đọc tài liệu kỹ thuật / điều dưỡng / nhà hàng', 'Thảo luận chuyên sâu & thuyết trình ngắn', 'Cấu trúc câu nâng cao B2 (tự biên soạn)'],
    cultureNote: 'Giai đoạn B2 mở rộng tự biên soạn trong roadmap dài hạn, không sao chép đề thi bản quyền.',
    x: 925,
    y: 225,
  },
  {
    id: 'ausbildung-goal',
    order: 9,
    city: 'Đích đến · Ausbildung',
    level: 'B2+',
    titleVi: 'Sẵn sàng hội nhập & Nghề nghiệp tại Đức',
    status: 'roadmap',
    chaptersTotal: 4,
    chaptersDone: 0,
    objectives: ['Tình huống tại nơi thực tập & trường nghề (Berufsschule)', 'Báo cáo ca làm, trao đổi với Ausbilder', 'Kỹ năng sống tự lập lâu dài'],
    cultureNote: 'Hệ thống đào tạo kép (Duale Ausbildung) kết hợp lý thuyết ở Berufsschule và thực hành hưởng lương tại doanh nghiệp.',
    x: 1030,
    y: 135,
  },
];

export const PROTOTYPE_TRANSLATIONS: TranslationItem[] = [
  {
    id: 'tr_proto_1',
    level: 'A1',
    topic: 'Tự giới thiệu',
    direction: 'VI→DE',
    promptVi: 'Tôi tên là Minh và tôi sống ở München.',
    acceptedAnswers: [
      'Ich heiße Minh und ich wohne in München.',
      'Ich heiße Minh und wohne in München.',
      'Mein Name ist Minh und ich wohne in München.',
    ],
    hints: [
      'Động từ "tên là" = heißen (chia ngôi ich: heiße).',
      'Động từ "sống ở" = wohnen (chia ngôi ich: wohne + in München).',
      'Gợi ý cấu trúc: Ich heiße Minh und ich wohne in München.',
    ],
    grammarId: 'gram_praesens',
    grammarTitle: 'Chia động từ thì hiện tại (Präsens)',
    explanationVi: 'Với ngôi "ich", động từ đều (wohnen) và động từ gốc kết thúc bằng -ß (heißen) đều thêm đuôi -e: ich heiße, ich wohne.',
    reviewStatus: 'Prototype Fixture',
  },
  {
    id: 'tr_proto_2',
    level: 'A1',
    topic: 'Tự giới thiệu',
    direction: 'VI→DE',
    promptVi: 'Bạn có nói tiếng Đức không?',
    acceptedAnswers: [
      'Sprichst du Deutsch?',
      'Sprechen Sie Deutsch?',
    ],
    hints: [
      'Câu hỏi Có/Không (Ja/Nein-Frage) đưa động từ lên vị trí số 1.',
      'Động từ sprechen đổi nguyên âm e → i ở ngôi du: sprichst.',
      'Đáp án gợi ý: Sprichst du Deutsch? (hoặc Sprechen Sie Deutsch?).',
    ],
    grammarId: 'gram_word_order',
    grammarTitle: 'Trật tự từ — Động từ vị trí 2 & Câu hỏi',
    explanationVi: 'Trong câu hỏi không có từ để hỏi (W-Wort), động từ chia đứng ngay đầu câu (vị trí 1).',
    reviewStatus: 'Prototype Fixture',
  },
];

export const PROTOTYPE_GRAMMAR_LESSONS: GrammarLesson[] = [
  {
    id: 'gram_praesens',
    level: 'A1',
    title: 'Chia động từ thì hiện tại (Präsens)',
    subtitleVi: 'Quy tắc chia động từ đều và biến âm e → i cho giao tiếp A1',
    formula: 'Gốc động từ (Verbstamm) + đuôi ngôi (-e, -st, -t, -en, -t, -en)',
    summaryVi: 'Trong tiếng Đức, động từ luôn thay đổi đuôi theo chủ ngữ. Với đa số động từ, chỉ cần bỏ "-en" ở dạng nguyên thể (ví dụ: wohnen → wohn-) rồi ghép đuôi tương ứng.',
    tableHeaders: ['Ngôi (Person)', 'Đuôi chuẩn', 'wohnen (đều)', 'heißen (gốc -ß)', 'sprechen (e → i)'],
    tableRows: [
      ['ich (tôi)', '-e', 'wohne', 'heiße', 'spreche'],
      ['du (bạn)', '-st', 'wohnst', 'heißt', 'sprichst'],
      ['er / sie / es', '-t', 'wohnt', 'heißt', 'spricht'],
      ['wir (chúng tôi)', '-en', 'wohnen', 'heißen', 'sprechen'],
      ['ihr (các bạn)', '-t', 'wohnt', 'heißt', 'sprecht'],
      ['sie / Sie (họ / Ngài)', '-en', 'wohnen', 'heißen', 'sprechen'],
    ],
    examples: [
      { de: 'Ich wohne in Frankfurt und lerne Deutsch.', vi: 'Tôi sống ở Frankfurt và học tiếng Đức.' },
      { de: 'Sprichst du auch Englisch?', vi: 'Bạn cũng nói tiếng Anh chứ?', note: 'Động từ sprechen biến âm e → i ở ngôi du / er / sie / es.' },
      { de: 'Wie heißen Sie?', vi: 'Ngài tên là gì ạ?', note: 'Gốc heiß- đã có ß nên ngôi du chỉ thêm -t (heißt), không thêm -st.' },
    ],
    commonMistakeVi: 'Người Việt thường quên biến âm ở ngôi "du" và "er/sie/es" (viết nhầm "du sprechst" thay vì "du sprichst") hoặc giữ nguyên dạng nguyên thể khi nói nhanh.',
    exercises: [
      {
        id: 'ex_1',
        prompt: 'Chọn dạng đúng: "Du ___ sehr gut Deutsch." (sprechen)',
        options: ['sprechst', 'sprichst', 'spricht'],
        correctIndex: 1,
        explanationVi: 'Ngôi "du" của động từ "sprechen" biến âm e → i và thêm đuôi -st → "sprichst".',
      },
      {
        id: 'ex_2',
        prompt: 'Chọn dạng đúng: "Wie ___ du?" (heißen)',
        options: ['heißst', 'heißt', 'heiße'],
        correctIndex: 1,
        explanationVi: 'Gốc "heiß-" kết thúc bằng ß nên ngôi "du" chỉ thêm -t → "heißt".',
      },
    ],
  },
  {
    id: 'gram_articles',
    level: 'A1',
    title: 'Mạo từ & Giống danh từ (der / die / das)',
    subtitleVi: 'Học danh từ luôn đi kèm mạo từ và dạng số nhiều ngay từ đầu',
    formula: 'der (giống đực) · die (giống cái) · das (giống trung) · die (số nhiều)',
    summaryVi: 'Mọi danh từ tiếng Đức đều viết hoa chữ cái đầu và có một trong ba giống ngữ pháp. Không nên đoán giống theo nghĩa tiếng Việt mà cần học theo cụm "mạo từ + danh từ + số nhiều".',
    tableHeaders: ['Mạo từ', 'Giống ngữ pháp', 'Ví dụ A1', 'Dấu hiệu hay gặp'],
    tableRows: [
      ['der', 'Giống đực (Maskulin)', 'der Name, der Bahnhof', 'Đuôi -er, -ling, ngày/tháng/mùa'],
      ['die', 'Giống cái (Feminin)', 'die Ausbildung, die Schule', 'Đuôi -ung, -heit, -keit, -schaft, -tion'],
      ['das', 'Giống trung (Neutrum)', 'das Haus, das Deutsch', 'Đuôi -chen, -lein, -ment, tên ngôn ngữ'],
      ['die (Pl.)', 'Số nhiều (Plural)', 'die Namen, die Häuser', 'Mọi giống ở số nhiều đều dùng "die"'],
    ],
    examples: [
      { de: 'Die Ausbildung dauert drei Jahre.', vi: 'Chương trình học nghề kéo dài ba năm.', note: 'Mọi danh từ kết thúc bằng -ung đều là giống cái (die).' },
      { de: 'Das Haus hat einen kleinen Garten.', vi: 'Ngôi nhà có một khu vườn nhỏ.' },
    ],
    commonMistakeVi: 'Chỉ nhớ "Ausbildung = học nghề" mà không nhớ "die Ausbildung" sẽ gây sai hàng loạt khi chia cách Akkusativ và Dativ ở A2–B1.',
    exercises: [
      {
        id: 'ex_art_1',
        prompt: 'Mạo từ đúng của "Ausbildung" là gì?',
        options: ['der Ausbildung', 'die Ausbildung', 'das Ausbildung'],
        correctIndex: 1,
        explanationVi: 'Danh từ kết thúc bằng đuôi "-ung" luôn là giống cái → "die Ausbildung".',
      },
    ],
  },
  {
    id: 'gram_word_order',
    level: 'A1',
    title: 'Trật tự từ — Động từ ở vị trí 2 (V2)',
    subtitleVi: 'Xương sống của câu trần thuật và câu hỏi trong tiếng Đức',
    formula: 'Câu trần thuật: [Vị trí 1] + [Động từ chia] + [Phần còn lại] · Câu hỏi Ja/Nein: [Động từ chia] + [Chủ ngữ]...',
    summaryVi: 'Trong câu trần thuật tiếng Đức, động từ chia luôn đứng ở vị trí thứ 2 (không nhất thiết là từ thứ 2). Nếu đảo trạng ngữ thời gian lên đầu câu, chủ ngữ phải lùi về sau động từ.',
    tableHeaders: ['Loại câu', 'Vị trí 1', 'Vị trí 2 (Động từ)', 'Phần còn lại'],
    tableRows: [
      ['Trần thuật cơ bản', 'Ich', 'wohne', 'seit März in München.'],
      ['Đảo trạng ngữ', 'Seit März', 'wohne', 'ich in München.'],
      ['Câu hỏi W-Frage', 'Wo', 'wohnst', 'du?'],
      ['Câu hỏi Ja/Nein', '—', 'Wohnst (V1)', 'du in München?'],
    ],
    examples: [
      { de: 'Heute lerne ich zwanzig Minuten Deutsch.', vi: 'Hôm nay tôi học tiếng Đức hai mươi phút.', note: '"Heute" chiếm vị trí 1 nên động từ "lerne" đứng vị trí 2, trước "ich".' },
    ],
    commonMistakeVi: 'Dịch từng từ theo tiếng Việt ("Heute ich lerne...") là lỗi phổ biến nhất ở A1 vì đẩy động từ xuống vị trí 3.',
    exercises: [
      {
        id: 'ex_wo_1',
        prompt: 'Câu nào đúng trật tự từ V2?',
        options: ['Heute ich gehe zur Schule.', 'Heute gehe ich zur Schule.', 'Ich heute gehe zur Schule.'],
        correctIndex: 1,
        explanationVi: 'Khi "Heute" ở vị trí 1, động từ chia "gehe" bắt buộc ở vị trí 2 ngay sau nó.',
      },
    ],
  },
];

export const INITIAL_DAILY_QUESTS: DailyQuestItem[] = [
  { id: 'q1', title: 'Ôn 5 thẻ từ vựng chủ đề Tự giới thiệu', progressText: '3 / 5 thẻ', xp: 20, completed: false, route: '/flashcards' },
  { id: 'q2', title: 'Hoàn thành 2 câu luyện dịch VI → DE', progressText: '1 / 2 câu', xp: 30, completed: false, route: '/translation' },
  { id: 'q3', title: 'Đọc quy tắc Chia động từ Präsens & làm bài tập nhỏ', progressText: 'Đã mở bài', xp: 15, completed: true, route: '/grammar' },
];
