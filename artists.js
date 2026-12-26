"use strict";

const DATA_URL="./data/artists-lite.json?v=20260901-2";
const $=id=>document.getElementById(id);

let dataset=null;
let selectedArtist=null;
let artistOrder=[];
let statusFilter="all";
let searchQuery="";
let sortMode="order";
let activeArtistCard=null;
const ALL_KEY="__all__";
const ALL_LABEL="전체 작가";
const PAGE_SIZE=120;
let allArtist=null;
let artistManual=false;
let autoSwitchedFrom=null;
let visibleLimit=PAGE_SIZE;
const cardArtist=new WeakMap();
const isAll=()=>Boolean(allArtist)&&selectedArtist===allArtist;
const artistNameOf=card=>cardArtist.get(card)||selectedArtist?.name||"";

const rate=(owned,total)=>total?Math.round(owned/total*1000)/10:0;

function setSummary(){
  const cards=dataset.artists.flatMap(artist=>artist.cards);
  const owned=cards.filter(card=>card.owned).length;
  const total=cards.length;
  const completion=rate(owned,total);

  $("artist-owned").textContent=owned;
  $("artist-total").textContent=total;
  $("artist-missing").textContent=total-owned;
  $("artist-rate").textContent=`${completion}%`;
  $("artist-progress-ring").style.setProperty("--progress",completion);
  $("stat-artist-count").textContent=dataset.artists.length;
  $("stat-artist-total").textContent=total;
  $("stat-artist-rate").textContent=completion;
}

const normalizeArtistName=name=>String(name??"").trim().replace(/\s+/g," ");
const compareArtistNames=(a,b)=>{
  const left=normalizeArtistName(a.name);
  const right=normalizeArtistName(b.name);
  return left.localeCompare(right,"en",{sensitivity:"base",numeric:true})
    ||left.localeCompare(right,"en",{sensitivity:"variant",numeric:true});
};

function syncArtistStepButtons(){
  const prev=$("artist-prev");
  const next=$("artist-next");
  if(!prev||!next||!artistOrder.length||!selectedArtist)return;

  if(isAll()){
    prev.disabled=true;
    next.disabled=true;
    prev.title="이전 작가";
    next.title="다음 작가";
    return;
  }
  const index=artistOrder.findIndex(artist=>artist.name===selectedArtist.name);
  const prevArtist=artistOrder[(index-1+artistOrder.length)%artistOrder.length];
  const nextArtist=artistOrder[(index+1)%artistOrder.length];

  prev.disabled=artistOrder.length<2;
  next.disabled=artistOrder.length<2;
  prev.title=prevArtist?`이전 · ${prevArtist.name}`:"이전 작가";
  next.title=nextArtist?`다음 · ${nextArtist.name}`:"다음 작가";
  prev.setAttribute("aria-label",prev.title);
  next.setAttribute("aria-label",next.title);
}

function updateArtistUrl(){
  if(!selectedArtist||typeof window.history?.replaceState!=="function")return;
  const url=new URL(window.location.href);
  if(isAll())url.searchParams.delete("artist");
  else url.searchParams.set("artist",selectedArtist.name);
  window.history.replaceState(null,"",`${url.pathname}${url.search}${url.hash}`);
}

function chooseArtist(artist,{updateUrl=true}={}){
  if(!artist)return;
  selectedArtist=artist;
  visibleLimit=PAGE_SIZE;
  const select=$("artist-select");
  if(select&&![...select.options].some(option=>option.value===artist.name)){
    const search=$("artist-name-search");
    if(search)search.value="";
    renderArtistOptions();
  }
  if(select)select.value=artist.name;
  if(updateUrl)updateArtistUrl();
  syncArtistStepButtons();
  render();
}

function stepArtist(offset){
  if(!artistOrder.length||!selectedArtist||isAll())return;
  artistManual=true;
  const index=artistOrder.findIndex(artist=>artist.name===selectedArtist.name);
  const current=index>=0?index:0;
  const nextIndex=(current+offset+artistOrder.length)%artistOrder.length;
  chooseArtist(artistOrder[nextIndex]);
}

function normalizeArtistQuery(value){
  return String(value||"").toLowerCase().replace(/[\s.\-_]+/g,"");
}

