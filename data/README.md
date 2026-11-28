# 지도 출처와 재현 범위

© OpenStreetMap 기여자. 이 폴더의 `gochon.json`은 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)에 따른 파생 데이터베이스입니다. 원본과 파생물의 출처 표시는 [OpenStreetMap 저작권 안내](https://www.openstreetmap.org/copyright)를 따릅니다.

## 확보 경위

앞선 실행 로그에는 Overpass 서버 두 곳에 요청한 기록이 남아 있었습니다. 첫 서버는 HTTP 406으로 거절했고, 두 번째 요청의 완료 결과·데이터 파일은 남아 있지 않았습니다. 재개 시 `data/`에는 쿼리 파일만 있었습니다. 사용자 지정 1~2회 제한을 넘지 않도록 재요청하지 않았습니다.

대신 [Geofabrik 대한민국 다운로드](https://download.geofabrik.de/asia/south-korea.html)의 [2026-11-27 스냅샷](https://download.geofabrik.de/asia/south-korea-261127.osm.pbf)을 한 번 다운로드한 뒤 로컬에서 추출했습니다. 따라서 **Overpass 수신 성공이라는 조건은 충족하지 못했으며**, 동일 원천의 실제 OSM 데이터로 기능을 완성했습니다. 앱은 Overpass나 외부 지도 타일을 요청하지 않습니다.

- 원본 SHA-256: `7f9deb852c60495fa3049a48747192ac41bab60d4a968c8ab6679a48f82f3de7`
- 고촌읍 행정경계: relation `8292262`.
- 건물 1,524개, 도로 1,324개, 토지이용 455개, 철도 4개, 역 POI 1개.
- 주변 수면 폴리곤 387개. 수면은 한강과 아라뱃길의 연속성을 위해 경계 밖을 포함합니다.
- 투영 원점: 경도 126.7702°, 위도 37.6013°. 미터 단위 국소 등거리 근사, 북쪽은 -Z.
- 건물 높이: height 145개, 층수만 존재 26개, 용도별 추정 1,353개. 명시 높이·층수를 먼저 사용하며 아파트는 낮은 일반 건물과 구분합니다.
- relation의 outer/inner member 전체를 조립하여 구멍을 보존한 후 행정경계·시야 범위로 자릅니다. 선형 수로의 폭이 없는 경우 소규모 하천 5m, 운하 55m로 시각화합니다.
- 철도는 저장하지만 지하 구간은 지상에 그리지 않습니다.

## 재추출

원본 PBF는 공개 웹 배포에 포함하지 않습니다. 이미 받은 PBF가 있으면 API 호출 없이 재실행할 수 있습니다.

```sh
python3 -m venv .venv
.venv/bin/pip install -r scripts/requirements-data.txt
.venv/bin/python scripts/extract-osm.py /path/to/south-korea-261127.osm.pbf
node scripts/generate-sw.mjs
```

`overpass-query.ql`은 앞선 실행에서 사용한 쿼리의 기록입니다. 자동 재시도나 런타임 API 호출은 없습니다. 건물 외관·나무·가로등·원거리 산은 현장 조사나 DEM에 근거한 정밀 모델이 아닌 절차적 표현입니다.
