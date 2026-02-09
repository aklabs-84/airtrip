// Google OAuth imports removed
import { useState, useEffect } from "react";
import ArcTripPlanner from "./components/ArcTripPlanner";
import { Plane, Link } from "lucide-react";

// Web App URL 입력 화면
const UrlInputScreen = ({ onConnect }) => {
  const [url, setUrl] = useState("");

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-indigo-50 p-4">
      <div className="bg-white p-8 rounded-2xl shadow-xl text-center max-w-sm w-full animate-slide-up">
        <div className="w-16 h-16 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-6">
          <Plane size={32} />
        </div>
        <h1 className="text-2xl font-extrabold text-gray-900 mb-2">ArcTrip</h1>
        <p className="text-gray-500 mb-8">
          구글 스프레드시트와 연동된<br />
          Apps Script 웹 앱 URL을 입력하세요.
        </p>

        <div className="relative mb-4">
          <Link className="absolute left-3 top-3.5 text-gray-400" size={18} />
          <input
            type="url"
            placeholder="https://script.google.com/..."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
          />
        </div>

        <button
          onClick={() => {
            if (url) onConnect(url);
          }}
          disabled={!url}
          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-xl transition-all shadow-md active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          여행 시작하기
        </button>
        <p className="text-xs text-gray-400 mt-4">
          * 스프레드시트 &gt; 확장 프로그램 &gt; Apps Script 배포 URL
        </p>
      </div>
    </div>
  );
};

const ENV_SCRIPT_URL = import.meta.env.VITE_GOOGLE_SCRIPT_URL;

export default function App() {
  const [scriptUrl, setScriptUrl] = useState(() => {
    // 1. Check environment variable first
    if (ENV_SCRIPT_URL) return ENV_SCRIPT_URL;
    // 2. Then check local storage
    return localStorage.getItem("arcTripScriptUrl") || null;
  });

  const handleConnect = (url) => {
    setScriptUrl(url);
    localStorage.setItem("arcTripScriptUrl", url);
  };

  const handleDisconnect = () => {
    // If using env var, disconnect just resets to env var effectively, 
    // but here we want to prevent clearing if env var is active, or warn user.
    if (ENV_SCRIPT_URL) {
      alert("환경 변수(.env)에 설정된 URL을 사용 중입니다.");
      return;
    }
    setScriptUrl(null);
    localStorage.removeItem("arcTripScriptUrl");
  };

  return (
    <>
      {scriptUrl ? (
        <ArcTripPlanner
          scriptUrl={scriptUrl}
          onDisconnect={handleDisconnect}
        />
      ) : (
        <UrlInputScreen onConnect={handleConnect} />
      )}
    </>
  );
}

