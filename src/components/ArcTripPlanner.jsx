import React, { useState, useEffect } from 'react';
import {
    MapPin, Clock, Utensils, Bed, Car, Camera,
    Plus, Trash2, CheckSquare, Calendar, DollarSign,
    Settings, ChevronRight, X, Moon, Sun, Plane,
    Cloud, CloudLightning, LogOut
} from 'lucide-react';
import { saveToSheet, loadFromSheet } from '../services/sheets';

const Card = ({ children, className = "" }) => (
    <div className={`bg-white rounded-xl shadow-sm border border-gray-100 ${className}`}>
        {children}
    </div>
);

const Button = ({ children, onClick, variant = "primary", className = "", size = "md", disabled = false }) => {
    const baseStyle = "font-medium rounded-lg transition-all active:scale-95 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed";
    const variants = {
        primary: "bg-indigo-600 text-white hover:bg-indigo-700 shadow-md shadow-indigo-200",
        secondary: "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50",
        danger: "bg-red-50 text-red-500 hover:bg-red-100",
        ghost: "bg-transparent text-gray-500 hover:bg-gray-100"
    };
    const sizes = {
        sm: "px-3 py-1.5 text-xs",
        md: "px-4 py-2 text-sm",
        lg: "px-6 py-3 text-base w-full"
    };

    return (
        <button onClick={onClick} disabled={disabled} className={`${baseStyle} ${variants[variant]} ${sizes[size]} ${className}`}>
            {children}
        </button>
    );
};

