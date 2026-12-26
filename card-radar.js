"use strict";
(function () {
  // Bounded default scan covers current MEGA packs and additionally older
  // products with stock observed on public retailer screens. Product keywords
  // are distinct from collection labels and may use retailer catalog spelling.
  const DEFAULT_PRODUCTS = [
    ["m6a", "30th CELEBRATION"], ["m6", "스톰에메랄다"],
    ["m5", "어비스아이"], ["m4", "닌자스피너"],
    ["m3", "니힐제로"], ["m2a", "MEGA드림ex"],
    ["m2", "인페르노X"], ["m1S", "메가심포니아"], ["m1L", "메가브레이브"],
    ["starter-zoroark", "MEGA 스타터 세트 ex 조로아&조로아크 ex"],
    ["sv5m", "사이버저지"], ["sv5k", "와일드포스"]
  ];
  // Publicly listed stock-check product families from Dogam's four convenience
  // retailers and Lotte Mart/Toys R Us, reviewed 2026-10-28. Listings describe
  // candidate products, not permission to copy the competitor's private API.
  // The first 12 are the bounded automatic scan; every other product can be
  // looked up explicitly without flooding external retailer services.
  const SELECTABLE_EXTRA_PRODUCTS = [
    ["sv10","로켓단의 영광"], ["sv11b","블랙볼트"],
    ["sv11w","화이트플레어"], ["sv6a","나이트원더러"],
    ["retail-arena","열풍의 아레나"], ["retail-partners","배틀파트너즈"],
    ["retail-festa","테라스탈 페스타 ex"],
    ["retail-breaker","초전브레이커"], ["retail-dragona","낙원드래고나"],
    ["retail-stellar","스텔라미라클"], ["retail-mask","변환의 가면"],
    ["retail-crimson","크림슨헤이즈"], ["retail-shiny","샤이니트레저 ex"],
    ["retail-ancient","고대의 포효"], ["retail-future","미래의 일섬"],
    ["retail-raging","레이징서프"], ["retail-151","포켓몬 카드 151"],
    ["retail-snow","스노해저드"], ["retail-clay","클레이버스트"],
    ["retail-vstar","VSTAR 유니버스"], ["retail-lost","로스트어비스"],
    ["retail-time","타임게이저"], ["retail-eeveeheroes","이브이 히어로즈"],
    ["retail-starbirth","스타버스"], ["retail-skys","마천퍼펙트"],
    ["retail-silver","백은의 랜스"], ["retail-blackgeist","칠흑의 가이스트"],
    ["retail-start100","MEGA 스타트 덱 100 배틀컬렉션"],
    ["starter-meowscarada","MEGA 스타터 세트 ex 나오하&마스카나 ex"],
    ["starter-eevee","MEGA 스타터 세트 ex 이브이 ex"],
    ["retail-gallade","MEGA 스페셜 카드 세트 메가엘레이드 ex"],
    ["retail-mega-special","MEGA ex 스페셜 세트"]
  ];
  // Different packaging is a different retail product. Never count loose
  // booster packs as booster-box stock or infer a box from a set title.
  const BOX_PRODUCTS = [
    ["m6a-box","30th CELEBRATION 박스"],
    ["m6-box","스톰에메랄다 박스"], ["m5-box","어비스아이 박스"],
    ["m4-box","닌자스피너 박스"], ["m2-box","인페르노X 박스"],
    ["m1L-box","메가브레이브 박스"], ["m1S-box","메가심포니아 박스"],
    ["sv11b-box","블랙볼트 박스"], ["sv11w-box","화이트플레어 박스"],
    ["sv10-box","로켓단의 영광 박스"],
    ["retail-partners-box","배틀파트너즈 박스"],
    ["retail-festa-box","테라스탈 페스타 ex 박스"],
    ["retail-breaker-box","초전브레이커 박스"],
    ["retail-dragona-box","낙원드래고나 박스"],
    ["retail-stellar-box","스텔라미라클 박스"],
    ["sv6a-box","나이트원더러 박스"],
    ["retail-mask-box","변환의 가면 박스"],
    ["retail-crimson-box","크림슨헤이즈 박스"]
  ];
  const PRODUCTS = [...DEFAULT_PRODUCTS,...SELECTABLE_EXTRA_PRODUCTS,...BOX_PRODUCTS];
  // Confirmed by an actual Emart24 public response at 양양물치항점:
  // full starter-set title gave a server error, while the distinct
  // "조로아&조로아크" keyword selected SKU 8800286279914 / quantity 1.
  // This evidence is not permission to republish official POS data.
  const RETAILER_SEARCH_KEYWORDS = new Map([
    ["starter-zoroark","조로아&조로아크"],
    ["starter-meowscarada","나오하&마스카나"],
    ["starter-eevee","스타터 세트 이브이"],
    ["retail-start100","스타트 덱 100"],
    ["retail-gallade","메가엘레이드"],
    ["retail-mega-special","MEGA ex 스페셜 세트"]
  ]);
  const SPECIAL_PRODUCT_CODES=new Set([
    "starter-zoroark","starter-meowscarada","starter-eevee",
    "retail-start100","retail-gallade","retail-mega-special"
  ]);
  const DEFAULT_CENTER = { lat: 37.5665, lng: 126.9780 };
  const MAX_SHOPS = 250;
  const state = {
    center: { ...DEFAULT_CENTER }, locationLabel: "서울시청 (기본 지도)", region: null,
    radiusKm: 10, kind: "all", martBrand: "all", convenienceBrand: "all", pack: "", view: "list", onlyInStock: false,
    shops: [], curatedShops: [], retailerShops: [], masterShops: [], publicShops: [], vendingShops: [], vendingLoadedAt:0, inventory: [], martInventory: [], snapshotInventory: [], snapshotGeneratedAt: "", martProviders: {}, providerNotes: [], providerOutcomes: {}, map: null, radiusCircle: null, pinLayer: null,
    mapLocationError:false, searching: false, hasSearched:false, packRefreshPending:false, locationChosen: false, mapChecked: false,
    progress: { completed: 0, total: 0, successes: 0, failures: 0, active: false }
  };
  const byId = (id) => document.getElementById(id);
  const number = (value) => Number(value);
  const validCoord = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
  const rad = (d) => (d * Math.PI) / 180;
  const distanceKm = (a, b) => {
    const dLat = rad(b.lat - a.lat), dLon = rad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
  };
  function setStatus(message, error) {
    const element = byId("radar-status");
    element.textContent = message;
    element.classList.toggle("error", Boolean(error));
  }
  function errorMessage(error, fallback) {
    return error && error.name === "AbortError" ? "요청 시간이 초과되었습니다. 다시 시도해 주세요." : fallback;
  }
  function make(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }
  function recordCoords(raw) {
    const lat = number(raw.lat !== undefined ? raw.lat : raw.center && raw.center.lat);
    const lng = number(raw.lon !== undefined ? raw.lon : (raw.lng !== undefined ? raw.lng : raw.center && raw.center.lon));
    return validCoord(lat, lng) ? {lat, lng} : null;
  }
  function safeStoreName(tags) {
    return String(tags.name || tags["name:ko"] || tags.brand || tags.operator || "").trim().slice(0,90);
  }
  const SUPPORTED_MART_BRANDS=new Set(["emart","lottemart","toysrus","traders"]);
  const MART_NAME_PATTERN="이마트|E[ -]?Mart|롯데마트|Lotte ?Mart|토이저러스|Toys ?[Rr] ?[Uu]s|트레이더스|Traders";
  const KOREAN_REGIONS=[
    "서울특별시","부산광역시","대구광역시","인천광역시","광주광역시",
    "대전광역시","울산광역시","세종특별자치시","경기도","강원특별자치도",
    "충청북도","충청남도","전북특별자치도","전라남도","경상북도","경상남도",
    "제주특별자치도"
  ];
  function parseAdministrativeRegion(place,name){
    const category=String(place?.class||place?.category||"");
    const bbox=place?.boundingbox;
    if(category!=="boundary"||place?.type!=="administrative"||
      place?.osm_type!=="relation"||!/^\d{1,12}$/.test(String(place?.osm_id||""))||
      !Array.isArray(bbox)||bbox.length!==4)return null;
    const [south,north,west,east]=bbox.map(Number);
    if(![south,north,west,east].every(Number.isFinite)||
      south>=north||west>=east||south<33||north>39.8||west<124||east>132||
      north-south<.003||east-west<.003)return null;
    return {name:String(name||place.name||"선택 지역").trim().slice(0,75),
      bounds:[south,west,north,east],
      areaId:String(3600000000+Number(place.osm_id))};
  }
  function regionSearchActive(){return state.kind==="mart"&&!!state.region;}
  function withinSearchArea(point){
    if(regionSearchActive()){
      const [south,west,north,east]=state.region.bounds;
      return point.lat>=south-.0001&&point.lat<=north+.0001&&
        point.lng>=west-.0001&&point.lng<=east+.0001;
    }
    return distanceKm(state.center,point)<=state.radiusKm+.03;
  }
  function updateRegionControls(){
    const active=regionSearchActive();
    document.querySelectorAll("[data-radius]").forEach(button=>{button.disabled=active;});
    const note=byId("radar-region-scope-note");
    if(note)note.textContent=active
      ? "선택한 행정구역 전체의 주요 마트 위치를 검색합니다. 지도에 등록되지 않은 매장은 누락될 수 있으며 재고 수량은 별도 확인입니다."
      : "내 위치 또는 상세 위치를 기준으로 반경 1~10km 매장을 검색합니다.";
  }
  function category(tags) {
    const name = [tags.name, tags["name:ko"], tags.brand, tags.operator].filter(Boolean).join(" ");
    const shop = String(tags.shop || "");
    if (/이마트\s*24|e[\s._-]*mart\s*24/i.test(name)) return "convenience";
    if (shop === "convenience" || /(?:CU|GS\s?25|세븐일레븐|7.?Eleven)/i.test(name) &&
      !/이마트(?!24)|E-?Mart(?!24)/i.test(name)) return "convenience";
    return SUPPORTED_MART_BRANDS.has(martBrand(name)) ? "mart" : null;
  }
  function martBrand(name) {
    const nameKey=String(name||"").toLowerCase().replace(/[\s._-]+/g,"");
    // Order matters: Traders is operated by Emart but must have its own filter.
    if(/트레이더스|traders/.test(nameKey))return "traders";
    if(/이마트24|emart24/.test(nameKey))return "other";
    if(/코스트코|costco/.test(nameKey))return "costco";
    if(/하나로마트|하나로|hanaromart|nhmart/.test(nameKey))return "hanaro";
    if(/토이저러스|toysrus|토이스러스/.test(nameKey))return "toysrus";
    if(/롯데마트|lottemart/.test(nameKey))return "lottemart";
    if(/홈플러스|homeplus/.test(nameKey))return "homeplus";
    if(/이마트|emart/.test(nameKey))return "emart";
    return "other";
  }
  function martBrandLabel(brand) {
    return {emart:"이마트",traders:"트레이더스",lottemart:"롯데마트",
      toysrus:"토이저러스",homeplus:"홈플러스"}[brand] || "마트";
  }
  const CONVENIENCE_CHAIN_LABELS={cu:"CU",gs25:"GS25",seveneleven:"세븐일레븐",
    emart24:"이마트24",other:"기타 편의점"};
  function convenienceChain(store) {
    const fromDb=String(store.retailerId||"").toLowerCase();
    if(CONVENIENCE_CHAIN_LABELS[fromDb] && fromDb!=="other")return fromDb;
    const label=String(store.chain||store.name||"").toLowerCase().replace(/[\s._-]+/g,"");
    if(/이마트24|emart24/.test(label))return "emart24";
    if(/세븐일레븐|7eleven|seveneleven/.test(label))return "seveneleven";
    if(/gs25/.test(label))return "gs25";
    if(/(?:^|[^a-z])cu|씨유/.test(label))return "cu";
    return "other";
  }
  function selectedKind(store) {
    // Vending locations are sourced separately from the official Pokémon Korea list.
    if(store.kind==="vending")return state.kind==="vending";
    if(!["convenience","mart"].includes(store.kind))return false;
    if(store.kind==="mart" && !SUPPORTED_MART_BRANDS.has(
      martBrand((store.name||'')+' '+(store.chain||''))))return false;
    if(state.kind!=="all" && store.kind!==state.kind)return false;
    if(state.kind==="mart" && state.martBrand!=="all")
      return martBrand((store.name||'')+' '+(store.chain||''))===state.martBrand;
    if(state.kind==="convenience" && state.convenienceBrand!=="all")
      return convenienceChain(store)===state.convenienceBrand;
    return true;
  }
  function currentSummary(count, displayedCount = count) {
    byId("radar-total-stores-label").textContent = state.kind==="vending"?"주변 자판기":"주변 매장";
    const hasResults = state.mapChecked || state.inventory.length > 0 || state.shops.length > 0 || state.retailerShops.length > 0 || state.masterShops.length > 0 || state.publicShops.length > 0;
    const scope=regionSearchActive()?"지역 전체":"반경 "+state.radiusKm+"km";
    byId("radar-summary").textContent = state.locationLabel + " · " + scope +
      (hasResults ? " · " + (state.onlyInStock ? "재고 보유 " : "전체 ") + displayedCount + "곳 표시" : "");
    byId("radar-map-caption").textContent = scope;
    byId("radar-location-label").textContent = "검색 중심: " + state.locationLabel;
    // All map sources can fail at once. In that situation "0 stores" is not
    // supported evidence, and must not be displayed as an absence claim.
    const unresolvedMartMap=state.kind==="mart" && state.mapLocationError &&
      !count && !state.masterShops.length && !state.publicShops.length;
    const visible=hasResults && !unresolvedMartMap;
    byId("radar-total-stores").textContent = visible ? String(count) : "—";
    byId("radar-search-completed").textContent = String(state.progress.successes);
    byId("radar-search-failed").textContent = String(state.progress.failures);
  }
  function updateProgress(stage = "") {
    const { completed, total, active } = state.progress;
    const percent = total > 0 ? Math.min(100, Math.floor(completed / total * 100)) : 0;
    const panel = byId("radar-progress");
    panel.setAttribute("aria-valuenow", String(percent));
    panel.classList.toggle("is-running", active);
    panel.classList.toggle("is-finished", !active && completed > 0 && completed === total);
    byId("radar-progress-fill").style.width = percent + "%";
    byId("radar-progress-percent").textContent = percent + "%";
    byId("radar-progress-stage").textContent = stage || (active ? "재고 조회 중" : completed ? "검색 종료" : "검색 대기");
    const skipped=state.progress.skipped||0;
    byId("radar-progress-detail").textContent = total > 0
      ? "진행 " + completed + " / " + total + "단계 · 재고 확인 처리 " +
        (state.progress.successes+state.progress.failures) +
        "건 · 자동 생략 " + skipped + "건"
      : "검색을 시작하면 재고 조회와 매장 검색 진행 상황이 표시됩니다.";
  }
  function completeProgressStep(success, stage, isApi = true) {
    const p = state.progress;
    p.completed += 1;
    if (isApi && success) p.successes += 1;
    else if (isApi && !success) p.failures += 1;
    updateProgress(stage);
    byId("radar-search-completed").textContent = String(p.successes);
    byId("radar-search-failed").textContent = String(p.failures);
  }
  const PROVIDER_LABELS={cu:"CU",gs25:"GS25",seveneleven:"세븐일레븐",emart24:"이마트24"};
  // Keep these summaries separate from retailer feeds. A successful transport
  // is NOT evidence that every nearby shop was checked or that zero means sold out.
  function providerFailureCategory(error){
    const message=String(error?.message||"");
    if(message==="STOCK_UNAVAILABLE")return "stock_unavailable";
    if(message==="PRODUCT_SKU_UNVERIFIED"||message==="PRODUCT_SKU_CONFLICT")
      return "product_unverified";
    if(message==="SEVENELEVEN_LOCALITY_UNAVAILABLE")return "area_unavailable";
    if(/^HTTP 429\b/.test(message))return "rate_limited";
    if(/^HTTP 5\d\d\b/.test(message))return "server_error";
    if(/^HTTP 4\d\d\b/.test(message))return "http_error";
    return "other_error";
  }
  function recordProviderOutcome(provider,status,rows=[],error=null){
    if(!PROVIDER_LABELS[provider])return;
    const counters=state.providerOutcomes[provider]||
      (state.providerOutcomes[provider]={
        attempts:0,matched:0,zeroRows:0,positiveRows:0,
        unmatched:0,skipped:0,cached:0,failures:0,reasons:{}
      });
    if(status==="skipped"){counters.skipped++;return;}
    if(status==="cached")counters.cached++;
    else counters.attempts++;
    if(status==="failure"){
      counters.failures++;
      const reason=providerFailureCategory(error);
      counters.reasons[reason]=(counters.reasons[reason]||0)+1;
      return;
    }
    if(!rows.length){counters.unmatched++;return;}
    counters.matched++;
    for(const row of rows){
      const quantity=row?.items?.[0]?.quantity;
      if(Number.isSafeInteger(quantity)&&quantity>0)counters.positiveRows++;
      else if(quantity===0)counters.zeroRows++;
    }
  }
  function providerDiagnosticSummary(){
    const providers=Object.keys(PROVIDER_LABELS).filter(provider=>
      state.providerOutcomes[provider]);
    if(!providers.length)return "검색 후 브랜드별 결과가 표시됩니다.";
    const names={
      stock_unavailable:"재고 데이터 미제공",product_unverified:"상품코드 검증 실패",
      area_unavailable:"지역명 확인 실패",rate_limited:"호출 제한",
      server_error:"판매처 서버 오류",http_error:"HTTP 요청 오류",
      other_error:"조회 오류"
    };
    return providers.map(provider=>{
      const a=state.providerOutcomes[provider];
      const reason=Object.entries(a.reasons).map(([code,n])=>
        (names[code]||"오류")+" "+n+"건").join(", ");
      return PROVIDER_LABELS[provider]+": 조회 "+a.attempts+"건"+
        (a.cached?" · 이전 결과 재사용 "+a.cached+"건":"")+" · "+
        "양수 재고 응답 "+a.positiveRows+"행 · "+
        "수량 0 응답 "+a.zeroRows+"행 · "+
        "상품 일치 응답 없음 "+a.unmatched+"건 · "+
        (a.failures?"조회 불가 "+a.failures+"건"+(reason?" ("+reason+")":""):"조회 오류 0건")+
        (a.skipped?" · 자동 생략 "+a.skipped+"건":"");
    }).join("\n");
  }
  function renderProviderDiagnostics(){
    const display=byId("radar-provider-diagnostics");
    if(display)display.textContent=providerDiagnosticSummary();
  }
  function shouldOfferMapSearch(mapCenter) {
    return !!mapCenter && Number.isFinite(mapCenter.lat) && Number.isFinite(mapCenter.lng) &&
      validCoord(mapCenter.lat,mapCenter.lng) &&
      distanceKm(state.center,{lat:mapCenter.lat,lng:mapCenter.lng}) > .12;
  }
  function searchCurrentMapArea() {
    if (state.searching) return setStatus("현재 검색이 끝난 후 지도를 다시 검색해 주세요.");
    if (!state.map) return setStatus("지도를 사용할 수 없습니다.",true);
    const point = state.map.getCenter();
    if (!validCoord(point.lat,point.lng)) return setStatus("지도 중심 위치가 올바르지 않습니다.",true);
    state.center = {lat:point.lat,lng:point.lng};
    state.region=null;byId("radar-region").value="";updateRegionControls();
    state.locationLabel = "지도에서 선택한 위치";
    state.locationChosen = true;
    state.shops=[];
    state.retailerShops=[];
    state.masterShops=[];
    state.publicShops=[];
    state.inventory=[];
    state.mapChecked=false;
    state.progress={completed:0,total:0,successes:0,failures:0,active:false};
    byId("radar-search-map-area").hidden=true;
    if (state.radiusCircle) {
      state.radiusCircle.setLatLng([point.lat,point.lng]);
      state.radiusCircle.setRadius(state.radiusKm*1000);
    }
    updateProgress("검색 대기");
    render();
    void search();
  }
  function centerMap() {
    if (!state.map) return;
    const inRegion=regionSearchActive();
    if(inRegion && typeof state.map.fitBounds==="function"){
      const [south,west,north,east]=state.region.bounds;
      state.map.fitBounds([[south,west],[north,east]],{animate:false,padding:[16,16]});
    }
    const center = [state.center.lat, state.center.lng];
    const zoom = state.radiusKm >= 10 ? 11 : state.radiusKm >= 5 ? 12 : state.radiusKm >= 3 ? 13 : 14;
    if(!inRegion)state.map.setView(center, zoom, {animate:false});
    if (state.radiusCircle) {
      state.radiusCircle.setLatLng(center);
      state.radiusCircle.setRadius(state.radiusKm * 1000);
      if(typeof state.radiusCircle.setStyle==="function")
        state.radiusCircle.setStyle({opacity:inRegion?0:1,fillOpacity:inRegion?0:.07});
    }
  }
  function initMap() {
    if (!window.L) {
      byId("radar-map").hidden = true;
      byId("radar-map-fallback").hidden = false;
      return;
    }
    try {
      state.map = window.L.map("radar-map", {scrollWheelZoom:false}).setView([DEFAULT_CENTER.lat, DEFAULT_CENTER.lng], 13);
      window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom:19,
        attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).addTo(state.map);
      state.radiusCircle = window.L.circle([DEFAULT_CENTER.lat, DEFAULT_CENTER.lng], {
        radius: 10000, color:"#456be7",fillColor:"#688bf8",fillOpacity:0.07,weight:2
      }).addTo(state.map);
      state.pinLayer = window.L.layerGroup().addTo(state.map);
      state.map.on("moveend", () => {
        const at = state.map.getCenter();
        byId("radar-search-map-area").hidden = !shouldOfferMapSearch(at);
      });
    } catch (_) {
      byId("radar-map").hidden = true;
      byId("radar-map-fallback").hidden = false;
    }
  }
  function setRadius(value) {
    if (![1,3,5,10].includes(value) || state.searching) return;
    const changed = value !== state.radiusKm;
    if (changed) {
      state.shops=[];state.retailerShops=[];state.masterShops=[];state.publicShops=[];state.inventory=[];state.mapChecked=false;
      state.progress={completed:0,total:0,successes:0,failures:0,active:false};
      updateProgress("검색 대기");
    }
    state.radiusKm = value;
    document.querySelectorAll("[data-radius]").forEach((button) => {
      const active = Number(button.dataset.radius) === value;
      button.classList.toggle("selected", active);
      button.setAttribute("aria-pressed", String(active));
    });
    try { localStorage.setItem("digitalCardBinderRadarRadiusV1", String(value)); } catch (_) {}
    centerMap();
    render();
    if (changed) setStatus("검색 반경이 변경되었습니다. ‘이 지역 매장 탐색’을 눌러 새 범위를 조회해 주세요.");
  }
  function setView(view) {
    if (!["list","map"].includes(view)) return;
    state.view = view;
    byId("radar-main").querySelector(".radar-result-grid").dataset.view = view;
    document.querySelectorAll("[data-view]").forEach((button) => {
      const active = button.dataset.view === view;
      button.classList.toggle("selected", active);
      button.setAttribute("aria-pressed", String(active));
    });
    if (view === "map" && state.map) setTimeout(() => state.map.invalidateSize(), 0);
  }
  function geolocationErrorMessage(error) {
    if(error && error.code === 1)
      return "위치 권한이 차단되어 있습니다. 브라우저의 이 사이트 위치 권한을 허용하거나 지역명을 입력해 주세요.";
    if(error && error.code === 2)
      return "현재 위치를 확인할 수 없습니다. 기기 위치 서비스를 켜거나 지역명을 입력해 주세요.";
    if(error && error.code === 3)
      return "위치 확인 시간이 초과됐습니다. 다시 시도하거나 지역명을 입력해 주세요.";
    return "위치를 확인하지 못했습니다. 다시 시도하거나 지역명을 입력해 주세요.";
  }
  function showGeolocate(runSearch=search) {
    const button=byId("radar-geolocate");
    const feedback=byId("radar-location-feedback");
    const report=(message,error=false)=>{
      feedback.textContent=message;
      feedback.classList.toggle("error",error);
      setStatus(message,error);
    };
    if(state.searching){
      report("현재 검색이 끝나면 내 위치를 다시 눌러 주세요.");
      return;
    }
    if(button.disabled)return;
    if(typeof window!=="undefined" && window.isSecureContext===false){
      report("위치는 보안 연결(HTTPS)에서만 확인할 수 있습니다. 브라우저에서 사이트를 직접 열어 주세요.",true);
      return;
    }
    if(typeof navigator==="undefined" || !navigator.geolocation){
      report("이 브라우저에서는 위치 확인을 사용할 수 없습니다. 지역명을 입력해 주세요.",true);
      return;
    }
    button.disabled=true;
    button.textContent="위치 확인 중…";
    report("현재 위치를 확인하고 있습니다. 위치 권한 요청이 나타나면 허용해 주세요.");
    const finish=()=>{
      button.disabled=false;
      button.textContent="◎ 내 위치";
    };
    try{
      navigator.geolocation.getCurrentPosition((position)=>{
        finish();
        const lat=Number(position?.coords?.latitude),lng=Number(position?.coords?.longitude);
        if(!validCoord(lat,lng)){
          report("위치 좌표를 확인하지 못했습니다. 다시 시도해 주세요.",true);
          return;
        }
        state.center={lat,lng};
        state.region=null;byId("radar-region").value="";updateRegionControls();
        state.locationLabel="내 위치";
        state.locationChosen=true;
        state.shops=[];
        state.retailerShops=[];
        state.masterShops=[];
        state.publicShops=[];
        state.inventory=[];
        state.mapChecked=false;
        state.progress={completed:0,total:0,successes:0,failures:0,active:false};
        // A previous text search must not restrict Seven-Eleven results near GPS.
        byId("radar-place").value="";
        updateProgress("검색 대기");
        centerMap();
        render();
        report("내 위치를 찾았습니다. 주변 편의점과 마트를 검색합니다.");
        void runSearch();
      },(error)=>{
        finish();
        report(geolocationErrorMessage(error),true);
      },{
        enableHighAccuracy:true,maximumAge:30000,timeout:16000
      });
    }catch(error){
      finish();
      report(geolocationErrorMessage(error),true);
    }
  }
  async function fetchJson(url, options, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs || 20000);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      if (!response.ok) throw new Error("HTTP " + response.status);
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }
  async function findPlace() {
    if(state.searching) return setStatus("검색 종료 후 새 지역을 선택해 주세요.");
    const query = byId("radar-place").value.trim();
    if (query.length < 2) return setStatus("지역명은 두 글자 이상 입력해 주세요.", true);
    const button = byId("radar-find-place");
    button.disabled = true;
    setStatus("지역 좌표를 찾는 중입니다.");
    try {
      const url = "https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=kr&q=" + encodeURIComponent(query);
      const places = await fetchJson(url, {headers:{"Accept":"application/json"}}, 12000);
      if (!Array.isArray(places) || !places.length) throw new Error("NOT_FOUND");
      // Respect the top geocode match for specific places such as '부산 서면'.
      // Do not silently jump to a broader administrative boundary.
      const place=places[0];
      const lat = Number(place.lat), lng = Number(place.lon);
      if (!validCoord(lat,lng)) throw new Error("INVALID");
      state.region=parseAdministrativeRegion(place,query);
      byId("radar-region").value=KOREAN_REGIONS.includes(query)?query:"";
      state.center = {lat,lng};
      state.locationLabel = state.region?.name ||
        String(place.display_name || query).split(",").slice(0,3).join(", ");
      updateRegionControls();
      state.locationChosen = true;
      state.shops = [];
      state.retailerShops = [];
      state.masterShops = [];
      state.publicShops = [];
      state.inventory = [];
      state.mapChecked = false;
      state.progress={completed:0,total:0,successes:0,failures:0,active:false};
      updateProgress("검색 대기");
      centerMap();
      render();
      setStatus(regionSearchActive()
        ? "선택 지역 전체의 마트를 조회할 수 있습니다. ‘이 지역 매장 탐색’을 눌러 주세요."
        : "위치를 설정했습니다. 검색 버튼을 눌러 반경 내 매장을 조회해 주세요.");
    } catch (error) {
      setStatus(errorMessage(error, "지역을 찾지 못했습니다. 다른 지역명으로 다시 검색해 주세요."), true);
    } finally {button.disabled = false;}
  }
  async function chooseWholeRegion(value,reader=fetchJson,runSearch=search){
    if(state.searching)return setStatus("현재 검색이 끝나면 지역을 변경해 주세요.");
    const name=String(value||"");
    if(!name){
      state.region=null;updateRegionControls();centerMap();render();
      return setStatus("반경 검색으로 전환했습니다. 지역명이나 내 위치를 설정해 주세요.");
    }
    if(!KOREAN_REGIONS.includes(name))return setStatus("지원하지 않는 지역입니다.",true);
    const dropdown=byId("radar-region");
    dropdown.disabled=true;
    setStatus(name+" 지역 경계를 찾는 중입니다.");
    try{
      const url="https://nominatim.openstreetmap.org/search?"+new URLSearchParams({
        format:"json",limit:"5",countrycodes:"kr",q:name
      });
      const places=await reader(url,{headers:{Accept:"application/json"}},13000);
      const place=Array.isArray(places)?places.find(p=>parseAdministrativeRegion(p,name)):null;
      if(!place)throw Error("REGION_NOT_FOUND");
      const region=parseAdministrativeRegion(place,name);
      const lat=Number(place.lat),lng=Number(place.lon);
      if(!validCoord(lat,lng))throw Error("INVALID_COORDS");
      state.center={lat,lng};state.region=region;state.locationLabel=name;
      state.locationChosen=true;state.kind="mart";
      byId("radar-store-kind").value="mart";
      document.body.classList.remove("radar-vending-mode");
      byId("radar-vending-source-note").hidden=true;
      byId("radar-mart-brand-field").hidden=false;
      byId("radar-convenience-brand-field").hidden=true;
      state.shops=[];state.retailerShops=[];state.masterShops=[];
      state.publicShops=[];state.inventory=[];state.mapChecked=false;
      state.progress={completed:0,total:0,successes:0,failures:0,active:false};
      updateRegionControls();
      // Regional browsing must not inherit a previous 'stock only' filter:
      // mart stock APIs are not yet connected, but all known locations
      // should remain visible as unverified locations.
      setStockOnly(false);
      centerMap();render();
      setStatus(name+" 전체 주요 마트 매장을 검색합니다.");
      void runSearch();
    }catch(error){
      dropdown.value=state.region&&KOREAN_REGIONS.includes(state.region.name)?
        state.region.name:"";
      setStatus(errorMessage(error,"지역 경계를 확인하지 못했습니다. 다른 지역을 선택해 주세요."),true);
    }finally{dropdown.disabled=false;}
  }
  function categoryQuery(radius, lat, lng) {
    if(regionSearchActive()){
      const areaId=state.region.areaId;
      const retail=["name","brand","operator"].map(field=>
        'nwr["'+field+'"~"'+MART_NAME_PATTERN+'",i](area.region);').join("");
      return "[out:json][timeout:35];area("+areaId+")->.region;("+
        retail+");out center 1800;";
    }
    const around = "(around:" + radius + "," + lat.toFixed(5) + "," + lng.toFixed(5) + ")";
    const retail =
      'nwr["name"~"'+MART_NAME_PATTERN+'",i]' + around + ";" +
      'nwr["brand"~"'+MART_NAME_PATTERN+'",i]' + around + ";" +
      'nwr["operator"~"'+MART_NAME_PATTERN+'",i]' + around + ";";
    // Avoid unscoped supermarket results which displaced all large marts.
    if(state.kind==="mart")
      return "[out:json][timeout:20];("+retail+");out center 500;";
    return "[out:json][timeout:20];(" +
      'nwr["shop"="convenience"]["name"~"CU|GS25|GS 25|세븐일레븐|7-Eleven|이마트 ?24|E[ -]?Mart ?24",i]' + around + ";" +
      'nwr["shop"="convenience"]["brand"~"이마트 ?24|E[ -]?Mart ?24",i]' + around + ";" +
      retail + ");out center 700;";
  }
  const OVERPASS_ENDPOINTS=[
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass-api.de/api/interpreter"
  ];
  // Public OSM Photon is a supplementary, user-triggered place-name search,
  // not a full retail directory. Short-lived results are location evidence only.
  const MART_PHOTON_TERMS=[
    ["lottemart","롯데마트"],["emart","이마트"],["toysrus","토이저러스"],
    ["traders","트레이더스"]
  ];
  const photonMartCache=new Map();
  function parsePhotonMartShops(payload){
    if(!payload || !Array.isArray(payload.features))throw Error("PHOTON_RESPONSE_INVALID");
    const seen=new Set();
    return payload.features.slice(0,50).flatMap(f=>{
      const p=f?.properties||{};
      // Exclude landuse, bus stops, parking, roads and other search hits.
      if(p.osm_key!=="shop")return [];
      const coords=f?.geometry?.coordinates;
      if(!Array.isArray(coords)||coords.length<2)return [];
      const lng=Number(coords[0]),lat=Number(coords[1]);
      const name=String(p.name||"").trim().slice(0,90);
      if(!validCoord(lat,lng)||!name||!SUPPORTED_MART_BRANDS.has(martBrand(name)))return [];
      const distance=distanceKm(state.center,{lat,lng});
      if(!withinSearchArea({lat,lng}))return [];
      const osmId=String(p.osm_id||"").slice(0,32);
      const key=String(p.osm_type||"")+":"+osmId;
      if(!osmId||seen.has(key))return [];
      seen.add(key);
      const address=[p.street,p.housenumber,p.district,p.city].filter(Boolean)
        .map(x=>String(x).slice(0,55)).join(" ").slice(0,130);
      return [{id:"photon:"+key,name,lat,lng,distance,
        kind:"mart",chain:martBrand(name),origin:"osm-photon",
        addr:address,verifiedInventory:[]}];
    });
  }
  async function loadPhotonMartShops(reader=fetchJson){
    const center=state.center,km=state.radiusKm;
    const key=[center.lat.toFixed(3),center.lng.toFixed(3),km,state.martBrand,
      state.region?.areaId||""].join("|");
    const cached=photonMartCache.get(key);
    if(cached && cached.expiresAt>Date.now())return cached.stores.map(x=>({...x}));
    const dy=(km+.4)/111.2,dx=dy/Math.max(.2,Math.cos(rad(center.lat)));
    const bbox=(regionSearchActive()
      ? [state.region.bounds[1],state.region.bounds[0],
          state.region.bounds[3],state.region.bounds[2]]
      : [center.lng-dx,center.lat-dy,center.lng+dx,center.lat+dy])
      .map(x=>x.toFixed(5)).join(",");
    const terms=state.kind==="mart"&&state.martBrand!=="all"?
      MART_PHOTON_TERMS.filter(([id])=>id===state.martBrand):MART_PHOTON_TERMS;
    const stores=[];
    for(const [,term] of terms){
      const q=new URLSearchParams({q:term,bbox,countrycode:"KR",limit:"40"});
      try{
        const payload=await reader("https://photon.komoot.io/api/?"+q,
          {headers:{Accept:"application/json"}},5000);
        stores.push(...parsePhotonMartShops(payload));
      }catch(error){
        // Respect public-service rate limits; one failed request may mean
        // temporary throttling, not zero stores.
        if(/HTTP 429|HTTP 403/.test(String(error?.message||"")))break;
      }
    }
    const unique=new Map();
    for(const store of stores){
      const near=[...unique.values()].some(p=>martBrand(p.name)===martBrand(store.name)&&
        distanceKm(p,store)<.10);
      if(!near)unique.set(store.id,store);
    }
    const results=[...unique.values()].sort((a,b)=>a.distance-b.distance);
    if(results.length){
      if(photonMartCache.size>16)photonMartCache.clear();
      photonMartCache.set(key,{stores:results,expiresAt:Date.now()+10*60*1000});
    }
    return results;
  }
  async function loadNearbyMapStores(query,reader=fetchJson){
    let lastError=null;
    for(const server of OVERPASS_ENDPOINTS){
      try{
        const response=await reader(server,{method:"POST",
          headers:{"Content-Type":"application/x-www-form-urlencoded;charset=UTF-8"},
          body:"data="+encodeURIComponent(query)},regionSearchActive()?23000:14000);
        if(!response||!Array.isArray(response.elements))
          throw Error("INVALID_MAP_RESPONSE");
        const parsed=parseShops(response.elements);
        if(parsed.length)return {stores:parsed,source:server};
        // Even a valid empty source may have incomplete POI coverage.
        // Retry the remaining provider and eventually use bounded Photon.
      }catch(error){lastError=error;}
    }
    if(state.kind==="mart" || state.kind==="all"){
      const fallback=await loadPhotonMartShops(reader);
      if(fallback.length)return {stores:fallback,source:"osm-photon"};
    }
    if(lastError)throw lastError;
    return {stores:[],source:""};
  }
  function parseShops(elements) {
    const seen = new Set(), shops = [];
    for (const element of elements || []) {
      const tags = element.tags || {};
      const coords = recordCoords(element);
      const name = safeStoreName(tags);
      const kind = category(tags);
      if (!coords || !name || !kind) continue;
      const distance = distanceKm(state.center, coords);
      if (!withinSearchArea(coords)) continue;
      const key = element.type + ":" + element.id;
      if (seen.has(key)) continue;
      seen.add(key);
      shops.push({
        id:key, name, lat:coords.lat, lng:coords.lng,
        kind, chain:String(tags.brand||tags.operator||"").slice(0,45),
        distance, origin:"osm",
        addr: String(tags["addr:full"] || tags["addr:street"] || tags["addr:city"] || "").slice(0,120),
        verifiedInventory:[]
      });
    }
    return shops.sort((a,b) => a.distance - b.distance);
  }
  function normalizeShopName(name) {
    return String(name || "").toLowerCase().replace(/^(씨유|cu)\s*/i,"cu")
      .replace(/[\s._-]+/g,"");
  }
  function parseCuStoreDirectory(payload) {
    if (!payload || payload.success !== true || !Array.isArray(payload.data?.stores)) {
      throw new Error("INVALID_CU_STORES_RESPONSE");
    }
    return payload.data.stores.flatMap((raw) => {
      const lat = Number(raw.latitude), lng = Number(raw.longitude);
      const name = String(raw.storeName || raw.name || "").trim().slice(0,90);
      if (!name || !validCoord(lat,lng)) return [];
      const distance = distanceKm(state.center,{lat,lng});
      if (distance > state.radiusKm+.03) return [];
      return [{id:"cu:"+String(raw.storeCode||name).slice(0,90),
        storeId:String(raw.storeCode||"").trim().slice(0,90),
        name,lat,lng,distance,retailerId:"cu",chain:"CU",kind:"convenience",addr:String(raw.address||"").slice(0,120),
        origin:"retailer-directory",verifiedInventory:[]}];
    });
  }
  function retailChain(name) {
    const text = String(name || "").toLowerCase().replace(/[\s_-]/g,"");
    if (/이마트24|emart24/.test(text)) return "emart24";
    if (/이마트|emart/.test(text)) return "emart";
    if (/롯데마트|lottemart/.test(text)) return "lottemart";
    if (/홈플러스|homeplus/.test(text)) return "homeplus";
    if (/gs25/.test(text)) return "gs25";
    if (/세븐일레븐|7eleven/.test(text)) return "7eleven";
    return text;
  }
  // Our independent Firebase master is location evidence, not automatic stock confirmation.
  // Never create "in-stock" results without the server's approved current observations.
  function parseSelfDbDirectory(payload) {
    if(!payload || payload.schemaVersion!==2 || payload.dbStatus!=="connected" ||
      !Array.isArray(payload.stores))throw Error("INVALID_SELF_DB_RESPONSE");
    const kinds={cu:"convenience",gs25:"convenience",seveneleven:"convenience",
      emart24:"convenience",emart:"mart",traders:"mart",lottemart:"mart",
      homeplus:"mart",costco:"mart",hanaro:"mart"};
    return payload.stores.slice(0,250).flatMap((record)=>{
      if(!record || !kinds[record.retailerId] || record.kind!==kinds[record.retailerId] ||
        !record.storeId || typeof record.name!=="string" || !record.name.trim())return [];
      const lat=Number(record.lat),lng=Number(record.lng);
      if(!validCoord(lat,lng))return [];
      const distance=distanceKm(state.center,{lat,lng});
      if(!withinSearchArea({lat,lng}))return [];
      const items=Array.isArray(record.items)?record.items.slice(0,80).flatMap((p)=>{
        if(!p || !Number.isSafeInteger(p.quantity) || p.quantity<0 ||
          !isCardProduct(p.name) || typeof p.observedAt!=="string" ||
          !Number.isFinite(Date.parse(p.observedAt)) ||
          typeof p.setId!=="string" || !/^[a-z0-9+_-]{1,35}$/i.test(p.setId))return [];
        const age=Date.now()-Date.parse(p.observedAt);
        if(age< -60000 || age>=15*60000)return [];
        return [{code:p.setId.toLowerCase(),name:p.name.slice(0,90),quantity:p.quantity,
          checkedAt:p.observedAt,provider:"자체 DB",productId:String(p.productId||"").slice(0,90)}];
      }):[];
      return [{id:"db:"+String(record.storeId).slice(0,90),storeId:String(record.storeId).slice(0,90),
        name:record.name.slice(0,90),lat,lng,distance,chain:record.retailerId,
        retailerId:record.retailerId,kind:record.kind,
        addr:String(record.address||"").slice(0,120),
        origin:"self-db",verifiedInventory:items}];
    });
  }
  const SELF_DB_API="https://digital-card-radar-api.vercel.app/api/v1/stores";

  const COVERAGE_API="https://digital-card-radar-api.vercel.app/api/v1/coverage";
  function normalizeCoverage(payload) {
    if(!payload || payload.dbStatus!=="connected"||payload.schemaVersion!==1 ||
      !Array.isArray(payload.retailers))throw Error("INVALID_COVERAGE_RESPONSE");
    const keys=["registeredStoreCount","verifiedStoreAliasCount",
      "verifiedRetailerSkuCount","registeredSourceCount","approvedSourceCount"];
    const counts={};
    for(const key of keys){
      const value=payload[key];
      if(!Number.isSafeInteger(value)||value<0)throw Error("INVALID_COVERAGE_COUNT");
      counts[key]=value;
    }
    const knownIds=new Set(["cu","gs25","seveneleven","emart24",
      "emart","traders","lottemart","homeplus","costco","hanaro"]);
    const retailers=payload.retailers.slice(0,20).flatMap(r=>{
      if(!r || !knownIds.has(r.retailerId))return [];
      return [{
        id:r.retailerId,
        name:String(r.name||r.retailerId).slice(0,35),
        permission:r.inventoryPermission==="approved"?"approved":"unverified",
        kind:r.kind==="convenience"?"편의점":"대형마트"
      }];
    });
    return {counts,retailers};
  }
  let coverageFetching=false;
  async function loadCoverage() {
    if(coverageFetching)return;
    coverageFetching=true;
    const refresh=byId("radar-coverage-refresh");
    refresh.disabled=true;
    byId("radar-coverage-intro").textContent="판매처별 자체 DB 연동 현황을 확인하고 있습니다…";
    try {
      const response=await fetchJson(COVERAGE_API,
        {cache:"no-store",headers:{Accept:"application/json"}},14000);
      const {counts,retailers}=normalizeCoverage(response);
      byId("radar-coverage-intro").textContent=
        "자체 DB 등록 판매처 "+retailers.length+"종 · 승인된 재고 공급원 "+
        counts.approvedSourceCount+"개 (공개 조회 API와 별개)";
      const metricList=byId("radar-coverage-metrics");
      metricList.replaceChildren();
      for(const [label,key] of [["등록 매장","registeredStoreCount"],
        ["검증된 매장코드 연결","verifiedStoreAliasCount"],
        ["검증된 상품코드 연결","verifiedRetailerSkuCount"],
        ["승인된 재고 소스","approvedSourceCount"]]){
        const item=make("div","radar-coverage-metric");
        item.append(make("span","",label),make("strong","",String(counts[key])));
        metricList.append(item);
      }
      const ul=byId("radar-coverage-retailers");
      ul.replaceChildren();
      for(const retailer of retailers){
        const li=make("li","");
        li.append(make("strong","",retailer.name),
          make("small","",retailer.kind),
          make("span",retailer.permission==="approved"?"radar-permission-approved":"",
            retailer.permission==="approved"?"판매처 사용 권한 확인":"자체 DB 재고 사용 권한 미확인"));
        ul.append(li);
      }
    }catch(_){
      byId("radar-coverage-intro").textContent=
        "자체 DB 연동 현황을 지금 조회할 수 없습니다. 연결 실패를 재고 0개로 해석하지 않습니다.";
      byId("radar-coverage-metrics").replaceChildren();
      byId("radar-coverage-retailers").replaceChildren();
    }finally{
      refresh.disabled=false;
      coverageFetching=false;
    }
  }

  async function loadSelfDbStores() {
    const params=new URLSearchParams({lat:state.center.lat.toFixed(6),
      lng:state.center.lng.toFixed(6),radiusKm:String(state.radiusKm),limit:"250"});
    if(state.kind==="mart" || state.kind==="convenience")params.set("kind",state.kind);
    if(state.kind==="convenience"&&state.convenienceBrand!=="all"&&
      state.convenienceBrand!=="other")params.set("retailer",state.convenienceBrand);
    if(state.kind==="mart"&&state.martBrand!=="all"&&
      state.martBrand!=="other")params.set("retailer",state.martBrand);
    const payload=await fetchJson(SELF_DB_API+"?"+params.toString(),
      {cache:"no-store",headers:{Accept:"application/json"}},15000);
    return parseSelfDbDirectory(payload);
  }
  const PUBLIC_SHOPS_API="https://digital-card-radar-api.vercel.app/api/v1/public-shops";
  function parsePublicShopLocations(payload){
    if(!payload || payload.schemaVersion!==1 ||
      !["ok","not_configured"].includes(payload.status) ||
      !Array.isArray(payload.stores))throw Error("INVALID_GOV_STORE_RESPONSE");
    if(payload.status==="not_configured")
      return {configured:false,stores:[],coverageLimited:true};
    const allowed={cu:"convenience",gs25:"convenience",
      seveneleven:"convenience",emart24:"convenience",
      emart:"mart",traders:"mart",lottemart:"mart",homeplus:"mart",
      costco:"mart",hanaro:"mart"};
    const stores=payload.stores.slice(0,250).flatMap(p=>{
      if(!p || !allowed[p.retailerId] || p.kind!==allowed[p.retailerId] ||
        p.locationStatus!=="candidate" || p.origin!=="government-business-registry" ||
        typeof p.name!=="string" || !p.name.trim())return [];
      const lat=Number(p.lat),lng=Number(p.lng);
      if(!validCoord(lat,lng) || !withinSearchArea({lat,lng}))return [];
      return [{id:String(p.id||"").slice(0,90),name:p.name.slice(0,90),
        lat,lng,distance:distanceKm(state.center,{lat,lng}),
        kind:p.kind,retailerId:p.retailerId,chain:p.retailerId,
        addr:String(p.address||"").slice(0,120),
        origin:"government-business-registry",verifiedInventory:[]}];
    });
    return {configured:true,stores,coverageLimited:payload.coverageLimited===true,
      queriedRadiusKm:Number(payload.queriedRadiusKm)||2,
      pagesFetched:Number.isSafeInteger(payload.pagesFetched)?payload.pagesFetched:1,
      sourceRowsExamined:Number.isSafeInteger(payload.sourceRowsExamined)?
        payload.sourceRowsExamined:0,
      supplementalCentersAttempted:Number.isSafeInteger(payload.supplementalCentersAttempted)?
        payload.supplementalCentersAttempted:0,
      supplementalCentersFetched:Number.isSafeInteger(payload.supplementalCentersFetched)?
        payload.supplementalCentersFetched:0,
      supplementalRowsExamined:Number.isSafeInteger(payload.supplementalRowsExamined)?
        payload.supplementalRowsExamined:0,
      sourceYearMonth:/^20[0-9]{4}$/.test(String(payload.sourceYearMonth||""))?
        payload.sourceYearMonth:""};
  }
  async function loadPublicShopLocations(){
    const params=new URLSearchParams({lat:state.center.lat.toFixed(6),
      lng:state.center.lng.toFixed(6),radiusKm:String(state.radiusKm),limit:"250"});
    if(["mart","convenience"].includes(state.kind))params.set("kind",state.kind);
    if(state.kind==="convenience"&&state.convenienceBrand!=="all"&&state.convenienceBrand!=="other")
      params.set("retailer",state.convenienceBrand);
    if(state.kind==="mart"&&state.martBrand!=="all"&&state.martBrand!=="other")
      params.set("retailer",state.martBrand);
    const payload=await fetchJson(PUBLIC_SHOPS_API+"?"+params.toString(),
      {cache:"no-store",headers:{Accept:"application/json"}},14500);
    return parsePublicShopLocations(payload);
  }
  function storeCandidates(shops) {
    const merged = shops.filter(selectedKind).map((store)=>({ ...store }));
    // Independently verified stores are included even when OSM lacks the chain.
    for(const official of state.masterShops){
      if(!selectedKind(official) || !withinSearchArea(official))continue;
      const existing=merged.find((candidate)=>
        (candidate.storeId && official.storeId &&
          candidate.storeId===official.storeId &&
          candidate.kind===official.kind &&
          candidate.retailerId===official.retailerId &&
          distanceKm(candidate,official)<.5) ||
        (candidate.kind===official.kind &&
          (!candidate.retailerId||candidate.retailerId===official.retailerId) &&
          distanceKm(candidate,official)<.10 &&
          (normalizeShopName(candidate.name)===normalizeShopName(official.name) ||
          ((retailChain(candidate.chain||candidate.name)===official.retailerId) &&
            distanceKm(candidate,official)<.03))));
      if(!existing){merged.push({...official});continue;}
      if(!existing.addr)existing.addr=official.addr;
      existing.storeId=official.storeId;
      existing.retailerId=official.retailerId;
      if(official.kind==="mart")existing.chain=official.chain;
      existing.origin="self-db";
      const inventory=existing.verifiedInventory||[];
      for(const item of official.verifiedInventory){
        const idx=inventory.findIndex(x=>x.productId&&x.productId===item.productId);
        if(idx<0)inventory.push(item);
        else if(Date.parse(inventory[idx].checkedAt)<Date.parse(item.checkedAt))
          inventory[idx]=item;
      }
      existing.verifiedInventory=inventory;
    }
    // Public business registry results are location candidates only. The source
    // never supplies retailer-authorized stock or internal product observations.
    for(const publicStore of state.publicShops){
      if(!selectedKind(publicStore))continue;
      const existing=merged.find(candidate=>candidate.kind===publicStore.kind &&
        distanceKm(candidate,publicStore)<.06 &&
        normalizeShopName(candidate.name).replace(/점$/,"")===
          normalizeShopName(publicStore.name).replace(/점$/,""));
      if(!existing){merged.push({...publicStore});continue;}
      if(!existing.addr)existing.addr=publicStore.addr;
    }
    for (const retailer of state.retailerShops) {
      if(!selectedKind(retailer))continue;
      const existing=merged.find((store)=>
        store.kind === retailer.kind &&
        distanceKm(store,retailer)<.12 &&
        normalizeShopName(store.name)===normalizeShopName(retailer.name));
      if (!existing) merged.push({...retailer});
      else if (!existing.addr && retailer.addr) existing.addr=retailer.addr;
    }
    // Verify the actual store directory independently of community map names.
    // The directory does NOT supply stock quantities.
    if (!state.mapChecked && !state.searching) return merged;
    for (const official of state.curatedShops) {
      if (!selectedKind(official) || !withinSearchArea(official)) continue;
      const existing = merged.find((store)=>
        store.kind === official.kind &&
        retailChain(store.name) === retailChain(official.chain || official.name) &&
        distanceKm(store,official) < .18);
      if (existing) {
        existing.name = official.name;
        existing.addr = official.addr;
        existing.chain = official.chain;
        existing.sourceUrl = official.sourceUrl;
        existing.phone = official.phone;
        if(existing.origin!=="self-db")existing.origin = "official-directory";
      } else merged.push({...official, distance:distanceKm(state.center,official)});
    }
    return merged;
  }
  async function loadStoreCatalog() {
    try {
      const data=await fetchJson("./data/card-radar-stores.json",{cache:"no-store"},9000);
      if (!data || !Array.isArray(data.stores)) return;
      state.curatedShops=data.stores.map((store)=>({
        id:"directory:"+String(store.id||"").slice(0,90),
        name:String(store.name||"").slice(0,90),
        chain:String(store.chain||"").slice(0,40),
        lat:Number(store.lat),lng:Number(store.lng),
        addr:String(store.address||"").slice(0,120),
        kind:["convenience","mart"].includes(store.kind)?store.kind:null,
        phone:String(store.phone||"").slice(0,30),
        sourceUrl:typeof store.sourceUrl==="string"&&/^https:\/\//.test(store.sourceUrl)?store.sourceUrl:"",
        origin:"official-directory",verifiedInventory:[]
      })).filter((store)=>store.kind && store.name && validCoord(store.lat,store.lng));
    } catch (_) {
      // Missing directory data never fabricates stores or stock.
      state.curatedShops=[];
    }
    render();
  }
  const MART_OFFICIAL_HOSTS = new Set([
    "eapp.emart.com","company.lottemart.com","front.homeplus.co.kr",
    "www.costco.co.kr","www.nhhanaro.co.kr"
  ]);
  function trustedMartLink(url) {
    if(typeof url!=="string" || !url)return "";
    try {
      const result=new URL(url);
      return result.protocol==="https:" && MART_OFFICIAL_HOSTS.has(result.hostname)
        ? result.href : "";
    } catch(_){return "";}
  }
  async function loadMartProviders() {
    try {
      const data=await fetchJson("./data/card-radar-mart-providers.json",{cache:"no-store"},8000);
      if(!data || data.schemaVersion!==1 || !Array.isArray(data.providers))return;
      state.martProviders=Object.fromEntries(data.providers
        .filter((p)=>["emart","traders","lottemart","toysrus"].includes(p.id))
        .map((p)=>[p.id,{
          label:String(p.label||"").slice(0,50),
          lookupLabel:String(p.lookupLabel||"공식 상품 확인").slice(0,65),
          lookupUrl:trustedMartLink(p.lookupUrl),
          // Client-side metadata describes supported coverage; never assert stock from it.
          inventoryApiConnected:false,
          note:String(p.note||"재고 연동 미지원").slice(0,160)
        }]));
      render();
    } catch(_){state.martProviders={};}
  }
  function martLookup(store) {
    if(store.kind!=="mart")return null;
    const id=martBrand((store.name||'')+' '+(store.chain||''));
    return state.martProviders[id] || null;
  }
  // Manual customer self-check: product and store are copied/opened by the user.
  // No inventory is scraped, recorded or inferred from an official link.
  const MART_OFFICIAL_APP_URLS=Object.freeze({
    lottemart:"https://play.google.com/store/apps/details?id=com.lottemart.lmscp",
    toysrus:"https://play.google.com/store/apps/details?id=com.lottemart.lmscp",
    emart:"https://play.google.com/store/apps/details?id=com.emart.today",
    traders:"https://play.google.com/store/apps/details?id=com.emart.today"
  });
  function martOfficialApp(store){
    return store?.kind==="mart" ?
      MART_OFFICIAL_APP_URLS[martBrand((store.name||'')+' '+(store.chain||''))]||"" : "";
  }
  function martOfficialSearchTerm(){
    if(!state.pack)return "포켓몬카드";
    const code=state.pack;
    const title=PACK_TITLES.get(code)||"포켓몬카드";
    // Search a distinct set name, then verify retail packaging on the
    // merchant result screen; official catalog titles vary by retailer.
    return (RETAILER_SEARCH_KEYWORDS.get(code)||title)
      .replace(/\s*박스$/,"").trim()||"포켓몬카드";
  }
  async function copyMartOfficialTerm(term){
    try {
      if(navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(term);
        return true;
      }
      // Support browsers where the modern Clipboard API is unavailable.
      const field=document.createElement("textarea");
      field.value=term;
      field.setAttribute("readonly","");
      field.style.position="fixed";
      field.style.left="-10000px";
      document.body.append(field);
      field.select();
      const copied=typeof document.execCommand==="function" && document.execCommand("copy");
      field.remove();
      return Boolean(copied);
    }catch(_){return false;}
  }
  function parseApprovedMartFeed(data,now=Date.now()) {
    const source=data && data.source;
    if(!data || data.schemaVersion!==1 || !source ||
      source.status!=="connected" || source.authorized!==true ||
      !["emart","traders","lottemart","toysrus"].includes(source.providerId) ||
      typeof source.licenseRef!=="string" || source.licenseRef.trim().length<8 ||
      !Number.isFinite(Date.parse(source.generatedAt)) ||
      !Number.isFinite(Date.parse(source.expiresAt)) ||
      Date.parse(source.generatedAt)>now+60000 ||
      Date.parse(source.expiresAt)<=now || !Array.isArray(data.stores))return [];
    return data.stores.slice(0,500).flatMap((record)=>{
      if(!record || !record.id || !record.name || martBrand(record.chain||record.name)!==source.providerId ||
        !validCoord(Number(record.lat),Number(record.lng)))return [];
      const products=(Array.isArray(record.items)?record.items:[]).slice(0,80).flatMap((item)=>{
        if(!item || typeof item.name!=="string" || !isCardProduct(item.name) ||
          !Number.isSafeInteger(item.quantity) || item.quantity<0 ||
          !Number.isFinite(Date.parse(item.checkedAt)))return [];
        const checked=Date.parse(item.checkedAt);
        if(checked>now+60000 || now-checked>=15*60000)return [];
        return [{code:String(item.code||"").slice(0,25),
          name:item.name.slice(0,90),quantity:item.quantity,
          checkedAt:item.checkedAt,provider:source.providerId}];
      });
      if(!products.length)return [];
      return [{id:"licensed-mart:"+String(record.id).slice(0,90),
        name:String(record.name).slice(0,90),kind:"mart",
        chain:String(record.chain||"").slice(0,40),lat:Number(record.lat),
        lng:Number(record.lng),address:String(record.address||"").slice(0,120),
        items:products}];
    });
  }
  async function loadMartInventory() {
    try {
      const feed=await fetchJson("./data/card-radar-mart-inventory.json",{cache:"no-store"},8000);
      state.martInventory=parseApprovedMartFeed(feed);
    } catch(_) {state.martInventory=[];}
    render();
  }
  // 주기적으로 수집해 둔 재고 파일(data/card-radar-stock-snapshot.json)을 읽는다.
  // 검색 즉시 결과를 보여 주고, 실시간 조회가 같은 상품을 확인하면 그 값이 우선한다.
  function parseStockSnapshot(data,now=Date.now()) {
    if(!data || data.schemaVersion!==1 || !Array.isArray(data.stores))return [];
    return data.stores.slice(0,6000).flatMap((record)=>{
      if(!record || !record.id || !record.name || record.kind!=="convenience" ||
        !validCoord(Number(record.lat),Number(record.lng)) ||
        Number(record.lat)<33 || Number(record.lat)>38.9 ||
        Number(record.lng)<124 || Number(record.lng)>132)return [];
      const items=(Array.isArray(record.items)?record.items:[]).slice(0,40).flatMap((item)=>{
        if(!item || typeof item.name!=="string" || !isCardProduct(item.name) ||
          !Number.isSafeInteger(item.quantity) || item.quantity<=0 ||
          !Number.isFinite(Date.parse(item.checkedAt)))return [];
        const age=now-Date.parse(item.checkedAt);
        if(age< -60000 || age>=SNAPSHOT_MAX_MS)return [];
        return [{code:String(item.code||"").slice(0,25),name:item.name.slice(0,90),
          quantity:item.quantity,retailerSku:/^[A-Za-z0-9_-]{1,72}$/.test(String(item.retailerSku||""))?String(item.retailerSku):"",
          checkedAt:item.checkedAt,provider:String(item.provider||record.chain||"").slice(0,20),
          inventorySource:"public-aggregator",snapshot:true,
          packageUnit:stockProductUnit(item.name)}];
      });
      if(!items.length)return [];
      return [{id:String(record.id).slice(0,90),retailerId:String(record.retailerId||"").slice(0,20),
        chain:String(record.chain||"").slice(0,20),name:String(record.name).slice(0,90),
        address:String(record.address||"").slice(0,120),kind:"convenience",
        lat:Number(record.lat),lng:Number(record.lng),
        inventorySource:"public-aggregator",items}];
    });
  }
  let stockSnapshotLoading=null;
  function loadStockSnapshot(force=false) {
    if(stockSnapshotLoading&&!force)return stockSnapshotLoading;
    stockSnapshotLoading=fetchJson("./data/card-radar-stock-snapshot.json",{cache:"no-cache"},10000)
      .then((feed)=>{
        state.snapshotInventory=parseStockSnapshot(feed);
        state.snapshotGeneratedAt=Number.isFinite(Date.parse(feed&&feed.generatedAt))?feed.generatedAt:"";
      }).catch(()=>{state.snapshotInventory=[];state.snapshotGeneratedAt="";})
      .then(()=>{render();});
    return stockSnapshotLoading;
  }
  // A coincidentally similar shop name/location cannot transfer stock
  // between competing chains. Retailer store codes are stronger evidence.
  function sameRetailerForStock(candidate,source){
    if(candidate.kind!==source.kind)return false;
    if(candidate.retailerId && source.retailerId)
      return candidate.retailerId===source.retailerId;
    if(source.kind==="convenience"){
      const sourceChain=convenienceChain(source);
      return sourceChain!=="other" && convenienceChain(candidate)===sourceChain;
    }
    if(source.kind==="mart"){
      const sourceChain=martBrand(source.chain||source.name);
      return sourceChain!=="other" &&
        martBrand(candidate.chain||candidate.name)===sourceChain;
    }
    return false;
  }
  function mergeInventory(shops) {
    // Only records supplied by this site's separately maintained authorized feed are stock records.
    // OpenStreetMap entries are location candidates, never evidence of inventory or card sales.
    const known = [...(state.snapshotInventory||[]),...state.inventory,...state.martInventory].filter((s) => {
      return selectedKind(s) && validCoord(s.lat,s.lng) && withinSearchArea(s);
    });
    const merged = storeCandidates(shops);
    for (const source of known) {
      let target = merged.find((candidate) =>
        sameRetailerForStock(candidate,source) &&
        ((candidate.storeId && source.id && candidate.storeId===source.id &&
          distanceKm(candidate,source)<.5) ||
          (normalizeShopName(candidate.name)===normalizeShopName(source.name) &&
          distanceKm(candidate,source)<.13)));
      if (!target) {
        target = {id:"feed:"+source.id,name:source.name,lat:source.lat,lng:source.lng,
          distance:distanceKm(state.center,source),kind:source.kind,
          retailerId:source.retailerId||"",chain:source.chain||"",
          addr:source.address || "",
          origin:source.inventorySource==="public-aggregator"?"public-aggregator":"authorized-feed",
          verifiedInventory:[]};
        merged.push(target);
      }
      if(source.retailerId && !target.retailerId)target.retailerId=source.retailerId;
      if(source.chain)target.chain=source.chain;
      if(source.kind==="mart")target.chain=source.chain||target.chain||"";
      // Never mutate the originating map/directory stock array: the same
      // candidate can be rendered again with another brand or search response.
      const existing = (target.verifiedInventory || []).slice();
      for (const item of source.items || []) {
        const index = existing.findIndex((p) => p.provider===item.provider &&
          stockProductIdentity(p)===stockProductIdentity(item));
        if (index >= 0) existing[index] = item;
        else existing.push(item);
      }
      target.verifiedInventory = existing;
      if(source.inventorySource==="public-aggregator"){
        if(target.origin!=="authorized-feed")target.origin="public-aggregator";
      }else target.origin="authorized-feed";
    }
    return merged.sort((a,b) => a.distance-b.distance);
  }
  const OFFICIAL_VENDING_JSON="https://calendar-1ut.pages.dev/scripts/venderlist.json";
  const OFFICIAL_VENDING_URL="https://pokemonkorea.co.kr/card_vending_machine";
  function parseOfficialVending(data){
    if(!Array.isArray(data)||data.length>400)throw Error("INVALID_VENDING_DIRECTORY");
    const seen=new Set();
    return data.flatMap(raw=>{
      const lat=Number(raw?.lat),lng=Number(raw?.lng);
      const name=String(raw?.name||"").trim().slice(0,90);
      const address=String(raw?.addr||"").trim().slice(0,140);
      const id=String(raw?.id||"").trim().slice(0,110);
      if(!validCoord(lat,lng)||!name||!address||!id)return [];
      if(lat<33||lat>39.5||lng<124||lng>132)return [];
      const key=id+"|"+lat.toFixed(5)+"|"+lng.toFixed(5);
      if(seen.has(key))return [];
      seen.add(key);
      return [{id:"vending:"+id,name:/자판기/.test(name)?name:name+" 자판기",lat,lng,addr:address,
        chain:String(raw.brand||"").slice(0,35),kind:"vending",
        origin:"official-vending-directory",sourceUrl:OFFICIAL_VENDING_URL,
        verifiedInventory:[]}];
    });
  }
  async function loadOfficialVending(){
    if(state.vendingShops.length && Date.now()-state.vendingLoadedAt<3600*1000)
      return state.vendingShops;
    const data=await fetchJson(OFFICIAL_VENDING_JSON,{cache:"no-store"},12000);
    const parsed=parseOfficialVending(data);
    if(parsed.length<100)throw Error("OFFICIAL_VENDING_LIST_INCOMPLETE");
    state.vendingShops=parsed;
    state.vendingLoadedAt=Date.now();
    return parsed;
  }
  async function loadInventory() {
    try {
      const data = await fetchJson("./data/card-radar-inventory.json", {cache:"no-store"}, 8000);
      if (!data || !Array.isArray(data.stores)) return;
      state.inventory = data.stores.map((item) => ({
        id:String(item.id || "").slice(0,90),
        name:String(item.name || "").slice(0,90),
        lat:Number(item.lat), lng:Number(item.lng),
        kind:["convenience","mart"].includes(item.kind) ? item.kind : null,
        address:String(item.address || "").slice(0,120),
        items:Array.isArray(item.items) ? item.items.filter((p) => Number.isInteger(p.quantity) && p.quantity >= 0 &&
          typeof p.name === "string" && typeof p.checkedAt === "string" && Number.isFinite(Date.parse(p.checkedAt)))
          .slice(0,80).map((p) => ({code:String(p.code || "").slice(0,25),
            name:p.name.slice(0,90),quantity:p.quantity,checkedAt:p.checkedAt})) : []
      })).filter((item) => item.kind && item.id && item.name && validCoord(item.lat,item.lng));
    } catch (_) { state.inventory = []; }
  }
  // Product name is untrusted retailer data: allow confirmed TCG/pack names, reject food and merchandise.
  const NON_CARD_ITEMS = /빵|띠부씰|스티커|샘플|젤리|캔디|껌|초콜릿|과자|스낵|쿠키|케이크|음료|사이다|콜라|우유|아이스크림|도넛|피규어|인형|키링|열쇠고리|봉제|장난감|문구|팬시|슬리브|카드홀더|바인더|카드앨범|필통|파우치|틴케이스|랜덤씰|증정|이즐|EZL|티머니|T-?money|캐시비|교통카드|교통.?결제|선불카드|충전카드|금액권|상품권|기프트카드|멤버십카드|카드지갑|체크카드|신용카드/i;
  const KNOWN_PACK_NAMES = [
    ...PRODUCTS.map((p) => p[1]),
    ...PRODUCTS.filter(([code])=>code.endsWith("-box"))
      .map(([,title])=>title.replace(/\s*박스$/,"")),
    "30주년", "나이트원더러", "배틀파트너즈",
    "테라스탈페스ex", "샤이니트레저ex", "로켓단의 영광",
    "블랙볼트", "화이트플레어", "포켓몬카드151", "포켓몬 카드 151"
  ];
  function isCardProduct(name) {
    if (typeof name !== "string") return false;
    const text = name.trim();
    if (!text || NON_CARD_ITEMS.test(text)) return false;
    const compact = text.replace(/[\s·_/-]+/g, "").toLowerCase();
    const namedPack = KNOWN_PACK_NAMES.some((pack) =>
      compact.includes(pack.replace(/[\s·_/-]+/g, "").toLowerCase()));
    const strongTCG = /TCG|트레이딩.?카드.?게임|카드.?게임|확장팩|하이클래스팩|부스터(?:팩|박스)?|스타트(?:덱|세트)|스타터(?:덱|세트)?|구축덱|스페셜(?:카드)?세트|카드팩|카드박스/i.test(text);
    const hasPokemon = /(포켓몬|pokemon|pokémon)/i.test(text);
    const namedOnly = KNOWN_PACK_NAMES.some((pack) =>
      compact === pack.replace(/[\s·_/-]+/g, "").toLowerCase());
    return (hasPokemon && strongTCG) ||
      (namedPack && (namedOnly || /팩|박스|덱|세트|카드|TCG/i.test(text)));
  }
  function stockProductUnit(name) {
    const value=String(name||"").normalize("NFKC");
    if(/(?:박스|\bbox\b|\d+팩\s*입)/i.test(value))return "박스";
    if(/(?:스페셜\s*(?:카드\s*)?세트|ex\s*스페셜\s*세트)/i.test(value))return "세트";
    if(/(?:구축덱|스타트\s*(?:덱|세트)|스타터\s*(?:덱|세트)|\bdeck\b)/i.test(value))return "덱";
    if(/(?:확장팩|강화팩|하이클래스팩|부스터팩|카드팩|\bpack\b|(?:^|\s)팩(?:$|\s))/i.test(value))return "팩";
    return "단위 미확인";
  }
  // 미리 수집한 스냅샷 값은 수집 시각 기준 12시간까지만 쓰고, 화면에는 수집 시각을 그대로 보여 준다.
  // 실시간 조회값은 기존대로 15분 안의 값만 현재 재고로 취급한다.
  const SNAPSHOT_MAX_MS=12*3600*1000;
  function stockFreshLimitMs(item){return item&&item.snapshot===true?SNAPSHOT_MAX_MS:15*60000;}
  function snapshotAgeLabel(checkedAt,now=Date.now()){
    const minutes=Math.max(0,Math.round((now-Date.parse(checkedAt))/60000));
    if(minutes<60)return Math.max(1,minutes)+"분 전";
    return Math.round(minutes/60)+"시간 전";
  }
  function inventoryLabel(store) {
    const cardItems = (store.verifiedInventory || []).filter((p) =>
      isCardProduct(p.name) && (!state.pack || String(p.code || "").toLowerCase() === state.pack.toLowerCase()));
    const fresh = cardItems.filter((p) => {
      const age = Date.now() - Date.parse(p.checkedAt);
      return p.previousLookup !== true && Number.isFinite(age) && age >= -60000 && age < stockFreshLimitMs(p);
    });
    const available = fresh.filter((p) => Number.isSafeInteger(p.quantity) && p.quantity > 0)
      .sort((a,b) => Date.parse(b.checkedAt) - Date.parse(a.checkedAt) || b.quantity - a.quantity);
    if (available.length) {
      const item = available[0];
      const when = new Date(item.checkedAt).toLocaleTimeString("ko-KR",{hour:"2-digit",minute:"2-digit"});
      const publicResponse=item.inventorySource==="public-aggregator";
      const unit=stockProductUnit(item.name);
      if(item.snapshot===true)return { message: item.name + " · 수집 당시 수량 " + item.quantity + "개" +
        (unit==="단위 미확인" ? " · 판매 단위 미확인" : " · "+unit+" 상품"), known: true,
        checked: true, detail: (item.provider ? item.provider + " · " : "") +
          "미리 수집한 재고 · " + when + " 확인(" + snapshotAgeLabel(item.checkedAt) + ")" +
          " · 판매처 원본 갱신시각 미확인 · 방문 전 재확인 권장" };
      return { message: item.name + " · 조회 수량 " + item.quantity + "개" +
        (unit==="단위 미확인" ? " · 판매 단위 미확인" : " · "+unit+" 상품"), known: true,
        checked: true, detail: (item.provider ? item.provider + " · " : "") +
          (publicResponse?"공개 재고 조회 응답 수신 ":"재고 확인 시각 ") + when +
          (publicResponse?" · 판매처 원본 갱신시각 미확인 · 실제 점포 재고와 다를 수 있음":
            " · 방문 전 재확인 권장") };
    }
    if (fresh.some((p) => p.quantity === 0)) return { message: "", known: false, checked: true,
      detail: state.pack ? "선택한 카드팩 조회 수량 0개" :
        "조회된 카드 상품은 수량 0개 · 다른 카드팩은 미확인" };
    if (fresh.length) return { message: "", known: false, checked: false,
      detail: "재고 수량 미확인 · 품절로 판단할 수 없습니다" };
    if (cardItems.length) {
      const previous=cardItems.filter(p=>Number.isFinite(Date.parse(p.checkedAt)))
        .sort((a,b)=>Date.parse(b.checkedAt)-Date.parse(a.checkedAt))[0];
      const label=previous && Number.isSafeInteger(previous.quantity) ?
        " · 이전 조회 수량 "+previous.quantity+"개" : "";
      return {message:"",known:false,checked:false,
        detail:"이전 조회 이력만 있음"+label+" · 현재 재고 미확인"};
    }
    return { message: "", known: false, checked: false, detail: "카드 재고 미확인" };
  }
  // Only recent inventory responses can establish a stock state.
  function stockDisplayState(store) {
    if (store.kind === "vending") return { kind:"unknown", label:"재고 정보 미제공" };
    const summary=inventoryLabel(store);
    if (summary.known) return { kind:"positive", label:"수량 확인" };
    if (summary.checked) return { kind:"zero", label:"조회 수량 0" };
    return { kind:"unknown", label:"재고 확인 불가" };
  }
  function filterStoresForDisplay(stores) {
    return state.onlyInStock ? stores.filter((store) => inventoryLabel(store).known) : stores;
  }
  function setStockOnly(checked) {
    state.onlyInStock = Boolean(checked);
    const input = byId("radar-only-in-stock");
    input.checked = state.onlyInStock;
    const label = input.closest(".radar-stock-filter");
    if (label) label.classList.toggle("is-active", state.onlyInStock);
    document.querySelectorAll("[data-map-mode]").forEach((button)=>{
      const active=button.dataset.mapMode === (state.onlyInStock?"stock":"all");
      button.classList.toggle("selected",active);
      button.setAttribute("aria-pressed",String(active));
    });
    byId("radar-map-panel").classList.toggle("is-stock-map",state.onlyInStock);
    try {
      localStorage.setItem("digitalCardBinderRadarOnlyInStockV1", state.onlyInStock ? "1" : "0");
    } catch (_) {
      // The toggle still works in browsers that block persistent storage.
    }
    render();
  }
  // Official apps provide store/product lookup, not an authorized API feed
  // for our site. These are verified Google Play listings, not store/SKU deep links.
  const OFFICIAL_STOCK_APPS=Object.freeze({
    cu:"https://play.google.com/store/apps/details?id=com.bgfcu.membership",
    gs25:"https://play.google.com/store/apps/details?id=com.gsr.gs25",
    seveneleven:"https://play.google.com/store/apps/details?id=kr.co.kork7app",
    emart24:"https://play.google.com/store/apps/details?id=kr.co.emart24.everse"
  });
  function officialStockApp(store){
    return store?.kind==="convenience" ?
      OFFICIAL_STOCK_APPS[convenienceChain(store)]||"" : "";
  }
  function addStoreCard(target,store) {
    const card=make("article","radar-store");
    const top=make("div","radar-store-top"),title=make("h3","radar-store-title",store.name);
    const km=make("span","radar-store-distance",store.distance.toFixed(1)+"km");
    const typeName=store.kind==="vending"?"공식 자판기":
      store.kind==="convenience"?CONVENIENCE_CHAIN_LABELS[convenienceChain(store)]:
      martBrandLabel(martBrand((store.name||'')+' '+(store.chain||'')));
    const badge=make("span","radar-store-kind radar-store-kind--"+store.kind,typeName);
    const header=make("div","radar-store-name");
    header.append(title,badge);
    top.append(header,km);card.append(top);
    // 출처 문구는 재고 상태 배지와 겹쳐서 주소만 보여 준다. 주소가 없을 때만 출처를 대신 쓴다.
    const originText=store.origin==="public-aggregator"?"외부 재고 조회 응답 · 방문 전 확인":
        store.origin==="self-db"?"등록 매장 · 재고 별도 확인":
        store.origin==="government-business-registry"?"매장 위치 후보 · 재고 미확인":
        store.origin==="osm-photon"?"공개 지도 매장 위치 · 재고 미확인":
        store.origin==="official-directory"?"매장 위치 확인 · 재고 별도 확인":
        store.origin==="authorized-feed"?"재고 데이터 제공 매장":
        store.origin==="official-vending-directory"?"포켓몬코리아 공식 자판기 설치 목록":"지도에 등록된 매장 후보";
    card.append(make("p","radar-store-sub",store.addr||originText));
    const summary=inventoryLabel(store);
    const stockState=stockDisplayState(store);
    card.append(make("span","radar-availability-badge radar-availability-badge--"+stockState.kind,stockState.label));
    if(store.kind==="vending"){
      card.append(make("p","radar-stock-note","실시간 재고는 제공되지 않습니다."));
    }else{
      if (summary.known) card.append(make("div","radar-stock in-stock",summary.message));
      // 수량 확인 매장만 상세 문구를 보여 준다. 0개·미확인은 상태 배지로 충분하다.
      if (summary.known) card.append(make("p","radar-stock-note",summary.detail));
      if(store.kind==="mart" && summary.known && !state.pack){
        // Show per-product counts so a sum of packs, boxes and decks is never
        // mistaken for the stock of a single pack. Missing/stale data is omitted.
        const seen=new Map();
        for(const item of store.verifiedInventory||[]){
          const age=Date.now()-Date.parse(item.checkedAt);
          if(!isCardProduct(item.name)||item.previousLookup===true||
            !Number.isSafeInteger(item.quantity)||item.quantity<=0||
            !Number.isFinite(age)||age< -60000||age>=stockFreshLimitMs(item))continue;
          const key=stockProductIdentity(item),previous=seen.get(key);
          if(!previous||Date.parse(previous.checkedAt)<Date.parse(item.checkedAt))
            seen.set(key,item);
        }
        if(seen.size>1){
          const examples=[...seen.values()].sort((a,b)=>b.quantity-a.quantity)
            .slice(0,4).map(item=>item.name+" "+item.quantity+"개 ("+
              stockProductUnit(item.name)+")");
          card.append(make("p","radar-stock-note","상품별: "+examples.join(" · ")+
            (seen.size>4?" · 외 "+(seen.size-4)+"종":"")));
        }
      }
    }
    const mart=martLookup(store);
    if(store.kind!=="vending" && mart && !summary.checked){
      const info=make("p","radar-mart-lookup-note",
        ["lottemart","toysrus","emart","traders"].includes(martBrand((store.name||'')+' '+(store.chain||'')))
          ? "공식 재고에서 '"+store.name+"' 매장과 상품을 선택해 확인하세요. 자동 수량은 미연동입니다."
          : "대형마트 자동 재고 연동 미지원 · "+mart.note);
      card.append(info);
    }
    const buttons=make("div","radar-store-actions");
    const google=make("a","", "길찾기");
    google.href="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(store.lat+","+store.lng);
    google.target="_blank";google.rel="noopener noreferrer";
    buttons.append(google);
    const officialApp=officialStockApp(store);
    if(officialApp){
      const verify=make("a","radar-official-stock-link","공식 앱에서 확인");
      verify.href=officialApp;
      verify.target="_blank";verify.rel="noopener noreferrer";
      verify.title="공식 판매처 앱에서 이 상품과 매장을 직접 검색해 확인하세요. 재고가 있다는 뜻은 아닙니다.";
      buttons.append(verify);
    }
    if(mart && mart.lookupUrl) {
      const lookup=make("a","radar-mart-lookup-link",
        ["lottemart","toysrus","emart"].includes(martBrand((store.name||'')+' '+(store.chain||'')))
          ? "공식 재고 확인" : mart.lookupLabel+" ↗");
      lookup.href=mart.lookupUrl;
      lookup.target="_blank";lookup.rel="noopener noreferrer";
      lookup.title="공식 웹사이트로 이동합니다. 점포 및 상품을 직접 선택해야 하며, 카드 재고가 있다는 뜻은 아닙니다.";
      buttons.append(lookup);
    }
    if(mart && ["lottemart","toysrus","emart","traders"].includes(martBrand((store.name||'')+' '+(store.chain||'')))){
      const term=martOfficialSearchTerm();
      const copy=make("button","radar-mart-copy-term","상품명 복사");
      copy.type="button";
      copy.title="공식 조회 화면에서 검색할 상품명: "+term;
      copy.setAttribute("aria-label","상품 검색어 "+term+" 복사");
      copy.addEventListener("click",async()=>{
        const copied=await copyMartOfficialTerm(term);
        copy.textContent=copied?"복사 완료":"검색어: "+term;
        copy.setAttribute("aria-live","polite");
      });
      buttons.append(copy);
      const officialMartApp=martOfficialApp(store);
      if(officialMartApp){
        const app=make("a","radar-mart-app-link","공식 앱");
        app.href=officialMartApp;
        app.target="_blank";app.rel="noopener noreferrer";
        app.title="공식 앱에서 매장과 상품을 직접 선택하세요.";
        buttons.append(app);
      }
    }
    if (store.origin==="official-vending-directory" && store.sourceUrl) {
      const official=make("a","","공식 자판기 목록");
      official.href=store.sourceUrl;
      official.target="_blank";official.rel="noopener noreferrer";
      buttons.append(official);
    }
    if (store.origin==="official-directory" && store.sourceUrl) {
      const official=make("a","", "공식 매장 정보");
      official.href=store.sourceUrl;
      official.target="_blank";official.rel="noopener noreferrer";
      buttons.append(official);
    }
    if (state.map) {
      const show=make("button","","지도");
      show.type="button";
      show.addEventListener("click",() => {
        setView("map");
        state.map.setView([store.lat,store.lng],Math.max(state.map.getZoom(),15));
        if(store.marker)store.marker.openPopup();
      });
      buttons.append(show);
    }
    card.append(buttons);target.append(card);
  }
  function stockProductCount(store) {
    const seen=new Set();
    for(const item of store.verifiedInventory||[]) {
      const age=Date.now()-Date.parse(item.checkedAt);
      if(!isCardProduct(item.name) ||
        (state.pack && String(item.code||"").toLowerCase()!==state.pack.toLowerCase()) ||
        !Number.isSafeInteger(item.quantity) || item.quantity<=0 ||
        !Number.isFinite(age) || age < -60000 || age >= stockFreshLimitMs(item))continue;
      seen.add(stockProductIdentity(item));
    }
    return seen.size;
  }
  // Exact product quantities require a recent verified source response.
  function stockMarkerSummary(store) {
    const items=(store.verifiedInventory||[]).filter(item=>{
      const age=Date.now()-Date.parse(item.checkedAt);
      return isCardProduct(item.name)&&item.previousLookup!==true&&
        (!state.pack||String(item.code||"").toLowerCase()===state.pack.toLowerCase())&&
        Number.isSafeInteger(item.quantity)&&item.quantity>0&&
        Number.isFinite(age)&&age>=-60000&&age<stockFreshLimitMs(item);
    });
    const unique=new Map();
    for(const item of items){
      const key=stockProductIdentity(item);
      const previous=unique.get(key);
      if(!previous||Date.parse(previous.checkedAt)<Date.parse(item.checkedAt))
        unique.set(key,item);
    }
    if(!unique.size)return null;
    if(state.pack){
      const quantity=[...unique.values()].reduce((n,item)=>n+item.quantity,0);
      return {label:String(quantity),unit:"개",description:"선택 상품 조회 수량 "+quantity+"개"};
    }
    if(store.kind==="mart"){
      // On mart pins show the actual combined count of uniquely verified
      // retail packages, not only the number of different pack products.
      // A pack, box or deck is counted as one retail unit each; no conversion.
      const quantity=[...unique.values()].reduce((n,item)=>n+item.quantity,0);
      return {label:quantity>999?"999+":String(quantity),unit:"개",
        description:"조회 확인된 카드 상품 "+unique.size+"종 · 각 판매 단위 합계 "+
          quantity+"개 (상품별 상세 참조)"};
    }
    return {label:String(unique.size),unit:"종",
      description:"카드 재고 확인 상품 "+unique.size+"종 (수량은 매장 상세에서 확인)"};
  }
  function renderMapMarkers(shops) {
    if (!state.map || !state.pinLayer) return;
    state.pinLayer.clearLayers();
    for (const store of shops) {
      const mapColors={convenience:"#4168dc",mart:"#ed9b2a",vending:"#16846c"};
      const hasStock=store.kind!=="vending" && inventoryLabel(store).known;
      const color=mapColors[store.kind]||mapColors.mart;
      const displayState=stockDisplayState(store);
      const count=stockProductCount(store);
      const stockBadge=hasStock?stockMarkerSummary(store):null;
      const marker=(stockBadge && window.L.divIcon
        ? window.L.marker([store.lat,store.lng],{
          icon:window.L.divIcon({className:"radar-stock-marker",html:
            '<span class="radar-stock-marker-bubble" aria-hidden="true">'+
            stockBadge.label+'<small>'+stockBadge.unit+
            '</small></span>',iconSize:[56,40],iconAnchor:[28,38]})
        })
        : window.L.circleMarker([store.lat,store.lng],{
          color:hasStock?"#bd263f":displayState.kind==="zero"?"#b27927":color,
          fillColor:displayState.kind==="zero"?"#fff2dc":color,
          fillOpacity:displayState.kind==="zero"?1:.92,
          weight:hasStock?4:displayState.kind==="zero"?3:2,
          radius:hasStock?9:7
        })).addTo(state.pinLayer);
      const popup=make("div","");
      const stock = inventoryLabel(store);
      popup.append(make("strong","",store.name),
        make("p","",store.kind==="vending"
          ? "포켓몬코리아 공식 자판기 설치 위치 · 재고 미제공"
          : (store.kind==="mart"?martBrandLabel(martBrand((store.name||'')+' '+(store.chain||''))):
            CONVENIENCE_CHAIN_LABELS[convenienceChain(store)])+
            " · "+(stock.known?stock.message:stock.detail)));
      if(stockBadge)popup.append(make("small","",
        stockBadge.description+" · 마지막 재고 응답 기준"));
      marker.bindPopup(popup);
      store.marker=marker;
    }
  }
  function render() {
    // Capture the complete nearby population first. The stock-only preference changes
    // only the visible list and map markers, not the population or API request totals.
    const nearbyStores = (state.kind==="vending"
      ? state.vendingShops.map(store=>({...store,distance:distanceKm(state.center,store)}))
      : mergeInventory(state.shops)).filter(selectedKind)
      .filter((store) => withinSearchArea(store))
      .sort((a,b)=>a.distance-b.distance);
    const inStockStores = state.kind==="vending"?[]:
      nearbyStores.filter((store) => inventoryLabel(store).known);
    // A live, verified own-DB observation also counts as connected. Static
    // provider metadata is never evidence that any stock was checked.
    const martStockUnlinked=state.kind==="mart" &&
      !nearbyStores.some(store=>inventoryLabel(store).checked);
    const displayedStores = state.kind==="vending"?nearbyStores:
      filterStoresForDisplay(nearbyStores);
    const hasResults = state.mapChecked || state.inventory.length > 0 || state.shops.length > 0 || state.retailerShops.length > 0 || state.masterShops.length > 0 || state.publicShops.length > 0 || state.vendingShops.length>0;
    const list = byId("radar-stores");
    list.replaceChildren();
    currentSummary(nearbyStores.length, displayedStores.length);
    const unresolvedMartMap=state.kind==="mart" && state.mapLocationError &&
      !nearbyStores.length && !state.masterShops.length && !state.publicShops.length;
    byId("radar-stock-filter-count").textContent = martStockUnlinked
      ? "재고 수량 미연동" :
      !hasResults || unresolvedMartMap
      ? "재고 있음 —곳" : "재고 있음 " + inStockStores.length + "곳";
    byId("radar-map-mode-count").textContent = unresolvedMartMap ? "마트 위치 조회 실패" :
      !hasResults ? "매장 탐색 전" :
      state.kind==="vending" ? "공식 자판기 "+nearbyStores.length+"곳" :
      martStockUnlinked ? "매장 "+nearbyStores.length+"곳 · 재고 수량 미확인" :
      state.onlyInStock ? "재고 있음 "+inStockStores.length+"곳" :
        "매장 "+nearbyStores.length+"곳 · 재고 있음 "+inStockStores.length+"곳";
    // Only fresh positive Pokémon-card stock may contribute to this counter.
    // A checked-but-zero or unchecked location is never counted as in stock.
    byId("radar-stock-checked").textContent =
      state.kind==="vending"||unresolvedMartMap||martStockUnlinked?"—":
      hasResults ? String(inStockStores.length) : "—";
    const statusSummary=byId("radar-stock-state-summary");
    statusSummary.hidden=!hasResults||unresolvedMartMap||state.kind==="vending";
    if (!statusSummary.hidden) {
      const counts={positive:0,zero:0,unknown:0};
      for (const store of nearbyStores) counts[stockDisplayState(store).kind]++;
      byId("radar-positive-count").textContent=String(counts.positive);
      byId("radar-zero-count").textContent=String(counts.zero);
      byId("radar-unknown-count").textContent=String(counts.unknown);
    }
    renderMapMarkers(displayedStores);
    if (!displayedStores.length) {
      const box = make("div","radar-empty");
      const heading = state.kind==="vending" ? "이 반경에 표시할 공식 자판기가 없습니다" :
        state.kind==="mart" && state.mapLocationError ? "마트 매장 위치를 확인하지 못했습니다" :
        state.onlyInStock
        ? (state.searching ? "재고 있는 매장을 찾는 중입니다" : "현재 재고 있는 매장이 확인되지 않았습니다")
        : "표시할 매장 정보가 없습니다";
      const description = state.kind==="vending"
        ? "검색 반경을 넓히거나 다른 지역을 설정해 주세요. 공식 목록에 좌표가 없는 장소는 지도에 표시할 수 없습니다."
        : state.kind==="mart" && state.mapLocationError
        ? "공개 지도에서 매장 위치를 가져오지 못했습니다. 다시 검색하거나 공식 매장 조회를 이용해 주세요. 매장이 실제로 0곳이라는 뜻은 아닙니다."
        : state.onlyInStock
        ? (state.searching
          ? "판매처 조회가 진행 중입니다. 카드 재고 1개 이상이 확인되면 목록과 지도에 표시됩니다."
          : "조회할 수 없었던 매장은 품절로 확정된 것이 아닙니다. ‘재고 있는 매장만 보기’를 해제하면 전체 매장을 볼 수 있습니다.")
        : (state.locationChosen
          ? "검색 버튼을 눌러 주변 매장 후보를 찾거나 검색 범위를 바꿔 보세요."
          : "내 위치 또는 지역명을 설정하고 매장 탐색을 시작하세요.");
      box.append(make("span","",state.onlyInStock ? "📡" : "📍"),
        make("h3","",heading),make("p","",description));
      list.append(box);
      return;
    }
    for (const store of displayedStores) addStoreCard(list,store);
  }
  // An in-tab snapshot is display-only history, never current stock.
  const RADAR_SNAPSHOT_MS=15*60*1000;
  const radarSnapshots=new Map();
  function radarSnapshotKey(){
    return [state.center.lat.toFixed(5),state.center.lng.toFixed(5),state.radiusKm,
      state.kind,state.martBrand,state.convenienceBrand,state.pack].join("|");
  }
  function rememberRadarSnapshot(key,now=Date.now()){
    if(radarSnapshots.size>=8)radarSnapshots.clear();
    radarSnapshots.set(key,{savedAt:now,
      shops:state.shops.slice(),retailerShops:state.retailerShops.slice(),
      masterShops:state.masterShops.slice(),publicShops:state.publicShops.slice(),
      inventory:state.inventory.map(s=>({...s,items:(s.items||[]).map(i=>({...i}))}))});
  }
  function restoreRadarSnapshot(key,now=Date.now()){
    const entry=radarSnapshots.get(key);
    if(!entry)return false;
    if(now-entry.savedAt>RADAR_SNAPSHOT_MS){radarSnapshots.delete(key);return false;}
    const asHistory=(stores)=>stores.map(s=>({...s,
      verifiedInventory:(s.verifiedInventory||[]).map(i=>({...i,previousLookup:true}))}));
    state.shops=asHistory(entry.shops);state.retailerShops=asHistory(entry.retailerShops);
    state.masterShops=asHistory(entry.masterShops);state.publicShops=asHistory(entry.publicShops);
    state.inventory=entry.inventory.map(s=>({...s,items:(s.items||[])
      .map(i=>({...i,previousLookup:true}))}));
    state.mapChecked=true;
    return true;
  }
  async function search() {
    if (state.searching) return;
    window.DcbAnalytics?.track("radar_search");
    state.searching = true;
    state.hasSearched = true;
    const button = byId("radar-search");
    button.disabled = true;
    if(state.kind==="vending"){
      state.progress={completed:0,total:1,successes:0,failures:0,active:true};
      updateProgress("공식 자판기 위치 조회 중");
      try{
        await loadOfficialVending();
        state.mapChecked=true;
        state.progress={completed:1,total:1,successes:0,failures:0,active:false};
        updateProgress("공식 위치 검색 완료");
        window.DcbAnalytics?.track("radar_vending_lookup");
        setStatus("");
      }catch(_){
        state.progress={completed:1,total:1,successes:0,failures:1,active:false};
        updateProgress("자판기 위치 확인 불가");
        window.DcbAnalytics?.track("radar_search_error");
        setStatus("공식 자판기 위치 목록을 불러오지 못했습니다. 공식 자판기 페이지에서 확인해 주세요.",true);
      }finally{
        state.searching=false;button.disabled=false;render();
      }
      return;
    }
    state.shops = [];
    state.retailerShops = [];
    state.masterShops = [];
    state.publicShops = [];
    byId("radar-public-status").textContent="주변 매장 정보를 찾는 중…";
    byId("radar-db-status").textContent="매장 정보를 확인하는 중…";
    state.inventory = [];
    state.mapChecked = false;
    state.providerNotes = [];
    state.providerOutcomes = {};
    renderProviderDiagnostics();
    const snapshotKey=radarSnapshotKey();
    const hadPrevious=restoreRadarSnapshot(snapshotKey);
    const jobs = inventoryJobs();
    const includeCuStores = state.kind==="all" ||
      (state.kind==="convenience" && ["all","cu"].includes(state.convenienceBrand));
    state.progress = {completed:0,total:jobs.length+3+(includeCuStores?1:0),successes:0,failures:0,active:true};
    updateProgress("매장 및 카드 재고 탐색 중");
    render();
    setStatus(hadPrevious ? "이전 조회 결과를 먼저 표시합니다. 현재 재고는 새로 확인 중입니다." :
      "카드 상품만 확인하고 있습니다. 매장 후보와 API 응답이 들어오는 순서대로 결과가 갱신됩니다.");
    const query = categoryQuery(state.radiusKm*1000,state.center.lat,state.center.lng);
    state.mapLocationError=false;
    const mapTask=loadNearbyMapStores(query).then(result=>{
      state.shops=result.stores;
      return true;
    }).catch(()=>{
      state.mapLocationError=true;
      return false;
    }).then(ok=>{
      state.mapChecked=true;
      completeProgressStep(ok,"매장 위치 조회 중",false);
      render();
      return ok;
    });
    const cuStoreTask = !includeCuStores ? Promise.resolve(null) :
      fetchJson(API_BASE+"/api/cu/stores?"+new URLSearchParams({
        lat:state.center.lat.toFixed(5),lng:state.center.lng.toFixed(5),limit:"150"
      }).toString(),{cache:"no-store"},25000)
        .then((payload)=>{
          state.retailerShops = parseCuStoreDirectory(payload);
          return true;
        }).catch(()=>false).then((ok)=>{
          completeProgressStep(ok,"매장 위치 조회 중",false);
          render();
          return ok;
        });
    const dbTask=loadSelfDbStores()
      .then((records)=>{
        state.masterShops=records;
        byId("radar-db-status").textContent="등록된 매장 "+records.length+"곳 확인";
        return true;
      })
      .catch(()=>{
        byId("radar-db-status").textContent="일부 매장 정보를 가져오지 못했습니다.";
        return false;
      }).then((ok)=>{
        completeProgressStep(ok,"자체 DB 매장 조회 중",false);
        render();
        return ok;
      });
    const govTask=loadPublicShopLocations().then(result=>{
      state.publicShops=result.stores;
      byId("radar-public-status").textContent=result.configured
        ? "주변 매장 후보 "+result.stores.length+"곳 추가 확인"+
          (result.coverageLimited?" · 일부 구역은 빠져 있을 수 있습니다.":"")
        : "일부 매장 정보를 확인할 수 없습니다.";
      return result.configured;
    }).catch(()=>{
      byId("radar-public-status").textContent=
        "일부 매장 정보를 가져오지 못했습니다.";
      return false;
    }).then(ok=>{
      completeProgressStep(ok,"정부 상가 위치 조회",false);
      render();
      return ok;
    });
    const areaTask=jobs.some(task=>["seveneleven","emart24"].includes(task.provider))
      ? resolveRetailerArea() : Promise.resolve("");
    // 미리 수집한 재고는 실시간 조회를 기다리지 않고 바로 화면에 올린다.
    const snapshotTask = loadStockSnapshot();
    const stockTask = fetchLiveInventory(jobs,areaTask);
    const martFeedTask = loadMartInventory();
    const [mapOK,cuOK,dbOK,govOK] = await Promise.all([mapTask,cuStoreTask,dbTask,govTask,stockTask,martFeedTask,snapshotTask]);
    state.progress.active = false;
    rememberRadarSnapshot(snapshotKey);
    updateProgress("검색 종료");
    render();
    const candidates = mergeInventory(state.shops).filter(selectedKind)
      .filter((store)=>withinSearchArea(store));
    const positive = candidates.filter((store)=>inventoryLabel(store).known).length;
    window.DcbAnalytics?.track(positive > 0 ? "radar_stock_found" :
      candidates.some((store)=>inventoryLabel(store).checked) ? "radar_stock_not_found" : "radar_stock_unverified");
    const stockRequested=jobs.length;
    const stockAttempted=Object.values(state.providerOutcomes).reduce(
      (total,counters)=>total+counters.attempts,0);
    const stockSkipped=Object.values(state.providerOutcomes).reduce(
      (total,counters)=>total+counters.skipped,0);
    const partial = !mapOK || !dbOK || !govOK || state.progress.failures>0 ||
      stockSkipped>0 || stockAttempted<stockRequested;
    // Keep technical coverage in the optional detail panel, not in a prominent
    // red warning beneath the two plain-language result counters.
    byId("radar-coverage-search-note").textContent =
      "재고 1개 이상 조회 "+positive+"곳 · 상품별 조회 "+stockAttempted+
      "/"+stockRequested+"건. "+
      (partial?"일부 상품 또는 매장은 조회가 완료되지 않았습니다. ":"")+
      (state.snapshotGeneratedAt?"미리 수집한 재고 "+state.snapshotInventory.length+"곳(수집 "+
        snapshotAgeLabel(state.snapshotGeneratedAt)+" 기준)을 함께 표시합니다. ":"")+
      "외부 조회 수량은 공식 실재고를 보장하지 않으며, 미확인은 품절이 아닙니다."+
      (regionSearchActive()?" 이 지역에서 공개 지도에 등록되지 않은 마트는 누락될 수 있습니다.":"");
    setStatus(state.kind==="mart" && state.mapLocationError && !candidates.length
      ? "주변 마트 지도 조회가 실패했습니다. 매장이 없다는 뜻이 아닙니다. 다시 검색해 주세요." : "",
      state.kind==="mart"&&state.mapLocationError&&!candidates.length);
    button.disabled=false;
    state.searching=false;
    // A pack changed while this search was running. Never treat an old broad
    // query as proof that the newly selected pack is unavailable.
    if(state.packRefreshPending){
      state.packRefreshPending=false;
      void search();
    }
  }

  // An independent, public REST aggregator, documented by the Daiso MCP project.
  // API responses are never converted into "0 stock" unless the retailer returned a number 0.
  const API_BASE = "https://mcp.aka.page";
  const PACK_TITLES = new Map(PRODUCTS);
  const packFromTitle = (name) => {
    const compact = (value) => String(value||"").normalize("NFKC").toLowerCase()
      .replace(/[^a-z0-9가-힣]+/g,"");
    const actual=compact(name);
    if(!actual)return "";
    if(/조로아.*조로아크/.test(actual) && /스타터|덱/.test(actual))
      return "starter-zoroark";
    if(/나오하.*마스카나/.test(actual)&&/스타터|덱/.test(actual))
      return "starter-meowscarada";
    if(/이브이/.test(actual)&&/스타터/.test(actual))
      return "starter-eevee";
    if(/스타트덱100|스타터덱100|배틀컬렉션/.test(actual))
      return "retail-start100";
    if(/메가엘레이드/.test(actual)&&/스페셜|세트/.test(actual))
      return "retail-gallade";
    if(/megaex스페셜세트|메가ex스페셜세트/.test(actual))
      return "retail-mega-special";
    const isBox=stockProductUnit(name)==="박스";
    // Box keywords overlap their loose-pack set names. Resolve package type
    // *before* the shared set name; return empty when a box SKU is unknown.
    if(isBox){
      const found=BOX_PRODUCTS.find(([code,title])=>actual.includes(
        compact(title.replace(/\s*박스$/,""))) ||
        (code==="m6a-box"&&/30주년/.test(actual)));
      return found?found[0]:"";
    }
    const found=[...DEFAULT_PRODUCTS,...SELECTABLE_EXTRA_PRODUCTS]
      .find(([code,title])=>!SPECIAL_PRODUCT_CODES.has(code) &&
        (actual.includes(compact(title)) ||
        (code==="m6a"&&/30주년/.test(actual))));
    return found ? found[0] : "";
  };
  function validQuantity(q) {
    return typeof q === "number" && Number.isSafeInteger(q) && q >= 0;
  }
  // Retailer keyword endpoints can return approximate search matches.
  // A named pack query may only confirm that named pack; a general pack
  // query can admit any recognized Pokémon TCG product.
  function matchesRequestedCardProduct(name,keyword){
    if(!isCardProduct(name))return false;
    if(!keyword || keyword==="포켓몬카드 부스터팩")return true;
    const norm=(value)=>String(value).normalize("NFKC").toLowerCase()
      .replace(/[^a-z0-9가-힣]+/g,"");
    const actual=norm(name),requested=norm(keyword);
    if(!actual || !requested)return false;
    if(/30thcelebration|30주년/.test(requested))
      return /30thcelebration|30주년/.test(actual);
    return actual.includes(requested);
  }
  function stockProductIdentity(item){
    const sku=String(item.retailerSku||"").trim();
    if(/^[A-Za-z0-9_-]{1,72}$/.test(sku))return "sku:"+sku.toLowerCase();
    return "name:"+String(item.name||"").normalize("NFKC").toLowerCase()
      .replace(/\s+/g,"").slice(0,110);
  }
  function storeFromResult(raw, kind, source, product, quantity, observedAt, retailerSku="") {
    if (!raw || !validQuantity(quantity) || !isCardProduct(product)) return null;
    const lat = Number(raw.latitude ?? raw.lat);
    const lng = Number(raw.longitude ?? raw.lng);
    if (!validCoord(lat, lng)) return null;
    const record = {
      id: String(raw.storeCode || raw.bizNo || raw.storeName || "").slice(0,90),
      retailerId: {"CU":"cu","GS25":"gs25","세븐일레븐":"seveneleven","이마트24":"emart24"}[source]||"",
      chain: source,
      name: String(raw.storeName || raw.name || "").slice(0,90),
      address: String(raw.address || "").slice(0,120),
      kind, lat, lng,
      inventorySource:"public-aggregator",
      items:[{code:packFromTitle(product),name:product.slice(0,90),quantity,
        retailerSku:/^[A-Za-z0-9_-]{1,72}$/.test(String(retailerSku))?String(retailerSku):"",
        checkedAt:observedAt,provider:source,inventorySource:"public-aggregator",
        packageUnit:stockProductUnit(product)}]
    };
    return record.id && record.name ? record : null;
  }
  // Seven-Eleven's upstream store search is text-based; without a local
  // keyword, it can return the first stores elsewhere in Korea. Reverse-geocode
  // just once per search (not once per product/retailer request), and cache it.
  const retailerAreaCache=new Map();
  let retailerDistrictFallback="";
  function normalizeRetailerDistrict(reverse){
    const addr=reverse && reverse.address || {};
    const district=[addr.city_district,addr.borough,addr.county,addr.city]
      .find(value=>typeof value==="string" && /[가-힣]{2,}/.test(value));
    return district ? district.replace(/(특별자치시|특별시|광역시|시|군|구)$/,"").trim().slice(0,24) : "";
  }
  function emart24FallbackArea(provider,error,narrowArea,wideArea){
    // Live check: Emart24 returned HTTP 500 for 금곡동 and HTTP 200
    // for 분당. Only retry server errors, never auth failures or throttling.
    if(provider!=="emart24" || !/^HTTP 5\d\d$/.test(String(error?.message||"")))return "";
    if(!wideArea || wideArea===narrowArea)return "";
    return wideArea;
  }
  function normalizeRetailerArea(reverse){
    const addr=reverse && reverse.address || {};
    // A district name (e.g. 분당구) can cover hundreds of shops; selecting
    // its first 60 results misses nearby branches. Prefer 동/리 granularity.
    const candidate=[addr.neighbourhood,addr.quarter,addr.suburb,
      addr.village,addr.town,addr.city_district,addr.borough,
      addr.municipality,addr.city,addr.county,addr.state_district]
      .find(value=>typeof value==="string" && /[가-힣]{2,}/.test(value));
    return candidate ? candidate.replace(/(특별자치시|특별시|광역시|자치구|구)$/,"").trim().slice(0,24) : "";
  }
  async function resolveRetailerArea(){
    retailerDistrictFallback="";
    const input=byId("radar-place").value.trim();
    // A typed place also needs its parent district for server-error fallback.
    const key=state.center.lat.toFixed(3)+","+state.center.lng.toFixed(3);
    const cached=retailerAreaCache.get(key);
    if(cached && Date.now()<cached.until){
      retailerDistrictFallback=cached.district||"";
      return input.length>1?input:cached.keyword;
    }
    const q=new URLSearchParams({format:"jsonv2",addressdetails:"1",
      zoom:"14","accept-language":"ko",lat:state.center.lat.toFixed(5),
      lon:state.center.lng.toFixed(5)});
    try {
      const data=await fetchJson("https://nominatim.openstreetmap.org/reverse?"+q,
        {headers:{"Accept":"application/json"}},7000);
      const keyword=input.length>1?input:normalizeRetailerArea(data);
      const district=normalizeRetailerDistrict(data);
      retailerDistrictFallback=district!==keyword?district:"";
      if(retailerAreaCache.size>=16)retailerAreaCache.clear();
      retailerAreaCache.set(key,{keyword,district:retailerDistrictFallback,
        until:Date.now()+10*60000});
      return keyword;
    }catch(_){return input.length>1?input:"";}
  }
  function endpoint(provider, keyword,storeArea="") {
    const p=new URLSearchParams();
    p.set("keyword", keyword);
    if(provider !== "seveneleven") {
      p.set("lat", state.center.lat.toFixed(5));
      p.set("lng", state.center.lng.toFixed(5));
    }
    if(provider === "cu") {
      p.set("size","20");p.set("storeLimit","55");
    } else if(provider === "seveneleven") {
      if(storeArea) p.set("storeKeyword",storeArea);
      p.set("storeLimit","60");
    } else if(provider === "gs25") {
      p.set("storeLimit","60");
    } else if(provider === "emart24") {
      if(storeArea) p.set("storeKeyword",storeArea);
      p.set("pageSize","20");p.set("storeLimit","60");
    }
    return API_BASE+"/api/"+provider+"/inventory?"+p.toString();
  }
  function parseRetail(provider, payload, responseAt,requestedKeyword="") {
    if(!payload || payload.success !== true || !payload.data) throw new Error("PROVIDER_ERROR");
    const data=payload.data, results=[];
    if(provider === "cu") {
      if(data.inventory?.available===false) return results;
      const name=String(data.nearbyStores?.stockItemName || "");
      for(const store of data.nearbyStores?.stores || []) {
        const parsed=storeFromResult(store,"convenience","CU",name,store.stock,responseAt);
        if(parsed)results.push(parsed);
      }
    } else if(provider === "gs25") {
      // Source chooses a verified SKU when available, but can fall back
      // to a broad keyword-only stock search. A displayed positive count must
      // not be inferred from the keyword in that fallback response.
      if(data.itemCodeUsed===false || (data.itemCodeUsed===true &&
        !/^[A-Za-z0-9_-]{2,72}$/.test(String(data.itemCode||""))))return results;
      const name=String(data.product?.name || "");
      if(name && !matchesRequestedCardProduct(name,requestedKeyword))return results;
      for(const store of data.inventory?.stores || []) {
        const displayedName=String(store.searchItemName || name);
        // A per-store label disagreeing with the selected SKU's pack set
        // is an identity conflict, not independent proof of inventory.
        const sourceSet=packFromTitle(name),storeSet=packFromTitle(displayedName);
        if(sourceSet && storeSet && sourceSet!==storeSet)continue;
        const parsed=storeFromResult(store,"convenience","GS25",
          name||displayedName,store.realStockQuantity,responseAt,
          data.itemCode || "");
        if(parsed)results.push(parsed);
      }
    } else if(provider === "seveneleven") {
      if(data.stockAvailable!==true)return results;
      const name=String(data.product?.itemName || "");
      for(const store of data.inventory?.stores || []) {
        const parsed=storeFromResult(store,"convenience","세븐일레븐",
          name,store.stockQuantity,responseAt,data.product?.itemCode||"");
        if(parsed)results.push(parsed);
      }
    } else if(provider === "emart24") {
      const nearby=Array.isArray(data.nearbyStores)?data.nearbyStores:(data.nearbyStores?.stores||[]);
      const selectedPlu=String(data.pluCd||"").trim();
      const stockPlu=String(data.goodsInfo?.pluCd||"").trim();
      // Retailer stock must be for the product identified by the selected PLU.
      if(stockPlu && selectedPlu && stockPlu!==selectedPlu)return results;
      // The API may choose a non-first candidate. Never substitute candidate[0].
      const selectedCandidate=(data.productCandidates||[]).find(
        item=>selectedPlu && String(item.pluCd||"").trim()===selectedPlu);
      const selectedName=String(selectedCandidate?.goodsName||
        selectedCandidate?.goodsNm||"");
      const authoritativeName=String(data.goodsInfo?.goodsName||
        data.goodsInfo?.goodsNm||"");
      const selectedSet=packFromTitle(selectedName),
        goodsSet=packFromTitle(authoritativeName);
      if(selectedSet && goodsSet && selectedSet!==goodsSet)return results;
      const name=String(authoritativeName||selectedName);
      for(const store of data.stores || []) {
        const companion=nearby.find((row)=>String(row.storeCode)===String(store.bizNo));
        // Some responses contain the coordinate directly on the stock row.
        // A missing companion must not erase it.
        const parsed=storeFromResult({...store,
          latitude:companion?.latitude??store.latitude??store.lat,
          longitude:companion?.longitude??store.longitude??store.lng,
          storeName:store.storeName || companion?.storeName,
          address:store.address || companion?.address,
          storeCode:store.bizNo},"convenience","이마트24",name,store.bizQty,responseAt,
          selectedPlu || stockPlu);
        if(parsed)results.push(parsed);
      }
    }
    return results.filter((row)=>
      matchesRequestedCardProduct(row.items[0].name,requestedKeyword) &&
      distanceKm(state.center,row) <= state.radiusKm+.03);
  }
  function liveQueries() {
    const keywordFor=(code,title)=>RETAILER_SEARCH_KEYWORDS.get(code)||
      (code.endsWith("-box")?title.replace(/\s*박스$/,""):title);
    if(state.pack) return [keywordFor(state.pack,PACK_TITLES.get(state.pack))]
      .filter(Boolean);
    // Observe positive-stock lookups early. CU, Seven-Eleven and Emart24 have
    // returned measured positive quantities for these named products in public
    // API diagnostics. This scan still cannot confirm all products in a shop.
    const testedPriority=["m1S","sv5m","sv5k","starter-zoroark"];
    return [...DEFAULT_PRODUCTS].sort((a,b)=>{
      const ai=testedPriority.indexOf(a[0]),bi=testedPriority.indexOf(b[0]);
      return (ai<0?testedPriority.length:ai)-(bi<0?testedPriority.length:bi);
    }).map(([code,title])=>keywordFor(code,title));
  }
  function inventoryJobs() {
    const providers = ["mart","vending"].includes(state.kind) ? [] :
      (state.kind === "convenience" && state.convenienceBrand !== "all"
        ? (state.convenienceBrand === "other" ? [] : [state.convenienceBrand])
        : ["cu","seveneleven","gs25","emart24"]);
    // Distribute the requests among chains instead of nine calls to one chain
    // before checking another. The circuit breaker below limits wasted calls.
    return liveQueries().flatMap((keyword)=>
      providers.map((provider)=>({provider,keyword,productCode:state.pack||""})));
  }
  // A 429 or an explicit stock-unavailable response tells us this provider
  // cannot satisfy the remaining pack requests right now. Two consecutive 5xx
  // errors indicate upstream instability; stop instead of hammering it.
  function updateProviderCircuit(broken,failures,provider,error){
    const reason=String(error?.message||"");
    const failureCount=(failures.get(provider)||0)+1;
    if(reason==="STOCK_UNAVAILABLE" || /^HTTP 429\b/.test(reason)){
      broken.add(provider);
      return true;
    }
    if(/^HTTP 5\d\d\b/.test(reason) && failureCount>=2){
      broken.add(provider);
      return true;
    }
    failures.set(provider,/^HTTP 5\d\d\b/.test(reason)?failureCount:0);
    return false;
  }
  function groupInventoryRows(records) {
    const grouped = new Map();
    for (const record of records) {
      const id = record.items[0].provider+"|"+record.id;
      if (!grouped.has(id)) grouped.set(id,record);
      else {
        const existing=grouped.get(id);
        const item=record.items[0];
        const index=existing.items.findIndex((entry)=>
          stockProductIdentity(entry)===stockProductIdentity(item));
        if(index<0)existing.items.push(item);
        else if((existing.items[index].previousLookup === true && item.previousLookup !== true) ||
            Date.parse(existing.items[index].checkedAt)<Date.parse(item.checkedAt))
          existing.items[index]=item;
      }
    }
    return [...grouped.values()];
  }
  // Short-lived, in-tab cache of successful public readings only.
  const RETAILER_CACHE_MS=60*1000;
  const retailerResponseCache=new Map();
  function readCachedRetailer(key,now=Date.now()){
    const entry=retailerResponseCache.get(key);
    if(!entry)return null;
    if(entry.expiresAt<=now){retailerResponseCache.delete(key);return null;}
    return entry;
  }
  function saveCachedRetailer(key,payload,checkedAt,now=Date.now()){
    if(retailerResponseCache.size>=48)retailerResponseCache.clear();
    retailerResponseCache.set(key,{payload,checkedAt,expiresAt:now+RETAILER_CACHE_MS});
  }
  async function fetchLiveInventory(jobs,areaTask=Promise.resolve("")) {
    const all=state.inventory.filter(s=>s.inventorySource==="public-aggregator")
      .map(s=>({...s,items:(s.items||[]).map(i=>({...i}))}));
    const deadline=Date.now()+65000;
    const notes=[];
    // One queue per retailer. Keep calls sequential for that retailer to avoid
    // competing same-chain lookups and make the circuit breaker deterministic.
    // Independent retailers still load concurrently so a slow chain cannot
    // consume the entire search window for others.
    const providerQueues=new Map();
    for(const task of jobs){
      if(!providerQueues.has(task.provider))providerQueues.set(task.provider,[]);
      providerQueues.get(task.provider).push(task);
    }
    let emart24PreferDistrict=false;
    const brokenProviders=new Set();
    const upstreamFailures=new Map();
    async function worker(providerJobs) {
      for(const task of providerJobs) {
        if(brokenProviders.has(task.provider) || Date.now()>=deadline){
          // Skipped work is not an actual failed HTTP request.
          notes.push(task.provider+":skipped");
          recordProviderOutcome(task.provider,"skipped");
          state.providerNotes=notes.slice();
          state.progress.skipped=(state.progress.skipped||0)+1;
          completeProgressStep(false,"재고 조회 중",false);
          renderProviderDiagnostics();
          continue;
        }
        let success=false,usedCache=false;
        try {
          const needsArea=task.provider==="seveneleven"||task.provider==="emart24";
          const storeArea=needsArea?await areaTask:"";
          // Never query arbitrary first 60 Seven-Eleven stores nationwide and
          // report zero near the selected GPS point.
          if(task.provider==="seveneleven" && !storeArea)
            throw new Error("SEVENELEVEN_LOCALITY_UNAVAILABLE");
          const selectedArea=task.provider==="emart24" &&
            emart24PreferDistrict && retailerDistrictFallback ?
            retailerDistrictFallback : storeArea;
          const remaining=deadline-Date.now();
          if(remaining<=0)throw new Error("SEARCH_TIME_BUDGET");
          const requestTimeout=Math.max(1000,Math.min(12000,remaining));
          let payload,checkedAt="";
          let requestUrl=endpoint(task.provider,task.keyword,selectedArea);
          let cacheKey=state.radiusKm+"|"+requestUrl;
          try {
            const hit=readCachedRetailer(cacheKey);
            if(hit){payload=hit.payload;checkedAt=hit.checkedAt;usedCache=true;}
            else {
              payload=await fetchJson(requestUrl,{cache:"no-store"},requestTimeout);
              checkedAt=new Date().toISOString();
            }
          }catch(error){
            const wider=emart24FallbackArea(task.provider,error,
              selectedArea,retailerDistrictFallback);
            if(!wider)throw error;
            emart24PreferDistrict=true;
            requestUrl=endpoint(task.provider,task.keyword,wider);
            cacheKey=state.radiusKm+"|"+requestUrl;
            const hit=readCachedRetailer(cacheKey);
            if(hit){payload=hit.payload;checkedAt=hit.checkedAt;usedCache=true;}
            else {
              payload=await fetchJson(requestUrl,{cache:"no-store"},requestTimeout);
              checkedAt=new Date().toISOString();
            }
          }
          if(payload?.success !== true || !payload.data)throw new Error("PROVIDER_ERROR");
          // Emart24 product keyword search can select a loose pack while its
          // catalog also contains a distinct booster BOX SKU. For explicitly
          // selected boxes, resolve the actual PLU, never reuse a pack quantity.
          if(task.provider==="emart24" && task.productCode?.endsWith("-box")){
            const candidates=Array.isArray(payload.data.productCandidates)?
              payload.data.productCandidates:[];
            let candidate=candidates.find(p=>
              packFromTitle(String(p.goodsName||p.goodsNm||""))===task.productCode);
            if(!candidate && deadline-Date.now()>4000){
              const productUrl=API_BASE+"/api/emart24/products?"+
                new URLSearchParams({keyword:task.keyword,pageSize:"30"});
              const products=await fetchJson(productUrl,{cache:"no-store"},
                Math.min(8500,deadline-Date.now()));
              candidate=(products?.data?.products||[]).find(p=>
                packFromTitle(String(p.goodsName||p.goodsNm||""))===task.productCode);
            }
            const boxPlu=String(candidate?.pluCd||"").trim();
            if(!/^[A-Za-z0-9_-]{3,72}$/.test(boxPlu))
              throw new Error("PRODUCT_SKU_UNVERIFIED");
            if(String(payload.data.pluCd||"").trim()!==boxPlu){
              const targeted=new URL(requestUrl);
              targeted.searchParams.delete("keyword");
              targeted.searchParams.set("pluCd",boxPlu);
              requestUrl=targeted.toString();
              cacheKey=state.radiusKm+"|"+requestUrl;
              const hit=readCachedRetailer(cacheKey);
              payload=hit?hit.payload:await fetchJson(requestUrl,
                {cache:"no-store"},Math.min(9500,Math.max(1000,deadline-Date.now())));
              checkedAt=hit?hit.checkedAt:new Date().toISOString();
              usedCache=Boolean(hit);
              if(payload?.success!==true||!payload.data)
                throw new Error("PROVIDER_ERROR");
            }
          }
          // Store names used by the upstream search are not necessarily the
          // user's reverse-geocoded neighbourhood (e.g. 물치리 vs 양양물치항점).
          // Retry at most once with the enclosing district when the narrow
          // reply contains no matching local stock rows. A wider reply must
          // still pass the same product, coordinates and distance validation.
          let preParsed=null;
          if((task.provider==="seveneleven"||task.provider==="emart24") &&
             retailerDistrictFallback && retailerDistrictFallback!==selectedArea){
            const narrow=parseRetail(task.provider,payload,checkedAt,task.keyword);
            if(narrow.length===0 && deadline-Date.now()>1800){
              const widerUrl=endpoint(task.provider,task.keyword,retailerDistrictFallback);
              const widerKey=state.radiusKm+"|"+widerUrl;
              try{
                const hit=readCachedRetailer(widerKey);
                const widerPayload=hit?hit.payload:await fetchJson(widerUrl,
                  {cache:"no-store"},Math.min(9000,deadline-Date.now()));
                const widerAt=hit?hit.checkedAt:new Date().toISOString();
                if(widerPayload?.success===true && widerPayload.data){
                  const widerRows=parseRetail(task.provider,widerPayload,widerAt,task.keyword);
                  if(widerRows.length>0){
                    payload=widerPayload;
                    checkedAt=widerAt;
                    cacheKey=widerKey;
                    usedCache=Boolean(hit);
                    preParsed=widerRows;
                    if(task.provider==="emart24")emart24PreferDistrict=true;
                  }
                }
              }catch(_){
                // A failed optional region retry must never overwrite a valid
                // narrow reply or generate an invented zero-stock result.
              }
            }else preParsed=narrow;
          }
          if(task.provider==="cu" && payload.data.inventory?.available===false)
            throw new Error("STOCK_UNAVAILABLE");
          if(task.provider==="seveneleven" && payload.data.stockAvailable===false)
            throw new Error("STOCK_UNAVAILABLE");
          if(task.provider==="gs25" && payload.data.itemCodeUsed===false)
            throw new Error("PRODUCT_SKU_UNVERIFIED");
          if(task.provider==="emart24"){
            const data=payload.data;
            const plu=String(data.pluCd||"").trim();
            const chosen=(data.productCandidates||[]).find(
              item=>plu && String(item.pluCd||"").trim()===plu);
            const candidateSet=packFromTitle(String(chosen?.goodsName||chosen?.goodsNm||""));
            const goodsSet=packFromTitle(String(data.goodsInfo?.goodsName||
              data.goodsInfo?.goodsNm||""));
            if(candidateSet && goodsSet && candidateSet!==goodsSet)
              throw new Error("PRODUCT_SKU_CONFLICT");
          }
          const rows=preParsed||parseRetail(task.provider,payload,checkedAt,task.keyword);
          if(!usedCache)saveCachedRetailer(cacheKey,payload,checkedAt);
          all.push(...rows);
          recordProviderOutcome(task.provider,usedCache?"cached":"success",rows);
          success=true;
          upstreamFailures.set(task.provider,0);
          notes.push(task.provider+(usedCache?":cached":":ok"));
        } catch (error) {
          updateProviderCircuit(brokenProviders,upstreamFailures,task.provider,error);
          recordProviderOutcome(task.provider,"failure",[],error);
          notes.push(task.provider+":error");
        } finally {
          state.providerNotes=notes.slice();
          renderProviderDiagnostics();
          state.inventory=groupInventoryRows(all);
          completeProgressStep(success,"재고 조회 중",!usedCache);
          render();
        }
      }
    }
    await Promise.all([...providerQueues.values()].map(worker));
    return state.inventory;
  }
  // Only the first search is user-initiated. Changing the selected pack after
  // a search must issue new pack-specific requests, not merely filter the
  // previous five broad keyword responses.
  function schedulePackRefresh(runSearch=search){
    if(!state.hasSearched)return false;
    if(state.searching){
      state.packRefreshPending=true;
      return false;
    }
    void runSearch();
    return true;
  }
  function initialize() {
    const product=byId("radar-pack");
    const labels={pack:"확장팩 · 낱팩",box:"부스터 박스",special:"덱 · 스타터 · 세트"};
    const groups=new Map();
    for(const type of ["pack","box","special"]){
      const group=make("optgroup","");
      group.label=labels[type];
      groups.set(type,group);
      product.append(group);
    }
    for(const [code,title] of PRODUCTS) {
      const type=code.endsWith("-box")?"box":
        SPECIAL_PRODUCT_CODES.has(code)?"special":"pack";
      const option=make("option","",title);
      option.value=code;
      groups.get(type).append(option);
    }
    const requested=new URLSearchParams(location.search).get("pack");
    if(requested && PRODUCTS.some((p)=>p[0].toLowerCase()===requested.toLowerCase()))product.value=requested;
    state.pack=product.value;
    product.addEventListener("change",()=>{
      state.pack=product.value;
      render();
      const started=schedulePackRefresh();
      if(state.hasSearched){
        setStatus(started?"선택한 카드팩을 자동으로 새로 조회합니다. 이전 검색 결과만 필터링하지 않습니다.":
          "기존 검색이 끝나면 선택한 카드팩을 다시 조회합니다.");
      }else{
        setStatus("카드팩을 선택했습니다. ‘이 지역 매장 탐색’을 눌러 재고를 확인하세요.");
      }
    });
    const type=byId("radar-store-kind");
    const martField=byId("radar-mart-brand-field");
    const martSelect=byId("radar-mart-brand");
    const convenienceField=byId("radar-convenience-brand-field");
    const convenienceSelect=byId("radar-convenience-brand");
    type.addEventListener("change",()=>{
      state.kind=type.value;
      if(state.kind!=="mart"){state.region=null;byId("radar-region").value="";}
      updateRegionControls();centerMap();
      document.body.classList.toggle("radar-vending-mode",state.kind==="vending");
      document.body.classList.toggle("radar-mart-region-mode",state.kind==="mart");
      byId("radar-vending-source-note").hidden=state.kind!=="vending";
      const martUnlinked=state.kind==="mart"&&!state.martInventory.length &&
        ![...state.masterShops,...state.shops,...state.inventory].some(store=>
          store.kind==="mart" && inventoryLabel(store).checked);
      document.body.classList.toggle("radar-mart-unlinked-mode",martUnlinked);
      if(state.kind==="vending"||martUnlinked)setStockOnly(false);
      martField.hidden=type.value!=="mart";
      convenienceField.hidden=type.value!=="convenience";
      if(type.value!=="mart"){state.martBrand="all";martSelect.value="all";}
      if(type.value!=="convenience"){state.convenienceBrand="all";convenienceSelect.value="all";}
      render();
      if(!state.searching)setStatus("매장 유형을 변경했습니다. 새 유형의 조회 범위를 정확하게 확인하려면 다시 탐색해 주세요.");
    });
    byId("radar-region").addEventListener("change",(event)=>
      void chooseWholeRegion(event.target.value));
    martSelect.addEventListener("change",()=>{
      state.martBrand=martSelect.value;
      render();
    });
    convenienceSelect.addEventListener("change",()=>{
      state.convenienceBrand=convenienceSelect.value;
      render();
      if(!state.searching)setStatus("편의점 브랜드를 변경했습니다. 선택한 판매처의 재고는 ‘이 지역 매장 탐색’을 다시 눌러 최신 조회를 시작하세요.");
    });
    document.querySelectorAll("[data-radius]").forEach((button) =>
      button.addEventListener("click",()=>setRadius(Number(button.dataset.radius))));
    document.querySelectorAll("[data-view]").forEach((button) =>
      button.addEventListener("click",()=>setView(button.dataset.view)));
    byId("radar-geolocate").addEventListener("click",()=>showGeolocate());
    byId("radar-find-place").addEventListener("click",findPlace);
    byId("radar-place").addEventListener("keydown",(event) => {
      if(event.key==="Enter"){event.preventDefault();void findPlace();}
    });
    byId("radar-search").addEventListener("click",()=>void search());
    byId("radar-search-map-area").addEventListener("click",searchCurrentMapArea);
    byId("radar-coverage").addEventListener("toggle",()=>{
      if(byId("radar-coverage").open)void loadCoverage();
    });
    byId("radar-coverage-refresh").addEventListener("click",()=>void loadCoverage());
    const stockFilter = byId("radar-only-in-stock");
    stockFilter.addEventListener("change",()=>setStockOnly(stockFilter.checked));
    document.querySelectorAll("[data-map-mode]").forEach((button)=>
      button.addEventListener("click",()=>setStockOnly(button.dataset.mapMode==="stock")));
    initMap();
    let saved=10;
    try {saved=Number(localStorage.getItem("digitalCardBinderRadarRadiusV1"))||10;}catch(_){}
    setRadius(saved);
    setView("list");
    let savedStockOnly = false;
    try { savedStockOnly = localStorage.getItem("digitalCardBinderRadarOnlyInStockV1") === "1"; }
    catch (_) {}
    setStockOnly(savedStockOnly);
    void Promise.all([loadInventory(),loadStoreCatalog(),loadMartProviders(),loadMartInventory(),loadStockSnapshot()]).then(render);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",initialize,{once:true});
  else initialize();
})();