function renderArtistOptions(query=""){
  const select=$("artist-select");
  const needle=normalizeArtistQuery(query);
  const list=needle?artistOrder.filter(artist=>normalizeArtistQuery(artist.name).includes(needle)):artistOrder;
  select.textContent="";
  if(allArtist){
    const allOption=document.createElement("option");
    allOption.value=ALL_KEY;
    allOption.textContent=`${ALL_LABEL} · ${allArtist.cards.length}장`;
    select.append(allOption);
  }
  if(!list.length){
    const empty=document.createElement("option");
    empty.value="";
    empty.disabled=true;
    empty.textContent="검색 결과 없음";
    select.append(empty);
    select.value=selectedArtist?selectedArtist.name:ALL_KEY;
    return list;
  }
  const collecting=list.filter(artist=>artist.cards.some(card=>card.owned));
  const remaining=list.filter(artist=>!artist.cards.some(card=>card.owned));
  for(const [label,artists] of [["수집 중인 작가",collecting],["미수집 작가",remaining]]){
    if(!artists.length)continue;
    const group=document.createElement("optgroup");
    group.label=label;
    artists.forEach(artist=>{
    const option=document.createElement("option");
    option.value=artist.name;
    option.textContent=`${artist.name} · ${artist.cards.length}장`;
    group.append(option);
    });
    select.append(group);
  }
  if(selectedArtist&&list.some(artist=>artist.name===selectedArtist.name))select.value=selectedArtist.name;
  return list;
}

function populateArtists(){
  const select=$("artist-select");
  artistOrder=[...dataset.artists].sort(compareArtistNames);
  const requestedArtist=new URLSearchParams(window.location.search).get("artist")||"";
  const seen=new Set();
  const allCards=[];
  artistOrder.forEach(artist=>artist.cards.forEach(card=>{
    const key=card.accountKey||card;
    if(seen.has(key))return;
    seen.add(key);
    cardArtist.set(card,artist.name);
    allCards.push(card);
  }));
  allArtist={name:ALL_KEY,cards:allCards};
  const requested=artistOrder.find(artist=>artist.name===requestedArtist);
  artistManual=Boolean(requested);
  selectedArtist=requested||allArtist;
  renderArtistOptions();
  select.value=selectedArtist.name;
  syncArtistStepButtons();

  select.addEventListener("change",()=>{
    if(!select.value)return;
    artistManual=true;
    autoSwitchedFrom=null;
    chooseArtist(select.value===ALL_KEY?allArtist:(artistOrder.find(artist=>artist.name===select.value)||artistOrder[0]));
  });
  const search=$("artist-name-search");
  if(search){
    search.addEventListener("input",()=>{
      const list=renderArtistOptions(search.value);
      if(list.length===1&&list[0].name!==selectedArtist.name){artistManual=true;autoSwitchedFrom=null;chooseArtist(list[0]);}
    });
    search.addEventListener("keydown",event=>{
      if(event.key!=="Enter")return;
      event.preventDefault();
      const list=renderArtistOptions(search.value);
      if(list.length){artistManual=true;autoSwitchedFrom=null;chooseArtist(list[0]);}
    });
  }
  $("artist-prev")?.addEventListener("click",()=>stepArtist(-1));
  $("artist-next")?.addEventListener("click",()=>stepArtist(1));
}

let rarityCtl = null;
function ensureRarityFilter() {
  if (rarityCtl) return rarityCtl;
  const host = document.querySelector(".artist-filter-row");
  const factory = window.DigitalCardBinder?.rarityFilter;
  if (host && factory) rarityCtl = factory.create({ host, onChange: () => render() });
  return rarityCtl;
}

function cardMatches(card){
  if(rarityCtl&&!rarityCtl.matches(card))return false;
  const statusOk=statusFilter==="all"||(statusFilter==="owned")===card.owned;
  const q=searchQuery.normalize("NFKC").trim().toLowerCase();
  const haystack=`${card.name} ${card.set} ${card.rarity} ${card.cardNumber}`.normalize("NFKC").toLowerCase();
  return statusOk&&(!q||haystack.includes(q));
}

function sortCards(cards){
  return [...cards].sort((a,b)=>{
    if(sortMode==="name")return a.name.localeCompare(b.name,"ko");
    if(sortMode==="set")return a.set.localeCompare(b.set,"en",{numeric:true})||a.order-b.order;
    // order는 수집 기록 키라서 고정하고, 화면은 displayOrder(최신 시리즈 먼저)로 보여 준다.
    return (a.displayOrder??a.order)-(b.displayOrder??b.order)||a.order-b.order;
  });
}

