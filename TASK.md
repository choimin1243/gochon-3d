# 작업: 김포 고촌읍을 실제 3D 게임처럼 리얼하게 만든 웹 배경

답변·보고·커밋 메시지는 한국어로 쓴다.

## 목표
- 김포시 고촌읍(고촌역·김포한강로·아라뱃길·한강변 일대)을 실제 지도(OpenStreetMap) 기반 3D 배경으로 만든다.
- 브라우저에서 바로 도는 three.js 웹 페이지로 만든다.
- 3인칭으로 걸어 다니거나 차로 달릴 수 있게 한다.
- 수준은 "실제 3D 게임"처럼 리얼하게:
  - PBR 재질, 그림자, 하늘(대기 산란), 안개, 낮·밤·노을 전환, 블룸·톤매핑, 물 반사(한강·아라뱃길)
  - 가로수·가로등, 도로 차선, 건물 높이(OSM height/levels, 없으면 용도별 추정)와 창문 질감
  - 아파트 단지는 높게
- 데이터
  - Overpass API로 고촌읍 경계 안의 building / highway / water / landuse / railway 를 받는다.
  - 받은 데이터는 data/*.json 으로 저장해서 오프라인에서도 돌게 한다.
  - Overpass에는 1~2번만 요청한다. 과도한 요청 금지.
  - 화면에 출처 "© OpenStreetMap 기여자"를 표시한다.
- 성능: 데스크톱 60fps, 태블릿에서도 돌게 한다.
  - 건물 병합(merge)이나 InstancedMesh, LOD
- 조작
  - WASD·방향키, 마우스로 시점 회전
  - 터치 조이스틱
  - 미니맵
  - 지명 라벨(고촌역, 한강, 아라뱃길)
- 라이브러리: 버전을 고정해서 vendor/ 에 넣는다(예: three@0.170.0).
- 원본 게임 복제가 아닌 독자 디자인으로 만든다.

## 검증
- 로컬 서버를 띄운다(python3 -m http.server).
- 헤드리스 브라우저(playwright)로 스크린샷을 3장 이상 찍는다: 낮 / 노을 / 밤, 지상 / 상공.
- 직접 보고 품질을 고쳐서 다시 찍는다. 리얼함이 부족하면 반복한다.
- 콘솔 오류는 0개여야 한다.

## 배포
- gh 로 공개 저장소 choimin1243/gochon-3d 를 만들고 GitHub Pages 로 배포한다.
- 주소가 열리는지 확인한다.
- 커밋 메시지 끝에 "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" 를 넣는다.

## 끝나면
~/gochon-3d/REPORT.md 에 다음을 쓴다:
- 주소
- 스크린샷 경로(shots/*.png)
- 조작법
- 남은 한계

## 금지
- claude mcp / claude plugin 명령, ~/.claude.json 수정 금지.
- 비밀값 출력 금지.
- ~/aside-hwpx-gatong 폴더는 다른 작업이 쓰는 중이니 건드리지 않는다.
