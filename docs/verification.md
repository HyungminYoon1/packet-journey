# 검증 기록

[2026-10-13 systematic edge cases — new executable tests, red/green evidence, browser scope](edge-cases-20261013.md)

## 2026-10-13 비교 학습 점검 — LOCAL / BROWSER_LOCAL

- Finding/change: 새 로직 결함은 재현되지 않았습니다. 기존 캐시/재시도 진단과 자유 실험을 연결하는 예상→관찰→비교 과제를 추가했습니다. UI 변경 YES. 변경 파일: dist/index.html, docs/decisions.md, 이 문서, tools/browser-audit-20261013.js.
- Sources: 지정 packet-journey 디렉터리 inventory PARTIAL. architecture.md, README.md, decisions, index.html, app/model/diagnostics, interface.test.js 전문 VERIFIED. 나머지 기존 모델·저장·테스트·CSS·과거 QA는 관련 부분 선별 및 전체 검사 실행; 전체 파일 리뷰로 표시하지 않습니다. api-spec.md/requirements.md/저장소 AGENTS 없음. 제공된 AGENTS 적용. 부모 경로는 지정 다섯 저장소 inventory 범위만 확인했고 gallery는 열거나 수정하지 않았습니다.
- Node v22.23.2/npm 11.12.0: `npm test` **53/53 PASS**, `npm run check` PASS. 기존 24 작전/12 진단 조합, 입력·예산·저장·재생 검증 유지. 복사 문구만 검사하는 테스트는 추가하지 않았습니다.
- Browser: isolated headless Chromium, muted audio, main-owned loopback `http://127.0.0.1:52047/packet-journey/`. `browser-audit-20261013.js` **28 assertions PASS** (27 flow checks + loopback guard): cache-expiry 조건 01의 HTTP304/v1/독립 완료1, 조건02의 HTTP200/v2, stale reuse 거절 및 오답 완료 제외, retry-cascade 실제27→3 작업, offline 캐시 none/dns 실패와 http 표시, 모드 전환 타이머 취소. 이 별도 QA context의 완료만 앱 버튼으로 초기화해 재검사했으며 사용자 browser state는 사용하지 않았습니다. pageerror 0. 1440×1000, 390×844, 320×844 문서 가로 넘침 없음.
- Screenshots: 부모 `output/qa-20261013/packet-journey/{desktop,mobile-390,mobile-320}.png`. 상태: 조건01 캐시 진단 완료100 PT/HTTP304/v1, 비교 안내 펼침. selectors: #operation-picker, #variant, #diagnostic-summary, #controlled-comparison, #saved-progress.
- Limitations: Chromium 선택 흐름/뷰포트 검증이며 물리 터치·스크린리더·Firefox/WebKit·실제 네트워크 진단/WebMCP 지원 런타임은 NOT_RUN. provenance는 D16의 RFC9111/AWS와 기존 pure model. REMOTE_CI/LIVE/갤러리 통합은 메인 담당; 커밋·푸시·배포 없음.

## 2026-10-09 캐시 만료·재시도 연쇄·기기 완료 — LOCAL