function makeStatusBadge(card){
  const badge=document.createElement("span");
  badge.className=`status-badge ${card.owned?"is-owned":"is-missing"}`;
  badge.textContent=card.owned?"보유":"미보유";
  return badge;
}

function updateDialog(card){
  const imageWrap=$("artist-dialog-image-wrap");
  const image=$("artist-dialog-image");
  image.src=card.image;
  image.alt=`${card.name} 포켓몬 카드`;
  imageWrap.classList.toggle("is-missing",!card.owned);

  $("artist-dialog-number").textContent=card.cardNumber||card.set;
  const badge=$("artist-dialog-status");
  badge.textContent=card.owned?"보유":"미보유";
  badge.className=`status-badge ${card.owned?"is-owned":"is-missing"}`;
  $("artist-dialog-name").textContent=card.name;
  $("artist-dialog-artist").textContent=artistNameOf(card).toUpperCase();
  $("artist-dialog-artist-detail").textContent=artistNameOf(card);
  $("artist-dialog-set").textContent=card.set||"—";
  window.DigitalCardBinder?.rarityInto?.($("artist-dialog-rarity"),card.rarity);
  $("artist-dialog-card-number").textContent=card.cardNumber||"—";
  $("artist-dialog-ownership").textContent=card.owned?"보유 중":"아직 미보유";
}

function openDialog(card){
  const dialog=$("artist-dialog");
  activeArtistCard=card;
  updateDialog(card);
  void window.DigitalCardBinder?.relatedDex?.render?.(dialog,card,{
    currentCollectionId:"artist",
    currentGroupKey:artistNameOf(card),
    name:card.name,
  });
  if(typeof dialog.showModal==="function")dialog.showModal();
  else dialog.setAttribute("open","");
}

function closeDialog(){
  const dialog=$("artist-dialog");
  if(typeof dialog.close==="function")dialog.close();
  else dialog.removeAttribute("open");
}

function updateCompletionButton(button,card){
  const owned=Boolean(card.owned);
  button.classList.toggle("is-complete",owned);
  button.classList.remove("is-saving");
  button.disabled=false;
  button.setAttribute("aria-pressed",String(owned));
  button.setAttribute("aria-label",owned?`${card.name} 수집완료 취소`:`${card.name} 수집완료로 표시`);
  button.title=owned?"다시 누르면 미보유로 변경됩니다.":"로그인한 내 도감에 수집완료로 저장합니다.";
  button.textContent=owned?"✓ 수집완료":"수집완료";
}

async function toggleCompletion(card,button){
  const account=window.PokemonDexPageAccount;
  if(!account?.canEdit?.()){
    (window.DcbLoginPrompt || window.alert)("Google 로그인 후 내 수집 상태를 저장할 수 있습니다.");
    return;
  }

  button.disabled=true;
  button.classList.add("is-saving");
  button.textContent="저장 중…";

  try{
    const saved=await account.saveOwned(card.accountKey,!card.owned);
    card.owned=saved.owned;
    renderArtistOptions($("artist-name-search")?.value||"");
    setSummary();
    if(activeArtistCard===card)updateDialog(card);
    render(card);
  }catch(error){
    console.error(error);
    alert(error.message||"수집 상태를 저장하지 못했습니다.");
    updateCompletionButton(button,card);
  }
}

function makeCompletionButton(card){
  const button=document.createElement("button");
  button.type="button";
  button.className="collection-complete-button";
  updateCompletionButton(button,card);
  button.addEventListener("click",event=>{
    event.preventDefault();
    event.stopPropagation();
    void toggleCompletion(card,button);
  });
  return button;
}

