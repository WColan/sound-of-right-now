// Places to be taken to.
export const ELSEWHERE = [
  ['Tromsø', 69.65, 18.96], ['Varanasi', 25.32, 83.01], ['Swakopmund', -22.68, 14.53], ['Kyoto', 35.01, 135.77], ['Ushuaia', -54.8, -68.3], ['Timbuktu', 16.77, -3.0], ['Reykjavík', 64.15, -21.94], ['Manaus', -3.12, -60.02],
  ['La Paz', -16.5, -68.15], ['Ulaanbaatar', 47.92, 106.92], ['Honolulu', 21.31, -157.86], ['Lagos', 6.45, 3.39], ['Edinburgh', 55.95, -3.19], ['Alice Springs', -23.7, 133.88], ['Longyearbyen', 78.22, 15.65], ['Mexico City', 19.43, -99.13],
  ['Kathmandu', 27.72, 85.32], ['Zanzibar', -6.16, 39.19], ['New Orleans', 29.95, -90.07], ['Papeete', -17.54, -149.57], ['Cairo', 30.04, 31.24], ['Nuuk', 64.18, -51.72], ['Hanoi', 21.03, 105.85], ['McMurdo Station', -77.85, 166.67],
  ['Point Nemo', -48.88, -123.39], ['Lisbon', 38.72, -9.14], ['Samarkand', 39.65, 66.96], ['Valparaíso', -33.05, -71.62], ['Addis Ababa', 9.03, 38.74], ['Seoul', 37.57, 126.98],
].map(([name, lat, lon]) => ({ name, lat, lon }));