- 작업 범위: packet-journey만 수정. 초기 git status는 clean. 다른 에이전트 생성, 커밋, 푸시, 배포, 계정 접근, 프로비저닝, 갤러리/형제 저장소 수정 없음.
- SOURCE INSPECTION: architecture.md → README.md 및 docs/decisions.md 전체 VERIFIED. api-spec.md/requirements.md는 파일 목록에 없음(NOT_PRESENT). dist의 기존 index.html/styles.css/src 3개, test 4개, tools 2개, package.json, .gitattributes, .gitignore, Pages workflow, 검증 문서 전체 VERIFIED. 저장소 디렉터리는 관련 파일 선별 검토(PARTIAL); .git 내부, node_modules, 비밀 파일은 내용 검토 제외. 형제 저장소는 15개 서비스 ID 확인을 위한 디렉터리명 목록만 확인(PARTIAL inventory), 파일 내용 NOT_INSPECTED / 수정 없음. web-lab NOT_INSPECTED / 수정 없음.
- 기준 코드: npm test 31/31, npm run check PASS. 현재 Node.js 22.23.2. 기존 테스트/점수/개인정보 검사와 4작전·6사건 캠페인을 제거하거나 완화하지 않았습니다.
- 최종 npm test: 53/53 PASS. 기존 요청/기초 14 + 기존 작전/전송 15 + 진단 모델 11 + 저장 경계 8 + Node DOM·타이머 더블 UI 5. 기존 24개 작전 조합과 새 12개 진단 조합 모두 실제 노출된 선택을 통해 완료 가능.
- 캐시 모델: max-age 직전/동일 시점 유효성, 본문 유지, 조건부 GET, 304 본문 미전송·v1 재사용, 조건 02의 200·v2 교체, 응답 수신 후 나이 재설정, 저장본 무검증 사용·DNS 삭제·잘못된 원인 거부, 누적 시간과 예산/힌트 검사. 일반/하드의 정답 경로 시간은 조건별 985/2065/2985 ms(가정).
- 재시도 모델: 3개 GET이 실제 27개 FIFO 서버 작업으로 확대. 조건별 작업 처리 120/160/200 ms, 대기 한도 80/100/120 ms. 최대 대기 24개, 제때 수신 0/3, 서버 대기열 배출 3240/4320/5400 ms(가정). 수정 정책은 원래 GET 3개, 최대 대기 2개, 수신 3/3, 배출 360/480/600 ms(가정). 서버 작업 간 중첩 없음과 도착 전 처리 없음, 기한 후 작업 지속, 일부 응답에서 해당 시도만 재시도 중단, 기존 정책 반복·대기 한도만 두 배의 불충분한 결과, 잘못된 원인과 예산 초과 검사. 정답 경로 누적 시간은 3600/4800/6000 ms(가정), 서로 별도 요청군을 순차 비교한 값.
- 저장 모델: 정확한 15 ID/필드/정수/ISO/버전/크기 검증, 독립 완료 ID 중복 제거와 read-back count, 초기 읽기 무작성, 새로고침 복원, 다른 앱 기록 및 관련 없는 키 보존, malformed/unknown state 보존, 거부/용량 초과, 요약만 저장 실패 후 실제 완료에서 복구. private key에는 완료 ID만, shared key에는 count/total/updatedAt만 기록. 한 항목이 바뀌어도 다른 앱의 private key를 읽지 않음.
- UI TEST_DOUBLE: 실제 app.js로 기본 작전·유실 복구·재생·모드 전환·WebMCP 입력 거부를 유지. 캐시 304와 재시도 27→3 진단 walkthrough, 끝나지 않은 단계의 완료 미등록, 힌트·오답 결과 표시와 독립 배지 제외, 최초 보기/재조회 무작성, 새로고침 복원, 삭제 뒤 재생으로 복원하지 않음, 기초 사건 독립 완료를 검증. 실제 브라우저 DOM/스토리지/API/레이아웃 또는 지원 WebMCP 런타임 증거가 아님.
- npm run check: PASS. git diff --check 및 변경 텍스트 UTF-8 무 BOM/CRLF 검사: PASS. CSP connect-src 'none', 외부 요청 없음, 새 패키지/백엔드/순위 없음. 외부 참고 MDN 3개와 AWS Builder Library URL은 실제 공개 문서로 열림(2026-10-09); AWS 링크는 공식 Builder Center로 리디렉션됨.
- 변경 파일 14개: architecture.md, README.md, docs/decisions.md, docs/verification.md; dist/index.html, dist/styles.css, dist/src/app.js, dist/src/model.js, dist/src/missions.js, dist/src/diagnostics.js(신규), dist/src/progress.js(신규); test/interface.test.js, test/diagnostics.test.js(신규), test/progress.test.js(신규).
- BROWSER_E2E / SCREENSHOT / REMOTE_CI / LIVE: 현재 수정은 NOT_RUN. 브라우저와 공개 배포 검증은 메인 담당. 아래 과거 기록은 이전 코드에만 해당.

