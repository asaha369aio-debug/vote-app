import type { CSSProperties } from 'react'

// QOL5 ビジュアルキー（qol5_visual_key.png）の配色
// 赤・黄・青の3原色と、メタリックなシルバーのグレー階調で構成する
export const QOL = {
  red: '#ff0000',
  yellow: '#ffff00',
  blue: '#0070c0',
  silver: '#a6a6a6',
}

// 色分けに使う1色分のセット
// fill: 塗りの色 / on: 塗りの上に載せる文字色 / ink: 白地に置く文字・枠線の色
// 黄は白地ではほとんど見えないので、ink は黒にする
export type Swatch = { fill: string; on: string; ink: string }

export const RED: Swatch = { fill: QOL.red, on: '#ffffff', ink: QOL.red }
export const YELLOW: Swatch = { fill: QOL.yellow, on: '#000000', ink: '#000000' }
export const BLUE: Swatch = { fill: QOL.blue, on: '#ffffff', ink: QOL.blue }
export const SILVER: Swatch = { fill: QOL.silver, on: '#000000', ink: '#595959' }

// 選択肢・一覧の色分けの順番（ビジュアルキーの並びどおり赤・黄・青、続いてシルバー）
// 5色目以降はキーのグラデーションにある淡い赤・淡い青
export const SWATCHES: Swatch[] = [
  RED,
  YELLOW,
  BLUE,
  SILVER,
  { fill: '#f97373', on: '#000000', ink: '#e03c3c' },
  { fill: '#73a8cd', on: '#000000', ink: '#2f7fb8' },
]

// 選択肢の色（結果のグラフや投票画面で、同じ選択肢は同じ色になる）
export const optionSwatch = (i: number): Swatch => SWATCHES[i % SWATCHES.length]

// 塗りの上の文字の影（白文字には暗い影、黒文字には影なし）
export const onTextShadow = (s: Swatch): string => (s.on === '#ffffff' ? '0 1px 3px rgba(0,0,0,0.5)' : 'none')

// 一覧カードの色（赤・黄・青・シルバーの4色を順に使う）
export const cardSwatch = (i: number): Swatch => SWATCHES[i % 4]

// カード左端の色帯。外側と内側を黒い線で挟み、黄でも白地や背景の黄に溶けないようにする
export const accentEdge = (fill: string, width = 6): CSSProperties => ({
  borderLeft: `${width}px solid ${fill}`,
  boxShadow: '-2.5px 0 0 #000000, inset 2px 0 0 #000000',
})

// 色見本の小さな四角（黄が白地に溶けないよう黒い縁を付ける）
export const chipStyle = (fill: string): CSSProperties => ({
  background: fill,
  border: '1.5px solid #000000',
})