function createCard(card){
  const article=document.createElement("article");
  article.className=`pokemon-card artist-card has-completion-action${card.owned?"":" is-missing"}`;

  const button=document.createElement("button");
  button.className="pokemon-card-button artist-card-button";
  button.type="button";
  button.setAttribute("aria-label",`${card.name} 상세 보기`);

  const imageWrap=document.createElement("span");
  imageWrap.className="card-image-wrap";

  const image=document.createElement("img");
  image.className="card-image";
  image.src=card.image;
  image.alt=`${card.name} 포켓몬 카드`;
  image.loading="lazy";
  image.addEventListener("error",()=>article.classList.add("has-image-error"));

  const missing=document.createElement("span");
  missing.className="missing-overlay";
  missing.textContent="미보유";

  const fallback=document.createElement("span");
  fallback.className="image-fallback";
  fallback.setAttribute("aria-hidden","true");
  fallback.innerHTML='<span class="fallback-ball"><span></span></span>이미지를 불러오지 못했습니다';

  imageWrap.append(image,missing,fallback);

  const body=document.createElement("span");
  body.className="card-body";

  const top=document.createElement("span");
  top.className="card-topline";
  const number=document.createElement("span");
  number.className="number-badge";
  number.textContent=card.set||`#${card.order}`;
  top.append(number,makeStatusBadge(card));

  const tag=document.createElement("span");
  tag.className="card-tag";
  tag.textContent=window.DigitalCardBinder?.cardIdentity?.cardTag(card.set,card.cardNumber)||"";
  body.classList.add("has-card-tag");

  const name=document.createElement("strong");
  name.className="card-name-ko";
  name.textContent=card.name;

  const artist=document.createElement("span");
  artist.className="card-name-en";
  artist.textContent=artistNameOf(card);

  const meta=document.createElement("span");
  meta.className="card-meta";
  const set=document.createElement("span");
  set.className="card-set";
  if(card.rarity&&window.DigitalCardBinder?.rarityInto){window.DigitalCardBinder.rarityInto(set,card.rarity,card.set);}else{set.textContent=[card.set,card.rarity].filter(Boolean).join(" · ");}
  const cardNumber=document.createElement("span");
  cardNumber.className="card-number";
  cardNumber.textContent=card.cardNumber||"";
  meta.append(set,cardNumber);

  body.append(top,tag,name,artist,meta);
  button.append(imageWrap,body);
  button.addEventListener("click",()=>openDialog(card));
  article.append(button,makeCompletionButton(card));
  window.DcbThemeSelection?.register(article, card);
  return article;
}

function renderOwnerChips(filtered){
  let host=$("artist-owner-chips");
  if(!host){
    host=document.createElement("div");
    host.id="artist-owner-chips";
    host.className="artist-owner-chips";
    $("artist-card-grid").before(host);
  }
  const defaultView=statusFilter==="all"&&!searchQuery.trim();
  if(defaultView)filtered=filtered.filter(card=>card.owned);
  const active=isAll();
  if(!active||!filtered.length){
    host.hidden=true;
    host.replaceChildren();
    return;
  }
  const counts=new Map();
  filtered.forEach(card=>{
    const name=cardArtist.get(card);
    if(name)counts.set(name,(counts.get(name)||0)+1);
  });
  const rows=[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"en"));
  const title=document.createElement("strong");
  const label=defaultView?"수집 중인 작가":statusFilter==="owned"?"보유 카드가 있는 작가":statusFilter==="missing"?"미보유 카드가 있는 작가":"해당 카드가 있는 작가";
  title.textContent=`${label} ${rows.length}명`;
  const list=document.createElement("div");
  list.className="artist-owner-chip-list";
  (defaultView?rows:rows.slice(0,60)).forEach(([name,count])=>{
    const chip=document.createElement("button");
    chip.type="button";
    chip.className="artist-owner-chip";
    chip.innerHTML="";
    chip.append(document.createTextNode(name+" "));
    const b=document.createElement("b");
    b.textContent=count;
    chip.append(b);
    chip.addEventListener("click",()=>{
      const target=artistOrder.find(artist=>artist.name===name);
      if(!target)return;
      artistManual=true;
      autoSwitchedFrom=null;
      chooseArtist(target);
      window.scrollTo({top:0,behavior:"smooth"});
    });
    list.append(chip);
  });
  if(!defaultView&&rows.length>60){
    const more=document.createElement("span");
    more.className="artist-owner-more";
    more.textContent=`외 ${rows.length-60}명`;
    list.append(more);
  }
  host.replaceChildren(title,list);
  host.hidden=false;
}