### 메인 담당의 실제 화면 캡처·정상 상호작용 인계

저장소에서 `npm run dev -- 0` 실행 후 출력된 loopback URL을 엽니다. 재생 속도는 8×로 선택해도 가정 시간/완료 조건은 바뀌지 않습니다. 각 선택 후 기록이 끝나고 다음 선택이 열릴 때까지 기다립니다. 단순 첫 화면 대신 결과와 비교 지표가 보이는 상태를 캡처합니다.

1. 연결 작전의 작전 선택 → **캐시 만료 진단**, 조건 01, 일반 → **만료 전 응답 사용** → **만료 시점까지 시간 진행**. 캐시 나이 1000/1000 ms(가정), 본문 v1, HTTP 요청 전 상태 캡처. **ETag로 조건부 재검증** → **유효 시간이 지나 재검증함** → 진단 완료 100 PT, HTTP 304/v1, 캐시 나이 25 ms, 기록의 If-None-Match/304를 캡처합니다. 조건 02 같은 순서로 HTTP 200/v2 교체를 비교합니다.
2. **재시도 연쇄 진단**, 조건 01, 일반 → **현재 재시도 기록 확인**. 접수 27개/최대 대기 24개/제때 수신 0/3과 TIMEOUT·200 LATE 기록을 캡처합니다. **재시도는 클라이언트 한 곳에서** → **겹친 재시도가 대기열을 늘림**. 완료 100 PT, 접수 27→3개, 최대 대기 24→2개, 수신 3/3, 기존/변경 후 배출 시간을 캡처합니다. 같은 조건 재도전에서 **대기 한도만 두 배로**를 골라 불충분한 결과와 감점도 확인합니다.
3. 오답·힌트 없는 두 진단 완료는 독립 완료 수를 각 1개씩 늘립니다. 같은 조건 재도전/결과 재생은 중복 개수를 늘리지 않습니다. 새로고침에서 완료 수 복원; 완료 기록 지우기에서 own private key와 summary.apps['packet-journey']만 사라지고 다른 앱 항목 보존. 삭제 후 이전 결과 재생으로 완료가 되살아나면 실패입니다. 공용 요약 검증은 갤러리와 **같은 origin**에서만 실시; 임시 포트 둘은 공유되지 않습니다.
4. 320/390px 화면에서 dropdown/44px controls, 3/4노드 진단 지도, 긴 요청 기록/가정 시간/결과 요약의 가로 넘침, 키보드 초점, aria-live와 일시정지/한 단계씩/감소된 모션을 확인합니다. 진단 결과와 아래 ‘요청·시간 기록’ 요약이 함께 보이도록 스크롤합니다. 기존 캠페인 첫 작전 유실 복구와 기초/자유 실험도 회귀 확인합니다. 실제 브라우저의 콘솔 오류·저장 거부 표시를 별도 기록합니다.

## 2026-10-09 연결 작전 확장 — LOCAL

