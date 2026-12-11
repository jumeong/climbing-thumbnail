# 클라이밍 릴스 썸네일 & 오버레이 생성기 (`ClimbThumb`)

클라이밍 인스타그램 릴스 및 피드용 **투명 배경 오버레이 PNG**와 **합성 썸네일 PNG**를 클라이언트(브라우저)에서 바로 생성하는 React + TypeScript + Vite PWA 웹 애플리케이션입니다.

## 주요 기능

- **레퍼런스 기반 기본 레이아웃**: 일련번호 배지, 날짜/요일 배지, 소제목, 메인 제목, 하단 구분선, 암장 이름, 난이도별 색상 원과 완등 개수, 하단 검은색 그라데이션을 독립적인 8개 레이어로 관리
- **사용 모드 vs 편집 모드 분리**
  - **사용 모드**: 매번 디자인을 건드리지 않고 텍스트와 난이도 완등 개수, 배경 미디어만 빠르게 수정
  - **편집 모드**: 폰트 종류/크기/굵기/색상, 정렬, X/Y 좌표, 캔버스 직접 드래그 이동, 라벨 배경색/모서리 반경, 구분선, 그라데이션 시작 위치/불투명도, 난이도 색상 추가/삭제 등 세부 편집
- **배경 미디어 & 영상 프레임 추출**: 이미지 또는 동영상(MP4/MOV)을 불러와 슬라이더 및 `-1F`/`+1F` 단위로 원하는 프레임을 선택하고 확대/위치 조절 가능
- **고해상도 & 비율 지원**: `3:4` (기본 `1440×1920`), `9:16`, `4:5`, `1:1` 및 `4K (2x)` 해상도 출력 지원, 비율 변경 시 안전 영역 가이드 표시
- **투명 PNG & 합성 썸네일 출력**: Alpha 채널을 유지한 투명 PNG 내보내기(VLLO PIP용) 및 배경 프레임 합성 PNG 내보내기 지원
- **iOS Safari & PWA 지원**: Web Share API(`iOS 공유 시트 / 사진 저장`), 파일 다운로드, 홈 화면 추가(오프라인 캐시) 지원
- **JSON 프리셋 관리**: LocalStorage 자동 저장, 프리셋 생성/수정/복제/삭제 및 JSON Import/Export

## 디렉터리 구조

렌더링/출력/저장소 로직과 React UI 로직을 분리해 유지보수성을 높였습니다.

```text
src/
├── engine/              # 순수 HTML Canvas 렌더링, 해상도 계산, PNG 내보내기
│   ├── dimensions.ts
│   ├── renderer.ts
│   └── export.ts
├── presets/             # 기본 내장 프리셋 및 폰트 목록
│   └── defaultPresets.ts
├── storage/             # LocalStorage 프리셋/작업 상태 저장 및 JSON 직렬화
│   └── presetStorage.ts
├── hooks/               # 이미지/동영상 로딩 및 프레임 추출 훅
│   └── useMediaLoader.ts
├── components/          # UI 컴포넌트 (미리보기, 사용 모드, 편집 모드, 모달)
├── types/               # TypeScript 타입 정의
└── App.tsx
```

## 로컬 실행 방법

### 1. 의존성 설치
```bash
npm install
```

### 2. 개발 서버 실행
```bash
npm run dev
```
iPhone Safari에서 로컬 테스트하려면 `--host` 옵션으로 실행한 뒤 같은 Wi-Fi의 로컬 IP로 접속하세요.
```bash
npm run dev -- --host
```
> 참고: iOS Safari의 PWA 설치 및 Web Share API 일부 기능은 `https://` 환경(배포 환경 또는 HTTPS 터널)에서 가장 안정적으로 동작합니다.

### 3. 프로덕션 빌드
```bash
npm run build
```
빌드 결과물은 `dist/` 폴더에 생성됩니다.

## 배포 방법

별도의 백엔드가 없는 순수 정적 웹 앱이므로 어떤 정적 호스팅 서비스에도 바로 배포할 수 있습니다.

- **Vercel / Netlify / Cloudflare Pages**
  - Git 저장소를 연결한 뒤 아래 설정으로 배포합니다.
  - Build Command: `npm run build`
  - Output Directory: `dist`
- **GitHub Pages**
  - `vite.config.ts`에 `base: './'`가 설정되어 있어 정적 경로로 바로 서빙 가능합니다. `dist/` 내용을 `gh-pages` 브랜치 또는 GitHub Actions로 배포하세요.

## iPhone / VLLO 사용 팁

1. Safari에서 배포된 URL에 접속한 뒤 **공유 버튼 → 홈 화면에 추가**를 누르면 앱처럼 전체 화면으로 실행할 수 있습니다.
2. **투명 오버레이 PNG** 버튼을 누른 후 **iOS 공유 시트 / 사진 저장** 또는 미리보기 이미지를 길게 눌러 사진 앱에 저장하세요.
3. VLLO에서 클라이밍 영상을 연 뒤 **PIP → 이미지**로 저장한 투명 PNG를 불러오면 배경 영상 위에 오버레이만 깔끔하게 얹을 수 있습니다.
