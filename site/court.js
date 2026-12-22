// Member-only artwork. All meaningful labels stay in the HTML.
const paths={
  standings:'M3 20v-9h6v9m0 0V4h6v16m0 0v-6h6v6H3',
  balances:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM10 16V8h3a2.5 2.5 0 0 1 0 5h-3',
  awards:'M7 3h10v6a5 5 0 0 1-10 0V3ZM7 5H3v2q0 5 5 5m9-7h4v2q0 5-5 5m-4 2v6m-4 1h8',
  '1위를 이겨라':'M15 2 4 14h7l-2 8 11-13h-7z',
  '완승왕':'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6',
  '접전왕':'M12 22C2 22 3 11 8 8q0 3 2 3c3-4 0-7 1-9 9 5 13 20 1 20ZM12 22q-5-2 0-8 5 6 0 8Z'
}
export const symbol=path=>`<svg class="court-symbol" aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`
export const emblem=key=>symbol(paths[key]||paths.awards)
export const burst=`<svg aria-hidden="true" class="celebrate" viewBox="0 0 48 32">
  <path stroke="#f6ac16" d="m10 10 4 6m17 5 6-1"/>
  <path stroke="#3d83ff" d="m19 3 1 8m-17 9 6 2"/>
  <path stroke="#ef563b" d="m28 12 3-5m-4 20 5 2"/>
  <path stroke="#1cbca8" d="m37 14 5-3m-27 17-3 2"/>
</svg>`
export function place(rank){
  if(!rank||rank>3)return rank??'–'
  return `<span class="medal medal-${rank}"><svg aria-hidden="true" viewBox="0 0 32 36">
    <path fill="#3052c4" d="M4 1h9l7 12-9 2Z"/><path fill="#608eff" d="M28 1h-9l-7 12 9 2Z"/>
    <circle cx="16" cy="21" r="14" fill="currentColor"/><circle cx="16" cy="21" r="11" stroke="white" stroke-opacity=".68" stroke-width="1.4" fill="none"/>
    </svg><b>${rank}</b></span>`
}

export function matchBanner(day,title,summary,calendar){
  return `<div class="match-banner">
    <img class="dawn" src="dawn.webp" width="1440" height="480" alt="">
    <div class="match-copy"><div>${symbol(calendar)}${day.slice(0,4)}년</div>
    <h1>${title}</h1><p>${summary}</p></div>
  </div>`
}
