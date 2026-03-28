import { Routes, Route } from 'react-router-dom';
import { LandingPage } from '@/components/LandingPage';
import { MeetingRoom } from '@/components/MeetingRoom';

function App() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-50">
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/room/:code" element={<MeetingRoom />} />
      </Routes>
    </div>
  );
}

export default App;
