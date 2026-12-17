// 👕 오늘 뭐 입지? — 날씨 + TPO 옷차림 추천 API
//
// 사용법 (모든 값은 생략 가능, 괄호 안이 기본값)
//   /api/outfit                                   → 서울, 지금, 실내외 왔다갔다, 출근 기준
//   /api/outfit?city=부산&occasion=date            → 도시 이름으로
//   /api/outfit?lat=37.5&lon=127&name=내 위치       → 위도·경도로
//   time     : now(지금) / morning(8시) / noon(13시) / evening(19시) / night(22시)
//   place    : indoor(실내) / mixed(실내외) / outdoor(야외)
//   occasion : work / school / date / exercise / travel / formal / casual
//
// 날씨는 서버에서 Open-Meteo(키 없는 무료 날씨 API)를 불러와서 계산해요.

const CITIES = {
  서울: [37.5665, 126.978], 인천: [37.4563, 126.7052], 수원: [37.2636, 127.0286],
  춘천: [37.8813, 127.7298], 강릉: [37.7519, 128.8761], 대전: [36.3504, 127.3845],
  청주: [36.6424, 127.489], 전주: [35.8242, 127.148], 광주: [35.1595, 126.8526],
  대구: [35.8714, 128.6014], 부산: [35.1796, 129.0756], 울산: [35.5384, 129.3114],
  제주: [33.4996, 126.5312],
};
const TIMES = {
  now: { label: "지금", hour: null }, morning: { label: "출근·등교길 (8시)", hour: 8 },
  noon: { label: "낮 (13시)", hour: 13 }, evening: { label: "저녁 (19시)", hour: 19 },
  night: { label: "밤늦게 (22시)", hour: 22 },
};
const PLACES = { indoor: "주로 실내", mixed: "실내외 왔다갔다", outdoor: "주로 야외" };
const OCCASIONS = {
  work: "출근·비즈니스", school: "학교·캠퍼스", date: "데이트·약속", exercise: "운동·등산",
  travel: "여행·나들이", formal: "격식 (결혼식 등)", casual: "동네·편하게",
};

// 체감 온도 구간: 0 매우 추움 / 1 추움 / 2 선선 / 3 따뜻 / 4 더움
const BANDS = ["매우 추운 날", "추운 날", "선선한 날", "따뜻한 날", "더운 날"];
function bandOf(t) {
  if (t <= 4) return 0;
  if (t <= 11) return 1;
  if (t <= 19) return 2;
  if (t <= 26) return 3;
  return 4;
}