function render(savedCard=null){
  const cards=selectedArtist.cards;
  ensureRarityFilter()?.update(cards);
  const owned=cards.filter(card=>card.owned).length;
  const completion=rate(owned,cards.length);
  $("selected-artist-name").textContent=isAll()?ALL_LABEL:selectedArtist.name;
  $("selected-owned").textContent=owned;
  $("selected-total").textContent=cards.length;
  $("selected-rate").textContent=completion;

  const shown=sortCards(cards.filter(cardMatches));
  const page=shown.slice(0,visibleLimit);
  const grid=$("artist-card-grid");
  // Ownership-only refresh: retain existing DOM when list membership is unchanged.
  const existing = Array.from(grid.children);
  const index = page.indexOf(savedCard);
  const article = existing[index];
  if (savedCard && article && existing.length === page.length && existing.every((node, i) => node.__dcbCard === page[i])) {
    article.classList.toggle("is-missing", !savedCard.owned);
    const badge = article.querySelector(".card-topline .status-badge");
    if (badge) {
      badge.className = `status-badge ${savedCard.owned ? "is-owned" : "is-missing"}`;
      badge.textContent = savedCard.owned ? "보유" : "미보유";
    }
    const button = article.querySelector(".collection-complete-button");
    if (button) updateCompletionButton(button, savedCard);
  } else {
    const anchor = savedCard ? existing.find(node => node.__dcbCard !== savedCard && node.getBoundingClientRect().bottom > 0 && page.includes(node.__dcbCard)) : null;
    const top = anchor?.getBoundingClientRect().top;
    const scrollY = window.scrollY;
    grid.replaceChildren(...page.map(card => { const node = createCard(card); node.__dcbCard = card; return node; }));
    if (savedCard) {
      const next = anchor && Array.from(grid.children).find(node => node.__dcbCard === anchor.__dcbCard);
      const shift = next ? next.getBoundingClientRect().top - top : scrollY - window.scrollY;
      if (Math.abs(shift) > 1) window.scrollTo({top: Math.max(0, window.scrollY + shift), behavior: "instant"});
    }
  }
  grid.setAttribute("aria-busy","false");
  $("artist-result-count").textContent=shown.length;
  $("artist-empty").hidden=shown.length!==0;
  renderOwnerChips(shown);

  let more=$("artist-more");
  if(!more){
    more=document.createElement("button");
    more.id="artist-more";
    more.type="button";
    more.className="manager-button artist-more";
    more.addEventListener("click",()=>{visibleLimit+=PAGE_SIZE;render();});
    grid.after(more);
  }
  more.hidden=shown.length<=page.length;
  more.textContent=`더 보기 (${page.length} / ${shown.length})`;
}

function initControls(){
  $("artist-search").addEventListener("input",event=>{
    searchQuery=event.target.value;
    visibleLimit=PAGE_SIZE;
    render();
  });

  $("artist-status-filters").addEventListener("click",event=>{
    const button=event.target.closest("button");
    if(!button)return;
    statusFilter=button.dataset.status;
    visibleLimit=PAGE_SIZE;
    if(statusFilter!=="all"&&!artistManual&&!isAll()){
      autoSwitchedFrom=selectedArtist;
      chooseArtist(allArtist,{updateUrl:false});
    }else if(statusFilter==="all"&&autoSwitchedFrom&&!artistManual){
      const back=autoSwitchedFrom;
      autoSwitchedFrom=null;
      chooseArtist(back,{updateUrl:false});
    }
    event.currentTarget.querySelectorAll("button").forEach(item=>item.classList.toggle("is-active",item===button));
    render();
  });

  $("artist-sort").addEventListener("change",event=>{
    sortMode=event.target.value;
    visibleLimit=PAGE_SIZE;
    render();
  });

  $("artist-dialog-close").addEventListener("click",closeDialog);
  $("artist-dialog").addEventListener("click",event=>{
    if(event.target===event.currentTarget)closeDialog();
  });
}

async function init(){
  try{
    const response=await fetch(DATA_URL,{cache:"no-store"});
    if(!response.ok)throw new Error(`HTTP ${response.status}`);
    dataset=await response.json();
    const account=window.PokemonDexPageAccount;
    if(account){
      await account.ready;
      account.applyGroups(dataset.artists);
    }
    setSummary();
    populateArtists();
    initControls();
    render();
  }catch(error){
    console.error(error);
    $("artist-card-grid").setAttribute("aria-busy","false");
    $("artist-error").hidden=false;
  }
}

init();
