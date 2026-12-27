<script setup lang="ts">
const photos: [string, string, string][] = [
  ["광화문_월대.jpg", "서울관광 아카이브", "KOGL 1"],
  ["Bukchon_Hanok_Village_01.jpg", "Bgag", "CC0"],
  ["Insa-dong_인사동_October_1_2020_20.jpg", "S h y numis", "CC BY-SA 4.0"],
  ["Gwangjang_Market,_Seoul_01.jpg", "Bgag", "CC0"],
  ["창덕궁_전경_(2012).jpg", "문화재청", "KOGL 1"],
  [
    "Korea-Seoul-Tapgol_Pavilion_Park_0094-06.JPG",
    "Steve46814",
    "CC BY-SA 3.0",
  ],
  [
    "Dongdaemun_Design_Plaza_at_night,_Seoul,_Korea.jpg",
    "Eugene Lim",
    "CC BY 2.0",
  ],
  [
    "Nightview_of_the_Gwanghwamun_Square_2024.jpg",
    "Seoul Tourism Organization",
    "KOGL 1",
  ],
  [
    "Cheonggyecheon_stream_at_sunrise_with_trees_in_Seoul.jpg",
    "Basile Morin",
    "CC BY-SA 4.0",
  ],
  ["명동8길_거리_(2020.03).jpg", "서울연구데이터서비스", "KOGL 1"],
];
const licenses: Record<string, string> = {
  CC0: "https://creativecommons.org/publicdomain/zero/1.0/",
  "KOGL 1": "https://www.kogl.or.kr/info/licenseType1.do",
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
  "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
  "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
};
</script>
<template>
  <p>
    ©
    <a
      href="https://www.openstreetmap.org/copyright"
      target="_blank"
      rel="noopener"
      >OpenStreetMap contributors (ODbL)</a
    >
    ·
    <a href="https://openfreemap.org/" target="_blank" rel="noopener"
      >OpenFreeMap</a
    >
    ·
    <a href="https://openmaptiles.org/" target="_blank" rel="noopener"
      >OpenMapTiles</a
    >
  </p>
  <p>
    서울 도심 지도는 공개 지도 자료를 재구성했습니다. 위치는 대표 지점이며, 예상
    비용과 체류 시간은 예시입니다. 사진은 Wikimedia Commons의 축소본을 화면에
    맞게 표시합니다.
  </p>
  <p v-for="[file, by, license] in photos" :key="file">
    <a
      :href="
        'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(file)
      "
      target="_blank"
      rel="noopener"
      >{{ file.replaceAll("_", " ") }}</a><br />{{ by }} ·
    <a :href="licenses[license]" target="_blank" rel="noopener">{{
      license
    }}</a>
  </p>
</template>
