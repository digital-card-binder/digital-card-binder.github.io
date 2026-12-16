# UI·UX 3단계 작업 및 검증

2026-12-16 KST. **3단계 완료.** [개발 PR #495](https://github.com/digital-card-binder/digital-card-binder.github.io/pull/495)의 검증 커밋은 `9358992573d90916f452830cf2d8fa53dee2d4b1`이다. [2단계 조사 문서](https://github.com/digital-card-binder/digital-card-binder.github.io/blob/docs/ui-ux-stage2-review/docs/ui-ux-stage2-review.md)를 기준으로 진행했다.

| 항목 | 결과 |
|---|---|
| 보유 상태 필터 | 기존 공통 제어 모듈에 프로모·나만의 도감을 연결했다. 공통 상단 줄에서 전체·보유·미보유 및 접근성 선택 상태가 동일하게 동작한다. 원래 필터 이벤트와 도감별 고유 필터는 유지한다. |
| 그리드 열 변경 | 나만의 도감 모바일 2·4열 전환을 공통 보유 상태 줄에 배치하고, 다른 도감과 같은 ‘N열로 보기’ 표기를 쓴다. 원래 저장 키, 모바일 선택 범위와 PC의 기존 레이아웃은 변경하지 않았다. |
| 상세 이동 후 복귀 | 작가·일러스트 테마·화석 도감에서 이전·다음 이동, 키보드 또는 터치 스와이프, 상세 닫기 후 원래 카드에 포커스가 돌아오고 목록 위치가 유지되는지 확인했다. 검사한 Chromium PC·모바일 경로에서 오류가 재현되지 않아 상세 이동 모듈을 변경하지 않았다. |
| 데이터와 작업 범위 | 카드 ID, 수집 데이터, Firebase 및 무료 운영 구조의 변경이 없다. 통합 검색과 수집 통계는 범위에서 제외했다. |

## 테스트

- [Browser QA](https://github.com/digital-card-binder/digital-card-binder.github.io/actions/runs/49820979181) 통과. 데스크톱 및 모바일 Chromium 에뮬레이션. 실제 Windows·Galaxy 기기 시험은 하지 않았다.
- [Verify](https://github.com/digital-card-binder/digital-card-binder.github.io/actions/runs/49820979189) 및 [읽기 전용 운영 점검](https://github.com/digital-card-binder/digital-card-binder.github.io/actions/runs/49820979122) 통과.
- 첫 실행에서 툴바의 다음 형제 요소를 강제한 검사만 PC·모바일에서 실패했다. 합법적인 DOM 구조에서도 발생하는 검사 조건을 실제 툴바가 그리드보다 위에 있는지 확인하도록 고쳤으며, 최종 실행은 통과했다.

## 변경 파일

- `collector-nav.js`, `collector.css` — 공통 보유 상태 UI 적용 범위와 스타일.
- `dex-compact.js`, `dex-compact.css`, `custom.html` — 모바일 열 전환 통일.
- `tests/browser/dex.spec.mjs` — 상태·열 설정 및 상세 복귀 회귀 검사.
- `site-version.json`과 HTML의 버전 쿼리 — 공통 자산 반영.

검증 범위 내 미해결 오류는 없다. 개발 PR은 미병합이며 배포하지 않았다. 문서는 별도 브랜치에 저장해 검증된 개발 PR의 커밋과 검사 결과를 유지한다.