export default function ArcTripPlanner({ scriptUrl, onDisconnect }) {
    // --- State ---
    const [activeTab, setActiveTab] = useState('planner'); // planner, checklist, budget
    const [showAddModal, setShowAddModal] = useState(false);
    const [selectedDay, setSelectedDay] = useState(1);
    const [isSyncing, setIsSyncing] = useState(false);

    // 초기 데이터 (로컬 스토리지 연동 가능)
    const [tripInfo, setTripInfo] = useState(() => {
        const saved = localStorage.getItem('arcTripInfo');
        return saved ? JSON.parse(saved) : { title: "나의 즐거운 여행", startDate: new Date().toISOString().split('T')[0], duration: 3 };
    });

    const [itinerary, setItinerary] = useState(() => {
        const saved = localStorage.getItem('arcTripItinerary');
        return saved ? JSON.parse(saved) : [
            { id: 1, day: 1, items: [] },
            { id: 2, day: 2, items: [] },
            { id: 3, day: 3, items: [] },
        ];
    });

    const [checklist, setChecklist] = useState(() => {
        const saved = localStorage.getItem('arcTripChecklist');
        return saved ? JSON.parse(saved) : [
            { id: 1, text: "여권 챙기기", checked: false },
            { id: 2, text: "환전하기", checked: false },
            { id: 3, text: "보조배터리", checked: false },
        ];
    });

    // 새 일정 입력 상태
    const [newItem, setNewItem] = useState({
        time: "10:00",
        title: "",
        category: "sightseeing", // sightseeing, food, transport, stay
        cost: "",
        memo: ""
    });

    // --- Effects (Auto Save) ---
    useEffect(() => localStorage.setItem('arcTripInfo', JSON.stringify(tripInfo)), [tripInfo]);
    useEffect(() => localStorage.setItem('arcTripItinerary', JSON.stringify(itinerary)), [itinerary]);
    useEffect(() => localStorage.setItem('arcTripChecklist', JSON.stringify(checklist)), [checklist]);

    // --- Google Sheets Handlers (Web App URL) ---
    const handleSaveToGoogle = async () => {
        if (!scriptUrl) return;
        setIsSyncing(true);
        try {
            const data = {
                info: {
                    title: tripInfo.title,
                    startDate: tripInfo.startDate,
                    duration: tripInfo.duration
                },
                itinerary: [],
                checklist: checklist
            };

            // Itinerary flattening
            itinerary.forEach(day => {
                day.items.forEach(item => {
                    data.itinerary.push({
                        id: item.id,
                        day: day.day,
                        time: item.time,
                        category: item.category,
                        title: item.title,
                        cost: item.cost,
                        memo: item.memo
                    });
                });
            });

            await saveToSheet(scriptUrl, data);
            alert('구글 시트에 저장되었습니다!');
        } catch (error) {
            console.error(error);
            alert('저장 실패: ' + error.message);
        } finally {
            setIsSyncing(false);
        }
    };

    const handleLoadFromGoogle = async () => {
        if (!accessToken) return;
        if (!confirm('현재 작업 내용을 덮어쓰고 불러오시겠습니까?')) return;

        setIsSyncing(true);
        try {
            const spreadsheetId = await findOrCreateSpreadsheet(accessToken);

            // Load Info
            const infoRows = await readSheetData(accessToken, spreadsheetId, 'Info!A2:B5');
            const newInfo = { ...tripInfo };
            infoRows.forEach(([key, value]) => {
                if (key === 'Title') newInfo.title = value;
                if (key === 'StartDate') newInfo.startDate = value;
                if (key === 'Duration') newInfo.duration = parseInt(value);
            });
            setTripInfo(newInfo);

            // Load Itinerary
            const itineraryRows = await readSheetData(accessToken, spreadsheetId, 'Itinerary!A2:G100');
            // Reconstruct days
            const daysMap = new Map();
            // Initialize days based on duration or just dynamic? Let's use duration from info if possible, or just what we find.
            // But we need to maintain the structure.
            // Let's first rebuild items.
            const newItems = itineraryRows.map(row => ({
                id: row[0] === 'undefined' ? Date.now() : (isNaN(row[0]) ? row[0] : parseInt(row[0])), // Handle potential ID issues
                day: parseInt(row[1]),
                time: row[2],
                category: row[3],
                title: row[4],
                cost: row[5],
                memo: row[6] || ""
            }));

            // Group by day
            // Determine max day to create empty days if needed
            const maxDay = Math.max(...newItems.map(i => i.day), newInfo.duration || 3);
            const newItinerary = [];
            for (let i = 1; i <= maxDay; i++) {
                newItinerary.push({
                    id: i,
                    day: i,
                    items: newItems.filter(item => item.day === i).sort((a, b) => a.time.localeCompare(b.time))
                });
            }
            setItinerary(newItinerary);

            // Load Checklist
            const checklistRows = await readSheetData(accessToken, spreadsheetId, 'Checklist!A2:C100');
            const newChecklist = checklistRows.map(row => ({
                id: row[0] === 'undefined' ? Date.now() : (isNaN(row[0]) ? row[0] : parseInt(row[0])), // Create ID if missing
                text: row[1],
                checked: row[2] === 'TRUE' || row[2] === 'true'
            }));
            setChecklist(newChecklist);

            alert('구글 시트에서 불러왔습니다!');
        } catch (error) {
            console.error(error);
            alert('불러오기 실패: ' + error.message);
        } finally {
            setIsSyncing(false);
        }
    };

    // --- Handlers ---
    const handleAddItem = () => {
        if (!newItem.title) return;

        const updatedItinerary = itinerary.map(day => {
            if (day.day === selectedDay) {
                return {
                    ...day,
                    items: [...day.items, { ...newItem, id: Date.now() }].sort((a, b) => a.time.localeCompare(b.time))
                };
            }
            return day;
        });

        setItinerary(updatedItinerary);
        setShowAddModal(false);
        setNewItem({ time: "10:00", title: "", category: "sightseeing", cost: "", memo: "" });
    };

    const handleDeleteItem = (dayId, itemId) => {
        const updatedItinerary = itinerary.map(day => {
            if (day.day === dayId) {
                return { ...day, items: day.items.filter(item => item.id !== itemId) };
            }
            return day;
        });
        setItinerary(updatedItinerary);
    };

    const toggleCheck = (id) => {
        setChecklist(checklist.map(item => item.id === id ? { ...item, checked: !item.checked } : item));
    };

    const addCheckItem = (text) => {
        if (!text) return;
        setChecklist([...checklist, { id: Date.now(), text, checked: false }]);
    };

    const calculateTotalBudget = () => {
        let total = 0;
        itinerary.forEach(day => {
            day.items.forEach(item => {
                if (item.cost) total += parseInt(item.cost);
            });
        });
        return total;
    };

    // --- Helpers ---
    const getCategoryIcon = (category) => {
        switch (category) {
            case 'sightseeing': return <Camera size={18} className="text-green-500" />;
            case 'food': return <Utensils size={18} className="text-orange-500" />;
            case 'transport': return <Car size={18} className="text-blue-500" />;
            case 'stay': return <Bed size={18} className="text-purple-500" />;
            default: return <MapPin size={18} className="text-gray-500" />;
        }
    };

    const getCategoryColor = (category) => {
        switch (category) {
            case 'sightseeing': return 'bg-green-50 border-green-100';
            case 'food': return 'bg-orange-50 border-orange-100';
            case 'transport': return 'bg-blue-50 border-blue-100';
            case 'stay': return 'bg-purple-50 border-purple-100';
            default: return 'bg-gray-50 border-gray-200';
        }
    };

    // --- Render Components ---

    const PlannerView = () => (
        <div className="space-y-4 pb-24">
            {/* Day Selector */}
            <div className="flex overflow-x-auto pb-2 gap-2 scrollbar-hide sticky top-0 bg-gray-50 z-10 py-2">
                {itinerary.map((day) => (
                    <button
                        key={day.day}
                        onClick={() => setSelectedDay(day.day)}
                        className={`whitespace-nowrap px-4 py-2 rounded-full text-sm font-medium transition-colors ${selectedDay === day.day
                            ? 'bg-indigo-600 text-white shadow-md'
                            : 'bg-white text-gray-600 border border-gray-200'
                            }`}
                    >
                        Day {day.day}
                    </button>
                ))}
                <button
                    onClick={() => setItinerary([...itinerary, { id: itinerary.length + 1, day: itinerary.length + 1, items: [] }])}
                    className="px-3 py-2 rounded-full bg-indigo-50 text-indigo-600 text-sm font-medium border border-indigo-100"
                >
                    +
                </button>
            </div>

            {/* Timeline */}
            <div className="space-y-3 min-h-[50vh]">
                {itinerary.find(d => d.day === selectedDay)?.items.length === 0 ? (
                    <div className="text-center py-10 text-gray-400">
                        <Plane className="w-12 h-12 mx-auto mb-2 opacity-20" />
                        <p>아직 계획이 없네요!<br />아래 + 버튼을 눌러 추가해보세요.</p>
                    </div>
                ) : (
                    itinerary.find(d => d.day === selectedDay)?.items.map((item, idx) => (
                        <div key={item.id} className="relative pl-4 group">
                            {/* Timeline Line */}
                            {idx !== itinerary.find(d => d.day === selectedDay).items.length - 1 && (
                                <div className="absolute left-[23px] top-8 bottom-[-12px] w-0.5 bg-gray-200"></div>
                            )}

                            <div className="flex gap-3">
                                <div className="mt-1 relative z-10">
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 border-white shadow-sm ${getCategoryColor(item.category)}`}>
                                        {getCategoryIcon(item.category)}
                                    </div>
                                </div>

                                <div className="flex-1 bg-white p-3 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                                    <div className="flex justify-between items-start mb-1">
                                        <span className="text-indigo-600 font-bold text-sm flex items-center gap-1">
                                            <Clock size={12} /> {item.time}
                                        </span>
                                        <button
                                            onClick={() => handleDeleteItem(selectedDay, item.id)}
                                            className="text-gray-300 hover:text-red-500"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                    <h3 className="font-bold text-gray-800">{item.title}</h3>
                                    {item.memo && <p className="text-xs text-gray-500 mt-1">{item.memo}</p>}
                                    {item.cost && (
                                        <div className="mt-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600">
                                            ₩ {parseInt(item.cost).toLocaleString()}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Floating Action Button */}
            <button
                onClick={() => setShowAddModal(true)}
                className="fixed bottom-24 right-5 w-14 h-14 bg-indigo-600 text-white rounded-full shadow-lg shadow-indigo-300 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform z-20"
            >
                <Plus size={28} />
            </button>
        </div>
    );

    const ChecklistView = () => {
        const [input, setInput] = useState("");
        return (
            <div className="space-y-4 pb-24">
                <Card className="p-4">
                    <div className="flex gap-2">
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && (addCheckItem(input), setInput(''))}
                            placeholder="준비물 추가..."
                            className="flex-1 border-b border-gray-200 focus:border-indigo-500 outline-none py-2 bg-transparent"
                        />
                        <Button size="sm" onClick={() => { addCheckItem(input); setInput(''); }}>추가</Button>
                    </div>
                </Card>

                <div className="space-y-2">
                    {checklist.map(item => (
                        <div
                            key={item.id}
                            onClick={() => toggleCheck(item.id)}
                            className={`p-4 bg-white rounded-xl border flex items-center gap-3 cursor-pointer transition-all ${item.checked ? 'border-gray-100 bg-gray-50' : 'border-gray-100 shadow-sm'}`}
                        >
                            <div className={`w-5 h-5 rounded border flex items-center justify-center ${item.checked ? 'bg-indigo-500 border-indigo-500' : 'border-gray-300'}`}>
                                {item.checked && <CheckSquare size={14} className="text-white" />}
                            </div>
                            <span className={`flex-1 ${item.checked ? 'text-gray-400 line-through' : 'text-gray-700'}`}>
                                {item.text}
                            </span>
                            <button onClick={(e) => { e.stopPropagation(); setChecklist(checklist.filter(c => c.id !== item.id)); }} className="text-gray-300 hover:text-red-400">
                                <X size={16} />
                            </button>
                        </div>
                    ))}
                </div>
            </div>
        );
    };

    const BudgetView = () => (
        <div className="space-y-6 pb-24">
            <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-2xl p-6 text-white shadow-lg">
                <p className="text-indigo-100 text-sm mb-1">총 예상 지출액</p>
                <h2 className="text-3xl font-bold">₩ {calculateTotalBudget().toLocaleString()}</h2>
            </div>

            <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
                <div className="px-4 py-3 bg-gray-50 border-b border-gray-100 font-medium text-gray-500 text-sm">지출 상세 내역</div>
                {itinerary.map(day => (
                    <div key={day.day}>
                        {day.items.filter(item => item.cost).map(item => (
                            <div key={item.id} className="px-4 py-3 border-b border-gray-50 flex justify-between items-center last:border-0">
                                <div>
                                    <div className="text-xs text-gray-400 mb-0.5">Day {day.day} • {item.time}</div>
                                    <div className="text-gray-800 font-medium">{item.title}</div>
                                </div>
                                <div className="font-bold text-gray-700">
                                    {parseInt(item.cost).toLocaleString()}
                                </div>
                            </div>
                        ))}
                    </div>
                ))}
                {calculateTotalBudget() === 0 && (
                    <div className="p-8 text-center text-gray-400 text-sm">
                        일정에 비용을 입력하면<br />자동으로 계산됩니다.
                    </div>
                )}
            </div>
        </div>
    );

    return (
        <div className="bg-gray-50 min-h-screen font-sans text-gray-800 max-w-md mx-auto shadow-2xl overflow-hidden relative">
            {/* Header */}
            <header className="bg-white px-5 py-4 border-b border-gray-100 sticky top-0 z-30">
                <div className="flex justify-between items-center mb-1">
                    <h1 className="text-xl font-extrabold text-indigo-600 tracking-tight flex items-center gap-2">
                        ArcTrip <span className="text-xs bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded-full">Beta</span>
                    </h1>
                    <div className="flex gap-2">
                        {/* Sync Buttons */}
                        <button
                            onClick={handleSaveToGoogle}
                            disabled={isSyncing}
                            className={`text-gray-400 hover:text-indigo-600 p-1 rounded-full hover:bg-indigo-50 transition-colors ${isSyncing ? 'animate-pulse text-indigo-400' : ''}`}
                            title="구글 시트에 저장"
                        >
                            <Cloud size={20} />
                        </button>
                        <button
                            onClick={handleLoadFromGoogle}
                            disabled={isSyncing}
                            className="text-gray-400 hover:text-indigo-600 p-1 rounded-full hover:bg-indigo-50 transition-colors"
                            title="구글 시트에서 불러오기"
                        >
                            <CloudLightning size={20} />
                        </button>
                        <button onClick={onDisconnect} className="text-gray-400 hover:text-red-500 p-1 rounded-full hover:bg-red-50 transition-colors" title="연동 해제">
                            <LogOut size={20} />
                        </button>
                    </div>
                </div>
                <input
                    value={tripInfo.title}
                    onChange={(e) => setTripInfo({ ...tripInfo, title: e.target.value })}
                    className="text-lg font-bold w-full outline-none placeholder-gray-300"
                    placeholder="여행 제목 입력..."
                />
                <div className="text-xs text-gray-400 mt-1 flex gap-2">
                    <span>{tripInfo.startDate}</span>
                    <span>•</span>
                    <span>{itinerary.length} Days</span>
                </div>
            </header>

            {/* Main Content */}
            <main className="p-5">
                {activeTab === 'planner' && <PlannerView />}
                {activeTab === 'checklist' && <ChecklistView />}
                {activeTab === 'budget' && <BudgetView />}
            </main>

            {/* Add Item Modal */}
            {showAddModal && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-sm rounded-2xl p-5 shadow-xl animate-slide-up">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-lg font-bold">새 일정 추가 (Day {selectedDay})</h3>
                            <button onClick={() => setShowAddModal(false)} className="p-1 hover:bg-gray-100 rounded-full"><X size={20} /></button>
                        </div>

                        <div className="space-y-4">
                            <div className="flex gap-2">
                                <input
                                    type="time"
                                    value={newItem.time}
                                    onChange={(e) => setNewItem({ ...newItem, time: e.target.value })}
                                    className="border p-2 rounded-lg bg-gray-50 w-[140px] text-center font-medium flex-shrink-0"
                                />
                                {['sightseeing', 'food', 'transport', 'stay'].includes(newItem.category) ? (
                                    <select
                                        value={newItem.category}
                                        onChange={(e) => {
                                            if (e.target.value === 'custom') {
                                                setNewItem({ ...newItem, category: '기타' });
                                            } else {
                                                setNewItem({ ...newItem, category: e.target.value });
                                            }
                                        }}
                                        className="border p-2 rounded-lg bg-gray-50 flex-1"
                                    >
                                        <option value="sightseeing">📸 관광</option>
                                        <option value="food">🍽️ 식사</option>
                                        <option value="transport">🚌 이동</option>
                                        <option value="stay">🛏️ 숙소</option>
                                        <option value="custom">✏️ 직접 입력...</option>
                                    </select>
                                ) : (
                                    <div className="flex-1 flex gap-1">
                                        <input
                                            type="text"
                                            value={newItem.category}
                                            onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
                                            placeholder="카테고리명"
                                            className="border p-2 rounded-lg bg-gray-50 flex-1 min-w-0"
                                            autoFocus
                                        />
                                        <button
                                            onClick={() => setNewItem({ ...newItem, category: 'sightseeing' })}
                                            className="px-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-xs transition-colors"
                                        >
                                            취소
                                        </button>
                                    </div>
                                )}
                            </div>

                            <input
                                placeholder="장소 또는 활동 이름"
                                value={newItem.title}
                                onChange={(e) => setNewItem({ ...newItem, title: e.target.value })}
                                className="w-full border p-3 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                            />

                            <div className="relative">
                                <span className="absolute left-3 top-3 text-gray-400">₩</span>
                                <input
                                    type="number"
                                    placeholder="예상 비용 (선택)"
                                    value={newItem.cost}
                                    onChange={(e) => setNewItem({ ...newItem, cost: e.target.value })}
                                    className="w-full border p-3 pl-8 rounded-lg outline-none"
                                />
                            </div>

                            <textarea
                                placeholder="메모..."
                                value={newItem.memo}
                                onChange={(e) => setNewItem({ ...newItem, memo: e.target.value })}
                                className="w-full border p-3 rounded-lg h-20 resize-none outline-none"
                            />

                            <Button size="lg" onClick={handleAddItem}>등록하기</Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Bottom Navigation */}
            <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-6 py-3 flex justify-between items-center z-40 max-w-md mx-auto">
                <button
                    onClick={() => setActiveTab('planner')}
                    className={`flex flex-col items-center gap-1 ${activeTab === 'planner' ? 'text-indigo-600' : 'text-gray-400'}`}
                >
                    <Calendar size={24} strokeWidth={activeTab === 'planner' ? 2.5 : 2} />
                    <span className="text-[10px] font-medium">일정</span>
                </button>
                <button
                    onClick={() => setActiveTab('checklist')}
                    className={`flex flex-col items-center gap-1 ${activeTab === 'checklist' ? 'text-indigo-600' : 'text-gray-400'}`}
                >
                    <CheckSquare size={24} strokeWidth={activeTab === 'checklist' ? 2.5 : 2} />
                    <span className="text-[10px] font-medium">체크리스트</span>
                </button>
                <button
                    onClick={() => setActiveTab('budget')}
                    className={`flex flex-col items-center gap-1 ${activeTab === 'budget' ? 'text-indigo-600' : 'text-gray-400'}`}
                >
                    <DollarSign size={24} strokeWidth={activeTab === 'budget' ? 2.5 : 2} />
                    <span className="text-[10px] font-medium">예산</span>
                </button>
            </nav>
        </div>
    );
}
