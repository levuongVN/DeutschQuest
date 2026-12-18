export type MappingStatus = 'unverified' | 'verified' | 'user-defined';

export interface CurriculumKapitelInfo {
  kapitelId: string;
  number: number;
  label: string;
  objectivesVi: string[];
  mappingStatus: MappingStatus;
}

export interface CurriculumVolumeInfo {
  volumeId: string;
  level: 'A1' | 'A2' | 'B1' | 'B2';
  label: string;
  isbn: string | null;
  kapitels: CurriculumKapitelInfo[];
  mappingStatus: MappingStatus;
  isIndependentTrack: boolean;
}

export interface CurriculumEditionInfo {
  editionId: string;
  textbookName: string;
  editionLabel: string;
  mappingStatus: MappingStatus;
  sourceNoteVi: string;
  volumes: CurriculumVolumeInfo[];
}

function buildGenericKapitels(volumeId: string, startNum: number, count: number, status: MappingStatus): CurriculumKapitelInfo[] {
  return Array.from({ length: count }, (_, idx) => {
    const num = startNum + idx;
    return {
      kapitelId: `${volumeId}-kapitel-${num}`,
      number: num,
      label: `Kapitel ${num} (nhãn chung — chưa tự bịa tên chương)`,
      objectivesVi: [
        'Mục tiêu giao tiếp & ngữ pháp do người học tự đối chiếu theo bản in sở hữu.',
      ],
      mappingStatus: status,
    };
  });
}

/**
 * Verified Klett Netzwerk neu Hybride Ausgabe allango ISBN catalog (docs/CURRICULUM.md)
 * + Independent DeutschQuest B2 & Ausbildung track.
 * Never invents textbook chapter titles or copies copyrighted content.
 */
export const OFFICIAL_CURRICULUM_CATALOG: CurriculumEditionInfo[] = [
  {
    editionId: 'netzwerk-neu-hybride-allango',
    textbookName: 'Netzwerk neu',
    editionLabel: 'Hybride Ausgabe allango (Klett · ISBN xác minh danh mục)',
    mappingStatus: 'unverified',
    sourceNoteVi:
      'ISBN đối chiếu danh mục công khai Klett (13/12/2026). Thứ tự mục tiêu chi tiết theo sách bản in người học sở hữu giữ trạng thái Chưa xác minh cho tới khi tự đối chiếu.',
    volumes: [
      {
        volumeId: 'a1-1',
        level: 'A1',
        label: 'Netzwerk neu A1.1',
        isbn: '978-3-12-607161-1',
        kapitels: buildGenericKapitels('a1-1', 1, 6, 'unverified'),
        mappingStatus: 'unverified',
        isIndependentTrack: false,
      },
      {
        volumeId: 'a1-2',
        level: 'A1',
        label: 'Netzwerk neu A1.2',
        isbn: '978-3-12-607169-7',
        kapitels: buildGenericKapitels('a1-2', 7, 6, 'unverified'),
        mappingStatus: 'unverified',
        isIndependentTrack: false,
      },
      {
        volumeId: 'a2-1',
        level: 'A2',
        label: 'Netzwerk neu A2.1',
        isbn: '978-3-12-607286-1',
        kapitels: buildGenericKapitels('a2-1', 1, 6, 'unverified'),
        mappingStatus: 'unverified',
        isIndependentTrack: false,
      },
      {
        volumeId: 'a2-2',
        level: 'A2',
        label: 'Netzwerk neu A2.2',
        isbn: '978-3-12-607287-8',
        kapitels: buildGenericKapitels('a2-2', 7, 6, 'unverified'),
        mappingStatus: 'unverified',
        isIndependentTrack: false,
      },
      {
        volumeId: 'b1-1',
        level: 'B1',
        label: 'Netzwerk neu B1.1',
        isbn: '978-3-12-607290-8',
        kapitels: buildGenericKapitels('b1-1', 1, 6, 'unverified'),
        mappingStatus: 'unverified',
        isIndependentTrack: false,
      },
      {
        volumeId: 'b1-2',
        level: 'B1',
        label: 'Netzwerk neu B1.2',
        isbn: '978-3-12-607291-5',
        kapitels: buildGenericKapitels('b1-2', 7, 6, 'unverified'),
        mappingStatus: 'unverified',
        isIndependentTrack: false,
      },
    ],
  },
  {
    editionId: 'deutschquest-b2-ausbildung-independent',
    textbookName: 'DeutschQuest B2 & Ausbildung',
    editionLabel: 'Lộ trình B2 & Ausbildung độc lập (tự biên soạn)',
    mappingStatus: 'user-defined',
    sourceNoteVi:
      'Lộ trình B2 độc lập do người học tự định nghĩa, không phụ thuộc sách thương mại; đổi giáo trình luôn bảo toàn 100% lịch sử học & FSRS.',
    volumes: [
      {
        volumeId: 'b2-1',
        level: 'B2',
        label: 'B2.1 Độc lập · Giao tiếp & Đời sống tại Đức',
        isbn: null,
        kapitels: buildGenericKapitels('b2-1', 1, 6, 'user-defined'),
        mappingStatus: 'user-defined',
        isIndependentTrack: true,
      },
      {
        volumeId: 'b2-2',
        level: 'B2',
        label: 'B2.2 Độc lập · Hồ sơ, Phỏng vấn & Công sở Ausbildung',
        isbn: null,
        kapitels: buildGenericKapitels('b2-2', 7, 6, 'user-defined'),
        mappingStatus: 'user-defined',
        isIndependentTrack: true,
      },
    ],
  },
];

export function findKapitelLabel(kapitelId: string): string {
  for (const ed of OFFICIAL_CURRICULUM_CATALOG) {
    for (const vol of ed.volumes) {
      const k = vol.kapitels.find((x) => x.kapitelId === kapitelId);
      if (k) return `${vol.label} · Kapitel ${k.number}`;
    }
  }
  return kapitelId;
}