- 환경: Windows / PowerShell 7.6.6 / Node.js 22.23.2. 담당 저장소에만 수정했으며 커밋·푸시·배포·원격 변경을 수행하지 않았습니다.
- SOURCE INSPECTION: architecture.md, README.md, docs/decisions.md, .gitattributes, 기존 dist/index.html·styles.css·src 3개, test 2개, tools 2개, package.json, docs/verification.md는 전체 읽음(VERIFIED). 저장소 파일 목록과 .github/workflows/pages.yml/.gitignore도 확인했습니다. 저장소 디렉터리는 관련 소스/문서 선별 검토(PARTIAL)이며 .git 내부·node_modules·비밀 파일은 내용 검토 대상에서 제외했습니다. 형제 저장소는 NOT_INSPECTED / 수정 없음.
- 기준 코드의 기존 테스트 14/14 및 npm run check 통과 후 구현했습니다.
- 변경 후 npm test: 31/31 통과. 기존 요청/기초 사건 14개 + 연결 작전·전송 모델 15개 + Node DOM·타이머 테스트 더블 2개입니다.
- 순수 모델: 4작전 × 3조건 × 2난이도 = 24조합의 예산 내 완료 경로, 오래된 응답과 최신 목표 구분, 오프라인 저장본, DNS TTL/리졸버 실패, 경로 단절/우회, TLS 만료/갱신/검증 생략 거부, 혼잡/간격 전송, 유실/선택·전체 재전송, 경로 변경 초기화, 누적 시간, 시간·조치 예산 소진, 힌트/감점, 결정의 불변성과 잘못된 입력 거부를 확인했습니다.
- UI TEST_DOUBLE: 실제 app.js를 Node에서 DOM·타이머 더블과 실행해 다중 홉 기록 도중 선택 잠금, 순차 작전 진행, #2/#5 유실과 선택 재전송, 100 PT 완료, 반복 재생의 예산 보존, 모드 전환, 조건 최고 점수 보존을 확인했습니다. 기존 WebMCP 함수의 누락/잘못된 입력 거부 및 자유 실험 33 ms 결과도 더블에서 확인했습니다. 실제 브라우저 API/렌더링 또는 지원 환경의 WebMCP 실행 증거가 아닙니다.
- npm run check: 정적 자산 참조 및 배포 JavaScript 구문 검사 PASS.
- 최종 변경 10개 파일의 UTF-8 무 BOM / CRLF를 바이트·줄바꿈 검사로 확인했고 git diff --check도 통과했습니다. 정책/구조/상태 보존 결정은 D10–D12에 기록했습니다.
- 실 브라우저 QA·로컬 프리뷰: 담당 작업에서는 NOT_RUN. 메인 담당이 최종 화면/상호작용/키보드/모바일/감소된 모션을 검토할 예정입니다.
- 현재 수정의 REMOTE_CI / LIVE: NOT_RUN. 아래 2026-10-08 증거는 이전 버전에만 해당합니다.

### 메인 담당 브라우저 QA 인계 — 아직 NOT_RUN

- 첫 화면 연결 작전 → 최신 요청 → 대체 DNS → 직행 → 인증서 갱신 → 일괄 전송 → 유실 #2/#5 확인 → 선택 재전송 완료. 이전 판단 기록과 전체 ms/조치 수 비교.
- 혼잡 구간 돌파 조건 03 하드에서 중계 경로 완료와 긴 우회 경로 시간 예산 소진 비교. TLS 만료 검증 실패 후 갱신, 단절 경로 선택 후 다른 경로 복구도 확인.
- 저장본 구출 조건 02에서 오래된 응답으로 완료하고 서버 전송 생략 확인. 다른 조건/난이도 전환, 같은 조건 재도전, 힌트 1회와 하드 힌트 없음 확인.
- 실행 중 일시정지/한 단계씩/재시작, 재생 중 다음 선택 잠금, 완료 후 재생이 조치/시간을 추가하지 않는지 확인. 기초 6개 사건과 자유 실험, 기존 WebMCP의 지원 여부와 실행도 별도 확인.
- 320/390 폭의 선택지·6노드 지도·경로·패킷 표·시간 진단 가로 넘침과 키보드 포커스, aria-live, 감소된 모션 확인.

## 2026-10-08 개편 — LOCAL