// 상황 × 온도 구간별 코디: [아우터, 상의, 하의, 신발, 소품]
const OUTFITS = {
  // " / "로 나뉜 건 후보예요. '다른 코디' 버튼을 누르면 칸마다 후보 중 하나를 새로 뽑아요.
  work: [
    ["롱 울코트 / 무채색 롱패딩 / 핸드메이드 롱코트 / 더블 버튼 체스터 코트", "셔츠 + 니트 레이어드 / 터틀넥 니트 / 셔츠 + 카디건 / 니트 블라우스", "기모 안감 울 슬랙스 / 울 와이드 슬랙스 / 기모 일자 슬랙스 / 울 롱스커트 + 기모 스타킹", "첼시부츠 / 가죽 로퍼 / 더비 슈즈 / 앵클부츠", "캐시미어 머플러, 가죽 장갑 / 체크 머플러 / 니트 장갑, 가죽 토트백 / 머플러, 핫팩"],
    ["울 코트 / 트렌치코트 / 싱글 코트 / 울 블레이저 + 경량 패딩 조끼", "셔츠 + 얇은 니트 / 셔츠 + 카디건 / 하이넥 니트 / 니트 블라우스", "울 슬랙스 / 치노 팬츠 / 와이드 슬랙스 / 미디 스커트 + 스타킹", "로퍼 / 옥스퍼드화 / 첼시부츠 / 더비 슈즈", "머플러 / 얇은 스카프 / 가죽 서류가방 / 니트 베스트"],
    ["블레이저 / 트렌치코트 / 니트 카디건 / 셔켓", "셔츠 / 블라우스 / 얇은 니트 / 스트라이프 셔츠", "슬랙스 / 치노 팬츠 / 와이드 슬랙스 / 미디 스커트", "로퍼 / 더비 슈즈 / 깔끔한 가죽 스니커즈 / 플랫슈즈", "니트 베스트 / 가죽 벨트, 시계 / 스카프 / 토트백"],
    ["얇은 블레이저 (들고 다니기) / 린넨 재킷 / 얇은 가디건 / 없음", "린넨 셔츠 / 반팔 블라우스 / 반팔 니트 / 옥스퍼드 셔츠", "얇은 슬랙스 / 린넨 팬츠 / 치노 팬츠 / 플리츠 스커트", "로퍼 / 블로퍼 / 가죽 스니커즈 / 플랫슈즈", "사무실 냉방 대비 가디건 / 시계 / 얇은 스카프 / 토트백"],
    ["없음", "통기성 좋은 반팔 셔츠 / 피케 셔츠 / 반팔 블라우스 / 린넨 셔츠", "린넨 슬랙스 / 쿨 소재 슬랙스 / 얇은 치노 팬츠 / 린넨 스커트", "로퍼 / 메쉬 구두 / 블로퍼 / 샌들 (복장 자유일 때)", "손수건, 데오드란트 / 냉방 대비 얇은 가디건 / 휴대용 선풍기 / 양산"],
  ],
  school: [
    ["롱패딩 / 숏패딩 / 푸퍼 점퍼 / 두꺼운 더플코트", "기모 후드티 / 기모 맨투맨 / 두꺼운 니트 / 히트텍 + 플리스", "기모 청바지 / 기모 조거 / 코듀로이 팬츠 / 기모 카고 팬츠", "운동화 + 두꺼운 양말 / 어그부츠 / 하이탑 스니커즈 / 방한 부츠", "비니, 장갑 / 목도리 / 귀마개, 핫팩 / 넥워머"],
    ["숏패딩 / 항공점퍼 / 더플코트 / 플리스 자켓", "맨투맨 / 니트 / 후드티 / 셔츠 + 니트 베스트", "청바지 / 카고 팬츠 / 코듀로이 팬츠 / 와이드 데님", "운동화 / 컨버스 / 뉴발란스류 러닝화 / 첼시부츠", "목도리 / 비니 / 캡모자 / 백팩"],
    ["후드집업 / 바람막이 / 데님 자켓 / 가디건", "긴팔 티 / 맨투맨 / 셔츠 / 얇은 니트", "청바지 / 카고 팬츠 / 와이드 슬랙스 / 롱스커트", "운동화 / 컨버스 / 로퍼 / 캔버스 스니커즈", "백팩 / 캡모자 / 에코백 / 이어폰"],
    ["얇은 셔츠 걸치기 / 얇은 가디건 / 없음", "반팔 티 / 반팔 셔츠 / 피케 셔츠 / 크롭 티", "청바지 / 면바지 / 반바지 / 롱스커트", "스니커즈 / 컨버스 / 샌들 / 로퍼", "강의실 냉방 대비 얇은 가디건 / 캡모자 / 에코백 / 텀블러"],
    ["없음", "반팔 티 / 민소매 + 셔츠 / 린넨 셔츠 / 오버핏 티", "반바지 / 린넨 팬츠 / 와이드 반바지 / 롱스커트", "샌들 / 스니커즈 / 슬라이드 / 크록스", "모자, 선크림 / 휴대용 선풍기 / 양산 / 텀블러"],
  ],
  date: [
    ["롱 코트 / 무스탕 / 핸드메이드 코트 / 숏 패딩 (깔끔한 디자인)", "터틀넥 니트 / 앙고라 니트 / 셔츠 + 니트 레이어드 / 니트 원피스", "슬랙스 / 롱스커트 + 기모 스타킹 / 생지 데님 / 코듀로이 팬츠", "앵클부츠 / 첼시부츠 / 롱부츠 / 가죽 로퍼", "포인트 컬러 머플러 / 니트 장갑 / 귀걸이·목걸이 / 미니 가방"],
    ["핸드메이드 코트 / 가죽 자켓 / 트위드 자켓 / 스웨이드 자켓", "니트 / 셔츠 / 카디건 / 니트 원피스", "슬랙스 / 데님 / 미디 스커트 / 와이드 팬츠", "로퍼 / 부츠 / 메리제인 / 깔끔한 스니커즈", "머플러, 향수 / 스카프 / 시계 / 숄더백"],
    ["트렌치코트 / 블레이저 / 가디건 / 데님 자켓", "셔츠 / 블라우스 / 얇은 니트 / 셔츠 원피스", "와이드 데님 / 스커트 / 슬랙스 / 면바지", "로퍼 / 깔끔한 스니커즈 / 플랫슈즈 / 메리제인", "향수 / 스카프 / 숄더백 / 은은한 액세서리"],
    ["얇은 가디건 / 얇은 셔츠 / 없음", "린넨 셔츠 / 원피스 / 반팔 니트 / 블라우스", "면바지 / 스커트 / 와이드 슬랙스 / 데님", "스니커즈 / 플랫슈즈 / 로퍼 / 샌들", "작은 크로스백 / 선글라스 / 향수 / 시계"],
    ["없음", "린넨 셔츠 / 반팔 니트 / 원피스 / 슬리브리스 블라우스", "린넨 팬츠 / 반바지 / 롱스커트 / 와이드 슬랙스", "샌들 / 로퍼 / 에스파드리유 / 뮬", "선글라스 / 라탄백 / 시원한 향수 / 양산"],
  ],
  exercise: [
    ["경량 패딩 + 방풍 자켓 / 기능성 패딩 베스트 + 바람막이 / 소프트쉘 자켓", "발열 기능성 이너 + 플리스 / 기모 기능성 티 + 경량 패딩 / 발열 이너 + 하프집업", "기모 트레이닝 팬츠 / 등산 바지 / 기모 레깅스 + 반바지", "러닝화 / 등산화 / 트레일 러닝화", "비니, 넥워머, 장갑 / 귀마개, 장갑 / 핫팩, 넥워머"],
    ["바람막이 + 플리스 / 소프트쉘 자켓 / 경량 패딩 베스트", "긴팔 기능성 티 / 하프집업 / 기모 기능성 티", "트레이닝 팬츠 / 레깅스 + 반바지 / 등산 바지", "러닝화 / 등산화 / 트레일 러닝화", "얇은 장갑 / 넥워머 / 비니 / 물"],
    ["바람막이 / 얇은 집업 / 없음", "긴팔 기능성 티 / 반팔 기능성 티 + 암슬리브 / 하프집업", "레깅스 / 트레이닝 팬츠 / 조거 팬츠", "러닝화 / 트레일 러닝화 / 크로스핏화", "물 / 캡모자 / 스포츠 밴드 / 러닝 벨트"],
    ["얇은 바람막이 (선택) / 없음", "반팔 기능성 티 / 민소매 / 스포츠 브라 + 얇은 티", "반바지 / 레깅스 / 5부 레깅스", "러닝화 / 크로스핏화 / 트레일 러닝화", "모자, 물 / 선크림 / 스포츠 밴드 / 쿨토시"],
    ["없음", "민소매 / 쿨링 티 / 반팔 기능성 티", "반바지 / 5부 레깅스 / 러닝 쇼츠", "통기성 좋은 러닝화 / 메쉬 운동화", "모자, 선크림, 물 넉넉히 / 쿨토시, 선글라스 / 이온음료"],
  ],
  travel: [
    ["롱패딩 / 숏패딩 / 다운 파카 / 두꺼운 무스탕", "히트텍 + 기모 맨투맨 / 히트텍 + 두꺼운 니트 / 플리스 + 터틀넥", "기모 바지 / 기모 청바지 / 기모 조거 / 패딩 바지", "방한 부츠 / 편한 운동화 / 어그부츠 / 방수 트레킹화", "핫팩, 장갑, 비니 / 목도리, 귀마개 / 넥워머 / 보조배터리 (추우면 빨리 닳아요)"],
    ["숏패딩 / 코트 / 플리스 자켓 / 경량 패딩 + 코트", "히트텍 + 니트 / 맨투맨 / 후드티 / 셔츠 + 니트", "청바지 / 카고 팬츠 / 조거 팬츠 / 코듀로이 팬츠", "편한 운동화 / 첼시부츠 / 트레킹화", "목도리 / 비니 / 크로스백 / 핫팩"],
    ["바람막이 / 데님 자켓 / 가디건 / 경량 패딩", "맨투맨 / 셔츠 / 긴팔 티 / 얇은 니트", "청바지 / 카고 팬츠 / 와이드 팬츠 / 조거 팬츠", "편한 운동화 / 러닝화 / 슬립온", "접어 넣는 얇은 겉옷 / 캡모자 / 크로스백 / 선글라스"],
    ["얇은 셔츠 / 얇은 가디건 / 없음", "반팔 티 / 린넨 셔츠 / 원피스 / 피케 셔츠", "면바지 / 반바지 / 와이드 팬츠 / 롱스커트", "운동화 / 샌들 / 슬립온", "선글라스 / 버킷햇 / 크로스백 / 선크림"],
    ["없음", "린넨 셔츠 / 반팔 티 / 원피스 / 민소매 + 셔츠", "반바지 / 린넨 팬츠 / 와이드 반바지 / 롱스커트", "샌들 / 슬라이드 / 아쿠아슈즈 (물놀이)", "모자, 선크림, 양산 / 선글라스 / 휴대용 선풍기 / 여벌 티셔츠"],
  ],
  formal: [
    ["검정·네이비 롱 울코트 / 차콜 체스터 코트 / 캐멀 롱코트 (결혼식만)", "정장 + 니트 이너 / 단정한 원피스 / 정장 + 셔츠 + 넥타이 / 트위드 셋업", "정장 바지 / 정장 스커트 + 기모 스타킹 / 울 슬랙스", "구두 / 첼시부츠 (단정한 디자인) / 펌프스", "실내에서는 코트를 벗어 보관 / 가죽 장갑 / 캐시미어 머플러 / 클러치"],
    ["울 코트 / 체스터 코트 / 트렌치코트", "정장 / 단정한 원피스 / 정장 + 니트 이너 / 트위드 셋업", "정장 바지 / 정장 스커트 + 스타킹 / 울 슬랙스", "구두 / 펌프스 / 로퍼", "가죽 장갑 / 머플러 / 클러치 / 넥타이"],
    ["트렌치코트 / 정장 재킷만 / 얇은 울 코트", "정장 재킷 + 셔츠 / 원피스 / 정장 셋업 / 블라우스 + 재킷", "정장 바지 / 정장 스커트 / 슬랙스", "구두 / 펌프스 / 로퍼", "포켓치프 / 넥타이 / 클러치 / 진주 액세서리"],
    ["정장 재킷 (들고 다니기) / 린넨 정장 재킷 / 얇은 카디건", "셔츠 / 원피스 / 블라우스 / 셔츠 + 넥타이", "정장 바지 / 정장 스커트 / 린넨 슬랙스", "구두 / 펌프스 / 로퍼", "손수건 / 클러치 / 넥타이 / 시계"],
    ["얇은 여름 정장 재킷 / 린넨 재킷 / 없음 (재킷 필수가 아니면)", "통기성 좋은 셔츠 / 여름 원피스 / 반팔 블라우스 / 린넨 셔츠", "여름용 정장 바지 / 린넨 슬랙스 / 정장 스커트", "구두 / 펌프스 / 로퍼", "땀 대비 여벌 셔츠 / 손수건 / 부채 / 클러치"],
  ],
  casual: [
    ["롱패딩 / 숏패딩 / 플리스 + 경량 패딩 / 무스탕", "후드티 / 기모 맨투맨 / 두꺼운 니트 / 플리스", "기모 조거 / 기모 트레이닝 바지 / 기모 청바지", "털 슬리퍼 / 운동화 / 어그부츠", "비니 / 목도리 / 장갑 / 핫팩"],
    ["숏패딩 / 플리스 / 후드집업 + 경량 패딩 / 코치 자켓", "맨투맨 / 후드티 / 니트 / 긴팔 티", "조거 팬츠 / 츄리닝 / 청바지 / 기모 와이드 팬츠", "운동화 / 털 슬리퍼 / 슬립온", "- / 비니 / 캡모자 / 에코백"],
    ["후드집업 / 가디건 / 바람막이 / 없음", "긴팔 티 / 맨투맨 / 후드티", "트레이닝 바지 / 청바지 / 조거 팬츠", "운동화 / 슬리퍼 / 슬립온", "- / 캡모자 / 에코백"],
    ["없음", "반팔 티 / 오버핏 티 / 민소매", "반바지 / 트레이닝 반바지 / 면바지", "슬리퍼 / 샌들 / 크록스", "- / 캡모자 / 에코백"],
    ["없음", "민소매 / 반팔 티 / 린넨 셔츠", "반바지 / 린넨 반바지 / 트레이닝 반바지", "슬리퍼 / 샌들 / 크록스", "모자 / 휴대용 선풍기 / 선크림"],
  ],
};

