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
export const mark=`<svg aria-hidden="true" class="club-mark" viewBox="0 0 40 40">
  <path fill="#0bb79e" d="M12 8C12 3 16 1 21 1h7c0 5-4 7-9 7Z"/>
  <path fill="currentColor" d="M3 11h34a7 7 0 0 1-7 7h-6C21 28 13 36 2 38v-5c0-2 1-3 3-4 5-2 9-6 11-11H3Z"/>
  <path fill="currentColor" d="M25 21c3 5 7 8 13 10v7c-7-1-13-5-17-10Z"/>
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
    <svg class="rally-lines" aria-hidden="true" viewBox="0 0 360 160" fill="none">
      <path d="M-15 190 350 15M60 200 390 42M96 209 381 71" stroke="#459dff" stroke-width="14" opacity=".28"/>
      <path d="m90 168 200-96m-97-10 120-57m-15 125 110-52" stroke="#71f5df" stroke-width="3"/>
      <path d="m174 47 105-50m-33 160 120-57M90 147l76-36" stroke="#fff" opacity=".68"/>
    </svg>
    <div class="serve" aria-hidden="true"><img src="paddle.webp" width="520" height="520" alt=""><i></i></div>
    <div class="match-copy"><div>${symbol(calendar)}${day.slice(0,4)}년</div>
    <h1>${title}</h1><p>${summary}</p></div>
  </div>`
}
