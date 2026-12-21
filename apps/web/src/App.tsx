import { Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { PublicLayout } from './components/PublicLayout';
import { AdminPage } from './pages/AdminPage';
import { AuthPage } from './pages/AuthPage';
import { ChatPage } from './pages/ChatPage';
import { LandingPage } from './pages/LandingPage';
import { LegalPage } from './pages/LegalPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { NotesPage } from './pages/NotesPage';
import { PricingPage } from './pages/PricingPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TasksPage } from './pages/TasksPage';
import { UsagePage } from './pages/UsagePage';

export function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/terms" element={<LegalPage kind="terms" />} />
        <Route path="/privacy" element={<LegalPage kind="privacy" />} />
      </Route>

      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />

      <Route element={<AppShell />}>
        <Route path="/app" element={<ChatPage />} />
        <Route path="/app/c/:conversationId" element={<ChatPage />} />
        <Route path="/app/tasks" element={<TasksPage />} />
        <Route path="/app/notes" element={<NotesPage />} />
        <Route path="/app/projects" element={<ProjectsPage />} />
        <Route path="/app/usage" element={<UsagePage />} />
        <Route path="/app/settings" element={<SettingsPage />} />
        <Route path="/app/admin" element={<AdminPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
