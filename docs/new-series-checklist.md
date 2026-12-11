# 새 시리즈 추가 체크리스트

새 시리즈를 도감에 넣을 때는 아래를 한 번에 처리한다. 테마 도감은 "나중에"로 미루지 않는다.

1. 공식 카드 검색(pokemoncard.co.kr)에서 카드 번호·이름·일러스트레이터를 읽어 `data/series.json` 맨 뒤에 추가한다(기존 키·순서 유지, 이미지는 공식 URL 로 넣고 이미지 배포 워크플로가 내 저장소로 가져온다).
2. 시리즈 이름은 공식 홈페이지 상품명의 「」 안 이름을 그대로 쓴다.
3. 12개 테마 검수: 카드 이미지를 직접 보고 `node scripts/apply-theme-review.mjs <spec.json>` 으로 반영한다.
4. 화석 도감·트레이너×포켓몬 도감 판독: 이미지를 직접 보고 해당 카드만 추가하고, 결과를 `data/audits/extra-dex-review-status.json` 의 `sets` 에 남긴다. 화석 이름 카드는 `tests/extra-dex-review.test.mjs` 가 자동으로 검사한다.
5. 희귀도는 공식 값이 없으면 `data/rarity-rule-assigned.json` 의 덱 규칙 임시값을 넣고 `python3 scripts/build_rarity_map.py` 와 `npm run national-rarity:sync` 를 실행한다.
6. `npm run site:prepare`, `npm run site:check`, `node --test tests/*.test.mjs` 를 통과시키고 고정 수치 테스트를 갱신한다.
7. 푸시 후 `Deploy card images to Cloudflare Pages` 를 `repair_only=true` 로 실행해 이미지를 채우고, 실제 사이트에서 이미지와 데이터를 확인한다.
