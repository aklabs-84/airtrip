// Google Apps Script Web App URL을 통한 데이터 통신 서비스
// 이 서비스는 클라이언트 사이드 인증(OAuth) 대신, 사용자가 배포한 스크립트 URL로 직접 통신합니다.

export const saveToSheet = async (scriptUrl, data) => {
  // data 구조: { info, itinerary: [flat items], checklist: [items] }
  // CORS 문제 회피를 위해 'text/plain'으로 본문을 보냅니다.
  const response = await fetch(scriptUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8', 
    },
    body: JSON.stringify(data),
  });
  
  const result = await response.json();
  if (result.status === 'error') {
    throw new Error(result.message);
  }
  return result;
};

export const loadFromSheet = async (scriptUrl) => {
  const response = await fetch(scriptUrl);
  const data = await response.json();
  return data;
};