const OCCASION_TIPS = {
  work: "💼 사무실 드레스코드에 맞게 무채색·네이비 위주로 맞추면 실패가 없어요.",
  school: "🎒 하루 종일 걷고 앉아 있으니 편한 핏을 고르세요.",
  date: "💕 한 가지 포인트(색이나 액세서리)만 주면 과하지 않아요.",
  exercise: "🏃 면 티셔츠보다 땀이 빨리 마르는 기능성 소재가 좋아요.",
  travel: "🧳 많이 걸으니 신발은 무조건 편한 걸로! 레이어드로 온도 변화에 대비하세요.",
  formal: "🎩 결혼식이면 흰색은 피하고, 조문이면 검정 위주로 단정하게 입으세요.",
  casual: "🏠 편한 게 최고예요!",
};

// ───────────────── 2. 날씨 코드 → 이모지 ─────────────────
function weatherInfo(code) {
  if (code === 0) return ["☀️", "맑음"];
  if (code <= 2) return ["🌤️", "구름 조금"];
  if (code === 3) return ["☁️", "흐림"];
  if (code === 45 || code === 48) return ["🌫️", "안개"];
  if (code >= 51 && code <= 57) return ["🌦️", "이슬비"];
  if (code >= 61 && code <= 67) return ["🌧️", "비"];
  if (code >= 71 && code <= 77) return ["🌨️", "눈"];
  if (code >= 80 && code <= 82) return ["🌧️", "소나기"];
  if (code === 85 || code === 86) return ["🌨️", "소낙눈"];
  if (code >= 95) return ["⛈️", "뇌우"];
  return ["🌡️", "알 수 없음"];
}
const isRain = (c) => (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95;
const isSnow = (c) => (c >= 71 && c <= 77) || c === 85 || c === 86;

const SLOTS = ["outer", "top", "bottom", "shoes", "extra"];
const randomOf = (list) => list[Math.floor(Math.random() * list.length)];

function bad(res, message, choices) {
  return res.status(400).json({ error: message, choices });
}

module.exports = async (req, res) => {
  // 다른 사이트에서도 불러올 수 있게 허용 (CORS) + 매번 새로 뽑도록 캐시 끄기
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store");

  const q = req.query;
  const time = q.time || "now";
  const place = q.place || "mixed";
  const occasion = q.occasion || "work";
  if (!TIMES[time]) return bad(res, `time '${time}'은(는) 없는 값이에요.`, Object.keys(TIMES));
  if (!PLACES[place]) return bad(res, `place '${place}'은(는) 없는 값이에요.`, Object.keys(PLACES));
  if (!OCCASIONS[occasion]) return bad(res, `occasion '${occasion}'은(는) 없는 값이에요.`, Object.keys(OCCASIONS));

  // 위치: lat·lon이 있으면 그걸, 없으면 도시 이름(기본 서울)
  let lat, lon, name;
  if (q.lat !== undefined || q.lon !== undefined) {
    lat = Number(q.lat);
    lon = Number(q.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
      return bad(res, "lat(-90~90)과 lon(-180~180)을 숫자로 함께 넣어 주세요.");
    name = q.name || "내 위치";
  } else {
    name = q.city || "서울";
    if (!CITIES[name]) return bad(res, `'${name}'은(는) 지원하지 않는 도시예요.`, Object.keys(CITIES));
    [lat, lon] = CITIES[name];
  }

  // 1) Open-Meteo에서 날씨 받아오기
  const url =
    "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${lat}&longitude=${lon}` +
    "&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m" +
    "&hourly=temperature_2m,apparent_temperature,precipitation_probability,weather_code,wind_speed_10m" +
    "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
    "&timezone=Asia%2FSeoul&forecast_days=1";
  let forecast;
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Open-Meteo 응답 오류 (${r.status})`);
    forecast = await r.json();
  } catch (err) {
    return res.status(502).json({ error: "날씨를 불러오지 못했어요.", detail: err.message });
  }

  // 2) 고른 시간의 날씨
  const t = TIMES[time];
  const cur = forecast.current, h = forecast.hourly;
  const i = t.hour === null ? parseInt(cur.time.slice(11, 13), 10) : t.hour;
  const w = t.hour === null
    ? { temp: cur.temperature_2m, feels: cur.apparent_temperature, code: cur.weather_code, wind: cur.wind_speed_10m }
    : { temp: h.temperature_2m[i], feels: h.apparent_temperature[i], code: h.weather_code[i], wind: h.wind_speed_10m[i] };
  w.rainProb = h.precipitation_probability[i];
  const [emoji, desc] = weatherInfo(w.code);

  // 3) 체감 온도 → 구간 (오래 야외에 있으면 한 단계 따뜻하게)
  let band = bandOf(w.feels);
  if (place === "outdoor" && band <= 2 && band > 0) band -= 1;

  // 4) 칸별 후보와, 그중 랜덤으로 하나씩 뽑은 오늘의 코디
  const options = {};
  const outfit = {};
  OUTFITS[occasion][band].forEach((s, k) => {
    options[SLOTS[k]] = s.split(" / ");
    outfit[SLOTS[k]] = randomOf(options[SLOTS[k]]);
  });
  if (outfit.top.includes("원피스")) outfit.bottom = "원피스라 생략";

  // 5) 팁
  const tips = [];
  if (isRain(w.code) || w.rainProb >= 50) tips.push(`☔ 비 올 확률 ${w.rainProb}%. 우산과 방수 신발을 챙기세요.`);
  if (isSnow(w.code)) tips.push("❄️ 눈 소식이 있어요. 미끄럽지 않은 신발을 신으세요.");
  if (w.wind >= 25) tips.push("💨 바람이 강해요. 바람을 막아주는 겉옷이 좋아요.");
  const range = forecast.daily.temperature_2m_max[0] - forecast.daily.temperature_2m_min[0];
  if (range >= 10) tips.push(`🌡️ 오늘 일교차가 ${range.toFixed(0)}°C예요. 아침저녁엔 겉옷이 필요해요.`);
  tips.push(OCCASION_TIPS[occasion]);

  res.status(200).json({
    location: { name, lat, lon },
    tpo: { time: t.label, place: PLACES[place], occasion: OCCASIONS[occasion] },
    weather: {
      emoji, desc,
      temperature: w.temp, feelsLike: w.feels,
      rainProbability: w.rainProb, windSpeed: w.wind,
      todayMax: forecast.daily.temperature_2m_max[0], todayMin: forecast.daily.temperature_2m_min[0],
    },
    band: { level: band, label: BANDS[band] },
    outfit,
    options,
    tips,
    source: "Open-Meteo (https://open-meteo.com)",
    forecast, // 사이트가 시간대를 바꿔 볼 때 쓰는 원본 예보
  });
};
