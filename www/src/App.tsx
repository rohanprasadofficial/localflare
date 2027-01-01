import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { LandingPage } from '@/components/landing/landing-page';
import { WikiPage } from '@/pages/wiki';
import { SiteLayout } from '@/components/site-layout';
import './site.css';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/docs/:section?" element={<WikiPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
