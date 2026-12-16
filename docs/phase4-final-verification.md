# 4차 안정화 최종 검증

검증일 2026-12-16 KST  
검증한 운영 기준 Main `9cca3760dc0097232be34551bcc17bec6069c8e9`  
판정 **4-A·4-B 반영과 자동 검증 완료. 전체 종료 기준 중 실기기 성능 및 보완 이미지 검증은 미완료.**

## 재사용한 검증 결과

| 영역 | 확인 결과 |
|---|---|
| 이미지 무결성 | [기존 이미지 검사](https://github.com/digital-card-binder/digital-card-binder.github.io/actions/runs/49465252641)에서 공개·보관 URL 22,100개 응답 및 디코딩 성공, 오류 0개. 일부는 의도된 안내 이미지이므로 카드 정체성 전체 확인을 의미하지 않는다. 비교 대상 도감 사이 이미지 불일치 0건. |
| 후속 변경 | [한국판 ADV 34장](https://github.com/digital-card-binder/digital-card-binder.github.io/pull/491)의 운영 파일은 첨부본과 일치했고, 공통 경로에서 카드 ID와 위시리스트 식별자가 유지됐다. 이후 자동 작가 도감 동기화 전후 작가 전체·간소화 파일의 이미지 참조 집합을 비교한 결과 추가·제거 0건이었다. |
| 저장소와 외부 요청 | 기존 검사에서 카드 이미지 응답은 관리 중인 GitHub Pages 또는 Cloudflare Pages 도메인으로 연결됐다. [4-A](https://github.com/digital-card-binder/digital-card-binder.github.io/pull/492)에서 팩 CSS 2곳을 동일한 SHA-256의 GitHub Pages 파일로 통일했다. CDN 복사본은 기존 주소 호환을 위해 보존했다. |
| 중복과 오연결 | 기존 감사에서 SHA-256 중복 1,234그룹, 이름이 다른 동일 파일 34그룹, 캐시 주소별 파일 충돌 0건. 인쇄판 차이와 기존 참조 보존을 위해 미확정 그룹은 삭제하지 않았다. |
| 기능·수집 기록 | [최신 Main Verify](https://github.com/digital-card-binder/digital-card-binder.github.io/actions/runs/49727770376), [Browser QA 62건](https://github.com/digital-card-binder/digital-card-binder.github.io/actions/runs/49727770336), [읽기 전용 운영 점검](https://github.com/digital-card-binder/digital-card-binder.github.io/actions/runs/49727770341) 모두 통과. 4-A·4-B에 카드 ID, 수집 데이터 구조 및 Firebase 규칙 변경 없음. 실제 계정 쓰기 검증은 수행하지 않았다. |
| 무료 운영 | 신규 유료 서비스·API 없음. 기존 GitHub Pages와 Cloudflare Pages 사용. 관리 계정 전체의 사용량 및 무료 한도 잔여분은 미확인. |
| 배포 | [4-A Pages](https://github.com/digital-card-binder/digital-card-binder.github.io/actions/runs/49725723926)와 [최신 Pages](https://github.com/digital-card-binder/digital-card-binder.github.io/actions/runs/49727768116) 성공. 4-A의 CSS 및 4-B의 버전이 붙은 운영 AR 스크립트 반영 확인 기록을 재사용했다. |

## 성능 측정

이전 [기준 측정](https://github.com/digital-card-binder/digital-card-binder.github.io/actions/runs/49461676600)과 [개선 측정](https://github.com/digital-card-binder/digital-card-binder.github.io/actions/runs/49465252631)의 Chromium 중앙값이다. Linux 러너의 데스크톱 프로필과 Pixel 7 프로필이며, Windows Chrome·Galaxy S26 Ultra 실기기 측정은 아니다.

| 지표 | 이전 | 이후 |
|---|---:|---:|
| PC 초기 로딩 | 815ms | 530ms |
| 모바일 초기 로딩 | 675ms | 427ms |
| PC 첫 이미지 | 1,765ms | 1,267ms |
| 모바일 첫 이미지 | 988ms | 698ms |
| 저속 모바일 첫 이미지 | 14.64초 | 14.60초 |
| 모바일 상세 다음 카드 | 68ms | 49ms |
| PC / 일반 모바일 이미지 요청 | 34 / 12 | 34 / 12 |

[4-B](https://github.com/digital-card-binder/digital-card-binder.github.io/pull/493) 이후 재방문에서는 기존 JSON 3건을 서버에 재검증한다. 운영 HTTP 검증에서 세 JSON의 압축 본문은 전체 응답 92,569바이트, 변경 없는 ETag의 304 응답 0바이트였다. 이는 HTTP 본문 비교이며 브라우저 체감 시간이나 냉간 로딩 개선으로 환산하지 않는다.

## 남은 확인 항목

- ADV 한국판 원본 [미확보 23장](adv-korean-image-backlog.md)은 기존 목록으로 관리한다. 추가 검색을 수행하지 않았다.
- 앞선 별도 감사에서 안내 이미지가 표시되는 39장은 그대로이며, ADV 23장과 별도다. 위의 중복 34그룹도 카드 정체성 대조를 마치기 전까지 보류한다.
- Windows Chrome과 Galaxy S26 Ultra 실기기, 실제 계정 저장, 관리 계정 잔여 한도는 미확인이다. 저속 모바일 최초 이미지와 이미지 전송량은 기존 측정에서 뚜렷한 개선이 없었다.
- 최종 검증에서 즉시 수정할 신규 오류를 확인하지 못했다. 검사 결과 문서만 추가하며, 별도 테스트 재실행이나 배포 트리거는 가동하지 않는다.

## 동일 파일 34그룹 후속 판정

[그룹별 판정 및 한국판 원본 보완 목록](phase4-duplicate-image-review.md). 정상 대표 그림을 쓰는 26그룹의 표시 URL을 통합했고, 인쇄판·그림이 다른 8그룹의 11개 대상은 원본 미확보로 기록했다. 이 판정은 앞 절의 기존 보류 상태를 갱신한다.
