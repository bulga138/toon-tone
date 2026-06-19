import { hslToHex, hslToRgb, rgbToHex } from './color.js'

export function useColorState(initialHue = 60, initialSat = 70, initialLight = 60) {
  let hue = $state(initialHue)
  let sat = $state(initialSat)
  let light = $state(initialLight)

  let hsl = $derived(`hsl(${hue}, ${sat}%, ${light}%)`)
  let hex = $derived(hslToHex(hue, sat, light))
  let rgb = $derived.by(() => {
    const [r, g, b] = hslToRgb(hue, sat, light)
    return { r, g, b }
  })
  let rgbStr = $derived(`rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`)

  function setHue(v) { hue = v }
  function setSat(v) { sat = v }
  function setLight(v) { light = v }
  function setAll(h, s, l) { hue = h; sat = s; light = l }

  return {
    get hue() { return hue },
    get sat() { return sat },
    get light() { return light },
    get hsl() { return hsl },
    get hex() { return hex },
    get rgb() { return rgb },
    get rgbStr() { return rgbStr },
    setHue, setSat, setLight, setAll
  }
}