- 요청 모델 9개 + 미션 모델 5개, 총 14/14 테스트와 정적 자산·문법 검사 통과.
- 실제 브라우저에서 6개 사건 전체 조사·정답 선택·변경 후 흐름·사건 해결까지 진행. 힌트 1회/오답 1회의 첫 사건 65점, 이후 100점씩, 총 6/6 해결·565점 집계 확인.
- DNS 실패(85 → 390 ms), HTTP 500(365 → 390 ms), 오프라인(10 → 390 ms), 페이지 캐시 제거(33 → 10 ms 실패), DNS 캐시 제거(312 → 85 ms 실패), 재방문 최적화(390 → 33 ms) 확인. 이 숫자는 모델 계산입니다.
- 자유 실험의 최신 페이지 캐시 + 오프라인 3단계/33 ms, 재생·일시정지·단계 진행·재시작 확인.
- 기존 WebMCP 도구 2종 정상 입력·단계 진행, 잘못된 설정/단계 수 거부 후 상태·565점 보존 확인.
- 데스크톱, 390/320 viewport(본문 375/305)에서 가로 넘침 없음. 모바일 사건 선택 dropdown, HTTP 500 기록, 자유 실험의 캐시+오프라인 확인. 실제 터치 기기·네트워크 진단은 NOT_RUN.
- 확인한 브라우저 경고/오류 로그 없음. 설정은 시스템이나 외부 서버에 적용되지 않습니다.

## 2026-10-08 개편 — REMOTE_CI / LIVE

- [개편 검증 및 배포 워크플로](https://github.com/HyungminYoon1/packet-journey/actions/runs/37774783605): success.
- 배포 코드 커밋: `6bfd8888a4a2266c9f9b5e0cbd2c99597be1e568`. 아래 초기 버전과 구분되는 고정 증거입니다. 이후 문서만 수정한 배포는 Actions에서 별도로 확인합니다.
- 공개 HTTPS 주소의 index/CSS/JavaScript 5개 자산 모두 HTTP 200이며, 로컬 dist와 SHA-256이 일치했습니다.
- 실제 공개 주소에서 사건 02의 DNS/TCP/TLS/GET/HTTP 500 기록을 확인하고, 서버 처리 문제 해결을 선택해 재조사를 완료했습니다.
- 변경 전 365 ms/6단계/실패 → 변경 후 390 ms/7단계/성공 및 사건 해결 100 PT, 세션 1/6 집계를 확인했습니다. 시간은 요청 모델 계산값입니다.
- 확인한 공개 사이트 브라우저의 경고/오류 로그 없음.

## 초기 버전의 기록

2026-10-08. AI 에이전트가 수행한 검증입니다.

## LOCAL — 확인 완료

- Node.js 22.23.2: 순수 모델 테스트 9/9 통과.
- 정적 자산 경로 및 JavaScript 문법 검사 통과.
- 실제 브라우저: 정상 7단계 완료, 최신 페이지 캐시의 오프라인 성공(33 ms), DNS 실패 중단, HTTP 500 응답과 6단계 기록 확인.
- 자동 재생 완료, 일시정지 및 재시작/조건 변경 확인.
- WebMCP 2종 등록, 정상 설정/단계 진행, 잘못된 설정 및 단계 수 거부 후 상태 유지 확인.
- 모바일 폭 390(본문 375)에서 수평 넘침 없음. 화면 및 단계별 결과 확인.
- 테스트는 캐시/오류 조합의 모델 흐름·누적 시간·입력 거부를 확인하며 실제 인터넷 요청의 결과가 아닙니다.

## REMOTE_CI — 성공 기록

- [최초 검증 및 배포 워크플로](https://github.com/HyungminYoon1/packet-journey/actions/runs/37766457480): success.
- 커밋 53030e87d779e1bdda0ffa1ce95555e948dc65fc. 이 링크는 최초 배포의 고정 증거이며, 이후 main 배포는 Actions에서 따로 확인합니다.

## LIVE — 확인 완료

- https://hyungminyoon1.github.io/packet-journey/ : HTTPS, HTTP 200.
- 실제 공개 주소에서 정상 요청 7단계 및 390 ms 모델 결과, 최신 페이지 캐시+오프라인 3단계 및 33 ms 결과 확인.
- 확인한 브라우저의 오류/경고 로그 없음.

모바일 검증은 브라우저의 화면 폭 변경을 이용했으며 실물 터치 기기는 NOT_RUN입니다.

모든 브라우저/기기에서의 검증, 실제 DNS/TCP/TLS 측정, 서버 장애 진단 및 공식 접근성 인증은 수행하지 않았습니다.
