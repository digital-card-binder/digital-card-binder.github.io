"use strict";

(function () {
  const root = (window.DigitalCardBinder = window.DigitalCardBinder || {});

  function cleanPart(value) {
    return String(value ?? "").trim().replace(/\s+/g, " ");
  }

  function normalizedPart(value) {
    return cleanPart(value).toLowerCase();
  }

  function groupIdentity(group, groupIndex) {
    return String(group?.code || group?.name || group?.title || groupIndex);
  }

  function cardIdentity(collectionId, group, card, groupIndex, cardIndex) {
    const groupId = groupIdentity(group, groupIndex);
    const accountIndex = Number.isInteger(card?.accountIndex)
      ? card.accountIndex
      : cardIndex;

    if (collectionId === "trainerPokemon") {
      return [
        "trainerPokemon",
        groupId,
        (collectionId === "artThemes" && card?.legacyIdentityCode) || card?.meta || card?.code || card?.name || cardIndex,
        accountIndex,
      ].join("::");
    }

    if (collectionId === "artist") {
      return [
        groupId,
        card?.set || "",
        card?.cardNumber || "",
        card?.order ?? cardIndex,
      ].join("::");
    }

    if (collectionId === "series") {
      return [
        groupId,
        card?.code || card?.meta || cardIndex,
        accountIndex,
      ].join("::");
    }

    return [
      groupId,
      card?.meta || card?.code || card?.name || cardIndex,
      accountIndex,
    ].join("::");
  }

  function artistSetAliases(card) {
    const aliases = new Set();
    const directSet = cleanPart(card?.set);
    if (directSet) aliases.add(directSet);

    for (const source of [card?.image, card?.originalImage]) {
      const value = cleanPart(source);
      if (!value) continue;
      const pathname = value.split(/[?#]/, 1)[0];
      const filename = pathname.split("/").pop() || "";
      const match = filename.match(/^([^_]+)_\d+/i);
      if (match?.[1]) aliases.add(match[1]);
    }

    return [...aliases];
  }

  function cardCompatibilityKeys(collectionId, group, card, groupIndex, cardIndex) {
    const groupId = normalizedPart(groupIdentity(group, groupIndex));

    if (collectionId === "series") {
      const codes = [
        card?.code || card?.meta || cardIndex,
        ...(Array.isArray(card?.legacyCodes) ? card.legacyCodes : []),
        // Retain old SN_026 ownership as an alias of the sole unique unnumbered
        // Lightning Energy (SN_025). Original Firebase keys remain untouched.
        ...(groupId === "sn" && normalizedPart(card?.code) === "sn_025/024"
          ? ["sn_026/024"] : []),
      ]
        .map(normalizedPart)
        .filter(Boolean);
      return [...new Set(codes)].map(
        (code) => `series::${groupId}::${code}`,
      );
    }

    if (collectionId === "artist") {
      const number = normalizedPart(card?.cardNumber || "");
      if (!number) return [];
      // 작가가 바로잡혀 다른 작가 도감으로 옮겨진 카드는 예전 작가 이름의 보유 기록도 이어받는다.
      const groupIds = [
        groupId,
        ...(Array.isArray(card?.legacyArtists) ? card.legacyArtists : [])
          .map(normalizedPart)
          .filter(Boolean),
      ];
      return groupIds.flatMap((id) =>
        artistSetAliases(card)
          .map((setCode) => normalizedPart(setCode))
          .filter(Boolean)
          .map((setCode) => `artist::${id}::${setCode}::${number}`),
      );
    }

    return [];
  }

  function storedCompatibilityKey(collectionId, key) {
    const parts = cleanPart(key).split("::").map(cleanPart);

    if (collectionId === "series" && parts.length === 3) {
      const groupId = normalizedPart(parts[0]);
      const code = normalizedPart(parts[1]);
      return groupId && code ? `series::${groupId}::${code}` : "";
    }

    if (collectionId === "artist" && parts.length === 4) {
      const artist = normalizedPart(parts[0]);
      const setCode = normalizedPart(parts[1]);
      const number = normalizedPart(parts[2]);
      return artist && setCode && number
        ? `artist::${artist}::${setCode}::${number}`
        : "";
    }

    return "";
  }

  // 카드 상단에 보여 줄 "세트 / #번호" 라벨 (예: "M6a / #001").
  function cardTag(set, number) {
    let code = cleanPart(set);
    if (code && /^[a-z]+\d/.test(code)) {
      code = code.replace(/^[a-z]+/, (prefix) => prefix.toUpperCase());
    }
    const digits = String(number ?? "").match(/\d+/);
    const no = digits ? (digits[0].length < 3 ? digits[0].padStart(3, "0") : digits[0]) : "";
    return [code, no ? `#${no}` : ""].filter(Boolean).join(" / ");
  }


  // 세트 코드 → 한글 시리즈 이름. data/series*.json에서 만든 표시용 목록이다(소유 기록과 무관).
  const SET_NAMES = {"base":"Base Set","adv1":"제1탄 확장팩","adv1-k":"구성완료스타터 나무지기덱","adv1-a":"구성완료스타터 아차모덱","adv1-m":"구성완료스타터 물짱이덱","advp":"ADV 프로모 카드","bs1":"모험의 시작","bs2":"불꽃 튀는 대결","bs3":"시공의 격돌","bs4":"또 다른 세계","bs5":"7개의 신비","bs6":"암흑의 초승달","bs7":"보이지 않는 힘","bs8":"화려한 전설","bs9":"호수의 기적","bs10":"고대의 수호자","csd":"크레세리아 덱","dgd":"디아루가 덱","drd":"다크라이 덱","pkd":"펄기아 덱","st1":"DP 랜덤 구축덱","dpp":"DP 프로모 카드","bw1-bb":"블랙 컬렉션","bw1-bw":"화이트 컬렉션","bd":"볼트로스 덱","td":"토네로스 덱","fs":"BW 퍼스트 세트","bw2":"레드 컬렉션","btv":"배틀 체인지덱 비크티니 덱","bgc":"배틀 강화덱 - 코바르온 덱","pbg":"플라스마단 스페셜 세트","bgt":"배틀 강화덱 - 테라키온 덱","bgv":"배틀 강화덱 - 비리디온 덱","bw3-bh":"헤일 블리자드","bw3-bp":"사이코 드라이브","bw4":"다크러시","bkr":"배틀 강화 60장 덱 - 레시라무 EX","bgz":"배틀 강화 60장 덱 - 제크로무 EX","dc":"드래곤 컬렉션","bw5-brn":"드래곤 블레이드","bw5-brz":"드래곤 블라스트","gbr":"한카리아스 덱","szd":"삼삼드래 덱","bw6-bc":"콜드플레어","bw6-bf":"프리즈볼트","kd":"트레이너 세트 「케르디오」","bw7":"플라스마게일","ppd":"플라스마단 파워 덱","bgb":"배틀 강화 60장 덱 - 블랙큐레무 EX","bgw":"배틀 강화 60장 덱 - 화이트큐레무 EX","bw8-brf":"스파이럴포스","bw8-brn":"볼트너클","sc":"샤이니 컬렉션","bw9":"메갈로캐논","k+k":"최강 폭류 덱 「거북왕 + 큐레무 EX」","mg-bg":"30장 덱 대전 게노세크트","mg-bm":"30장 덱 대전 뮤츠","ebb":"EX 배틀 부스트","bwp":"BW 프로모 카드","xy":"THE BEST OF XY","cp6":"확장팩 BASE PACK 20th Anniversary","cp5":"환상 전설 드림 컬렉션","xy11-br":"냉혹한 반역자","xy11-bb":"타오르는 투사","cp4":"프리미엄 챔피언팩","xy10":"초능력의 제왕","xyh":"메가 배틀 덱 「M다부니 EX」","xyg":"퍼펙트 배틀 덱 「지가르데 EX」","cp3":"포켓심쿵 컬렉션","20th":"트레이너 세트 20th Anniversary","xy9":"천공의 분노","xyf":"콤보 덱 「골덕 BREAK +펄기아 EX」","xy8-bb":"푸른 충격","ubd":"덱 「음번 BREAK」","rbd":"덱 「라이츄 BREAK」","xy8-br":"붉은 섬광","xye":"대전 세트 「염무왕 EX vs 토게키스 EX」","cp2":"레전드 컬렉션","xy7":"밴디트링","xy6":"에메랄드 브레이크","xyd":"메가 배틀 덱 「M레쿠쟈 EX」","cp1":"마그마단vs아쿠아단 더블크라이시스","xy5-bg":"가이아 볼케이노","xy5-bt":"타이달스톰","xyc":"레전드 배틀 덱 「제르네아스 EX+이벨타르 EX」","xyb":"하이퍼 메탈 체인 덱 「디아루가 EX+킬가르도 EX」","xy4":"팬텀게이트","xy3":"라이징피스트","xya":"메가 배틀 덱 「M리자몽 EX」","xy2":"와일드 블레이즈","x30":"제르네아스 덱","y30":"이벨타르 덱","xy1-bx":"X컬렉션","xy1-by":"Y컬렉션","fxy":"XY 퍼스트 세트","xyp":"XY 프로모","mez":"MEGA 스타터 세트 ex 「조로아&조로아크 ex」","mem":"MEGA 스타터 세트 ex 「나오하&마스카나 ex」","mee":"MEGA 스타터 세트 ex 「이브이 ex」","s1w":"소드","s1h":"실드","s1a":"VMAX라이징","s2":"반역크래시","s2a":"폭염워커","s3":"무한존","s3a":"전설의 고동","s4":"앙천의 볼트태클","s4a":"샤이니스타 V","s5i":"일격마스터","s5r":"연격마스터","s5a":"쌍벽의 파이터","s6h":"백은의 랜스","s6k":"칠흑의 가이스트","s6a":"이브이 히어로즈","s7d":"마천퍼펙트","s7r":"창공스트림","s8":"퓨전아츠","s8a":"25th ANNIVERSARY COLLECTION","s8b":"VMAX 클라이맥스","s9":"스타버스","s9a":"배틀리전","s10p":"스페이스 저글러","s10d":"타임게이저","s10a":"다크판타스마","s10b":"Pokémon GO","s11":"로스트어비스","s11a":"백열의 아르카나","s12":"패러다임트리거","s12a":"VSTAR 유니버스","sm1s":"썬 컬렉션","sm1m":"문 컬렉션","sm1+":"썬&문","sm60a":"전력 배틀 스타터 세트 「루가루암 GX」","sm2k":"알로라의 햇빛","sm2l":"알로라의 달빛","sm2+":"새로운 시련","sm3h":"어둠을 밝힌 무지개","sm3n":"빛을 삼킨 어둠","sm3+":"빛나는 전설","sm4s":"각성의 용사","sm4a":"초차원의 침략자","sm4+":"GX 배틀부스트","sm5s":"울트라썬","sm5m":"울트라문","sm5+":"울트라포스","sm6":"금단의 빛","sm6a":"드래곤스톰","sm6b":"챔피언로드","sm7":"창공의 카리스마","sm7a":"플라스마 스파크","sm7b":"페어리라이즈","sm8":"버스트임팩트","sm8a":"다크오더","sm8b":"GX 울트라샤이니","sm9":"태그볼트","sm9a":"나이트유니슨","sm9b":"풀메탈월","sm10":"더블블레이즈","sm10a":"GG엔드","sm10b":"스카이레전드","smp2":"영화 스페셜 팩 「명탐정 피카츄」","sm11":"미라클트윈","sm11a":"리믹스바우트","sm11b":"드림리그","sm12":"얼터제네시스","sm12a":"TAG TEAM GX 태그올스타즈","smp":"썬&문 프로모 카드","sm30a":"썬&문 랜덤30장덱","sm60b":"전격 스타터 세트 「라이코 GX」","sv1s":"스칼렛 ex","sv1v":"바이올렛 ex","sv1a":"트리플렛비트","sv2d":"클레이버스트","sv2p":"스노해저드","sv2a":"포켓몬카드 151","sv3":"흑염의 지배자","sv3a":"레이징서프","sv4k":"고대의 포효","sv4m":"미래의 일섬","sv4a":"샤이니트레져 ex","sv5k":"와일드포스","sv5m":"사이버저지","sv5a":"크림슨헤이즈","sv6":"변환의 가면","sv6a":"나이트 원더러","sv7":"스텔라미라클","sv7a":"낙원드래고나","sv8":"초전브레이커","sv8a":"테라스탈 페스타 ex","sv9":"배틀파트너즈","sv9a":"열풍의 아레나","sv10":"로켓단의 영광","sv11b":"블랙볼트","sv11w":"화이트플레어","m1s":"메가심포니아","m1l":"메가브레이브","m2":"인페르노X","m2a":"MEGA 드림 ex","m3":"니힐제로","m4":"닌자스피너","m5":"어비스아이","m6":"스톰에메랄다","m6a":"30th CELEBRATION","mc":"스타트 덱 100 배틀컬렉션","mbd":"스타터 세트 MEGA 「메가디안시 ex」","mbg":"스타터 세트 MEGA 「메가팬텀 ex」","ma":"MEGA 프리미엄 트레이너 박스","m-p":"메가 진화 프로모","svom":"스타터 세트 ex 「마리의 모르페코&오롱털 ex」","svod":"스타터 세트 ex 「성호의 메탕&메타그로스 ex」","svn":"배틀 강화 BOX 「배틀파트너즈」","svm":"스타트 덱 Generations 스페셜 배틀 세트","svp2":"ex 스페셜 세트 ver.2","svls":"스타터 세트 테라스탈타입:스텔라 「파라블레이즈 ex」","svln":"스타터 세트 테라스탈타입:스텔라 「님피아 ex」","svk":"배틀 강화 BOX 「스텔라미라클」","svjp":"배틀 마스터 덱 「파오젠 ex」","svjl":"배틀 마스터 덱 「테라스탈 리자몽 ex」","svi":"배틀 아카데미","svhk":"스타터 덱&강화 세트 「고대의 코라이돈 ex」","svhm":"스타터 덱&강화 세트 「미래의 미라이돈 ex」","svg":"스페셜 덱 세트 ex 「이상해꽃·리자몽·거북왕」","svem":"스타터 세트 테라스탈 「뮤츠 ex」","svel":"스타터 세트 테라스탈 「라우드본 ex」","svf":"배틀 강화 BOX 「흑염의 지배자」","svd":"ex 스타트 덱","svp1":"ex 스페셜 세트","svc":"스타터 세트 ex 피카츄 스페셜 세트","svb":"프리미엄 트레이너 박스 ex","sval":"스타터 세트 ex 「뜨아거&전룡 ex」","svaw":"스타터 세트 ex 「꾸왁스&따라큐 ex」","svam":"스타터 세트 ex 「나오하&루카리오 ex」","sv-p":"스칼렛&바이올렛 프로모 카드","clf":"포켓몬 카드 게임 클래식","clk":"포켓몬 카드 게임 클래식","cll":"포켓몬 카드 게임 클래식","so":"스페셜 덱 세트 「리자몽 VSTAR VS 레쿠쟈 VMAX」","sp6":"VSTAR 스페셜 세트","spd":"VSTAR&VMAX 하이클래스 덱 「테오키스」","spz":"VSTAR&VMAX 하이클래스 덱 「제라오라」","sld":"스타터 세트 VSTAR 「다크라이」","sll":"스타터 세트 VSTAR 「루카리오」","si":"스타트 덱 100","sn":"스타트 덱 100 「피카츄 V & 이브이 V」","s8a-g":"「25th ANNIVERSARY GOLDEN BOX」","sj":"스페셜 덱 세트 「자시안·자마젠타 VS 무한다이노」","s8a-p":"프로모 카드 팩 25th ANNIVERSARY edition","sp5":"스페셜 카드 세트 「뮤츠 V-UNION」 「개굴닌자 V-UNION」 「자시안 V-UNION」","sh":"패밀리 포켓몬 카드 게임","sp4":"VMAX 스페셜 세트 「이브이 히어로즈」","sgg":"하이클래스 덱 「팬텀 VMAX」","sgi":"하이클래스 덱 「인텔리레온 VMAX」","sp3":"「백은의 랜스&칠흑의 가이스트」 BOX","sek":"스타터 세트 VMAX 「거북왕」","sef":"스타터 세트 VMAX 「이상해꽃」","sp2":"VMAX 스페셜 세트","scr":"스타터 세트 VMAX 「리자몽」","scd":"스타터 세트 VMAX 「오롱털」","sp1":"자시안+자마젠타 BOX","sb":"프리미엄 트레이너 박스 「소드&실드」","sa-f":"스타터 세트 V 「격투」","sa-r":"스타터 세트 V 「불꽃」","sa-g":"스타터 세트 V 「풀」","sa-l":"스타터 세트 V 「번개」","sa-w":"스타터 세트 V 「물」","s-p":"소드&실드 프로모 카드","smm":"스타터 세트 TAG TEAM GX","sml":"패밀리 포켓몬 카드 게임","smn":"파워업덱 BOX 「TAG TEAM GX」","smk":"스타터 세트 롱스톤 GX·아쿠스타 GX","smi":"스타터 세트 「불꽃의 부스터 GX」「물의 샤미드 GX」「번개의 쥬피썬더 GX」","sme":"전설 스타터 세트 「솔가레오 GX ･ 루나아라 GX」","smd":"대전 세트 「지우 VS 로켓단」","smc":"개조 스타터 세트 「카푸브루루 GX」","sma":"스타터세트 3종","30th-9":"30th 카드 세트 「나오하・뜨아거・꾸왁스」","30th-8":"30th 카드 세트 「흥나숭・염버니・울머기」","30th-7":"30th 카드 세트 「나몰빼미・냐오불・누리공」","30th-6":"30th 카드 세트 「도치마론・푸호꼬・개구마르」","30th-5":"30th 카드 세트 「주리비얀・뚜꾸리・수댕이」","30th-4":"30th 카드 세트 「모부기・불꽃숭이・팽도리」","30th-3":"30th 카드 세트 「나무지기・아차모・물짱이」","30th-2":"30th 카드 세트 「치코리타・브케인・리아코」","30th-1":"30th 카드 세트 「이상해씨・파이리・꼬부기」"};

  function setName(set) {
    return SET_NAMES[cleanPart(set).toLowerCase()] || "";
  }

  // 테마 도감 카드용 "시리즈 이름 #번호" 라벨. 이름을 모르면 세트 코드로 대신한다.
  function seriesTag(set, number) {
    const name = setName(set);
    if (!name) return cardTag(set, number);
    const digits = String(number ?? "").match(/\d+/);
    const no = digits ? (digits[0].length < 3 ? digits[0].padStart(3, "0") : digits[0]) : "";
    return [name, no ? `#${no}` : ""].filter(Boolean).join(" ");
  }

  // 이미지 주소(/wmimages/SERIES/SET/...)에서 세트 코드를 읽는다.
  function setCodeFromImage(url) {
    const match = String(url || "").match(/\/wmimages\/[^/]+\/([^/]+)\//i);
    return match ? match[1] : "";
  }

  // 희귀도 글자를 등급 색 배지로 그린다. prefix가 있으면 "prefix · 희귀도" 형태로 붙인다.
  function rarityInto(el, rarity, prefix) {
    if (!el) return;
    const value = cleanPart(rarity);
    const lead = cleanPart(prefix);
    el.textContent = "";
    if (lead) el.append(lead);
    if (lead) el.append(" · ");
    const token = document.createElement("span");
    token.className = "rarity-token";
    if (value) token.dataset.rarity = value;
    token.textContent = value || "—";
    el.append(token);
    if (!lead) return;
  }

  root.rarityInto = rarityInto;

  root.cardIdentity = Object.freeze({
    cardTag,
    seriesTag,
    setName,
    setCodeFromImage,
    groupIdentity,
    cardIdentity,
    cardCompatibilityKeys,
    storedCompatibilityKey,
  });
})();
