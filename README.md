# ArcTrip (여행 계획 플래너)

ArcTrip은 구글 스프레드시트와 연동되는 여행 일정 관리 웹 애플리케이션입니다. React와 Tailwind CSS로 제작되었으며, 사용자의 구글 드라이브에 데이터를 안전하게 저장합니다.

## ✨ 주요 기능

- **여행 일정 관리**: 날짜별 상세 일정을 추가, 수정, 삭제할 수 있습니다.
- **구글 시트 연동**: '저장' 및 '불러오기' 버튼을 통해 구글 스프레드시트와 데이터를 동기화합니다.
- **체크리스트**: 여행 준비물을 관리할 수 있습니다.
- **예산 관리**: 일정에 입력된 비용을 바탕으로 총 지출을 자동으로 계산합니다.
- **반응형 디자인**: 모바일과 데스크탑 환경 모두에 최적화된 UI를 제공합니다.

## 🚀 시작하기

### 필수 요구사항
- Node.js 18 이상
- Google Cloud Platform 프로젝트 및 Client ID (설정 가이드 참고)

### 설치 및 실행

1. 저장소 클론 및 의존성 설치
```bash
npm install
```

2. 구글 클라우드 설정
- `brain/setup_guide.md` 파일을 참고하여 Google Cloud Client ID를 발급받으세요.
- `src/App.jsx` 파일의 `GOOGLE_CLIENT_ID` 값을 발급받은 ID로 교체합니다.

3. 개발 서버 실행
```bash
npm run dev
```

4. 브라우저 확인
- `http://localhost:5173` 접속

## 🛠️ 기술 스택

- **Frontend**: React, Vite
- **Styling**: Tailwind CSS
- **Icons**: Lucide React
- **Auth**: Google Identity Services (@react-oauth/google)
- **Database**: Google Sheets API v4

## 📁 프로젝트 구조

```
src/
├── components/
│   └── ArcTripPlanner.jsx  # 메인 여행 플래너 컴포넌트
├── services/
│   └── sheets.js           # 구글 시트 API 연동 로직
├── App.jsx                 # 로그인 및 앱 진입점
├── index.css               # Tailwind 설정 및 전역 스타일
└── main.jsx                # React 렌더링 진입점
```

## 📝 라이선스

MIT License
